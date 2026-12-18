import { OSM_CONTEXT, OSM_ENTRANCES, OSM_HULL, OSM_META, OSM_NAV_EDGES, OSM_NAV_NODES, OSM_STORES } from './osmBuenaventura';

export type FloorNumber = 1 | 2;

export type StoreCategory =
  | 'Comida'
  | 'Moda y accesorios'
  | 'Tecnología'
  | 'Servicios';

export interface StoreOffer {
  title: string;
  detail: string;
}

export interface MallStore {
  id: string;
  name: string;
  shortName: string;
  category: StoreCategory;
  subtitle: string;
  floor: FloorNumber;
  levelLabel: string;
  local: string;
  zone: 'A' | 'B' | 'C';
  // OSM no publica horarios para estos locales: sin dato = undefined
  hours?: [number, number];
  osmId?: number;
  phone?: string;
  whatsapp?: string;
  instagram?: string;
  offer?: StoreOffer;
  // Architectural footprint on the 720x1120 indoor canvas
  rect: { x: number; y: number; w: number; h: number };
  // Connected navigation node ID at the storefront entrance
  doorNodeId: string;
  isAnnex?: boolean;
}

export interface ArchitecturalArea {
  id: string;
  floor: FloorNumber;
  kind: 'corridor' | 'atrium' | 'void' | 'foodcourt' | 'annex' | 'cinema_halls' | 'terrace';
  label?: string;
  rect: { x: number; y: number; w: number; h: number; rx?: number };
}

export interface MapLandmark {
  id: string;
  floor: FloorNumber;
  kind: 'entrance' | 'escalator' | 'elevator' | 'restroom' | 'info' | 'parking';
  label: string;
  shortLabel: string;
  x: number;
  y: number;
  nodeId?: string;
  zone?: 'A' | 'B' | 'C';
}

export interface NavNode {
  id: string;
  floor: FloorNumber;
  x: number;
  y: number;
  label: string;
  kind: 'entrance' | 'corridor' | 'atrium' | 'escalator' | 'elevator' | 'store';
}

export interface NavEdge {
  from: string;
  to: string;
  isFloorChange?: boolean;
  transitionType?: 'escalator' | 'elevator';
  customMeters?: number;
}

export const MAP_WIDTH = 720;
export const MAP_HEIGHT = 1120;
export const UNITS_PER_METER = OSM_META.upm; // debe coincidir con scripts/osm-import.py

export const FLOOR_META: Record<
  FloorNumber,
  { id: FloorNumber; name: string; shortName: string; subtitle: string }
> = {
  1: {
    id: 1,
    name: 'Planta baja',
    shortName: 'PB',
    subtitle: 'Todos los comercios mapeados en OpenStreetMap',
  },
  2: {
    id: 2,
    name: 'Piso 2',
    shortName: 'P2',
    subtitle: 'OpenStreetMap no tiene datos de este nivel',
  },
};

export const CATEGORY_COLORS: Record<
  StoreCategory,
  { fill: string; stroke: string; badge: string; text: string; icon: string }
> = {
  Comida: {
    fill: '#FEF3DC',
    stroke: '#D99B26',
    badge: '#D99B26',
    text: '#6A4707',
    icon: 'restaurant',
  },
  'Moda y accesorios': {
    fill: '#FCE8E2',
    stroke: '#D46A4E',
    badge: '#D46A4E',
    text: '#6B2917',
    icon: 'bag-handle',
  },
  Tecnología: {
    fill: '#EFE9FA',
    stroke: '#7E57C2',
    badge: '#7E57C2',
    text: '#3C216B',
    icon: 'phone-portrait',
  },
  Servicios: {
    fill: '#E3F2E8',
    stroke: '#3D8B5B',
    badge: '#3D8B5B',
    text: '#1C4D2F',
    icon: 'business',
  },
};

// ===== Datos reales de OpenStreetMap (ver scripts/osm-import.py) =====
export const MALL_GPS_CENTER = { lat: OSM_META.lat, lng: OSM_META.lng };

