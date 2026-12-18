import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import {
  FloorNumber,
  MAP_HEIGHT,
  MAP_WIDTH,
  NAV_NODES,
  NavNode,
  MALL_GPS_CENTER,
  UNITS_PER_METER,
} from '../data/mallData';

// Real calibrated GPS center of C.C. Buenaventura (Araure, Portuguesa)
export const BUENAVENTURA_GPS = MALL_GPS_CENTER; // centro de la huella OSM (way 793631265)

const METERS_PER_DEG_LAT = 111132;
const METERS_PER_DEG_LNG = 111320 * Math.cos((BUENAVENTURA_GPS.lat * Math.PI) / 180);
const ON_SITE_RADIUS_METERS = 260;

export type GpsMode = 'off' | 'requesting' | 'onsite' | 'relative' | 'denied' | 'error';

export interface LiveIndoorLocation {
  x: number;
  y: number;
  headingDeg: number;
  accuracyMeters: number | null;
  speedMps: number;
  mode: GpsMode;
  errorMsg: string | null;
  distanceToMallMeters: number | null;
  nearestNode: NavNode | null;
  enableGps: () => Promise<void>;
  disableGps: () => void;
  reanchorHere: (anchorX: number, anchorY: number) => void;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export function findNearestNavNode(x: number, y: number, floor: FloorNumber): NavNode | null {
  let best: NavNode | null = null;
  let bestDist = Infinity;
  for (const n of NAV_NODES) {
    if (n.floor !== floor) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best;
}

/**
 * Tracks the user's real-time GPS location & phone compass heading using expo-location.
 * - Inside C.C. Buenaventura (<= 260m): maps real GPS directly onto the indoor floor plan.
 * - Outside C.C. Buenaventura (testing from home/street): anchors the first GPS fix to the
 *   chosen indoor origin and translates every real meter walked into live movement inside the 3D mall.
 */
export function useIndoorLocation(
  anchorX: number,
  anchorY: number,
  activeFloor: FloorNumber,
  autoStart: boolean = true
): LiveIndoorLocation {
  const [mode, setMode] = useState<GpsMode>('off');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pos, setPos] = useState({ x: anchorX, y: anchorY });
  const [headingDeg, setHeadingDeg] = useState(0);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [speedMps, setSpeedMps] = useState(0);
  const [distanceToMallMeters, setDistanceToMallMeters] = useState<number | null>(null);

  const posSubRef = useRef<Location.LocationSubscription | null>(null);
  const headSubRef = useRef<Location.LocationSubscription | null>(null);

  // Relative-mode anchor (first GPS fix -> chosen indoor starting point)
  const relativeRef = useRef<{
    originLat: number | null;
    originLng: number | null;
    indoorX: number;
    indoorY: number;
  }>({
    originLat: null,
    originLng: null,
    indoorX: anchorX,
    indoorY: anchorY,
  });

  // Low-pass filter state to keep walking movement silky smooth
  const smoothPosRef = useRef({ x: anchorX, y: anchorY });
  const lastGpsRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastHeadingEmitRef = useRef({ deg: 0, ts: 0 });
  const lastPosEmitRef = useRef({ x: anchorX, y: anchorY, ts: 0 });

  // When user manually picks a new indoor starting point while in relative mode, re-anchor!
  const reanchorHere = useCallback((newAnchorX: number, newAnchorY: number) => {
    relativeRef.current = {
      originLat: lastGpsRef.current?.lat ?? null,
      originLng: lastGpsRef.current?.lng ?? null,
      indoorX: newAnchorX,
      indoorY: newAnchorY,
    };
    smoothPosRef.current = { x: newAnchorX, y: newAnchorY };
    setPos({ x: newAnchorX, y: newAnchorY });
  }, []);

  const stopWatchers = useCallback(() => {
    if (posSubRef.current) {
      posSubRef.current.remove();
      posSubRef.current = null;
    }
    if (headSubRef.current) {
      headSubRef.current.remove();
      headSubRef.current = null;
    }
  }, []);

  const disableGps = useCallback(() => {
    stopWatchers();
    setMode('off');
    setErrorMsg(null);
  }, [stopWatchers]);

  const enableGps = useCallback(async () => {
    stopWatchers();
    setMode('requesting');
    setErrorMsg(null);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setMode('denied');
        setErrorMsg('Permiso de ubicación denegado.');
        return;
      }

      // Reset relative anchor so next GPS reading anchors cleanly
      relativeRef.current = {
        originLat: null,
        originLng: null,
        indoorX: anchorX,
        indoorY: anchorY,
      };
      smoothPosRef.current = { x: anchorX, y: anchorY };

      // 1. Live GPS position stream
      posSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 700,
          distanceInterval: 0.5,
        },
        (loc) => {
          const { latitude, longitude, accuracy, heading, speed } = loc.coords;
          lastGpsRef.current = { lat: latitude, lng: longitude };
          setAccuracyMeters(accuracy != null ? Math.round(accuracy) : null);
          setSpeedMps(speed != null && speed > 0 ? speed : 0);

          if (heading != null && heading >= 0 && (speed ?? 0) > 0.4) {
            setHeadingDeg(heading);
          }

          // Compute real offset from C.C. Buenaventura center in meters
          const dNorthMall = (latitude - BUENAVENTURA_GPS.lat) * METERS_PER_DEG_LAT;
          const dEastMall = (longitude - BUENAVENTURA_GPS.lng) * METERS_PER_DEG_LNG;
          const distMall = Math.hypot(dEastMall, dNorthMall);
          setDistanceToMallMeters(Math.round(distMall));

          let targetX: number;
          let targetY: number;

          if (distMall <= ON_SITE_RADIUS_METERS) {
            // Physically inside / right at C.C. Buenaventura
            setMode('onsite');
            targetX = clamp(360 + dEastMall * UNITS_PER_METER, 40, MAP_WIDTH - 40);
            targetY = clamp(560 - dNorthMall * UNITS_PER_METER, 70, MAP_HEIGHT - 70);
          } else {
            // Outside C.C. Buenaventura: relative live walking mode so you see yourself walk!
            setMode('relative');
            if (
              relativeRef.current.originLat === null ||
              relativeRef.current.originLng === null
            ) {
              relativeRef.current.originLat = latitude;
              relativeRef.current.originLng = longitude;
            }
            const dNorthWalk =
              (latitude - relativeRef.current.originLat) * METERS_PER_DEG_LAT;
            const dEastWalk =
              (longitude - relativeRef.current.originLng) * METERS_PER_DEG_LNG;

            targetX = clamp(
              relativeRef.current.indoorX + dEastWalk * UNITS_PER_METER,
              40,
              MAP_WIDTH - 40
            );
            targetY = clamp(
              relativeRef.current.indoorY - dNorthWalk * UNITS_PER_METER,
              70,
              MAP_HEIGHT - 70
            );
          }

          // Smooth low-pass filter to reduce GPS jitter while keeping steps responsive
          const alpha = 0.45;
          const nextX = smoothPosRef.current.x + (targetX - smoothPosRef.current.x) * alpha;
          const nextY = smoothPosRef.current.y + (targetY - smoothPosRef.current.y) * alpha;
          smoothPosRef.current = { x: nextX, y: nextY };

          const now = Date.now();
          const moved = Math.hypot(
            nextX - lastPosEmitRef.current.x,
            nextY - lastPosEmitRef.current.y
          );
          if (moved >= 0.8 || now - lastPosEmitRef.current.ts > 900) {
            lastPosEmitRef.current = { x: nextX, y: nextY, ts: now };
            setPos({ x: nextX, y: nextY });
          }
        }
      );

