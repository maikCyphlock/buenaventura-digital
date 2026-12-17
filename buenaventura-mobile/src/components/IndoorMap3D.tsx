import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { GLView, ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';
import {
  ARCHITECTURAL_AREAS,
  CATEGORY_COLORS,
  FloorNumber,
  isStoreOpen,
  MALL_STORES,
  MAP_LANDMARKS,
  MallStore,
} from '../data/mallData';
import { ComputedRoute, SimulatedPosition } from '../utils/pathfinding';

export interface IndoorMap3DProps {
  activeFloor: FloorNumber;
  showAllFloors: boolean;
  exploded: boolean;
  selectedStoreId: string | null;
  route: ComputedRoute | null;
  userPosition: { x: number; y: number; floor: FloorNumber; headingDeg?: number };
  simPosition: SimulatedPosition | null;
  isSimulating: boolean;
  followUserLive?: boolean;
  zoomCommand?: { type: 'in' | 'out' | 'recenter' | 'focus'; x?: number; y?: number; seq: number };
  onSelectStore: (store: MallStore) => void;
}

const SCALE = 25;
const toWorldX = (x: number) => (x - 360) / SCALE;
const toWorldZ = (y: number) => (y - 560) / SCALE;

const FLOOR_HEIGHT_NORMAL = 4.6;
const FLOOR_HEIGHT_EXPLODED = 8.4;

interface ProjectedLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  visible: boolean;
  isDest: boolean;
  isSelected: boolean;
  hasOffer: boolean;
  open: boolean;
  store: MallStore;
}