export interface ContextFeature {
  kind: 'road' | 'parking' | 'building' | 'green';
  name?: string | null;
  width?: number;
  points: readonly (readonly [number, number])[];
}
export const OSM_CONTEXT_FEATURES = OSM_CONTEXT as unknown as ContextFeature[];

// Huella real del edificio (way 793631265)
export const MALL_HULL: [number, number][] = OSM_HULL.map(([x, y]) => [x, y]);
export const MALL_HULL_POINTS = MALL_HULL.map(([x, y]) => `${x},${y}`).join(' ');

// OSM no mapea pasillos, atrios ni plazas interiores: no se dibuja ninguno.
export const ARCHITECTURAL_AREAS: ArchitecturalArea[] = [];

export const MAP_LANDMARKS: MapLandmark[] = OSM_NAV_NODES.filter((n) => n.kind === 'entrance').map(
  (n, i) => ({
    id: `lm-${n.id}`,
    floor: 1,
    kind: 'entrance',
    label: `Acceso estacionamiento ${i + 1}`,
    shortLabel: `Acceso ${i + 1}`,
    x: n.x,
    y: n.y,
    nodeId: n.id,
  })
);

// Tamaño de dibujo del local: OSM solo da un punto, no el contorno del local.
const STORE_SIZE = 20;
const zoneFor = (y: number): 'A' | 'B' | 'C' => (y < 400 ? 'A' : y < 760 ? 'B' : 'C');

export const MALL_STORES: MallStore[] = OSM_STORES.map((s) => ({
  id: s.id,
  osmId: s.osmId,
  name: s.name,
  shortName: s.shortName,
  category: s.category as StoreCategory,
  subtitle: s.subtitle,
  floor: 1,
  levelLabel: s.outside ? 'Exterior del C.C.' : 'C.C. Buenaventura',
  local: 'Local sin número en OSM',
  zone: zoneFor(s.y),
  rect: { x: s.x - STORE_SIZE / 2, y: s.y - STORE_SIZE / 2, w: STORE_SIZE, h: STORE_SIZE },
  doorNodeId: `door-${s.osmId}`,
  isAnnex: s.outside,
}));

// Preset user starting points ("¿Dónde estás ahora?")
export interface OriginPreset {
  id: string;
  label: string;
  subtitle: string;
  nodeId: string;
  floor: FloorNumber;
}

export const ORIGIN_PRESETS: OriginPreset[] = OSM_ENTRANCES.map((id, i) => ({
  id,
  label: `Acceso estacionamiento ${i + 1}`,
  subtitle: 'Punto del edificio más cercano al estacionamiento (OSM)',
  nodeId: id,
  floor: 1 as FloorNumber,
}));

// Grafo aproximado: eje medio de la huella + conexión recta a cada comercio.
export const NAV_NODES: NavNode[] = OSM_NAV_NODES.map((n) => ({ ...n, floor: 1 as FloorNumber }));
export const NAV_EDGES: NavEdge[] = OSM_NAV_EDGES.map((e) => ({ ...e }));

export function isStoreOpen(store: MallStore, now: Date = new Date()): {
  open: boolean;
  known: boolean;
  label: string;
} {
  if (!store.hours) return { open: false, known: false, label: 'Horario no publicado' };
  const t = now.getHours() + now.getMinutes() / 60;
  const open = t >= store.hours[0] && t < store.hours[1];
  const formatHour = (h: number) => {
    const hrs = Math.floor(h);
    const mins = Math.round((h - hrs) * 60);
    const ampm = hrs >= 12 ? 'p. m.' : 'a. m.';
    const h12 = hrs % 12 || 12;
    return `${h12}:${mins < 10 ? '0' : ''}${mins} ${ampm}`;
  };
  return {
    open,
    known: true,
    label: open
      ? `Abierto · cierra ${formatHour(store.hours[1])}`
      : `Cerrado · abre ${formatHour(store.hours[0])}`,
  };
}
