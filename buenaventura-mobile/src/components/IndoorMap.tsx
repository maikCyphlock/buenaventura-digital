import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  GestureResponderEvent,
  PanResponder,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  Pattern,
  Polygon,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import {
  ARCHITECTURAL_AREAS,
  CATEGORY_COLORS,
  FloorNumber,
  isStoreOpen,
  MALL_HULL_POINTS,
  MALL_STORES,
  MAP_HEIGHT,
  MAP_LANDMARKS,
  MAP_WIDTH,
  MallStore,
} from '../data/mallData';
import { ComputedRoute, SimulatedPosition } from '../utils/pathfinding';

export interface IndoorMapProps {
  activeFloor: FloorNumber;
  selectedStoreId: string | null;
  route: ComputedRoute | null;
  userPosition: { x: number; y: number; floor: FloorNumber; headingDeg?: number };
  simPosition: SimulatedPosition | null;
  zoomCommand?: { type: 'in' | 'out' | 'recenter' | 'focus'; x?: number; y?: number; seq: number };
  onSelectStore: (store: MallStore) => void;
  onSelectOriginLandmark?: (nodeId: string, floor: FloorNumber) => void;
}

const MIN_SCALE = 0.55;
const MAX_SCALE = 2.4;

export const IndoorMap: React.FC<IndoorMapProps> = ({
  activeFloor,
  selectedStoreId,
  route,
  userPosition,
  simPosition,
  zoomCommand,
  onSelectStore,
  onSelectOriginLandmark,
}) => {
  const { width: screenW, height: screenH } = useWindowDimensions();

  // Base scale fits the 720px map nicely into screen width
  const initialScale = useMemo(() => {
    const fitW = (screenW * 0.96) / MAP_WIDTH;
    return Math.max(0.55, Math.min(1.15, fitW));
  }, [screenW]);

  const [transform, setTransform] = useState(() => ({
    scale: initialScale,
    tx: (screenW - MAP_WIDTH * initialScale) / 2,
    ty: (screenH - MAP_HEIGHT * initialScale) / 2 - 30,
  }));

  // Re-center gracefully if the viewport dimensions change (e.g. web resize or rotation)
  useEffect(() => {
    setTransform({
      scale: initialScale,
      tx: (screenW - MAP_WIDTH * initialScale) / 2,
      ty: (screenH - MAP_HEIGHT * initialScale) / 2 - 30,
    });
  }, [screenW, screenH, initialScale]);

  const transformRef = useRef(transform);
  transformRef.current = transform;

  const gestureStateRef = useRef({
    startTx: 0,
    startTy: 0,
    startScale: initialScale,
    initialPinchDist: 0,
    isPinching: false,
  });

  // Animated pulse for the Uber-style blue user puck
  const pulseAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: false,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const [pulseRadius, setPulseRadius] = useState(14);
  const [pulseOpacity, setPulseOpacity] = useState(0.35);

  useEffect(() => {
    const id = pulseAnim.addListener(({ value }) => {
      setPulseRadius(12 + value * 22);
      setPulseOpacity(0.38 * (1 - value));
    });
    return () => pulseAnim.removeListener(id);
  }, [pulseAnim]);

  // Helper to center the viewport on a map coordinate (x, y)
  const centerOnPoint = (mx: number, my: number, targetScale?: number) => {
    const s = targetScale ?? Math.max(transformRef.current.scale, 0.95);
    const clampedS = Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));
    setTransform({
      scale: clampedS,
      tx: screenW / 2 - mx * clampedS,
      ty: screenH * 0.42 - my * clampedS,
    });
  };

  // Respond to external zoom/focus commands from HUD buttons
  useEffect(() => {
    if (!zoomCommand) return;
    const cur = transformRef.current;
    if (zoomCommand.type === 'in') {
      const nextScale = Math.min(MAX_SCALE, cur.scale * 1.25);
      const cx = (screenW / 2 - cur.tx) / cur.scale;
      const cy = (screenH * 0.42 - cur.ty) / cur.scale;
      centerOnPoint(cx, cy, nextScale);
    } else if (zoomCommand.type === 'out') {
      const nextScale = Math.max(MIN_SCALE, cur.scale / 1.25);
      const cx = (screenW / 2 - cur.tx) / cur.scale;
      const cy = (screenH * 0.42 - cur.ty) / cur.scale;
      centerOnPoint(cx, cy, nextScale);
    } else if (zoomCommand.type === 'recenter') {
      const pos = simPosition ?? userPosition;
      centerOnPoint(pos.x, pos.y, Math.max(initialScale, 0.9));
    } else if (
      zoomCommand.type === 'focus' &&
      zoomCommand.x !== undefined &&
      zoomCommand.y !== undefined
    ) {
      centerOnPoint(zoomCommand.x, zoomCommand.y, Math.max(initialScale, 0.95));
    }
  }, [zoomCommand]);

  const getPinchDistance = (evt: GestureResponderEvent) => {
    const touches = evt.nativeEvent.touches;
    if (!touches || touches.length < 2) return 0;
    const dx = touches[0].pageX - touches[1].pageX;
    const dy = touches[0].pageY - touches[1].pageY;
    return Math.hypot(dx, dy);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, gs) =>
          Math.abs(gs.dx) > 5 || Math.abs(gs.dy) > 5,
        onPanResponderGrant: (evt) => {
          gestureStateRef.current.startTx = transformRef.current.tx;
          gestureStateRef.current.startTy = transformRef.current.ty;
          gestureStateRef.current.startScale = transformRef.current.scale;
          if (evt.nativeEvent.touches && evt.nativeEvent.touches.length >= 2) {
            gestureStateRef.current.isPinching = true;
            gestureStateRef.current.initialPinchDist = getPinchDistance(evt);
          } else {
            gestureStateRef.current.isPinching = false;
          }
        },
        onPanResponderMove: (evt, gs) => {
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const dist = getPinchDistance(evt);
            if (!gestureStateRef.current.isPinching) {
              gestureStateRef.current.isPinching = true;
              gestureStateRef.current.initialPinchDist = dist || 1;
              gestureStateRef.current.startScale = transformRef.current.scale;
              gestureStateRef.current.startTx = transformRef.current.tx;
              gestureStateRef.current.startTy = transformRef.current.ty;
              return;
            }
            const ratio = dist / Math.max(1, gestureStateRef.current.initialPinchDist);
            const nextScale = Math.max(
              MIN_SCALE,
              Math.min(MAX_SCALE, gestureStateRef.current.startScale * ratio)
            );
            const cx = (screenW / 2 - gestureStateRef.current.startTx) / gestureStateRef.current.startScale;
            const cy = (screenH * 0.42 - gestureStateRef.current.startTy) / gestureStateRef.current.startScale;
            setTransform({
              scale: nextScale,
              tx: screenW / 2 - cx * nextScale,
              ty: screenH * 0.42 - cy * nextScale,
            });
            return;
          }

          if (!gestureStateRef.current.isPinching) {
            setTransform((prev) => ({
              ...prev,
              tx: gestureStateRef.current.startTx + gs.dx,
              ty: gestureStateRef.current.startTy + gs.dy,
            }));
          }
        },
        onPanResponderRelease: () => {
          gestureStateRef.current.isPinching = false;
        },
      }),
    []
  );

  const floorAreas = useMemo(
    () => ARCHITECTURAL_AREAS.filter((a) => a.floor === activeFloor),
    [activeFloor]
  );

  const floorStores = useMemo(
    () => MALL_STORES.filter((s) => s.floor === activeFloor),
    [activeFloor]
  );

  const floorLandmarks = useMemo(
    () => MAP_LANDMARKS.filter((l) => l.floor === activeFloor),
    [activeFloor]
  );

  const routeSegments = route ? route.segmentsByFloor[activeFloor] : [];
  const activePuck = simPosition ?? {
    x: userPosition.x,
    y: userPosition.y,
    floor: userPosition.floor,
    headingDeg: userPosition.headingDeg ?? 0,
  };

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <Svg width={screenW} height={screenH} style={styles.svg}>
        <Defs>
          {/* Subtle architectural travertine floor tile pattern */}
          <Pattern
            id="floorTiles"
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <Rect width="28" height="28" fill="#F5F1E9" />
            <Line x1="0" y1="0" x2="28" y2="0" stroke="#EAE3D6" strokeWidth="0.8" />
            <Line x1="0" y1="0" x2="0" y2="28" stroke="#EAE3D6" strokeWidth="0.8" />
          </Pattern>
          {/* Atrium skylight diagonal glass pattern */}
          <Pattern
            id="skylightGrid"
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <Rect width="20" height="20" fill="#EBF4FA" />
            <Line x1="0" y1="20" x2="20" y2="0" stroke="#CFE3F2" strokeWidth="1" />
          </Pattern>
        </Defs>

        <G
          transform={`translate(${transform.tx}, ${transform.ty}) scale(${transform.scale})`}
        >
          {/* Exterior Campus Context */}
          <Rect x={-160} y={-120} width={MAP_WIDTH + 320} height={MAP_HEIGHT + 240} fill="#E6E4DF" />

          {/* Av. Trino Meleán (North) */}
          <Rect x={-120} y={-44} width={MAP_WIDTH + 240} height={54} fill="#D1CFC8" />
          <Line x1={-100} y1={-17} x2={MAP_WIDTH + 100} y2={-17} stroke="#FFFFFF" strokeWidth={2} strokeDasharray="16,12" />
          <SvgText
            x={360}
            y={-12}
            fontSize={12}
            fontWeight="700"
            fill="#5C5A55"
            textAnchor="middle"
            letterSpacing={2}
          >
            AV. TRINO MELEÁN (TRONCAL 5) · ARAURE
          </SvgText>

          {/* West Parking Zone Labels (only prominent on Floor 1) */}
          {activeFloor === 1 && (
            <G opacity={0.75}>
              <SvgText x={92} y={118} fontSize={10} fontWeight="700" fill="#7A766E" textAnchor="middle">
                ESTACIONAMIENTO
              </SvgText>
              <SvgText x={92} y={132} fontSize={10} fontWeight="600" fill="#7A766E" textAnchor="middle">
                ZONA A · NORTE
              </SvgText>
              <SvgText x={92} y={534} fontSize={10} fontWeight="700" fill="#7A766E" textAnchor="middle">
                ESTACIONAMIENTO
              </SvgText>
              <SvgText x={92} y={548} fontSize={10} fontWeight="600" fill="#7A766E" textAnchor="middle">
                ZONA B · CENTRAL
              </SvgText>
            </G>
          )}

          {/* Mall Building Drop Shadow */}
          <Polygon
            points={MALL_HULL_POINTS}
            fill="#CFCAC0"
            transform="translate(8, 10)"
          />

          {/* Mall Building Main Floor Hull */}
          <Polygon
            points={MALL_HULL_POINTS}
            fill="url(#floorTiles)"
            stroke="#2B2623"
            strokeWidth={3.5}
            strokeLinejoin="round"
          />

          {/* Architectural Interior Zones (Corridors, Atrium, Food Court, Annexes) */}
          {floorAreas.map((area) => {
            const { x, y, w, h, rx = 10 } = area.rect;
            if (area.kind === 'corridor') {
              return (
                <Rect
                  key={area.id}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={rx}
                  fill="#FFFFFF"
                  stroke="#E0D9CC"
                  strokeWidth={1.5}
                />
              );
            }
            if (area.kind === 'atrium') {
              return (
                <G key={area.id}>
                  <Rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={rx}
                    fill="url(#skylightGrid)"
                    stroke="#8CB6D6"
                    strokeWidth={2}
                  />
                  {/* Central Plaza Fountain Ring */}
                  <Circle
                    cx={x + w / 2}
                    cy={y + h / 2}
                    r={28}
                    fill="#FFFFFF"
                    stroke="#A6CBE6"
                    strokeWidth={2}
                  />
                  <SvgText
                    x={x + w / 2}
                    y={y + 22}
                    fontSize={9.5}
                    fontWeight="800"
                    fill="#3B6B8F"
                    textAnchor="middle"
                    letterSpacing={1.1}
                  >
                    {area.label}
                  </SvgText>
                </G>
              );
            }
            if (area.kind === 'void') {
              return (
                <G key={area.id}>
                  <Rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={rx}
                    fill="#DCE3E8"
                    stroke="#7D91A1"
                    strokeWidth={2}
                    strokeDasharray="6,4"
                  />
                  <SvgText
                    x={x + w / 2}
                    y={y + h / 2 - 4}
                    fontSize={8.5}
                    fontWeight="700"
                    fill="#4A5D6B"
                    textAnchor="middle"
                  >
                    VACÍO
                  </SvgText>
                  <SvgText
                    x={x + w / 2}
                    y={y + h / 2 + 8}
                    fontSize={8}
                    fontWeight="600"
                    fill="#4A5D6B"
                    textAnchor="middle"
                  >
                    ATRIO
                  </SvgText>
                </G>
              );
            }
            if (area.kind === 'foodcourt') {
              return (
                <G key={area.id}>
                  <Rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={rx}
                    fill="#FFF7E6"
                    stroke="#E6C37A"
                    strokeWidth={1.8}
                  />
                  {/* Decorative seating tables */}
                  {[0, 1, 2].map((col) =>
                    [0, 1].map((row) => (
                      <Circle
                        key={`${col}-${row}`}
                        cx={x + 28 + col * 36}
                        cy={y + 52 + row * 36}
                        r={8}
                        fill="#F4DEC0"
                        stroke="#D9B06C"
                        strokeWidth={1}
                      />
                    ))
                  )}
                  <SvgText
                    x={x + w / 2}
                    y={y + 22}
                    fontSize={9.5}
                    fontWeight="800"
                    fill="#8A5E14"
                    textAnchor="middle"
                    letterSpacing={0.8}
                  >
                    {area.label}
                  </SvgText>
                </G>
              );
            }
            if (area.kind === 'cinema_halls') {
              return (
                <G key={area.id}>
                  <Rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={rx}
                    fill="#262A34"
                    stroke="#14171F"
                    strokeWidth={2}
                  />
                  <SvgText
                    x={x + w / 2}
                    y={y + h / 2 - 6}
                    fontSize={10}
                    fontWeight="800"
                    fill="#F5F7FA"
                    textAnchor="middle"
                    letterSpacing={0.8}
                  >
                    SALAS CINEX
                  </SvgText>
                  <SvgText
                    x={x + w / 2}
                    y={y + h / 2 + 10}
                    fontSize={9}
                    fontWeight="600"
                    fill="#9AA4B8"
                    textAnchor="middle"
                  >
                    Sala 1 · Sala 2 · Sala 3
                  </SvgText>
                </G>
              );
            }
            if (area.kind === 'terrace') {
              return (
                <G key={area.id}>
                  <Rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={rx}
                    fill="#EBF2E8"
                    stroke="#A3BDA0"
                    strokeWidth={1.5}
                  />
                  <SvgText
                    x={x + w / 2}
                    y={y + h / 2}
                    fontSize={9}
                    fontWeight="700"
                    fill="#466343"
                    textAnchor="middle"
                  >
                    MIRADOR SUR
                  </SvgText>
                </G>
              );
            }
            // Annexes (Torre Hotel GH / Pádel)
            return (
              <G key={area.id}>
                <Rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={rx}
                  fill="#EFECE6"
                  stroke="#9C958B"
                  strokeWidth={2}
                  strokeDasharray="6,4"
                />
                <SvgText
                  x={x + w / 2}
                  y={y + 22}
                  fontSize={9}
                  fontWeight="800"
                  fill="#5C564E"
                  textAnchor="middle"
                >
                  {area.label}
                </SvgText>
              </G>
            );
          })}

          {/* ================= STORES ================= */}
          {floorStores.map((store) => {
            const cat = CATEGORY_COLORS[store.category];
            const isSelected = store.id === selectedStoreId;
            const isDestination = route?.destinationStore.id === store.id;
            const status = isStoreOpen(store);
            const { x, y, w, h } = store.rect;
            const cx = x + w / 2;
            const cy = y + h / 2;

            return (
              <G
                key={store.id}
                onPress={() => onSelectStore(store)}
              >
                {/* Selection glow */}
                {(isSelected || isDestination) && (
                  <Rect
                    x={x - 4}
                    y={y - 4}
                    width={w + 8}
                    height={h + 8}
                    rx={12}
                    fill="none"
                    stroke={isDestination ? '#276EF1' : '#111111'}
                    strokeWidth={3.5}
                  />
                )}

                {/* Store block */}
                <Rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={9}
                  fill={isDestination ? '#E8F0FE' : cat.fill}
                  stroke={isDestination ? '#276EF1' : isSelected ? '#111111' : cat.stroke}
                  strokeWidth={isSelected || isDestination ? 2.6 : 1.6}
                />

                {/* Category color strip on top edge */}
                <Rect
                  x={x + 1}
                  y={y + 1}
                  width={w - 2}
                  height={6}
                  rx={3}
                  fill={isDestination ? '#276EF1' : cat.badge}
                />

                {/* Store Name */}
                <SvgText
                  x={cx}
                  y={cy - 2}
                  fontSize={12.5}
                  fontWeight="800"
                  fill="#181818"
                  textAnchor="middle"
                >
                  {store.shortName}
                </SvgText>

                {/* Store Subtitle / Local */}
                <SvgText
                  x={cx}
                  y={cy + 14}
                  fontSize={9.5}
                  fontWeight="600"
                  fill="#5A554E"
                  textAnchor="middle"
                >
                  {store.subtitle.length > 18
                    ? store.subtitle.slice(0, 17) + '…'
                    : store.subtitle}
                </SvgText>

                {/* Open/Closed status dot */}
                <Circle
                  cx={x + 13}
                  cy={y + 18}
                  r={4.2}
                  fill={status.open ? '#1FA855' : '#A0A0A0'}
                  stroke="#FFFFFF"
                  strokeWidth={1.2}
                />

                {/* Active Offer Star Badge */}
                {store.offer && (
                  <G>
                    <Circle
                      cx={x + w - 13}
                      cy={y + 18}
                      r={7}
                      fill="#E5532D"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                    <SvgText
                      x={x + w - 13}
                      y={y + 21.5}
                      fontSize={9}
                      fontWeight="900"
                      fill="#FFFFFF"
                      textAnchor="middle"
                    >
                      %
                    </SvgText>
                  </G>
                )}
              </G>
            );
          })}

          {/* ================= LANDMARKS ================= */}
          {floorLandmarks.map((lm) => {
            if (lm.kind === 'entrance') {
              return (
                <G
                  key={lm.id}
                  onPress={() => {
                    if (lm.nodeId && onSelectOriginLandmark) {
                      onSelectOriginLandmark(lm.nodeId, lm.floor);
                    }
                  }}
                >
                  <Rect
                    x={lm.x - 42}
                    y={lm.y - 14}
                    width={84}
                    height={28}
                    rx={14}
                    fill="#141414"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                  <SvgText
                    x={lm.x}
                    y={lm.y + 4}
                    fontSize={9.5}
                    fontWeight="800"
                    fill="#FFFFFF"
                    textAnchor="middle"
                  >
                    {lm.shortLabel}
                  </SvgText>
                </G>
              );
            }

            if (lm.kind === 'escalator' || lm.kind === 'elevator') {
              const isRouteTransition =
                route?.hasFloorChange &&
                route.transitionNode &&
                Math.hypot(route.transitionNode.x - lm.x, route.transitionNode.y - lm.y) < 10;

              return (
                <G key={lm.id}>
                  <Circle
                    cx={lm.x}
                    cy={lm.y}
                    r={isRouteTransition ? 19 : 15}
                    fill={isRouteTransition ? '#276EF1' : '#2E3440'}
                    stroke="#FFFFFF"
                    strokeWidth={2.2}
                  />
                  <SvgText
                    x={lm.x}
                    y={lm.y + 4}
                    fontSize={10}
                    fontWeight="900"
                    fill="#FFFFFF"
                    textAnchor="middle"
                  >
                    {lm.kind === 'escalator' ? '⇅' : 'E'}
                  </SvgText>
                  <SvgText
                    x={lm.x}
                    y={lm.y + 28}
                    fontSize={8.5}
                    fontWeight="700"
                    fill={isRouteTransition ? '#1B55C4' : '#3B4252'}
                    textAnchor="middle"
                  >
                    {lm.shortLabel}
                  </SvgText>
                </G>
              );
            }

            // Restrooms & Info
            return (
              <G key={lm.id}>
                <Circle
                  cx={lm.x}
                  cy={lm.y}
                  r={12}
                  fill={lm.kind === 'info' ? '#1E88E5' : '#6C757D'}
                  stroke="#FFFFFF"
                  strokeWidth={1.8}
                />
                <SvgText
                  x={lm.x}
                  y={lm.y + 3.5}
                  fontSize={9}
                  fontWeight="800"
                  fill="#FFFFFF"
                  textAnchor="middle"
                >
                  {lm.shortLabel}
                </SvgText>
              </G>
            );
          })}

          {/* ================= UBER-STYLE ROUTE POLYLINE ================= */}
          {routeSegments.map((seg, idx) => {
            if (seg.length < 2) return null;
            const pts = seg.map((n) => `${n.x},${n.y}`).join(' ');
            return (
              <G key={`route-seg-${idx}`}>
                {/* Dark casing */}
                <Polyline
                  points={pts}
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth={11}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Uber navigation blue core */}
                <Polyline
                  points={pts}
                  fill="none"
                  stroke="#276EF1"
                  strokeWidth={6.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Crisp white directional dashes */}
                <Polyline
                  points={pts}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  strokeDasharray="6,14"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.9}
                />
              </G>
            );
          })}

          {/* Route Destination Pin (if on active floor) */}
          {route && route.destinationStore.floor === activeFloor && (() => {
            const destNode = route.nodes[route.nodes.length - 1];
            return (
              <G>
                {/* Pin stem */}
                <Line
                  x1={destNode.x}
                  y1={destNode.y}
                  x2={destNode.x}
                  y2={destNode.y - 26}
                  stroke="#111111"
                  strokeWidth={3.5}
                />
                {/* Uber-style black square destination marker */}
                <Rect
                  x={destNode.x - 10}
                  y={destNode.y - 38}
                  width={20}
                  height={20}
                  rx={4}
                  fill="#111111"
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                />
                <Rect
                  x={destNode.x - 3}
                  y={destNode.y - 31}
                  width={6}
                  height={6}
                  fill="#FFFFFF"
                />
                {/* Floating callout pill */}
                <Rect
                  x={destNode.x - 62}
                  y={destNode.y - 64}
                  width={124}
                  height={22}
                  rx={11}
                  fill="#111111"
                />
                <SvgText
                  x={destNode.x}
                  y={destNode.y - 49}
                  fontSize={10}
                  fontWeight="800"
                  fill="#FFFFFF"
                  textAnchor="middle"
                >
                  {route.destinationStore.shortName} · {route.estimatedMinutes} min
                </SvgText>
              </G>
            );
          })()}

          {/* ================= USER LIVE LOCATION PUCK ================= */}
          {activePuck.floor === activeFloor && (
            <G>
              {/* Pulsing blue halo */}
              <Circle
                cx={activePuck.x}
                cy={activePuck.y}
                r={pulseRadius}
                fill="#276EF1"
                opacity={pulseOpacity}
              />
              {/* Heading cone when simulating movement */}
              {simPosition && (
                <Polygon
                  points={`${activePuck.x},${activePuck.y - 26} ${activePuck.x - 11},${activePuck.y - 4} ${activePuck.x + 11},${activePuck.y - 4}`}
                  fill="#276EF1"
                  opacity={0.45}
                  transform={`rotate(${activePuck.headingDeg}, ${activePuck.x}, ${activePuck.y})`}
                />
              )}
              {/* Core Uber blue dot */}
              <Circle
                cx={activePuck.x}
                cy={activePuck.y}
                r={10}
                fill="#276EF1"
                stroke="#FFFFFF"
                strokeWidth={3.5}
              />
            </G>
          )}
        </G>
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E6E4DF',
  },
  svg: {
    flex: 1,
  },
});
