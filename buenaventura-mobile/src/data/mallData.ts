export type FloorNumber = 1 | 2;

export type StoreCategory =
  | 'Comida'
  | 'Moda y calzado'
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
  hours: [number, number];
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
// 4 canvas units ≈ 1 meter (gives realistic 25m - 190m indoor walks)
export const UNITS_PER_METER = 4.0;

export const FLOOR_META: Record<
  FloorNumber,
  { id: FloorNumber; name: string; shortName: string; subtitle: string }
> = {
  1: {
    id: 1,
    name: 'Nivel Agrícola',
    shortName: 'N1 · Agrícola',
    subtitle: 'Planta Baja · Accesos, Banca, Feria y Locales A',
  },
  2: {
    id: 2,
    name: 'Nivel Granero',
    shortName: 'N2 · Granero',
    subtitle: 'Piso 2 · Cinex, Moda, Tecnología y Locales G',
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
  'Moda y calzado': {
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

// Building outer hull (faithful N-S elongated footprint of C.C. Buenaventura)
export const MALL_HULL_POINTS =
  '200,58 648,58 660,340 652,720 634,1045 224,1045 206,740 194,350';

// Architectural interior zones (corridors, H-atrium, food court, cinema wing, annexes)
export const ARCHITECTURAL_AREAS: ArchitecturalArea[] = [
  // --- NIVEL AGRÍCOLA (1) ---
  {
    id: 'corridor-main-1',
    floor: 1,
    kind: 'corridor',
    rect: { x: 356, y: 112, w: 94, h: 896, rx: 14 },
  },
  {
    id: 'corridor-ent-a-1',
    floor: 1,
    kind: 'corridor',
    rect: { x: 204, y: 208, w: 170, h: 52, rx: 8 },
  },
  {
    id: 'corridor-ent-b-1',
    floor: 1,
    kind: 'corridor',
    rect: { x: 196, y: 500, w: 178, h: 76, rx: 10 },
  },
  {
    id: 'corridor-ent-c-1',
    floor: 1,
    kind: 'corridor',
    rect: { x: 210, y: 806, w: 164, h: 56, rx: 8 },
  },
  {
    id: 'atrium-central-1',
    floor: 1,
    kind: 'atrium',
    label: 'ATRIO CENTRAL',
    rect: { x: 334, y: 454, w: 138, h: 168, rx: 24 },
  },
  {
    id: 'foodcourt-1',
    floor: 1,
    kind: 'foodcourt',
    label: 'FERIA DE COMIDA',
    rect: { x: 344, y: 892, w: 130, h: 120, rx: 18 },
  },
  {
    id: 'annex-padel-1',
    floor: 1,
    kind: 'annex',
    label: 'BUENAVENTURA PÁDEL',
    rect: { x: 22, y: 150, w: 140, h: 162, rx: 16 },
  },
  {
    id: 'annex-hotel-1',
    floor: 1,
    kind: 'annex',
    label: 'TORRE HOTEL GH',
    rect: { x: 22, y: 742, w: 152, h: 278, rx: 18 },
  },

  // --- NIVEL GRANERO (2) ---
  {
    id: 'corridor-main-2',
    floor: 2,
    kind: 'corridor',
    rect: { x: 346, y: 120, w: 114, h: 860, rx: 14 },
  },
  {
    id: 'void-atrium-2',
    floor: 2,
    kind: 'void',
    label: 'VACÍO ATRIO CENTRAL',
    rect: { x: 368, y: 472, w: 70, h: 132, rx: 18 },
  },
  {
    id: 'cinema-halls-2',
    floor: 2,
    kind: 'cinema_halls',
    label: 'SALAS CINEX 1 · 2 · 3',
    rect: { x: 218, y: 84, w: 118, h: 210, rx: 14 },
  },
  {
    id: 'terrace-south-2',
    floor: 2,
    kind: 'terrace',
    label: 'GALERÍA SUR · MIRADOR',
    rect: { x: 230, y: 790, w: 108, h: 190, rx: 14 },
  },
];

// Landmarks (Entrances, Escalators, Elevator, Restrooms, Info)
export const MAP_LANDMARKS: MapLandmark[] = [
  // Entrances (Nivel Agrícola)
  {
    id: 'lm-ent-a',
    floor: 1,
    kind: 'entrance',
    label: 'Acceso Norte (Daka / Cinex)',
    shortLabel: 'Acceso Norte',
    x: 206,
    y: 234,
    nodeId: 'ent-a',
    zone: 'A',
  },
  {
    id: 'lm-ent-b',
    floor: 1,
    kind: 'entrance',
    label: 'Acceso Principal (Atrio H)',
    shortLabel: 'Acceso Central',
    x: 198,
    y: 538,
    nodeId: 'ent-b',
    zone: 'B',
  },
  {
    id: 'lm-ent-c',
    floor: 1,
    kind: 'entrance',
    label: 'Acceso Sur (Hotel GH / Feria)',
    shortLabel: 'Acceso Sur',
    x: 212,
    y: 834,
    nodeId: 'ent-c',
    zone: 'C',
  },
  // Vertical Connectors — Floor 1
  {
    id: 'lm-esc-norte-1',
    floor: 1,
    kind: 'escalator',
    label: 'Escaleras Eléctricas Norte',
    shortLabel: 'Esc. Norte',
    x: 403,
    y: 234,
    nodeId: 'esc-norte-1',
  },
  {
    id: 'lm-esc-central-1',
    floor: 1,
    kind: 'escalator',
    label: 'Escaleras Eléctricas Atrio',
    shortLabel: 'Esc. Atrio',
    x: 403,
    y: 538,
    nodeId: 'esc-central-1',
  },
  {
    id: 'lm-asc-central-1',
    floor: 1,
    kind: 'elevator',
    label: 'Ascensor Panorámico',
    shortLabel: 'Ascensor',
    x: 403,
    y: 660,
    nodeId: 'asc-central-1',
  },
  // Vertical Connectors — Floor 2
  {
    id: 'lm-esc-norte-2',
    floor: 2,
    kind: 'escalator',
    label: 'Escaleras Eléctricas Norte',
    shortLabel: 'Esc. Norte',
    x: 403,
    y: 234,
    nodeId: 'esc-norte-2',
  },
  {
    id: 'lm-esc-central-2',
    floor: 2,
    kind: 'escalator',
    label: 'Escaleras Eléctricas Atrio',
    shortLabel: 'Esc. Atrio',
    x: 403,
    y: 538,
    nodeId: 'esc-central-2',
  },
  {
    id: 'lm-asc-central-2',
    floor: 2,
    kind: 'elevator',
    label: 'Ascensor Panorámico',
    shortLabel: 'Ascensor',
    x: 403,
    y: 660,
    nodeId: 'asc-central-2',
  },
  // Restrooms & Info
  {
    id: 'lm-wc-norte-1',
    floor: 1,
    kind: 'restroom',
    label: 'Baños Zona Norte',
    shortLabel: 'WC',
    x: 288,
    y: 120,
  },
  {
    id: 'lm-wc-sur-1',
    floor: 1,
    kind: 'restroom',
    label: 'Baños Feria',
    shortLabel: 'WC',
    x: 292,
    y: 960,
  },
  {
    id: 'lm-info-1',
    floor: 1,
    kind: 'info',
    label: 'Información',
    shortLabel: 'Info',
    x: 368,
    y: 538,
  },
  {
    id: 'lm-wc-norte-2',
    floor: 2,
    kind: 'restroom',
    label: 'Baños Cinex',
    shortLabel: 'WC',
    x: 280,
    y: 332,
  },
];

// All 18 real stores from C.C. Buenaventura Digital
export const MALL_STORES: MallStore[] = [
  // ================= NIVEL AGRÍCOLA (Floor 1) =================
  {
    id: 'daka',
    name: 'Tiendas Daka',
    shortName: 'Daka',
    category: 'Tecnología',
    subtitle: 'Electrodomésticos',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Locales A-82 y PB-3',
    zone: 'A',
    hours: [8, 20],
    instagram: 'tiendasdaka',
    rect: { x: 468, y: 80, w: 168, h: 122 },
    doorNodeId: 'door-daka',
  },
  {
    id: 'coloretes',
    name: 'Coloretes',
    shortName: 'Coloretes',
    category: 'Moda y calzado',
    subtitle: 'Ropa y accesorios de dama',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Locales A-164 a A-166',
    zone: 'A',
    hours: [10, 19],
    rect: { x: 468, y: 214, w: 164, h: 78 },
    doorNodeId: 'door-coloretes',
  },
  {
    id: 'baruj',
    name: 'Baruj Café',
    shortName: 'Baruj Café',
    category: 'Comida',
    subtitle: 'Café artesanal',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Local A-112',
    zone: 'A',
    hours: [8, 20],
    whatsapp: '584143546984',
    offer: {
      title: '2×1 en cappuccinos',
      detail: 'Solo en barra, hasta agotar existencia.',
    },
    rect: { x: 222, y: 280, w: 124, h: 88 },
    doorNodeId: 'door-baruj',
  },
  {
    id: 'provincial',
    name: 'BBVA Provincial',
    shortName: 'BBVA',
    category: 'Servicios',
    subtitle: 'Banca',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Locales A-68 a A-71',
    zone: 'A',
    hours: [8.5, 15.5],
    rect: { x: 468, y: 304, w: 164, h: 82 },
    doorNodeId: 'door-provincial',
  },
  {
    id: 'zoom',
    name: 'Aliado Zoom',
    shortName: 'Zoom',
    category: 'Servicios',
    subtitle: 'Envíos y encomiendas',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Local A-19',
    zone: 'A',
    hours: [9, 17],
    instagram: 'zoom_encomiendas',
    rect: { x: 222, y: 380, w: 124, h: 92 },
    doorNodeId: 'door-zoom',
  },
  {
    id: 'farmaencuentro',
    name: 'Farmaencuentro',
    shortName: 'Farmaenc.',
    category: 'Servicios',
    subtitle: 'Farmacia',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Acceso principal',
    zone: 'B',
    hours: [9, 20],
    phone: '+582556645009',
    rect: { x: 482, y: 400, w: 152, h: 96 },
    doorNodeId: 'door-farmaencuentro',
  },
  {
    id: 'mercantil',
    name: 'Banco Mercantil',
    shortName: 'Mercantil',
    category: 'Servicios',
    subtitle: 'Banca',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Locales A-102 a A-107',
    zone: 'B',
    hours: [8.5, 15.5],
    phone: '+582556659312',
    rect: { x: 482, y: 508, w: 152, h: 102 },
    doorNodeId: 'door-mercantil',
  },
  {
    id: 'perfumesfactory',
    name: 'Perfumes Factory',
    shortName: 'Perfumes F.',
    category: 'Moda y calzado',
    subtitle: 'Perfumería',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Local A-189',
    zone: 'B',
    hours: [10, 20],
    phone: '+582556659531',
    instagram: 'perfumesfactoryve',
    rect: { x: 222, y: 602, w: 124, h: 90 },
    doorNodeId: 'door-perfumesfactory',
  },
  {
    id: 'send',
    name: 'Grupo Send',
    shortName: 'Grupo Send',
    category: 'Tecnología',
    subtitle: 'Agente Movilnet',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Local A-158',
    zone: 'B',
    hours: [9, 17],
    rect: { x: 468, y: 626, w: 162, h: 86 },
    doorNodeId: 'door-send',
  },
  {
    id: 'palaciodelblumer',
    name: 'Palacio del Blumer',
    shortName: 'P. Blumer',
    category: 'Moda y calzado',
    subtitle: 'Ropa íntima y moda',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Locales A-184 a A-188',
    zone: 'C',
    hours: [10, 20],
    instagram: 'palaciodelblumer',
    rect: { x: 468, y: 726, w: 162, h: 98 },
    doorNodeId: 'door-palaciodelblumer',
  },
  {
    id: 'empanadas',
    name: 'Empanadas Company',
    shortName: 'Empanadas',
    category: 'Comida',
    subtitle: 'Comida rápida',
    floor: 1,
    levelLabel: 'Nivel Agrícola',
    local: 'Local Feria 1',
    zone: 'C',
    hours: [7, 15],
    whatsapp: '584142667567',
    instagram: 'empanad_as',
    offer: {
      title: 'Combo 3 empanadas + jugo',
      detail: 'Desayuno rápido en Feria de Comida.',
    },
    rect: { x: 484, y: 886, w: 140, h: 122 },
    doorNodeId: 'door-empanadas',
  },
  {
    id: 'santopadre',
    name: 'SantoPadre',
    shortName: 'SantoPadre',
    category: 'Comida',
    subtitle: 'Tacos y comida mexicana',
    floor: 1,
    levelLabel: 'Planta Baja · Pádel',
    local: 'BuenaVentura Pádel',
    zone: 'A',
    hours: [19.5, 22.5],
    whatsapp: '584225540246',
    instagram: 'santopadre.ve',
    rect: { x: 36, y: 192, w: 112, h: 98 },
    doorNodeId: 'door-santopadre',
    isAnnex: true,
  },
  {
    id: 'asadosok',
    name: 'Restaurante Asados OK',
    shortName: 'Asados OK',
    category: 'Comida',
    subtitle: 'Carnes y parrillas',
    floor: 1,
    levelLabel: 'Torre GH · PB',
    local: 'Hotel GH Buenaventura',
    zone: 'C',
    hours: [7, 22],
    whatsapp: '584125157371',
    instagram: 'asadosok',
    rect: { x: 38, y: 786, w: 120, h: 98 },
    doorNodeId: 'door-asadosok',
    isAnnex: true,
  },
  {
    id: 'tapas',
    name: "Tapa's",
    shortName: "Tapa's",
    category: 'Comida',
    subtitle: 'Restaurante',
    floor: 1,
    levelLabel: 'Torre GH · PB',
    local: 'Torre GH · Planta baja',
    zone: 'C',
    hours: [12, 22],
    offer: {
      title: 'Tabla para compartir',
      detail: 'Precio especial de jueves a sábado.',
    },
    rect: { x: 38, y: 900, w: 120, h: 98 },
    doorNodeId: 'door-tapas',
    isAnnex: true,
  },

  // ================= NIVEL GRANERO (Floor 2) =================
  {
    id: 'cinex',
    name: 'Cinex',
    shortName: 'Cinex',
    category: 'Servicios',
    subtitle: 'Cine · Salas 1 a 3',
    floor: 2,
    levelLabel: 'Nivel Granero',
    local: 'Local G-181',
    zone: 'A',
    hours: [14, 22],
    instagram: 'cinexve',
    rect: { x: 472, y: 84, w: 164, h: 158 },
    doorNodeId: 'door-cinex',
  },
  {
    id: 'elcure',
    name: 'Inversiones Elcure',
    shortName: 'Elcure',
    category: 'Tecnología',
    subtitle: 'Agente Movistar',
    floor: 2,
    levelLabel: 'Nivel Granero',
    local: 'Locales G-153 a G-155',
    zone: 'A',
    hours: [9, 18],
    whatsapp: '584245404539',
    offer: {
      title: 'Forro de regalo',
      detail: 'Con tu equipo nuevo en modelos seleccionados.',
    },
    rect: { x: 472, y: 266, w: 162, h: 112 },
    doorNodeId: 'door-elcure',
  },
  {
    id: 'eleganz',
    name: 'Zapatería Eleganz',
    shortName: 'Eleganz',
    category: 'Moda y calzado',
    subtitle: 'Calzado de dama',
    floor: 2,
    levelLabel: 'Nivel Granero',
    local: 'Local 111',
    zone: 'B',
    hours: [9, 19],
    phone: '+582556659340',
    instagram: 'eleganzaraure',
    offer: {
      title: '15% en sandalias',
      detail: 'Mencionando Buenaventura Digital.',
    },
    rect: { x: 472, y: 474, w: 162, h: 132 },
    doorNodeId: 'door-eleganz',
  },
  {
    id: 'gd',
    name: 'GD Celular',
    shortName: 'GD Celular',
    category: 'Tecnología',
    subtitle: 'Agente Digitel',
    floor: 2,
    levelLabel: 'Nivel Granero',
    local: 'Local 169',
    zone: 'C',
    hours: [9, 18],
    rect: { x: 472, y: 716, w: 162, h: 124 },
    doorNodeId: 'door-gd',
  },
];

// Preset user starting points ("¿Dónde estás ahora?")
export interface OriginPreset {
  id: string;
  label: string;
  subtitle: string;
  nodeId: string;
  floor: FloorNumber;
}

export const ORIGIN_PRESETS: OriginPreset[] = [
  {
    id: 'ent-b',
    label: 'Acceso Principal (Atrio H)',
    subtitle: 'Nivel Agrícola · Zona B',
    nodeId: 'ent-b',
    floor: 1,
  },
  {
    id: 'ent-a',
    label: 'Acceso Norte (Tiendas Daka)',
    subtitle: 'Nivel Agrícola · Zona A',
    nodeId: 'ent-a',
    floor: 1,
  },
  {
    id: 'ent-c',
    label: 'Acceso Sur (Hotel GH / Feria)',
    subtitle: 'Nivel Agrícola · Zona C',
    nodeId: 'ent-c',
    floor: 1,
  },
  {
    id: 'atrium-1',
    label: 'Atrio Central',
    subtitle: 'Nivel Agrícola · Centro',
    nodeId: 'esc-central-1',
    floor: 1,
  },
  {
    id: 'foodcourt',
    label: 'Feria de Comida',
    subtitle: 'Nivel Agrícola · Zona Sur',
    nodeId: 'c1-feria',
    floor: 1,
  },
  {
    id: 'cinex-lobby',
    label: 'Lobby de Cinex',
    subtitle: 'Nivel Granero · Zona Norte',
    nodeId: 'c2-norte',
    floor: 2,
  },
];

// ================= WALKABLE NAVIGATION GRAPH =================
export const NAV_NODES: NavNode[] = [
  // --- Floor 1 Entrances & Spine ---
  { id: 'ent-a', floor: 1, x: 206, y: 234, label: 'Acceso Norte', kind: 'entrance' },
  { id: 'ent-b', floor: 1, x: 198, y: 538, label: 'Acceso Principal', kind: 'entrance' },
  { id: 'ent-c', floor: 1, x: 212, y: 834, label: 'Acceso Sur', kind: 'entrance' },

  // Main N-S Corridor Floor 1
  { id: 'c1-top', floor: 1, x: 403, y: 142, label: 'Pasillo Norte (Daka)', kind: 'corridor' },
  { id: 'esc-norte-1', floor: 1, x: 403, y: 234, label: 'Escaleras Eléctricas Norte', kind: 'escalator' },
  { id: 'c1-baruj', floor: 1, x: 403, y: 328, label: 'Pasillo Norte', kind: 'corridor' },
  { id: 'c1-zoom', floor: 1, x: 403, y: 426, label: 'Pasillo Central Norte', kind: 'corridor' },
  { id: 'esc-central-1', floor: 1, x: 403, y: 538, label: 'Escaleras Atrio Central', kind: 'escalator' },
  { id: 'asc-central-1', floor: 1, x: 403, y: 660, label: 'Ascensor Panorámico', kind: 'elevator' },
  { id: 'c1-sur', floor: 1, x: 403, y: 774, label: 'Pasillo Sur', kind: 'corridor' },
  { id: 'c1-ent-c', floor: 1, x: 403, y: 834, label: 'Cruce Acceso Sur', kind: 'corridor' },
  { id: 'c1-feria', floor: 1, x: 403, y: 948, label: 'Feria de Comida', kind: 'corridor' },

  // Exterior Annex walkways (Floor 1)
  { id: 'ext-padel', floor: 1, x: 162, y: 234, label: 'Pasarela Pádel', kind: 'corridor' },
  { id: 'ext-hotel', floor: 1, x: 176, y: 834, label: 'Pasarela Hotel GH', kind: 'corridor' },
  { id: 'ext-tapas', floor: 1, x: 176, y: 948, label: 'Entrada Torre GH Sur', kind: 'corridor' },

  // Store Doors Floor 1
  { id: 'door-daka', floor: 1, x: 468, y: 142, label: 'Tiendas Daka', kind: 'store' },
  { id: 'door-coloretes', floor: 1, x: 468, y: 252, label: 'Coloretes', kind: 'store' },
  { id: 'door-baruj', floor: 1, x: 346, y: 328, label: 'Baruj Café', kind: 'store' },
  { id: 'door-provincial', floor: 1, x: 468, y: 344, label: 'BBVA Provincial', kind: 'store' },
  { id: 'door-zoom', floor: 1, x: 346, y: 426, label: 'Aliado Zoom', kind: 'store' },
  { id: 'door-farmaencuentro', floor: 1, x: 482, y: 448, label: 'Farmaencuentro', kind: 'store' },
  { id: 'door-mercantil', floor: 1, x: 482, y: 558, label: 'Banco Mercantil', kind: 'store' },
  { id: 'door-perfumesfactory', floor: 1, x: 346, y: 648, label: 'Perfumes Factory', kind: 'store' },
  { id: 'door-send', floor: 1, x: 468, y: 668, label: 'Grupo Send', kind: 'store' },
  { id: 'door-palaciodelblumer', floor: 1, x: 468, y: 774, label: 'Palacio del Blumer', kind: 'store' },
  { id: 'door-empanadas', floor: 1, x: 484, y: 948, label: 'Empanadas Company', kind: 'store' },
  { id: 'door-santopadre', floor: 1, x: 148, y: 234, label: 'SantoPadre', kind: 'store' },
  { id: 'door-asadosok', floor: 1, x: 158, y: 834, label: 'Restaurante Asados OK', kind: 'store' },
  { id: 'door-tapas', floor: 1, x: 158, y: 948, label: "Tapa's", kind: 'store' },

  // --- Floor 2 Spine ---
  { id: 'c2-norte', floor: 2, x: 403, y: 162, label: 'Lobby Cinex', kind: 'corridor' },
  { id: 'esc-norte-2', floor: 2, x: 403, y: 234, label: 'Escaleras Eléctricas Norte', kind: 'escalator' },
  { id: 'c2-elcure', floor: 2, x: 403, y: 322, label: 'Galería Norte Granero', kind: 'corridor' },
  { id: 'c2-atrium-n', floor: 2, x: 450, y: 448, label: 'Pasarela Este Atrio', kind: 'corridor' },
  { id: 'esc-central-2', floor: 2, x: 403, y: 538, label: 'Escaleras Atrio Central', kind: 'escalator' },
  { id: 'c2-eleganz', floor: 2, x: 450, y: 538, label: 'Pasarela Este Atrio', kind: 'corridor' },
  { id: 'asc-central-2', floor: 2, x: 403, y: 660, label: 'Ascensor Panorámico', kind: 'elevator' },
  { id: 'c2-gd', floor: 2, x: 403, y: 778, label: 'Galería Sur Granero', kind: 'corridor' },

  // Store Doors Floor 2
  { id: 'door-cinex', floor: 2, x: 472, y: 162, label: 'Cinex', kind: 'store' },
  { id: 'door-elcure', floor: 2, x: 472, y: 322, label: 'Inversiones Elcure', kind: 'store' },
  { id: 'door-eleganz', floor: 2, x: 472, y: 538, label: 'Zapatería Eleganz', kind: 'store' },
  { id: 'door-gd', floor: 2, x: 472, y: 778, label: 'GD Celular', kind: 'store' },
];

export const NAV_EDGES: NavEdge[] = [
  // Floor 1 Spine
  { from: 'c1-top', to: 'esc-norte-1' },
  { from: 'esc-norte-1', to: 'c1-baruj' },
  { from: 'c1-baruj', to: 'c1-zoom' },
  { from: 'c1-zoom', to: 'esc-central-1' },
  { from: 'esc-central-1', to: 'asc-central-1' },
  { from: 'asc-central-1', to: 'c1-sur' },
  { from: 'c1-sur', to: 'c1-ent-c' },
  { from: 'c1-ent-c', to: 'c1-feria' },

  // Floor 1 Entrances
  { from: 'ent-a', to: 'esc-norte-1' },
  { from: 'ent-b', to: 'esc-central-1' },
  { from: 'ent-c', to: 'c1-ent-c' },

  // Exterior Annex connections
  { from: 'ent-a', to: 'ext-padel' },
  { from: 'ext-padel', to: 'door-santopadre' },
  { from: 'ent-c', to: 'ext-hotel' },
  { from: 'ext-hotel', to: 'door-asadosok' },
  { from: 'ext-hotel', to: 'ext-tapas' },
  { from: 'ext-tapas', to: 'door-tapas' },

  // Floor 1 Store Doors
  { from: 'c1-top', to: 'door-daka' },
  { from: 'esc-norte-1', to: 'door-coloretes' },
  { from: 'c1-baruj', to: 'door-baruj' },
  { from: 'c1-baruj', to: 'door-provincial' },
  { from: 'c1-zoom', to: 'door-zoom' },
  { from: 'c1-zoom', to: 'door-farmaencuentro' },
  { from: 'esc-central-1', to: 'door-mercantil' },
  { from: 'asc-central-1', to: 'door-perfumesfactory' },
  { from: 'asc-central-1', to: 'door-send' },
  { from: 'c1-sur', to: 'door-palaciodelblumer' },
  { from: 'c1-feria', to: 'door-empanadas' },

  // Floor 2 Spine (routes cleanly around the central atrium void)
  { from: 'c2-norte', to: 'esc-norte-2' },
  { from: 'esc-norte-2', to: 'c2-elcure' },
  { from: 'c2-elcure', to: 'c2-atrium-n' },
  { from: 'c2-atrium-n', to: 'c2-eleganz' },
  { from: 'esc-central-2', to: 'c2-eleganz' },
  { from: 'c2-eleganz', to: 'asc-central-2' },
  { from: 'esc-central-2', to: 'asc-central-2' },
  { from: 'asc-central-2', to: 'c2-gd' },

  // Floor 2 Store Doors
  { from: 'c2-norte', to: 'door-cinex' },
  { from: 'c2-elcure', to: 'door-elcure' },
  { from: 'c2-eleganz', to: 'door-eleganz' },
  { from: 'c2-gd', to: 'door-gd' },

  // Vertical Floor Transitions (Floor 1 <-> Floor 2)
  {
    from: 'esc-norte-1',
    to: 'esc-norte-2',
    isFloorChange: true,
    transitionType: 'escalator',
    customMeters: 14,
  },
  {
    from: 'esc-central-1',
    to: 'esc-central-2',
    isFloorChange: true,
    transitionType: 'escalator',
    customMeters: 14,
  },
  {
    from: 'asc-central-1',
    to: 'asc-central-2',
    isFloorChange: true,
    transitionType: 'elevator',
    customMeters: 18,
  },
];

export function isStoreOpen(store: MallStore, now: Date = new Date()): {
  open: boolean;
  label: string;
} {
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
    label: open
      ? `Abierto · cierra ${formatHour(store.hours[1])}`
      : `Cerrado · abre ${formatHour(store.hours[0])}`,
  };
}