      // 2. Live Compass Heading stream (native iOS & Android) — throttled to avoid 60Hz React re-renders
      if (Platform.OS !== 'web') {
        try {
          headSubRef.current = await Location.watchHeadingAsync((h) => {
            const deg = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
            if (typeof deg !== 'number' || Number.isNaN(deg)) return;
            const now = Date.now();
            const delta = Math.abs(((deg - lastHeadingEmitRef.current.deg + 540) % 360) - 180);
            if (delta >= 6 && now - lastHeadingEmitRef.current.ts >= 180) {
              lastHeadingEmitRef.current = { deg, ts: now };
              setHeadingDeg(deg);
            }
          });
        } catch {
          // Device without magnetometer falls back to GPS course heading
        }
      }
    } catch (err) {
      setMode('error');
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo activar el GPS.');
    }
  }, [anchorX, anchorY, stopWatchers]);

  useEffect(() => {
    if (autoStart) {
      enableGps();
    }
    return () => stopWatchers();
  }, []);

  const nearestNode =
    mode === 'onsite' || mode === 'relative'
      ? findNearestNavNode(pos.x, pos.y, activeFloor)
      : null;

  return {
    x: pos.x,
    y: pos.y,
    headingDeg,
    accuracyMeters,
    speedMps,
    mode,
    errorMsg,
    distanceToMallMeters,
    nearestNode,
    enableGps,
    disableGps,
    reanchorHere,
  };
}