export const IndoorMap3D: React.FC<IndoorMap3DProps> = ({
  activeFloor,
  showAllFloors,
  exploded,
  selectedStoreId,
  route,
  userPosition,
  simPosition,
  isSimulating,
  followUserLive = false,
  zoomCommand,
  onSelectStore,
}) => {
  const { width: screenW, height: screenH } = useWindowDimensions();

  // Keep latest props in a ref so the 60fps render loop reads them without re-creating the GL context
  const stateRef = useRef({
    activeFloor,
    showAllFloors,
    exploded,
    selectedStoreId,
    route,
    userPosition,
    simPosition,
    isSimulating,
    followUserLive,
    screenW,
    screenH,
  });
  stateRef.current = {
    activeFloor,
    showAllFloors,
    exploded,
    selectedStoreId,
    route,
    userPosition,
    simPosition,
    isSimulating,
    followUserLive,
    screenW,
    screenH,
  };

  // Spherical orbit camera state
  const cameraOrbitRef = useRef({
    azimuth: -0.58,      // radians around Y
    polar: 0.88,         // radians from top (+Y)
    radius: 34,          // distance from target
    targetX: 1.5,
    targetY: 1.5,
    targetZ: -1.0,
    desiredAzimuth: -0.58,
    desiredPolar: 0.88,
    desiredRadius: 34,
    desiredTargetX: 1.5,
    desiredTargetY: 1.5,
    desiredTargetZ: -1.0,
  });

  // Projected 2D screen labels for 3D stores (works identically on Web, iOS, and Android)
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);

  // Web canvas ref (used on Platform.OS === 'web' for crisp native WebGL)
  const webContainerRef = useRef<any>(null); // RN 0.88 View ref type is ReactNativeElement; web needs the DOM node
  const rafRef = useRef<number | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // Scene dynamic handles
  const sceneObjectsRef = useRef<{
    floor1Group?: THREE.Group;
    floor2Group?: THREE.Group;
    routeGroup?: THREE.Group;
    routeCurve?: THREE.CatmullRomCurve3 | null;
    routeBeads: { mesh: THREE.Mesh; offset: number }[];
    userPuckGroup?: THREE.Group;
    userPulseRing?: THREE.Mesh;
    destPinGroup?: THREE.Group;
    storeMeshes: Map<string, { mesh: THREE.Mesh; trim: THREE.Mesh; store: MallStore; baseColor: number }>;
    offerBeacons: { mesh: THREE.Mesh; baseY: number; phase: number }[];
    lastRouteKey: string;
    lastExploded: boolean;
  }>({
    routeBeads: [],
    storeMeshes: new Map(),
    offerBeacons: [],
    lastRouteKey: '',
    lastExploded: false,
  });

  // Respond to zoom / focus / recenter commands from HUD buttons
  useEffect(() => {
    if (!zoomCommand) return;
    const orb = cameraOrbitRef.current;
    const f2Y = exploded ? FLOOR_HEIGHT_EXPLODED : FLOOR_HEIGHT_NORMAL;
    if (zoomCommand.type === 'in') {
      orb.desiredRadius = Math.max(12, orb.desiredRadius * 0.78);
    } else if (zoomCommand.type === 'out') {
      orb.desiredRadius = Math.min(60, orb.desiredRadius * 1.28);
    } else if (zoomCommand.type === 'recenter') {
      const p = simPosition ?? userPosition;
      orb.desiredTargetX = toWorldX(p.x);
      orb.desiredTargetZ = toWorldZ(p.y);
      orb.desiredTargetY = p.floor === 2 ? f2Y : 0.8;
      orb.desiredRadius = 24;
      orb.desiredPolar = 0.85;
    } else if (
      zoomCommand.type === 'focus' &&
      zoomCommand.x !== undefined &&
      zoomCommand.y !== undefined
    ) {
      orb.desiredTargetX = toWorldX(zoomCommand.x);
      orb.desiredTargetZ = toWorldZ(zoomCommand.y);
      orb.desiredTargetY = activeFloor === 2 ? f2Y + 0.6 : 0.8;
      orb.desiredRadius = 21;
      orb.desiredPolar = 0.86;
    }
  }, [zoomCommand]);

  // Pan & Pinch gesture responder for 3D orbit + zoom
  const gestureRef = useRef({
    lastDx: 0,
    lastDy: 0,
    isPinching: false,
    startPinchDist: 1,
    startRadius: 34,
  });

  const getPinchDist = (evt: GestureResponderEvent) => {
    const t = evt.nativeEvent.touches;
    if (!t || t.length < 2) return 0;
    return Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, gs) =>
          Math.abs(gs.dx) > 4 || Math.abs(gs.dy) > 4,
        onPanResponderGrant: (evt) => {
          gestureRef.current.lastDx = 0;
          gestureRef.current.lastDy = 0;
          if (evt.nativeEvent.touches && evt.nativeEvent.touches.length >= 2) {
            gestureRef.current.isPinching = true;
            gestureRef.current.startPinchDist = getPinchDist(evt) || 1;
            gestureRef.current.startRadius = cameraOrbitRef.current.desiredRadius;
          } else {
            gestureRef.current.isPinching = false;
          }
        },
        onPanResponderMove: (evt, gs) => {
          const orb = cameraOrbitRef.current;
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const dist = getPinchDist(evt);
            if (!gestureRef.current.isPinching) {
              gestureRef.current.isPinching = true;
              gestureRef.current.startPinchDist = dist || 1;
              gestureRef.current.startRadius = orb.desiredRadius;
              return;
            }
            const ratio = gestureRef.current.startPinchDist / Math.max(1, dist);
            orb.desiredRadius = Math.max(
              11,
              Math.min(62, gestureRef.current.startRadius * ratio)
            );
            return;
          }

          if (!gestureRef.current.isPinching) {
            const ddx = gs.dx - gestureRef.current.lastDx;
            const ddy = gs.dy - gestureRef.current.lastDy;
            gestureRef.current.lastDx = gs.dx;
            gestureRef.current.lastDy = gs.dy;

            orb.desiredAzimuth -= ddx * 0.0085;
            orb.desiredPolar = Math.max(
              0.28,
              Math.min(1.32, orb.desiredPolar - ddy * 0.0065)
            );
          }
        },
        onPanResponderRelease: () => {
          gestureRef.current.isPinching = false;
        },
      }),
    []
  );

  // Build the entire 3D C.C. Buenaventura interior scene
  const initThreeScene = (
    renderer: THREE.WebGLRenderer,
    width: number,
    height: number,
    endFrame?: () => void
  ) => {
    // Uber-style light map palette: neutral greys, white walkways, black route
    const BG = 0xeceef1;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.Fog(BG, 50, 105);

    const camera = new THREE.PerspectiveCamera(40, width / Math.max(1, height), 0.2, 200);
    cameraRef.current = camera;

    // Soft, flat lighting: strong hemisphere + one key light gives clean shaded sides
    scene.add(new THREE.HemisphereLight(0xffffff, 0xc3c8d0, 2.6));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight.position.set(18, 40, 26);
    scene.add(dirLight);

    const lambert = (color: number, extra: THREE.MeshLambertMaterialParameters = {}) =>
      new THREE.MeshLambertMaterial({ color, ...extra });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xb9bec6 });
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x1b2230,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
    });
    // Box with crisp outline edges (the "architectural model" look)
    const addBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      edges = true
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      if (edges) {
        const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
        line.position.copy(mesh.position);
        parent.add(line);
      }
      return mesh;
    };
    // Fake contact shadow: cheap soft footprint instead of real shadow maps
    const addShadow = (parent: THREE.Object3D, w: number, d: number, x: number, z: number, y = 0.03) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.5, d + 0.5), shadowMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(x + 0.18, y, z + 0.18);
      parent.add(s);
    };

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), lambert(0xe6e8eb));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.3;
    scene.add(ground);

    // Av. Trino Meleán (North road) – white road with grey curb like Uber's base map
    addBox(scene, 80, 0.04, 3.4, 0, -0.27, -23.5, lambert(0xffffff), false);
    addBox(scene, 80, 0.03, 0.12, 0, -0.25, -23.5, lambert(0xd5d9df), false);

    // Floor 1 Group (Nivel Agrícola) & Floor 2 Group (Nivel Granero)
    const floor1Group = new THREE.Group();
    const floor2Group = new THREE.Group();
    floor2Group.position.y = FLOOR_HEIGHT_NORMAL;
    scene.add(floor1Group);
    scene.add(floor2Group);

    const buildFloorSlab = (parent: THREE.Group, colorHex: number, opacity: number) => {
      addShadow(parent, 19.2, 39.8, 2.4, -0.2, -0.36);
      addBox(
        parent,
        19.2,
        0.3,
        39.8,
        2.4,
        -0.15,
        -0.2,
        lambert(colorHex, { transparent: opacity < 1, opacity, depthWrite: opacity === 1 })
      );
    };
    buildFloorSlab(floor1Group, 0xdfe2e6, 1.0);
    buildFloorSlab(floor2Group, 0xe3e6ea, 0.55);

    // Architectural areas (corridors, atrium, food court, cinema halls, annexes)
    ARCHITECTURAL_AREAS.forEach((area) => {
      const parent = area.floor === 1 ? floor1Group : floor2Group;
      const w = area.rect.w / SCALE;
      const d = area.rect.h / SCALE;
      const cx = toWorldX(area.rect.x + area.rect.w / 2);
      const cz = toWorldZ(area.rect.y + area.rect.h / 2);

      if (area.kind === 'corridor') {
        addBox(parent, w, 0.04, d, cx, 0.02, cz, lambert(0xffffff), false);
      } else if (area.kind === 'atrium') {
        addBox(parent, w, 0.05, d, cx, 0.03, cz, lambert(0xf7f8fa), false);
        const fountain = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.1, 0.12, 40),
          lambert(0xcfe0f2)
        );
        fountain.position.set(cx, 0.1, cz);
        parent.add(fountain);
      } else if (area.kind === 'void') {
        addBox(parent, w, 0.05, d, cx, 0.03, cz, lambert(0xc9d3de, { transparent: true, opacity: 0.5 }));
      } else if (area.kind === 'foodcourt') {
        addBox(parent, w, 0.05, d, cx, 0.03, cz, lambert(0xfbf6ec), false);
      } else if (area.kind === 'cinema_halls') {
        addShadow(parent, w, d, cx, cz);
        addBox(parent, w, 2.2, d, cx, 1.1, cz, lambert(0xd3d7dd));
      } else if (area.kind === 'annex') {
        addBox(parent, w, 0.2, d, cx, -0.05, cz, lambert(0xe9ebee));
      }
    });

    // Escalators & elevator connecting Floor 1 -> Floor 2 (neutral, no neon)
    const escMat = lambert(0xa3aab4);
    [
      { x: 403, y: 234 },
      { x: 403, y: 538 },
    ].forEach(({ x, y }) => {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 4.4), escMat);
      ramp.position.set(toWorldX(x), FLOOR_HEIGHT_NORMAL / 2, toWorldZ(y));
      ramp.rotation.x = -0.68;
      floor1Group.add(ramp);
    });
    addBox(
      floor1Group,
      1.0,
      FLOOR_HEIGHT_NORMAL,
      1.0,
      toWorldX(403),
      FLOOR_HEIGHT_NORMAL / 2,
      toWorldZ(660),
      lambert(0xbfd2e6, { transparent: true, opacity: 0.45, depthWrite: false })
    );

    // Entrances: small black markers on West facade
    MAP_LANDMARKS.filter((l) => l.kind === 'entrance').forEach((lm) => {
      addBox(floor1Group, 0.25, 0.08, 1.6, toWorldX(lm.x) - 0.9, 0.04, toWorldZ(lm.y), lambert(0x9aa1ab), false);
    });

    // 3D Store Blocks: monochrome volumes + thin category roof strip
    const STORE_OPEN = 0xf7f8fa;
    const STORE_CLOSED = 0xd9dce1;
    const storeMeshes = new Map<
      string,
      { mesh: THREE.Mesh; trim: THREE.Mesh; store: MallStore; baseColor: number }
    >();
    const offerBeacons: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];

    MALL_STORES.forEach((store) => {
      const parent = store.floor === 1 ? floor1Group : floor2Group;
      const cat = CATEGORY_COLORS[store.category];
      const inset = 0.12; // gap between neighbouring stores so volumes read separately
      const w = Math.max(0.3, store.rect.w / SCALE - inset);
      const d = Math.max(0.3, store.rect.h / SCALE - inset);
      const h = store.isAnnex ? 1.6 : 1.25;
      const cx = toWorldX(store.rect.x + store.rect.w / 2);
      const cz = toWorldZ(store.rect.y + store.rect.h / 2);
      const badgeHex = parseInt(cat.badge.replace('#', ''), 16);
      const baseColor = isStoreOpen(store).open ? STORE_OPEN : STORE_CLOSED;

      addShadow(parent, w, d, cx, cz);
      const mesh = addBox(parent, w, h, d, cx, h / 2 + 0.04, cz, lambert(baseColor));
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.86, 0.035, d * 0.86),
        // Muted tint: category reads as a hint, not a toy-coloured block
        lambert(new THREE.Color(badgeHex).lerp(new THREE.Color(0xffffff), 0.55).getHex())
      );
      trim.position.set(cx, h + 0.06, cz);
      parent.add(trim);

      storeMeshes.set(store.id, { mesh, trim, store, baseColor });
    });

    // Dynamic Route Group
    const routeGroup = new THREE.Group();
    scene.add(routeGroup);

    // User puck: flat blue dot, white ring, soft halo, heading wedge (Uber/Maps style)
    const userPuckGroup = new THREE.Group();
    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 40),
      new THREE.MeshBasicMaterial({ color: 0x276ef1, transparent: true, opacity: 0.14, depthWrite: false })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.38;
    userPuckGroup.add(halo);
    const puckBorder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.12, 40),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    userPuckGroup.add(puckBorder);
    const puckCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.16, 40),
      new THREE.MeshBasicMaterial({ color: 0x276ef1 })
    );
    userPuckGroup.add(puckCore);
    const headingArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.6, 3),
      new THREE.MeshBasicMaterial({ color: 0x276ef1 })
    );
    headingArrow.rotation.x = -Math.PI / 2;
    headingArrow.position.set(0, 0.02, -0.95);
    userPuckGroup.add(headingArrow);

    const userPulseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.78, 40),
      new THREE.MeshBasicMaterial({
        color: 0x276ef1,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    userPulseRing.rotation.x = -Math.PI / 2;
    userPulseRing.position.y = -0.36;
    userPuckGroup.add(userPulseRing);
    scene.add(userPuckGroup);

    // Destination pin: Uber's black square on a thin stem, white center
    const destPinGroup = new THREE.Group();
    const pinStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    );
    pinStem.position.y = 0.8;
    destPinGroup.add(pinStem);
    const pinHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.8, 0.8),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    );
    pinHead.position.y = 1.9;
    destPinGroup.add(pinHead);
    const pinDot = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.3, 0.84),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    pinDot.position.y = 1.9;
    destPinGroup.add(pinDot);
    const pinBase = new THREE.Mesh(
      new THREE.CircleGeometry(0.35, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false })
    );
    pinBase.rotation.x = -Math.PI / 2;
    pinBase.position.y = 0.02;
    destPinGroup.add(pinBase);
    destPinGroup.visible = false;
    scene.add(destPinGroup);

    // Route, puck and pin always draw over the building (never hidden by the upper floor)
    const overlay = (o: THREE.Object3D) =>
      o.traverse((c) => {
        c.renderOrder = 10;
        const m = (c as THREE.Mesh).material as THREE.Material | undefined;
        if (m) m.depthTest = false;
      });
    overlay(userPuckGroup);
    overlay(destPinGroup);

    sceneObjectsRef.current = {
      floor1Group,
      floor2Group,
      routeGroup,
      routeCurve: null,
      routeBeads: [],
      userPuckGroup,
      userPulseRing,
      destPinGroup,
      storeMeshes,
      offerBeacons,
      lastRouteKey: '',
      lastExploded: false,
    };

    const rebuild3DRoute = (routeData: ComputedRoute | null, f2Y: number) => {
      const objs = sceneObjectsRef.current;
      if (!objs.routeGroup) return;
      while (objs.routeGroup.children.length > 0) {
        const ch = objs.routeGroup.children.pop() as THREE.Mesh;
        if (ch.geometry) ch.geometry.dispose();
        if (ch.material && !Array.isArray(ch.material)) ch.material.dispose();
      }
      objs.routeBeads = [];
      objs.routeCurve = null;

      if (!routeData || routeData.nodes.length < 2) {
        if (objs.destPinGroup) objs.destPinGroup.visible = false;
        return;
      }

      const pts = routeData.nodes.map(
        (n) => new THREE.Vector3(toWorldX(n.x), (n.floor === 2 ? f2Y : 0) + 0.2, toWorldZ(n.y))
      );
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.12);
      objs.routeCurve = curve;

      // Uber route: solid black line with a soft grey casing underneath
      const segs = Math.max(48, routeData.nodes.length * 12);
      objs.routeGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(curve, segs, 0.3, 8, false),
          new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12, depthWrite: false })
        )
      );
      objs.routeGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(curve, segs, 0.17, 8, false),
          new THREE.MeshBasicMaterial({ color: 0x000000 })
        )
      );

      // Subtle white dashes flowing along the route
      const beadGeo = new THREE.SphereGeometry(0.1, 8, 8);
      for (let i = 0; i < 6; i++) {
        const bead = new THREE.Mesh(
          beadGeo,
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        objs.routeGroup.add(bead);
        objs.routeBeads.push({ mesh: bead, offset: i / 6 });
      }

      objs.routeGroup.traverse((c) => {
        c.renderOrder = 9;
        const m = (c as THREE.Mesh).material as THREE.Material | undefined;
        if (m) m.depthTest = false;
      });

      // Position 3D destination pin
      if (objs.destPinGroup) {
        const dest = routeData.destinationStore;
        const dx = toWorldX(dest.rect.x + dest.rect.w / 2);
        const dz = toWorldZ(dest.rect.y + dest.rect.h / 2);
        objs.destPinGroup.position.set(dx, (dest.floor === 2 ? f2Y : 0) + 1.3, dz);
        objs.destPinGroup.visible = true;
      }
    };

    let frameCount = 0;
    const tmpVec = new THREE.Vector3();
    let lastLabelSig = '';

    const animate = () => {
      rafRef.current = requestAnimationFrame(animate);
      frameCount++;
      const t = frameCount * 0.025;
      const s = stateRef.current;
      const objs = sceneObjectsRef.current;
      const orb = cameraOrbitRef.current;

      const targetF2Y = s.exploded ? FLOOR_HEIGHT_EXPLODED : FLOOR_HEIGHT_NORMAL;
      if (objs.floor2Group) {
        objs.floor2Group.position.y += (targetF2Y - objs.floor2Group.position.y) * 0.12;
        objs.floor2Group.visible = s.showAllFloors || s.activeFloor === 2;
      }
      if (objs.floor1Group) {
        objs.floor1Group.visible = s.showAllFloors || s.activeFloor === 1;
      }

      // Rebuild 3D route tube if route or exploded state changed
      const routeKey = s.route
        ? `${s.route.originNode.id}->${s.route.destinationStore.id}`
        : '';
      if (routeKey !== objs.lastRouteKey || s.exploded !== objs.lastExploded) {
        objs.lastRouteKey = routeKey;
        objs.lastExploded = s.exploded;
        rebuild3DRoute(s.route, targetF2Y);
      }

      // Highlight selected / destination stores
      objs.storeMeshes.forEach((entry, id) => {
        const isDest = s.route?.destinationStore.id === id;
        const isSel = s.selectedStoreId === id;
        const mat = entry.mesh.material as THREE.MeshLambertMaterial;
        mat.color.setHex(isDest ? 0x1f2329 : isSel ? 0x4b5563 : entry.baseColor);
      });

      // Animate offer beacons
      objs.offerBeacons.forEach((b) => {
        b.mesh.rotation.y = t * 1.4 + b.phase;
        b.mesh.position.y = b.baseY + Math.sin(t * 2.2 + b.phase) * 0.18;
      });

      // Animate route light beads
      if (objs.routeCurve) {
        objs.routeBeads.forEach((b) => {
          const u = (b.offset + t * 0.14) % 1;
          objs.routeCurve!.getPointAt(u, b.mesh.position);
        });
      }

      // Bobbing 3D destination pin
      if (objs.destPinGroup && objs.destPinGroup.visible) {
        objs.destPinGroup.children[1].position.y = 1.9 + Math.sin(t * 2) * 0.08;
        objs.destPinGroup.children[2].position.y = objs.destPinGroup.children[1].position.y;
      }

      // Update 3D Uber User Puck position (smoothly interpolated) & Uber Chase-Cam
      const puckPos = s.simPosition ?? s.userPosition;
      if (objs.userPuckGroup) {
        const px = toWorldX(puckPos.x);
        const pz = toWorldZ(puckPos.y);
        const py = (puckPos.floor === 2 ? (objs.floor2Group?.position.y ?? targetF2Y) : 0) + 0.45;
        if (objs.userPuckGroup.position.lengthSq() < 0.0001) {
          objs.userPuckGroup.position.set(px, py, pz);
        } else {
          objs.userPuckGroup.position.x += (px - objs.userPuckGroup.position.x) * 0.22;
          objs.userPuckGroup.position.y += (py - objs.userPuckGroup.position.y) * 0.22;
          objs.userPuckGroup.position.z += (pz - objs.userPuckGroup.position.z) * 0.22;
        }
        const headingDeg = s.simPosition
          ? s.simPosition.headingDeg
          : s.userPosition.headingDeg ?? 0;
        const targetRotY = (-headingDeg * Math.PI) / 180;
        objs.userPuckGroup.rotation.y += (targetRotY - objs.userPuckGroup.rotation.y) * 0.2;

        // Smooth Uber-style 3D chase-cam following the user while walking live or simulating!
        if (s.isSimulating || s.followUserLive) {
          orb.desiredTargetX = objs.userPuckGroup.position.x;
          orb.desiredTargetZ = objs.userPuckGroup.position.z;
          orb.desiredTargetY = objs.userPuckGroup.position.y + 0.4;
          orb.desiredRadius = 15;
          orb.desiredPolar = 1.02;
        }
      }

      // Pulse ring around user puck
      if (objs.userPulseRing) {
        const pScale = 1 + ((t * 0.6) % 1) * 2.2;
        objs.userPulseRing.scale.set(pScale, pScale, 1);
        const ringMat = objs.userPulseRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = 0.45 * (1 - ((t * 0.6) % 1));
      }

      // Smoothly damp orbit camera
      orb.azimuth += (orb.desiredAzimuth - orb.azimuth) * 0.12;
      orb.polar += (orb.desiredPolar - orb.polar) * 0.12;
      orb.radius += (orb.desiredRadius - orb.radius) * 0.12;
      orb.targetX += (orb.desiredTargetX - orb.targetX) * 0.12;
      orb.targetY += (orb.desiredTargetY - orb.targetY) * 0.12;
      orb.targetZ += (orb.desiredTargetZ - orb.targetZ) * 0.12;

      camera.position.x = orb.targetX + orb.radius * Math.sin(orb.polar) * Math.sin(orb.azimuth);
      camera.position.y = orb.targetY + orb.radius * Math.cos(orb.polar);
      camera.position.z = orb.targetZ + orb.radius * Math.sin(orb.polar) * Math.cos(orb.azimuth);
      camera.lookAt(orb.targetX, orb.targetY, orb.targetZ);

      renderer.render(scene, camera);
      if (endFrame) endFrame();

      // Project 3D store labels only every 15 frames AND skip setState if camera barely moved
      if (frameCount % 15 === 0) {
        const labelSig = `${orb.azimuth.toFixed(2)}|${orb.polar.toFixed(2)}|${orb.radius.toFixed(1)}|${orb.targetX.toFixed(1)}|${orb.targetZ.toFixed(1)}|${s.activeFloor}|${s.showAllFloors}|${s.exploded}|${s.selectedStoreId}|${routeKey}`;
        if (labelSig !== lastLabelSig) {
          lastLabelSig = labelSig;
          const nextLabels: ProjectedLabel[] = [];
          const f2CurrY = objs.floor2Group?.position.y ?? targetF2Y;
          MALL_STORES.forEach((store) => {
            const floorVisible = s.showAllFloors || s.activeFloor === store.floor;
            if (!floorVisible) return;
            const wx = toWorldX(store.rect.x + store.rect.w / 2);
            const wz = toWorldZ(store.rect.y + store.rect.h / 2);
            const wy = (store.floor === 2 ? f2CurrY : 0) + 2.35;

            tmpVec.set(wx, wy, wz).project(camera);
            const inFront = tmpVec.z < 1 && tmpVec.z > -1;
            const sx = (tmpVec.x * 0.5 + 0.5) * s.screenW;
            const sy = (-tmpVec.y * 0.5 + 0.5) * s.screenH;
            const onScreen = sx > -40 && sx < s.screenW + 40 && sy > 70 && sy < s.screenH - 120;

            nextLabels.push({
              id: store.id,
              text: store.shortName,
              x: Math.round(sx),
              y: Math.round(sy),
              visible: inFront && onScreen,
              isDest: s.route?.destinationStore.id === store.id,
              isSelected: s.selectedStoreId === store.id,
              hasOffer: Boolean(store.offer),
              open: isStoreOpen(store).open,
              store,
            });
          });
          // Declutter: keep highest-priority labels, drop ones that overlap (n is small, O(n^2) is fine)
          const prio = (l: ProjectedLabel) => (l.isDest ? 0 : l.isSelected ? 1 : l.hasOffer ? 2 : 3);
          const placed: ProjectedLabel[] = [];
          nextLabels
            .filter((l) => l.visible)
            .sort((a, b) => prio(a) - prio(b))
            .forEach((l) => {
              const halfW = 8 + l.text.length * 3.4;
              const clash = placed.some(
                (p) => Math.abs(p.x - l.x) < halfW + 8 + p.text.length * 3.4 && Math.abs(p.y - l.y) < 26
              );
              if (!clash || prio(l) < 2) placed.push(l);
            });
          setLabels(placed);
        }
      }
    };

    animate();
  };

  // Web: Mount native WebGLRenderer into the container for ultra-crisp 3D rendering
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const container = webContainerRef.current as unknown as HTMLElement | null;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(screenW, screenH);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    initThreeScene(renderer, screenW, screenH);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  // Keep Web renderer sized on viewport resize
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (rendererRef.current && cameraRef.current) {
      rendererRef.current.setSize(screenW, screenH);
      cameraRef.current.aspect = screenW / Math.max(1, screenH);
      cameraRef.current.updateProjectionMatrix();
    }
  }, [screenW, screenH]);

  // Native (Expo Go iOS & Android): Mount Three.js on Expo GLView
  const handleNativeContextCreate = (gl: ExpoWebGLRenderingContext) => {
    const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
    // Prevent unsupported EXGL pixelStorei warnings on Android/iOS
    const origPixelStorei = gl.pixelStorei.bind(gl);
    gl.pixelStorei = ((pname: number, param: number | boolean) => {
      if (pname === gl.UNPACK_ALIGNMENT) {
        origPixelStorei(pname, param);
      }
    }) as typeof gl.pixelStorei;

    const renderer = new THREE.WebGLRenderer({
      canvas: {
        width: w,
        height: h,
        style: {},
        addEventListener: () => {},
        removeEventListener: () => {},
        clientHeight: h,
        clientWidth: w,
      } as unknown as HTMLCanvasElement,
      context: gl as unknown as WebGLRenderingContext,
    });
    renderer.setSize(w, h);
    renderer.setPixelRatio(1);
    rendererRef.current = renderer;

    initThreeScene(renderer, w, h, () => {
      gl.endFrameEXP();
    });
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      {Platform.OS === 'web' ? (
        <View ref={webContainerRef} style={styles.glView} />
      ) : (
        <GLView style={styles.glView} onContextCreate={handleNativeContextCreate} />
      )}

      {/* Projected 3D Store Floating Labels (Tappable to route!) */}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {labels.map((lbl) => {
          if (!lbl.visible) return null;
          return (
            <TouchableOpacity
              key={lbl.id}
              activeOpacity={0.85}
              onPress={() => onSelectStore(lbl.store)}
              style={[
                styles.floatingTag,
                lbl.isDest && styles.floatingTagDest,
                lbl.isSelected && !lbl.isDest && styles.floatingTagSelected,
                {
                  left: lbl.x,
                  top: lbl.y,
                },
              ]}
            >
              <View
                style={[
                  styles.tagDot,
                  { backgroundColor: lbl.open ? '#22C55E' : '#9CA3AF' },
                ]}
              />
              <Text
                style={[
                  styles.tagText,
                  (lbl.isDest || lbl.isSelected) && styles.tagTextLight,
                ]}
              >
                {lbl.text}
              </Text>
              {lbl.hasOffer && <Text style={styles.tagOffer}>%</Text>}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ECEEF1',
  },
  glView: {
    flex: 1,
  },
  floatingTag: {
    position: 'absolute',
    transform: [{ translateX: -36 }, { translateY: -14 }],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  floatingTagSelected: {
    backgroundColor: '#4B5563',
  },
  floatingTagDest: {
    backgroundColor: '#000000',
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  tagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: -0.1,
    color: '#111318',
  },
  tagTextLight: {
    color: '#FFFFFF',
  },
  tagOffer: {
    fontSize: 10,
    fontWeight: '700',
    color: '#E5532D',
  },
});
