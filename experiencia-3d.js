import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const BV = window.BV_DATA;
const stageEl = document.getElementById('stage3d');
const hudEl = document.getElementById('hud3d');
const barControlsEl = document.getElementById('bar3dControls');
const tipEl = document.getElementById('tip3d');
const hintEl = document.getElementById('hint3d');
const modesEl = document.getElementById('modes3d');
const btnReset = document.getElementById('btnReset3d');
const parkBadge = document.getElementById('parkBadge');
const parkBadgeText = document.getElementById('parkBadgeText');

if (!BV || !stageEl || !hudEl) {
  throw new Error('Buenaventura 3D: faltan contenedores en el DOM.');
}

const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* -------------------------------------------------------------------------- */
/*  Réplica exacta calibrada sobre la vista satelital del C.C. Buenaventura   */
/*  Eje Norte (-Z), Sur (+Z), Oeste (-X), Este (+X) · 40×36 u ≈ 360×324 m     */
/* -------------------------------------------------------------------------- */
const MALL_TILT = -0.115; // Inclinación real ~6.6° NNE→SSW del edificio principal

const CAT_HEX = {
  'Comida': 0xD9A441,
  'Moda y calzado': 0xD98A73,
  'Tecnología': 0x9A84B8,
  'Servicios': 0x7FA06A
};

// Locales reales del directorio mapeados a sus zonas exactas dentro del edificio y entorno
const STORE_LAYOUT = {
  baruj:            { floor: 1, x:   9.1, z:  -9.4, w: 2.1, d: 1.8, door: [ 6.0,  -9.2], zone: 'A' },
  mercantil:        { floor: 1, x:   8.9, z:  -3.2, w: 2.3, d: 2.1, door: [ 5.2,  -3.0], zone: 'B' },
  send:             { floor: 1, x:   8.1, z:   1.4, w: 2.1, d: 1.9, door: [ 4.8,   1.2], zone: 'B' },
  empanadas:        { floor: 1, x:   8.0, z:   7.8, w: 2.2, d: 2.0, door: [ 4.6,   5.8], zone: 'C' },
  tapas:            { floor: 1, x:   1.2, z:   8.1, w: 1.9, d: 1.8, door: [ 0.0,   6.5], zone: 'C', isHotel: true },
  eleganz:          { floor: 2, x:   9.0, z:  -5.4, w: 2.3, d: 2.0, door: [ 5.4,  -5.0], zone: 'B' },
  gd:               { floor: 2, x:   7.8, z:   2.7, w: 2.2, d: 1.9, door: [ 4.8,   2.5], zone: 'C' },
  elcure:           { floor: 2, x:   9.8, z: -11.4, w: 2.2, d: 1.8, door: [ 6.2, -11.0], zone: 'A' },
  daka:             { floor: 1, x:   7.6, z: -12.6, w: 2.6, d: 2.2, door: [ 5.6, -12.0], zone: 'A' },
  santopadre:       { floor: 1, x: -11.4, z:  -8.8, w: 2.4, d: 1.5, door: [-9.8,  -8.4], zone: 'A', isHotel: true },
  asadosok:         { floor: 1, x:  -6.8, z:   4.4, w: 2.8, d: 1.6, door: [-5.4,   3.0], zone: 'C', isHotel: true },
  farmaencuentro:   { floor: 1, x:  10.8, z:  -4.8, w: 2.0, d: 1.8, door: [ 5.4,  -4.6], zone: 'B' },
  perfumesfactory:  { floor: 1, x:  10.4, z:  -1.2, w: 2.0, d: 1.8, door: [ 5.2,  -1.2], zone: 'B' },
  coloretes:        { floor: 1, x:  10.8, z: -15.0, w: 2.1, d: 1.8, door: [ 6.2, -14.2], zone: 'A' },
  palaciodelblumer: { floor: 1, x:   9.8, z:   4.2, w: 2.1, d: 1.9, door: [ 4.6,   4.0], zone: 'C' },
  zoom:             { floor: 1, x:   7.4, z:  -7.2, w: 1.9, d: 1.7, door: [ 5.8,  -7.0], zone: 'A' },
  provincial:       { floor: 1, x:  11.0, z:  -7.6, w: 2.1, d: 1.8, door: [ 5.8,  -7.4], zone: 'A' }
};

// Entradas peatonales reales a lo largo de la fachada Oeste del C.C. Buenaventura
const MALL_ENTRANCES = {
  A: [5.5, -10.8], // Acceso Norte (Tiendas Daka / Cinex)
  B: [4.8,  -3.2], // Acceso Central Principal (Atrio en H)
  C: [4.0,   4.0]  // Acceso Sur (Hotel GH / Ala Diagonal / Feria)
};

// Productos interactivos para la Vitrina 3D
const VITRINA_ITEMS = {
  eleganz: {
    type: 'shoe',
    name: 'Sandalia de temporada Eleganz',
    price: '$38',
    desc: 'Tacón bloque en acabado suave. Gíralo para verlo de todos lados y elige tu color antes de escribirles.',
    variants: [
      { label: 'Terracota', hex: '#B4674A', color: 0xB4674A, sole: 0x3D2B22 },
      { label: 'Arena',     hex: '#DFCBB2', color: 0xDFCBB2, sole: 0x6E5340 },
      { label: 'Cacao',     hex: '#4A3126', color: 0x4A3126, sole: 0x261913 }
    ]
  },
  baruj: {
    type: 'coffee',
    name: 'Cappuccino Artesanal 2×1',
    price: '$4.50',
    desc: 'Espresso doble con leche texturizada. Disponible en barra de Nivel Agrícola.',
    variants: [
      { label: 'Cappuccino',   hex: '#C48A5A', color: 0xF5EFE6, foam: 0xC89566 },
      { label: 'Matcha Latte', hex: '#89A874', color: 0xECE7DC, foam: 0x89A874 },
      { label: 'Moka Oscuro',  hex: '#5B3927', color: 0x3A2820, foam: 0x6B442E }
    ]
  },
  elcure: {
    type: 'phone',
    name: 'Smartphone Pro + Forro de regalo',
    price: '$249',
    desc: 'Pantalla OLED 6.6", 256 GB y línea Movistar lista al momento. Incluye forro protector.',
    variants: [
      { label: 'Titanio Arena', hex: '#CFC2B0', color: 0xCFC2B0, accent: 0x8F7963 },
      { label: 'Obsidiana',     hex: '#2C2725', color: 0x2C2725, accent: 0x5A504B },
      { label: 'Salvia',        hex: '#8FA189', color: 0x8FA189, accent: 0x5B6E56 }
    ]
  },
  gd: {
    type: 'phone',
    name: 'Equipo 4G/5G Digitel',
    price: '$189',
    desc: 'Activación inmediata de línea eSIM o física en Nivel Granero, Local 169.',
    variants: [
      { label: 'Grafito',     hex: '#3A3A3D', color: 0x3A3A3D, accent: 0x626268 },
      { label: 'Crema Perla', hex: '#EFE7DA', color: 0xEFE7DA, accent: 0xB8A690 },
      { label: 'Cobre Suave', hex: '#A86E51', color: 0xA86E51, accent: 0x764A34 }
    ]
  },
  tapas: {
    type: 'board',
    name: 'Tabla para compartir Tapa\'s',
    price: '$22',
    desc: 'Selección de quesos madurados, jamón serrano y pan artesanal en Hotel GH Buenaventura.',
    variants: [
      { label: 'Clásica (2 p.)', hex: '#C68B59', color: 0x9C6B43, wine: 0x7A2430 },
      { label: 'Ibérica (3 p.)', hex: '#9E3E33', color: 0x7E4E2E, wine: 0x5E1A24 },
      { label: 'Para 4',         hex: '#D4A857', color: 0xB58250, wine: 0xD9B45A }
    ]
  }
};

const MOVIES = [
  { id: 'duna', title: 'Horizonte de Arena', sala: 'Cinex · Sala 1 (G-181)', times: ['4:30 p. m.', '7:15 p. m.', '9:40 p. m.'], price: 6, palette: ['#E08E52', '#472318', '#F6D39C'] },
  { id: 'noche', title: 'Último Tren a Caracas', sala: 'Cinex · Sala 2 (G-181)', times: ['5:00 p. m.', '7:45 p. m.'], price: 6, palette: ['#5887B0', '#162436', '#BBD9F2'] },
  { id: 'comedia', title: 'Domingo en Familia', sala: 'Cinex · Sala 3 (G-181)', times: ['3:45 p. m.', '6:10 p. m.', '8:30 p. m.'], price: 5, palette: ['#C89A58', '#3B2818', '#F7E7C6'] }
];

const COMBOS = [
  { id: 'none', label: 'Sin combo', price: 0 },
  { id: 'med', label: 'Cotufas M + Refresco', price: 5 },
  { id: 'duo', label: 'Combo Dúo Jumbo', price: 9 }
];

const ROWS = ['A', 'B', 'C', 'D', 'E', 'F'];
const COLS = 10;
const OCCUPIED_SEATS = new Set([
  'B4', 'B5', 'C5', 'C6', 'C7', 'D3', 'D4', 'D8', 'E5', 'E6', 'F2', 'F3', 'A6'
]);

// Geometría exacta y compartida del estacionamiento (rayado 2D + puestos 3D + carros 100% alineados)
const PARK_GRID = {
  tilt: -0.08,
  stallW: 0.68,
  stallD: 0.86,
  stallsPerRow: 17,
  rows: [
    // Zona A · Norte (Tiendas Daka / Av. Trino Meleán / Cinex)
    { zone: 'A', base: [2.0, -10.4], startNum: 1, hasWhiteIsland: false },
    { zone: 'A', base: [1.7,  -8.0], startNum: 5, hasWhiteIsland: false },
    // Zona B · Central (Entrada Principal / Atrio H)
    { zone: 'B', base: [1.4,  -5.5], startNum: 1, hasWhiteIsland: false },
    { zone: 'B', base: [1.1,  -3.0], startNum: 5, hasWhiteIsland: false },
    // Zona C · Sur (Hotel GH / Asados OK / Feria)
    { zone: 'C', base: [0.8,  -0.5], startNum: 1, hasWhiteIsland: true },
    { zone: 'C', base: [0.5,   1.9], startNum: 5, hasWhiteIsland: false }
  ]
};

// 24 puestos interactivos anclados con precisión pixel-perfect al centro exacto de su puesto pintado
const PARKING_BAYS = (() => {
  const { tilt, stallW, stallD, rows } = PARK_GRID;
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  const nx = -sin, nz = cos; // Normal perpendicular hacia el Sur (+Z)
  const occupiedSet = new Set(['A1', 'A3', 'A6', 'A8', 'B1', 'B4', 'B5', 'B7', 'C2', 'C4', 'C6', 'C7']);
  const carColors = [0xD9D4CE, 0x7A7774, 0x4E5863, 0xC4B6A6, 0x8F857D, 0x3D3A38, 0x9CA89A];
  const sampleCols = [2, 6, 10, 14]; // 4 puestos distribuidos limpiamente a lo largo de cada fila
  const bays = [];

  rows.forEach((row, rIdx) => {
    const side = rIdx % 2 === 0 ? -1 : 1; // -1 = lado Norte del eje, +1 = lado Sur del eje
    sampleCols.forEach((col, i) => {
      const dist = (col + 0.5) * stallW;
      const perp = side * (stallD * 0.5);
      const x = +(row.base[0] - cos * dist + nx * perp).toFixed(3);
      const z = +(row.base[1] + sin * dist + nz * perp).toFixed(3);
      const id = `${row.zone}${row.startNum + i}`;
      bays.push({
        id,
        zone: row.zone,
        x,
        z,
        side,
        rotY: tilt + (side === 1 ? 0 : Math.PI),
        occupied: occupiedSet.has(id),
        carColor: carColors[(rIdx * 4 + i) % carColors.length]
      });
    });
  });
  return bays;
})();

/* -------------------------------------------------------------------------- */
/*  Estado reactivo                                                           */
/* -------------------------------------------------------------------------- */
const state = {
  mode: 'mall',            // 'mall' | 'cinema' | 'parking'
  showRoof: true,          // true = réplica exterior con techos; false = vista interior/niveles
  exploded: false,
  floorFilter: 'all',      // 'all' | '2' | '1' | '0'
  selectedStore: null,
  routeTarget: null,       // storeId | 'cinema' | 'car'
  // Cine
  movieIdx: 0,
  showtimeIdx: 1,
  comboIdx: 0,
  selectedSeats: ['D5', 'D6'],
  povSeat: null,
  highlightSweet: false,
  // Parking
  parkedBay: null,
  parkedAt: null,
  recommendedBay: null,
  destFilter: ''
};

try {
  const saved = JSON.parse(localStorage.getItem('bv-park') || 'null');
  if (saved && saved.bay && PARKING_BAYS.some((b) => b.id === saved.bay && !b.occupied)) {
    state.parkedBay = saved.bay;
    state.parkedAt = saved.at || Date.now();
  }
} catch (_) {}

function saveParking() {
  try {
    if (state.parkedBay) {
      localStorage.setItem('bv-park', JSON.stringify({ bay: state.parkedBay, at: state.parkedAt }));
    } else {
      localStorage.removeItem('bv-park');
    }
  } catch (_) {}
}

/* -------------------------------------------------------------------------- */
/*  Inicialización WebGL / Three.js                                           */
/* -------------------------------------------------------------------------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (err) {
  stageEl.innerHTML = '<div class="fallback3d"><div><strong>No pudimos abrir el recorrido en este navegador</strong><p>Puedes seguir usando el directorio y el mapa de abajo sin problema.</p></div></div>';
  throw err;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();

// Mapa de entorno procedural (cielo diurno tropical + rebote cálido del suelo) para reflejos PBR reales
(() => {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(50, 32, 16);
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 256;
  skyCanvas.height = 128;
  const sctx = skyCanvas.getContext('2d');
  const grad = sctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#4A82C4');
  grad.addColorStop(0.38, '#9FC5E8');
  grad.addColorStop(0.50, '#F6EFE4');
  grad.addColorStop(0.56, '#C8BCA8');
  grad.addColorStop(1.0, '#787166');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 256, 128);
  // Disco solar suave para reflejos especulares en techos metálicos y vidrios
  const sunGrad = sctx.createRadialGradient(64, 34, 2, 64, 34, 26);
  sunGrad.addColorStop(0, 'rgba(255,252,240,1)');
  sunGrad.addColorStop(0.35, 'rgba(255,244,218,0.55)');
  sunGrad.addColorStop(1, 'rgba(255,244,218,0)');
  sctx.fillStyle = sunGrad;
  sctx.fillRect(0, 0, 256, 128);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  envScene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })));
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  skyGeo.dispose();
  skyTex.dispose();
  pmrem.dispose();
})();

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 240);
camera.position.set(-14, 34, 24);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 8;
controls.maxDistance = 68;
controls.target.set(0.5, 0.8, 0.2);

// Iluminación diurna realista sobre Araure
const mallLights = new THREE.Group();
mallLights.add(new THREE.HemisphereLight(0xF4F8FF, 0x9C9282, 0.95));

const sunLight = new THREE.DirectionalLight(0xFFF4E0, 1.85);
sunLight.position.set(-18, 42, 16);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 6;
sunLight.shadow.camera.far = 105;
sunLight.shadow.camera.left = -28;
sunLight.shadow.camera.right = 28;
sunLight.shadow.camera.top = 26;
sunLight.shadow.camera.bottom = -26;
sunLight.shadow.bias = -0.0003;
sunLight.shadow.normalBias = 0.025;
mallLights.add(sunLight);

const fillLight = new THREE.DirectionalLight(0xCFE0F2, 0.48);
fillLight.position.set(22, 18, -16);
mallLights.add(fillLight);
scene.add(mallLights);

// Luces del Cine
const cinemaLights = new THREE.Group();
cinemaLights.visible = false;
cinemaLights.add(new THREE.HemisphereLight(0x4A3A32, 0x16100D, 0.55));
const screenBounceLight = new THREE.PointLight(0xE08E52, 18, 24, 1.5);
screenBounceLight.position.set(0, 4.2, -5.5);
cinemaLights.add(screenBounceLight);
const aisleLightL = new THREE.PointLight(0xF5B971, 2.2, 10, 2);
aisleLightL.position.set(-1.1, 1.8, 1.2);
cinemaLights.add(aisleLightL);
const aisleLightR = new THREE.PointLight(0xF5B971, 2.2, 10, 2);
aisleLightR.position.set(1.1, 1.8, 1.2);
cinemaLights.add(aisleLightR);
scene.add(cinemaLights);

const camAnim = { active: false, pos: new THREE.Vector3(), target: new THREE.Vector3(), speed: 0.085 };
controls.addEventListener('start', () => { camAnim.active = false; });

function setCameraFov(nextFov) {
  if (camera.fov !== nextFov) {
    camera.fov = nextFov;
    camera.updateProjectionMatrix();
  }
}

function flyTo(pos, target, speed = 0.085) {
  if (reduceMotion) {
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    camAnim.active = false;
    return;
  }
  camAnim.pos.set(pos[0], pos[1], pos[2]);
  camAnim.target.set(target[0], target[1], target[2]);
  camAnim.speed = speed;
  camAnim.active = true;
}

/* -------------------------------------------------------------------------- */
/*  Biblioteca de texturas PBR procedurales realistas (difuso + bump)         */
/* -------------------------------------------------------------------------- */
function _seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeStuccoTextures(baseHex = '#DDD6C9', grain = 18, repeatX = 2, repeatY = 2) {
  const S = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = S;
  c.height = b.height = S;
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);

  const img = ctx.getImageData(0, 0, S, S);
  const bimg = bctx.getImageData(0, 0, S, S);
  const rnd = _seededRand(baseHex.length * 997 + grain);

  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * grain * 2;
    img.data[i]     = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
    const bv = Math.max(0, Math.min(255, 128 + n * 2.2));
    bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = bv;
    bimg.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  // Juntas arquitectónicas sutiles de concreto/friso
  ctx.strokeStyle = 'rgba(40,34,28,0.08)';
  ctx.lineWidth = 1.2;
  bctx.strokeStyle = '#505050';
  bctx.lineWidth = 1.5;
  for (let y = 64; y < S; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(S, y); bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);
  bumpMap.anisotropy = 4;
  return { map, bumpMap };
}

function makeMetalRoofTextures(baseHex = '#4E5B49', seamCount = 24) {
  const S = 512;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = S;
  c.height = b.height = S;
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, S, S);

  // Variación sutil de pátina solar entre paneles metálicos
  const rnd = _seededRand(seamCount * 313 + baseHex.charCodeAt(1));
  const step = S / seamCount;
  for (let i = 0; i < seamCount; i++) {
    const x = i * step;
    const shade = (rnd() - 0.5) * 14;
    ctx.fillStyle = shade > 0 ? `rgba(255,252,240,${shade / 255})` : `rgba(15,18,14,${-shade / 255})`;
    ctx.fillRect(x, 0, step, S);

    // Nervadura standing-seam realista (luz + sombra)
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, 0, 2.2, S);
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(x + 2.2, 0, 2.4, S);

    bctx.fillStyle = '#E8E8E8';
    bctx.fillRect(x, 0, 3, S);
    bctx.fillStyle = '#3A3A3A';
    bctx.fillRect(x + 3, 0, 2, S);
  }

  // Juntas transversales de láminas y micro-granulado atmosférico
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1.5;
  for (let y = 128; y < S; y += 128) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
  }
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 12;
    img.data[i]     = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;
  return { map, bumpMap };
}

function makeHotelFacadeTextures() {
  const W = 512, H = 512;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = W;
  c.height = b.height = H;
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');

  // Concreto arquitectónico cálido del Hotel GH
  ctx.fillStyle = '#877263';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#B8B8B8';
  bctx.fillRect(0, 0, W, H);

  const floors = 8;
  const cols = 10;
  const fh = H / floors;
  const cw = W / cols;
  const rnd = _seededRand(777);

  for (let f = 0; f < floors; f++) {
    const y = f * fh;
    // Losa de entrepiso clara
    ctx.fillStyle = '#C9BEB0';
    ctx.fillRect(0, y, W, fh * 0.24);
    bctx.fillStyle = '#E0E0E0';
    bctx.fillRect(0, y, W, fh * 0.24);

    // Ventanas reflectantes con profundidad interior
    for (let col = 0; col < cols; col++) {
      const x = col * cw + 4;
      const wy = y + fh * 0.28;
      const ww = cw - 8;
      const wh = fh * 0.62;
      const grad = ctx.createLinearGradient(x, wy, x, wy + wh);
      const lit = rnd() > 0.72;
      grad.addColorStop(0, lit ? '#8BA6B8' : '#3C5366');
      grad.addColorStop(0.55, lit ? '#D9C8A9' : '#253542');
      grad.addColorStop(1, '#1B252E');
      ctx.fillStyle = grad;
      ctx.fillRect(x, wy, ww, wh);
      // Marco metálico
      ctx.strokeStyle = '#4A3E36';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, wy, ww, wh);
      bctx.fillStyle = '#383838';
      bctx.fillRect(x, wy, ww, wh);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

function makeSkylightTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, '#EBF3F8');
  grad.addColorStop(0.5, '#F9F7F0');
  grad.addColorStop(1, '#D7E5EE');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Retícula estructural de perfiles de aluminio
  ctx.strokeStyle = 'rgba(90, 98, 92, 0.45)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= S; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeFloorTileTextures(baseHex = '#EFE8DD') {
  const S = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = S;
  c.height = b.height = S;
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#D0D0D0';
  bctx.fillRect(0, 0, S, S);

  const rnd = _seededRand(404);
  const tile = 64;
  for (let y = 0; y < S; y += tile) {
    for (let x = 0; x < S; x += tile) {
      const v = (rnd() - 0.5) * 10;
      ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(60,50,40,${-v / 255})`;
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
    }
  }
  ctx.strokeStyle = 'rgba(120,108,94,0.22)';
  ctx.lineWidth = 1.5;
  bctx.strokeStyle = '#606060';
  bctx.lineWidth = 2;
  for (let i = 0; i <= S; i += tile) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(i, 0); bctx.lineTo(i, S); bctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, i); bctx.lineTo(S, i); bctx.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.5, 0.5);
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(0.5, 0.5);
  return { map, bumpMap };
}

function makeFoliageTexture(baseHex = '#4A6838') {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  const rnd = _seededRand(baseHex.charCodeAt(2) * 53);
  for (let i = 0; i < 420; i++) {
    const x = rnd() * S, y = rnd() * S, r = 2 + rnd() * 5;
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(130,175,88,0.28)' : 'rgba(28,48,22,0.32)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const PBR = {
  oliveRoof:  makeMetalRoofTextures('#4C5A46', 26),
  slateRoof:  makeMetalRoofTextures('#464442', 20),
  whiteRoof:  makeMetalRoofTextures('#ECE9E1', 28),
  stuccoWarm: makeStuccoTextures('#DDD4C7', 16, 2, 2),
  stuccoLight:makeStuccoTextures('#ECE7DF', 14, 2, 2),
  hotelWall:  makeHotelFacadeTextures(),
  skylight:   makeSkylightTexture(),
  floorTileA: makeFloorTileTextures('#EFE7DC'),
  floorTileB: makeFloorTileTextures('#F6F0E6'),
  foliageA:   makeFoliageTexture('#456434'),
  foliageB:   makeFoliageTexture('#587842')
};

/* -------------------------------------------------------------------------- */
/*  Helpers de construcción arquitectónica + textura satelital del suelo      */
/* -------------------------------------------------------------------------- */
function extrudePolygon(pts, depth) {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// Crea un techo piramidal truncado a 4 aguas con láminas metálicas texturizadas y claraboya acristalada
function createHippedRoof(w, d, h, colorHex, skylightW = 0, skylightD = 0) {
  const group = new THREE.Group();
  const isLight = colorHex > 0xB0B0B0;
  const roofTex = isLight ? PBR.whiteRoof : PBR.oliveRoof;
  const mat = new THREE.MeshStandardMaterial({
    color: isLight ? 0xFFFFFF : new THREE.Color(colorHex).lerp(new THREE.Color(0xFFFFFF), 0.35),
    map: roofTex.map,
    bumpMap: roofTex.bumpMap,
    bumpScale: 0.065,
    roughness: isLight ? 0.52 : 0.46,
    metalness: isLight ? 0.22 : 0.36
  });
  const hw = w / 2, hd = d / 2;
  const tw = Math.max(0.4, skylightW ? skylightW / 2 : hw * 0.45);
  const td = Math.max(0.3, skylightD ? skylightD / 2 : hd * 0.28);

  const verts = new Float32Array([
    // Base (y=0): 0:NW, 1:NE, 2:SE, 3:SW
    -hw, 0, -hd,   hw, 0, -hd,   hw, 0,  hd,  -hw, 0,  hd,
    // Cumbrera (y=h): 4:NW, 5:NE, 6:SE, 7:SW
    -tw, h, -td,   tw, h, -td,   tw, h,  td,  -tw, h,  td
  ]);
  const uvs = new Float32Array([
    0, 0,   w * 0.35, 0,   w * 0.35, d * 0.35,   0, d * 0.35,
    0.2, 0.2,   w * 0.28, 0.2,   w * 0.28, d * 0.28,   0.2, d * 0.28
  ]);
  const indices = [
    // Norte
    0, 4, 5,  0, 5, 1,
    // Este
    1, 5, 6,  1, 6, 2,
    // Sur
    2, 6, 7,  2, 7, 3,
    // Oeste
    3, 7, 4,  3, 4, 0,
    // Tapa superior
    4, 7, 6,  4, 6, 5
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const roof = new THREE.Mesh(geo, mat);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  if (skylightW > 0 && skylightD > 0) {
    const sky = new THREE.Mesh(
      new THREE.BoxGeometry(skylightW, 0.16, skylightD),
      new THREE.MeshStandardMaterial({
        color: 0xFFFFFF,
        map: PBR.skylight,
        emissive: 0xFFF4DC,
        emissiveIntensity: 0.14,
        roughness: 0.16,
        metalness: 0.25
      })
    );
    sky.position.y = h + 0.05;
    group.add(sky);
  }
  return group;
}

// Textura HD realista (2048px) del terreno exacto: asfalto granulado con desgaste vehicular,
// aceras, pasos peatonales, vegetación moteada, Av. Trino Meleán, Redoma de Araure y Calle 5.
function makeCampusGroundTexture() {
  const S = 2048;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  // Mapeo mundo (X: -24..+24, Z: -22..+22) -> canvas (0..2048)
  const px = (x) => ((x + 24) / 48) * S;
  const pz = (z) => ((z + 22) / 44) * S;

  // Base urbana cálida-neutra (suelo/entorno de Araure)
  ctx.fillStyle = '#C4BDB0';
  ctx.fillRect(0, 0, S, S);

  // Áreas verdes principales (Redoma NW, márgenes de Av. Trino Meleán, borde oeste Lanceros, sur)
  const fillPoly = (pts, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    pts.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(px(x), pz(z)) : ctx.lineTo(px(x), pz(z))));
    ctx.closePath();
    ctx.fill();
  };

  // Parcela verde/tierra suroeste y alrededor de Redoma
  fillPoly([[-24, -22], [-13, -22], [-15, -10], [-24, -8]], '#5C7247');
  fillPoly([[-24, -4], [-17, -4], [-10, 18], [-24, 22]], '#788563');
  fillPoly([[15, -22], [24, -22], [24, 22], [11.5, 22]], '#C7C0B2');

  // Gran plataforma asfaltada del Estacionamiento del C.C. Buenaventura
  fillPoly([
    [5.8, -14.2], [-4.5, -13.4], [-16.6, -9.2], [-17.6, -5.8],
    [-16.4, -0.8], [-14.2, 3.0], [-10.0, 3.6], [4.6, 5.2], [5.8, -14.2]
  ], '#5B5B59');

  // Explanada sur frente a Hotel GH y entrada del anexo blanco (adoquín/concreto claro)
  fillPoly([
    [-10.5, 3.4], [4.6, 5.0], [5.2, 16.5], [-10.0, 18.0], [-12.0, 8.5]
  ], '#ABA498');

  // Plataforma gris del edificio principal C.C. Buenaventura
  fillPoly([
    [14.2, -16.8], [6.2, -16.8], [4.2, 13.5], [11.2, 14.2], [14.2, -16.8]
  ], '#4F4E4B');

  // --- VÍAS REALES ---
  const strokeRoad = (pts, wMeters, col) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = (wMeters / 48) * S;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(px(x), pz(z)) : ctx.lineTo(px(x), pz(z))));
    ctx.stroke();
  };

  // Redoma de Araure (arco vial noroeste)
  ctx.strokeStyle = '#6E6D68';
  ctx.lineWidth = 68;
  ctx.beginPath();
  ctx.arc(px(-19.5), pz(-14.8), (5.8 / 48) * S, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#4B653B';
  ctx.beginPath();
  ctx.arc(px(-19.5), pz(-14.8), (4.3 / 48) * S, 0, Math.PI * 2);
  ctx.fill();

  // Av. Trino Meleán (Troncal 5, doble vía diagonal arriba)
  strokeRoad([[-15.5, -12.6], [-6, -15.8], [6, -19.8]], 3.2, '#696864');
  strokeRoad([[-15.5, -12.6], [-6, -15.8], [6, -19.8]], 0.55, '#597246'); // isla central verde

  // Av. Lanceros de Araure / Calle 7 (borde izquierdo curvando al sur)
  strokeRoad([[-17.8, -9.2], [-18.4, -4.5], [-16.6, 1.5], [-13.2, 9.5], [-9.2, 18.8]], 2.9, '#6C6B67');
  strokeRoad([[-17.8, -9.2], [-18.4, -4.5], [-16.6, 1.5], [-13.2, 9.5], [-9.2, 18.8]], 0.35, '#C4BDB0');

  // Calle 5 (C. 5, pegada a todo el costado Este del mall, inclinación real ~6.5° NE→SW)
  strokeRoad([[15.9, -20.5], [14.7, -8], [13.3, 4], [11.5, 19.5]], 2.4, '#646360');
  ctx.strokeStyle = 'rgba(255,253,249,0.52)';
  ctx.lineWidth = 4;
  ctx.setLineDash([24, 20]);
  ctx.beginPath();
  ctx.moveTo(px(15.9), pz(-20.5));
  ctx.lineTo(px(11.5), pz(19.5));
  ctx.stroke();
  ctx.setLineDash([]);

  // Micro-textura fotorrealista de asfalto, concreto y césped (ruido granular + manchas orgánicas)
  const rnd = _seededRand(2026);
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 256;
  grainCanvas.height = 256;
  const gctx = grainCanvas.getContext('2d');
  const gimg = gctx.createImageData(256, 256);
  for (let i = 0; i < gimg.data.length; i += 4) {
    const v = rnd() > 0.5 ? 255 : 0;
    gimg.data[i] = gimg.data[i + 1] = gimg.data[i + 2] = v;
    gimg.data[i + 3] = Math.floor(rnd() * 26);
  }
  gctx.putImageData(gimg, 0, 0);
  const grainPat = ctx.createPattern(grainCanvas, 'repeat');
  ctx.fillStyle = grainPat;
  ctx.fillRect(0, 0, S, S);

  // Variación orgánica sutil (desgaste de cauchos en estacionamiento y parches de vegetación)
  for (let i = 0; i < 240; i++) {
    const rx = rnd() * S, ry = rnd() * S, rr = 14 + rnd() * 55;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,250,240,0.032)' : 'rgba(20,20,18,0.042)';
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- RAYADO PIXEL-PERFECT DEL ESTACIONAMIENTO (compartido 1:1 con PARK_GRID) ---
  ctx.save();
  ctx.strokeStyle = 'rgba(246, 242, 234, 0.72)';
  ctx.lineWidth = 2.6;

  const drawStallRow = (xStart, zStart, stallW, stallD, tilt, count, hasWhiteIsland = false) => {
    const length = stallW * count;
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const nx = -sin, nz = cos;

    // Eje central de la fila doble
    ctx.beginPath();
    ctx.moveTo(px(xStart), pz(zStart));
    ctx.lineTo(px(xStart - cos * length), pz(zStart + sin * length));
    if (hasWhiteIsland) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 240, 232, 0.94)';
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.stroke();
    }

    // Líneas divisorias exactas de cada puesto + topes de concreto (wheel-stops)
    for (let i = 0; i <= count; i++) {
      const t = i * stallW;
      const cx = xStart - cos * t;
      const cz = zStart + sin * t;
      ctx.beginPath();
      ctx.moveTo(px(cx - nx * stallD), pz(cz - nz * stallD));
      ctx.lineTo(px(cx + nx * stallD), pz(cz + nz * stallD));
      ctx.stroke();

      // Tope de concreto en el frente de cada puesto (ambos lados del eje)
      if (i < count) {
        const mc = (i + 0.5) * stallW;
        const mx = xStart - cos * mc;
        const mz = zStart + sin * mc;
        ctx.save();
        ctx.strokeStyle = 'rgba(215, 210, 202, 0.65)';
        ctx.lineWidth = 3.5;
        [-1, 1].forEach((side) => {
          const sx = mx + nx * side * 0.14;
          const sz = mz + nz * side * 0.14;
          ctx.beginPath();
          ctx.moveTo(px(sx - cos * (stallW * 0.3)), pz(sz + sin * (stallW * 0.3)));
          ctx.lineTo(px(sx + cos * (stallW * 0.3)), pz(sz - sin * (stallW * 0.3)));
          ctx.stroke();
        });
        ctx.restore();
      }
    }

    // Remates/brocales de concreto en los extremos de cada fila doble
    [0, length].forEach((endT) => {
      const ex = xStart - cos * endT;
      const ez = zStart + sin * endT;
      ctx.save();
      ctx.fillStyle = '#B8B2A6';
      ctx.beginPath();
      ctx.arc(px(ex), pz(ez), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  };

  // Bloque Norte siguiendo la diagonal de Av. Trino Meleán (/)
  drawStallRow(2.2, -13.6, 0.68, 0.82, 0.24, 11, false);

  // 6 filas dobles principales del estacionamiento central (100% sincronizadas con PARK_GRID)
  PARK_GRID.rows.forEach((row) => {
    drawStallRow(row.base[0], row.base[1], PARK_GRID.stallW, PARK_GRID.stallD, PARK_GRID.tilt, PARK_GRID.stallsPerRow, row.hasWhiteIsland);
  });

  // Flechas direccionales sutiles en los pasillos vehiculares entre filas
  ctx.fillStyle = 'rgba(245, 240, 232, 0.32)';
  for (let r = 0; r < PARK_GRID.rows.length - 1; r++) {
    const rA = PARK_GRID.rows[r], rB = PARK_GRID.rows[r + 1];
    const midX = (rA.base[0] + rB.base[0]) * 0.5;
    const midZ = (rA.base[1] + rB.base[1]) * 0.5;
    const dir = r % 2 === 0 ? -1 : 1;
    [3.0, 8.2].forEach((dist) => {
      const ax = midX - Math.cos(PARK_GRID.tilt) * dist;
      const az = midZ + Math.sin(PARK_GRID.tilt) * dist;
      ctx.save();
      ctx.translate(px(ax), pz(az));
      ctx.rotate(-PARK_GRID.tilt + (dir < 0 ? Math.PI : 0));
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-4, -2);
      ctx.lineTo(-12, -2);
      ctx.lineTo(-12, 2);
      ctx.lineTo(-4, 2);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  // Columna vertical de puestos pegados a la fachada Oeste del mall (espaciado exacto 0.72)
  for (let i = 0; i <= 18; i++) {
    const z = -9.6 + i * 0.72;
    const x = 4.35 - (z + 9.6) * 0.11;
    ctx.beginPath();
    ctx.moveTo(px(x - 0.52), pz(z));
    ctx.lineTo(px(x + 0.52), pz(z));
    ctx.stroke();
  }

  // Puestos preferenciales (azul PMR) junto a las entradas A, B y C
  ctx.fillStyle = 'rgba(56, 120, 186, 0.55)';
  [[-9.24, 4.31], [-2.76, 3.60], [3.00, 2.96]].forEach(([z, x]) => {
    ctx.fillRect(px(x - 0.45), pz(z - 0.28), 34, 24);
  });

  // Pasos peatonales (cebras) frente a los accesos A, B y C
  ctx.fillStyle = 'rgba(248, 244, 236, 0.78)';
  [MALL_ENTRANCES.A, MALL_ENTRANCES.B, MALL_ENTRANCES.C].forEach(([ex, ez]) => {
    for (let s = -2; s <= 2; s++) {
      ctx.fillRect(px(ex - 1.35), pz(ez + s * 0.24) - 2, 26, 5);
    }
  });
  ctx.restore();

  // Rotonda circular frente al Hotel GH Buenaventura
  ctx.fillStyle = '#6A6965';
  ctx.beginPath();
  ctx.arc(px(-0.2), pz(6.5), (1.35 / 48) * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#DDD7CC';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#4E6D3D';
  ctx.beginPath();
  ctx.arc(px(-0.2), pz(6.5), (0.62 / 48) * S, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;

  // Carga mosaico satelital ULTRA-HD (Zoom 19, ~0.29 m/px) de C.C. Buenaventura (Araure: 9.5804° N, -69.2180° W)
  // proyectado sobre los 648×594 m del terreno extendido (72×66 u) para cubrir sin bordes visibles.
  (() => {
    const LAT = 9.5804;
    const LON = -69.2180;
    const ZOOM = 19;
    const n = Math.pow(2, ZOOM);
    const latRad = (LAT * Math.PI) / 180;
    const fx = ((LON + 180) / 360) * n;
    const fy = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

    const metersPerTile = (40075016.686 * Math.cos(latRad)) / n; // ~75.37 m/tile en Araure
    const worldW = 72 * 9; // 648 m
    const worldH = 66 * 9; // 594 m
    const tilesW = worldW / metersPerTile;
    const tilesH = worldH / metersPerTile;

    const minTx = Math.floor(fx - tilesW / 2);
    const maxTx = Math.floor(fx + tilesW / 2);
    const minTy = Math.floor(fy - tilesH / 2);
    const maxTy = Math.floor(fy + tilesH / 2);

    const satCanvas = document.createElement('canvas');
    satCanvas.width = S;
    satCanvas.height = S;
    const sctx = satCanvas.getContext('2d');
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    let loaded = 0;
    const total = (maxTx - minTx + 1) * (maxTy - minTy + 1);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const sub = (tx + ty) & 3;
        img.onload = () => {
          const dx = ((tx - (fx - tilesW / 2)) / tilesW) * S;
          const dy = ((ty - (fy - tilesH / 2)) / tilesH) * S;
          const dw = (1 / tilesW) * S + 1;
          const dh = (1 / tilesH) * S + 1;
          sctx.drawImage(img, dx, dy, dw, dh);
          loaded++;
          if (loaded === total || loaded % 8 === 0) {
            ctx.drawImage(satCanvas, 0, 0);
            tex.needsUpdate = true;
          }
        };
        img.src = `https://mt${sub}.google.com/vt/lyrs=s&x=${tx}&y=${ty}&z=${ZOOM}`;
      }
    }
  })();

  return tex;
}

function makeLabelTexture(text, bg = '#2E2019', fg = '#FFFDF9', sub = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = sub ? 156 : 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(8, 8, c.width - 16, c.height - 16, 26);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.font = '700 38px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, sub ? 58 : c.height / 2 + 2);
  if (sub) {
    ctx.font = '500 24px "Onest", sans-serif';
    ctx.fillStyle = '#E6D5C3';
    ctx.fillText(sub, c.width / 2, 108);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const _CAR_SHARED = (() => {
  const wheelGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.056, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.06, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const lampGeo = new THREE.BoxGeometry(0.09, 0.036, 0.02);
  return {
    wheelGeo,
    rimGeo,
    lampGeo,
    cabinMat: new THREE.MeshStandardMaterial({ color: 0x1E262E, roughness: 0.12, metalness: 0.55 }),
    wheelMat: new THREE.MeshStandardMaterial({ color: 0x1A1918, roughness: 0.9 }),
    rimMat: new THREE.MeshStandardMaterial({ color: 0xC8CDD2, roughness: 0.28, metalness: 0.72 }),
    trimMat: new THREE.MeshStandardMaterial({ color: 0x262524, roughness: 0.75 }),
    headMat: new THREE.MeshStandardMaterial({ color: 0xFFF7E2, emissive: 0xFFF2C8, emissiveIntensity: 0.6, roughness: 0.2 }),
    tailMat: new THREE.MeshStandardMaterial({ color: 0xC82820, emissive: 0xB81D16, emissiveIntensity: 0.55, roughness: 0.25 })
  };
})();

function createStylizedCar(bodyColor, isUserCar = false) {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: isUserCar ? 0.2 : 0.3,
    metalness: isUserCar ? 0.42 : 0.32
  });

  // Parachoques / zócalo oscuro inferior
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.055, 0.76), _CAR_SHARED.trimMat);
  skirt.position.y = 0.075;
  car.add(skirt);

  // Carrocería principal
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.135, 0.74), bodyMat);
  chassis.position.y = 0.155;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  car.add(chassis);

  // Cabina acristalada + techo del color del vehículo
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.115, 0.40), _CAR_SHARED.cabinMat);
  cabin.position.set(0, 0.265, -0.03);
  cabin.castShadow = true;
  car.add(cabin);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.025, 0.30), bodyMat);
  roofCap.position.set(0, 0.328, -0.04);
  car.add(roofCap);

  // Faros delanteros (+Z) y luces traseras (-Z)
  [-0.15, 0.15].forEach((lx) => {
    const hl = new THREE.Mesh(_CAR_SHARED.lampGeo, _CAR_SHARED.headMat);
    hl.position.set(lx, 0.165, 0.372);
    const tl = new THREE.Mesh(_CAR_SHARED.lampGeo, _CAR_SHARED.tailMat);
    tl.position.set(lx, 0.165, -0.372);
    car.add(hl, tl);
  });

  // 4 ruedas con rines metálicos
  [[-0.225, 0.072, 0.22], [0.225, 0.072, 0.22], [-0.225, 0.072, -0.22], [0.225, 0.072, -0.22]].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(_CAR_SHARED.wheelGeo, _CAR_SHARED.wheelMat);
    w.position.set(x, y, z);
    const r = new THREE.Mesh(_CAR_SHARED.rimGeo, _CAR_SHARED.rimMat);
    r.position.set(x, y, z);
    car.add(w, r);
  });

  if (isUserCar) {
    const pinTex = makeLabelTexture('TU CARRO', '#A0704F', '#FFFDF9');
    const pin = new THREE.Sprite(new THREE.SpriteMaterial({ map: pinTex, transparent: true }));
    pin.scale.set(2.3, 0.54, 1);
    pin.position.set(0, 1.55, 0);
    pin.name = 'userCarPin';
    car.add(pin);
  }
  return car;
}

/* -------------------------------------------------------------------------- */
/*  1. RÉPLICA EXACTA 3D DE C.C. BUENAVENTURA                                 */
/* -------------------------------------------------------------------------- */
const mallGroup = new THREE.Group();
scene.add(mallGroup);

const terrainGroup = new THREE.Group();
const levelAgricola = new THREE.Group();
const levelGranero = new THREE.Group();
const roofGroup = new THREE.Group(); // Los 5 techos icónicos reales (se levantan/ocultan al explorar interior)
mallGroup.add(terrainGroup, levelAgricola, levelGranero, roofGroup);

const levelTargetY = { agricola: 0.12, granero: 2.35, roof: 4.55 };
levelAgricola.position.y = levelTargetY.agricola;
levelGranero.position.y = levelTargetY.granero;
roofGroup.position.y = levelTargetY.roof;

const interactiveMeshes = [];
const storeObjects = new Map();
const offerBeacons = [];
const bayObjects = new Map();

// --- TERRENO SATELITAL, ENTORNO, BÓVEDAS BLANCAS, HOTEL GH, ANEXO BLANCO Y PARKING ---
{
  // Plano exterior extendido para evitar bordes visibles al alejar la Vista aérea
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({
      color: 0xC4BDB0,
      map: PBR.stuccoWarm.map,
      roughness: 0.96
    })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  terrainGroup.add(outerGround);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 66),
    new THREE.MeshStandardMaterial({
      map: makeCampusGroundTexture(),
      bumpMap: PBR.stuccoWarm.bumpMap,
      bumpScale: 0.015,
      roughness: 0.9,
      metalness: 0.03
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  terrainGroup.add(ground);

  // Árboles perimetrales realistas con copas orgánicas multicapa y follaje texturizado
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5C4332, roughness: 0.92 });
  const leafMatA = new THREE.MeshStandardMaterial({ map: PBR.foliageA, roughness: 0.84 });
  const leafMatB = new THREE.MeshStandardMaterial({ map: PBR.foliageB, roughness: 0.84 });
  const trees = [
    [-19.5, -14.8, 1.3], [-18.2, -13.6, 1.0], [-20.8, -15.6, 1.1],
    [-13.5, -12.6, 0.85], [-11.5, -13.2, 0.9], [-9.2, -13.8, 0.8], [-6.8, -14.4, 0.95],
    [-3.5, -15.2, 0.9], [-0.5, -16.0, 0.85], [2.4, -16.8, 0.9],
    [-0.2, 6.5, 0.65], // Árbol exacto en la rotonda del Hotel GH
    [-16.2, -1.8, 0.95], [-17.4, 4.5, 1.05], [-15.2, 8.8, 1.1], [-13.4, 12.2, 1.0],
    [-9.2, 4.6, 0.72], [-7.8, 5.1, 0.68], [15.4, -12.0, 0.7], [14.5, -3.5, 0.7], [13.8, 4.0, 0.7]
  ];
  const crownGeo = new THREE.SphereGeometry(0.56, 12, 10);
  trees.forEach(([x, z, s], idx) => {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.15 * s, 0.75 * s, 8), trunkMat);
    tr.position.set(x, 0.37 * s, z);
    tr.castShadow = true;
    const mat = idx % 2 ? leafMatA : leafMatB;
    const canopy = new THREE.Group();
    canopy.position.set(x, 1.0 * s, z);
    [
      [0, 0.12, 0, 1.05],
      [0.32, -0.04, 0.2, 0.78],
      [-0.3, -0.02, 0.18, 0.74],
      [0.04, -0.05, -0.32, 0.76]
    ].forEach(([ox, oy, oz, r]) => {
      const puff = new THREE.Mesh(crownGeo, mat);
      puff.position.set(ox * s, oy * s, oz * s);
      puff.scale.set(r * s, r * 0.82 * s, r * s);
      puff.castShadow = true;
      puff.receiveShadow = true;
      canopy.add(puff);
    });
    terrainGroup.add(tr, canopy);
  });

  // 4 BÓVEDAS BLANCAS ICÓNICAS calibradas sobre la foto satelital + zócalo de acera y costillas estructurales
  const vaultsGroup = new THREE.Group();
  vaultsGroup.position.set(-14.1, 0, -5.8);
  vaultsGroup.rotation.y = -0.14;
  const vaultMat = new THREE.MeshStandardMaterial({
    color: 0xF5F3EE,
    map: PBR.whiteRoof.map,
    bumpMap: PBR.whiteRoof.bumpMap,
    bumpScale: 0.04,
    roughness: 0.38,
    metalness: 0.24
  });
  const vaultWallMat = new THREE.MeshStandardMaterial({
    color: 0xE2DDD5,
    map: PBR.stuccoLight.map,
    bumpMap: PBR.stuccoLight.bumpMap,
    bumpScale: 0.02,
    roughness: 0.78
  });
  const vaultPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 0.14, 3.8),
    new THREE.MeshStandardMaterial({ color: 0xD4CEC4, map: PBR.stuccoWarm.map, roughness: 0.85 })
  );
  vaultPlinth.position.y = 0.07;
  vaultPlinth.receiveShadow = true;
  vaultsGroup.add(vaultPlinth);
  for (let i = 0; i < 4; i++) {
    const vx = -2.25 + i * 1.5;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.85, 3.25), vaultWallMat);
    base.position.set(vx, 0.50, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 3.28, 20, 1, false, 0, Math.PI),
      vaultMat
    );
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = Math.PI / 2;
    arch.position.set(vx, 0.92, 0);
    arch.castShadow = true;
    vaultsGroup.add(base, arch);
  }
  terrainGroup.add(vaultsGroup);

  // SantoPadre® Comida Mexicana y Tacos (edificio + terraza con acera, toldo y mesas con sombrilla)
  const santoGroup = new THREE.Group();
  santoGroup.position.set(-11.6, 0, -8.8);
  santoGroup.rotation.y = -0.18;
  const santoPad = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.14, 2.5),
    new THREE.MeshStandardMaterial({ color: 0xCFC8BC, map: PBR.stuccoWarm.map, roughness: 0.86 })
  );
  santoPad.position.set(0, 0.07, 0.25);
  santoPad.receiveShadow = true;
  const santo = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.95, 1.5),
    new THREE.MeshStandardMaterial({
      color: 0xEFE7DA,
      map: PBR.stuccoLight.map,
      bumpMap: PBR.stuccoLight.bumpMap,
      bumpScale: 0.025,
      roughness: 0.76
    })
  );
  santo.position.set(0, 0.61, 0);
  santo.castShadow = true;
  santo.receiveShadow = true;
  const santoRoof = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.14, 1.72),
    new THREE.MeshStandardMaterial({ color: 0x3A2E28, roughness: 0.65, metalness: 0.2 })
  );
  santoRoof.position.set(0, 1.14, 0);
  santoRoof.castShadow = true;
  const santoAwning = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.06, 0.65),
    new THREE.MeshStandardMaterial({ color: 0xB85636, roughness: 0.7 })
  );
  santoAwning.position.set(0, 0.88, 1.02);
  santoAwning.rotation.x = 0.22;
  santoAwning.castShadow = true;
  santoGroup.add(santoPad, santo, santoRoof, santoAwning);
  terrainGroup.add(santoGroup);

  // Restaurante Asados OK CA (borde sur del estacionamiento + terraza, acera, pérgola y sombrillas)
  const asadosGroup = new THREE.Group();
  asadosGroup.position.set(-6.8, 0, 4.4);
  asadosGroup.rotation.y = -0.06;
  const asadosPad = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 0.14, 2.7),
    new THREE.MeshStandardMaterial({ color: 0xCFC8BC, map: PBR.stuccoWarm.map, roughness: 0.86 })
  );
  asadosPad.position.set(0, 0.07, -0.15);
  asadosPad.receiveShadow = true;
  const asados = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.92, 1.6),
    new THREE.MeshStandardMaterial({
      color: 0xDFCFC0,
      map: PBR.stuccoWarm.map,
      bumpMap: PBR.stuccoWarm.bumpMap,
      bumpScale: 0.025,
      roughness: 0.78
    })
  );
  asados.position.set(0, 0.6, 0);
  asados.castShadow = true;
  asados.receiveShadow = true;
  const asadosRoof = new THREE.Mesh(
    new THREE.BoxGeometry(3.42, 0.14, 1.82),
    new THREE.MeshStandardMaterial({ color: 0x4A3A30, roughness: 0.62, metalness: 0.2 })
  );
  asadosRoof.position.set(0, 1.12, 0);
  asadosRoof.castShadow = true;
  const asadosCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.06, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x8F4D36, roughness: 0.68 })
  );
  asadosCanopy.position.set(0, 0.86, -1.08);
  asadosCanopy.rotation.x = -0.18;
  asadosCanopy.castShadow = true;
  asadosGroup.add(asadosPad, asados, asadosRoof, asadosCanopy);
  terrainGroup.add(asadosGroup);

  // HOTEL GH BUENAVENTURA (Torre GH con fachada acristalada realista + marquesina porte-cochère)
  const hotelGroup = new THREE.Group();
  hotelGroup.position.set(1.6, 0, 9.7);
  hotelGroup.rotation.y = 0.44;

  const hotelPodium = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 1.6, 6.2),
    new THREE.MeshStandardMaterial({
      color: 0xD8CEC0,
      map: PBR.stuccoWarm.map,
      bumpMap: PBR.stuccoWarm.bumpMap,
      bumpScale: 0.03,
      roughness: 0.74
    })
  );
  hotelPodium.position.set(0, 0.8, 0);
  hotelPodium.castShadow = true;
  hotelPodium.receiveShadow = true;

  // Marquesina porte-cochère de ingreso frente a la rotonda del Hotel GH
  const porteSlab = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.16, 1.65),
    new THREE.MeshStandardMaterial({ color: 0xEAE4DA, roughness: 0.45, metalness: 0.2 })
  );
  porteSlab.position.set(-0.6, 1.28, -3.7);
  porteSlab.castShadow = true;
  const porteColGeo = new THREE.CylinderGeometry(0.08, 0.09, 1.28, 10);
  const porteColMat = new THREE.MeshStandardMaterial({ color: 0x4E4A46, roughness: 0.4, metalness: 0.6 });
  [[-1.45, -4.3], [0.25, -4.3]].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(porteColGeo, porteColMat);
    col.position.set(cx, 0.64, cz);
    col.castShadow = true;
    hotelGroup.add(col);
  });
  hotelGroup.add(porteSlab);

  const hotelShaft = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 4.8, 4.2),
    new THREE.MeshStandardMaterial({
      color: 0xFFFFFF,
      map: PBR.hotelWall.map,
      bumpMap: PBR.hotelWall.bumpMap,
      bumpScale: 0.04,
      roughness: 0.36,
      metalness: 0.28
    })
  );
  hotelShaft.position.set(-0.2, 3.8, -0.3);
  hotelShaft.castShadow = true;
  hotelShaft.receiveShadow = true;

  const hotelCrown = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 0.45, 4.35),
    new THREE.MeshStandardMaterial({
      color: 0xDDD5C9,
      map: PBR.stuccoLight.map,
      roughness: 0.62
    })
  );
  hotelCrown.position.set(-0.2, 6.3, -0.3);
  hotelCrown.castShadow = true;

  // Cuerpo bajo conectando Hotel GH hacia el ala sur del mall
  const hotelBridge = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.9, 2.8),
    new THREE.MeshStandardMaterial({
      color: 0x8C857D,
      map: PBR.stuccoWarm.map,
      bumpMap: PBR.stuccoWarm.bumpMap,
      bumpScale: 0.025,
      roughness: 0.78
    })
  );
  hotelBridge.position.set(2.2, 0.95, 2.5);
  hotelBridge.castShadow = true;
  hotelBridge.receiveShadow = true;

  hotelGroup.add(hotelPodium, hotelShaft, hotelCrown, hotelBridge);
  terrainGroup.add(hotelGroup);

  /* ------------------------------------------------------------------------ */
  /*  INFRAESTRUCTURA URBANA 3D DETALLADA:                                    */
  /*  Calles, aceras, brocales, islas, postes LED, palmeras, garitas, bancos  */
  /* ------------------------------------------------------------------------ */
  {
    const urbanGroup = new THREE.Group();
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0xBDB7AC,
      map: PBR.stuccoWarm.map,
      bumpMap: PBR.stuccoWarm.bumpMap,
      bumpScale: 0.025,
      roughness: 0.88
    });
    const sidewalkTileMat = new THREE.MeshStandardMaterial({
      color: 0xD2CBC0,
      map: PBR.floorTileA.map,
      bumpMap: PBR.floorTileA.bumpMap,
      bumpScale: 0.015,
      roughness: 0.82
    });
    const yellowCurbMat = new THREE.MeshStandardMaterial({ color: 0xC8962E, roughness: 0.72 });
    const whiteCurbMat = new THREE.MeshStandardMaterial({ color: 0xE2DDD4, roughness: 0.78 });
    const grassIslandMat = new THREE.MeshStandardMaterial({ map: PBR.foliageB, roughness: 0.9 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x7A8086, roughness: 0.36, metalness: 0.72 });
    const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0x32363A, roughness: 0.42, metalness: 0.6 });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xFFF8E6,
      emissive: 0xFFE9B3,
      emissiveIntensity: 0.95,
      roughness: 0.2
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7B5438, roughness: 0.78 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2E3134, roughness: 0.42, metalness: 0.65 });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7E6B5A, roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ map: PBR.foliageA, roughness: 0.76, side: THREE.DoubleSide });

    // Helper: segmento recto de acera/brocal/isla elevada entre puntos
    const addCurbStrip = (pts, width, height, topMat, edgeMat = null) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const ang = Math.atan2(dx, dz);
        const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(width, height, len + width * 0.25), topMat);
        seg.position.set(mx, height * 0.5, mz);
        seg.rotation.y = ang;
        seg.castShadow = true;
        seg.receiveShadow = true;
        urbanGroup.add(seg);
        if (edgeMat) {
          const edge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, height * 0.55, len + width * 0.22), edgeMat);
          edge.position.set(mx, height * 0.28, mz);
          edge.rotation.y = ang;
          urbanGroup.add(edge);
        }
      }
    };

    // Helper: poste de alumbrado LED realista (simple o doble brazo)
    const polePlinthGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.26, 8);
    const addStreetLamp = (x, z, rotY = 0, dual = false, h = 2.15) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      const plinth = new THREE.Mesh(polePlinthGeo, concreteMat);
      plinth.position.y = 0.13;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.052, h, 8), poleMat);
      mast.position.y = h * 0.5 + 0.14;
      mast.castShadow = true;
      g.add(plinth, mast);

      const sides = dual ? [-1, 1] : [1];
      sides.forEach((s) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.035), poleMat);
        arm.position.set(s * 0.20, h + 0.10, 0);
        arm.rotation.z = s * 0.18;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.12), lampHeadMat);
        head.position.set(s * 0.39, h + 0.13, 0);
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.09), lampGlowMat);
        lens.position.set(s * 0.39, h + 0.098, 0);
        g.add(arm, head, lens);
      });
      urbanGroup.add(g);
    };

    // Helper: palmera tropical (chaguaramo/palma real de Araure)
    const frondGeo = new THREE.ConeGeometry(0.16, 1.05, 4);
    frondGeo.scale(1, 1, 0.24);
    frondGeo.translate(0, 0.52, 0);
    const addPalmTree = (x, z, h = 2.35) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.125, h, 8), palmTrunkMat);
      trunk.position.y = h * 0.5;
      trunk.castShadow = true;
      g.add(trunk);
      const crown = new THREE.Group();
      crown.position.y = h;
      for (let i = 0; i < 7; i++) {
        const f = new THREE.Mesh(frondGeo, palmLeafMat);
        const a = (i / 7) * Math.PI * 2 + (x * 0.7);
        f.rotation.order = 'YXZ';
        f.rotation.y = a;
        f.rotation.x = 1.08 + (i % 2) * 0.18;
        f.castShadow = true;
        crown.add(f);
      }
      g.add(crown);
      urbanGroup.add(g);
    };

    // Helper: marquesina arquitectónica de acceso (Accesos A, B, C)
    const addEntryCanopy = (x, z, width = 2.5) => {
      const g = new THREE.Group();
      g.position.set(x, 0.14, z);
      g.rotation.y = MALL_TILT;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.16, width),
        new THREE.MeshStandardMaterial({ color: 0x3D3935, roughness: 0.45, metalness: 0.35 })
      );
      slab.position.set(-0.55, 1.48, 0);
      slab.castShadow = true;
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(1.58, 0.05, width + 0.04),
        new THREE.MeshStandardMaterial({ color: 0xEFE7DC, emissive: 0xFFF2D6, emissiveIntensity: 0.35, roughness: 0.3 })
      );
      trim.position.set(-0.55, 1.38, 0);
      g.add(slab, trim);
      [-width * 0.42, width * 0.42].forEach((cz) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.45, 10), darkMetalMat);
        col.position.set(-1.12, 0.725, cz);
        col.castShadow = true;
        g.add(col);
      });
      urbanGroup.add(g);
    };

    // Helper: garita/caseta de control vehicular con barrera rayada roja y blanca
    const addAccessBooth = (x, z, rotY = 0) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      // Isla elevada de la garita
      const island = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 2.3), concreteMat);
      island.position.y = 0.07;
      island.receiveShadow = true;
      const curbStripe = new THREE.Mesh(new THREE.BoxGeometry(1.49, 0.07, 2.34), yellowCurbMat);
      curbStripe.position.y = 0.04;
      // Caseta
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.92, 0.95), whiteCurbMat);
      box.position.set(0, 0.60, 0);
      box.castShadow = true;
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.88, 0.34, 0.76),
        new THREE.MeshStandardMaterial({ color: 0x202A33, roughness: 0.12, metalness: 0.6 })
      );
      win.position.set(0, 0.76, 0);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.10, 1.28), darkMetalMat);
      roof.position.set(0, 1.10, 0);
      roof.castShadow = true;
      // Caja de barrera y brazo rayado rojo/blanco
      const gateBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.22), yellowCurbMat);
      gateBox.position.set(0.54, 0.42, 0.72);
      const armMatW = new THREE.MeshStandardMaterial({ color: 0xF7F5F0, roughness: 0.35 });
      const armMatR = new THREE.MeshStandardMaterial({ color: 0xC83428, roughness: 0.38 });
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.045), s % 2 ? armMatW : armMatR);
        seg.position.set(0.75 + s * 0.32, 0.56, 0.72);
        seg.castShadow = true;
        g.add(seg);
      }
      g.add(island, curbStripe, box, win, roof, gateBox);
      urbanGroup.add(g);
    };

    // 1. ACERA / BULEVAR PEATONAL OESTE DEL C.C. BUENAVENTURA (elevado con baldosas, brocal y marquesinas)
    addCurbStrip(
      [[6.35, -15.4], [5.55, -10.8], [4.95, -3.2], [4.15, 4.0], [3.95, 7.2]],
      1.35, 0.14, sidewalkTileMat, concreteMat
    );
    // Marquesinas de acceso A (Daka), B (Atrio Central) y C (Feria/Hotel GH)
    addEntryCanopy(5.65, -10.8, 2.4);
    addEntryCanopy(4.95,  -3.2, 3.1);
    addEntryCanopy(4.15,   4.0, 2.5);

    // Bancas urbanas, jardineras y postes a lo largo del bulevar frontal Oeste
    [-12.6, -8.4, -5.8, -0.6, 1.8, 5.8].forEach((z, idx) => {
      const x = 5.45 - (z + 10.8) * 0.11;
      // Jardinera de concreto con arbusto
      const planter = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.95), concreteMat);
      planter.position.set(x - 0.32, 0.28, z);
      planter.rotation.y = MALL_TILT;
      planter.castShadow = true;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.30, 1), grassIslandMat);
      bush.scale.set(0.95, 0.65, 1.35);
      bush.position.set(x - 0.32, 0.50, z);
      bush.castShadow = true;
      urbanGroup.add(planter, bush);

      // Banca urbana con listones de madera
      const bench = new THREE.Group();
      bench.position.set(x + 0.12, 0.14, z + 0.9);
      bench.rotation.y = MALL_TILT;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.85), woodMat);
      seat.position.y = 0.22;
      const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.20, 0.06), darkMetalMat);
      leg1.position.set(0, 0.10, -0.32);
      const leg2 = leg1.clone();
      leg2.position.z = 0.32;
      bench.add(seat, leg1, leg2);
      urbanGroup.add(bench);

      if (idx % 2 === 0) {
        addStreetLamp(x - 0.45, z - 0.6, MALL_TILT + Math.PI, false, 2.2);
      }
      if (idx === 1 || idx === 3 || idx === 5) {
        addPalmTree(x - 0.35, z - 1.15, 2.45);
      }
    });

    // 2. ISLA CENTRAL BLANCA 3D (FILA 5) + ISLAS DE CABECERA + POSTES LED + TOPES 3D (InstancedMesh)
    const { tilt, stallW, stallD, stallsPerRow, rows } = PARK_GRID;
    const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
    const nxT = -sinT, nzT = cosT;
    const rowLen = stallW * stallsPerRow;

    const wheelStopTransforms = [];
    const bollardTransforms = [];
    const dummy = new THREE.Object3D();

    rows.forEach((row, rIdx) => {
      const [bx, bz] = row.base;
      const ex = bx - cosT * rowLen;
      const ez = bz + sinT * rowLen;

      // Isla blanca central elevada en Fila 5 (firma visual real del estacionamiento)
      if (row.hasWhiteIsland) {
        addCurbStrip([[bx, bz], [ex, ez]], 0.36, 0.13, whiteCurbMat, concreteMat);
        [2.2, 5.8, 9.4].forEach((d) => {
          const lx = bx - cosT * d;
          const lz = bz + sinT * d;
          addStreetLamp(lx, lz, -tilt + Math.PI / 2, true, 2.45);
        });
      }

      // Postes LED dobles en filas alternas (Zona A y Zona B)
      if (rIdx === 0 || rIdx === 2) {
        [3.4, 8.2].forEach((d) => {
          const lx = bx - cosT * d;
          const lz = bz + sinT * d;
          addStreetLamp(lx, lz, -tilt + Math.PI / 2, true, 2.45);
        });
      }

      // Islas de cabecera (remates estilizados de concreto con brocal amarillo en ambos extremos)
      [-0.22, rowLen + 0.22].forEach((endD) => {
        const cx = bx - cosT * endD;
        const cz = bz + sinT * endD;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.10, 14), concreteMat);
        cap.scale.set(0.85, 1, 1.45);
        cap.position.set(cx, 0.05, cz);
        cap.rotation.y = -tilt;
        cap.castShadow = true;
        cap.receiveShadow = true;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.32, 0.045, 14), yellowCurbMat);
        rim.scale.set(0.85, 1, 1.45);
        rim.position.set(cx, 0.024, cz);
        rim.rotation.y = -tilt;
        urbanGroup.add(cap, rim);
      });

      // Recolectar posiciones de topes de concreto 3D (wheel-stops) en los puestos
      for (let i = 0; i < stallsPerRow; i += 2) {
        const mc = (i + 0.5) * stallW;
        const mx = bx - cosT * mc;
        const mz = bz + sinT * mc;
        [-1, 1].forEach((side) => {
          dummy.position.set(mx + nxT * side * 0.15, 0.032, mz + nzT * side * 0.15);
          dummy.rotation.set(0, tilt, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          wheelStopTransforms.push(dummy.matrix.clone());
        });
      }
    });

    // InstancedMesh para todos los topes de concreto 3D del estacionamiento (1 draw call!)
    const stopGeo = new THREE.BoxGeometry(0.42, 0.06, 0.09);
    const stopInst = new THREE.InstancedMesh(stopGeo, whiteCurbMat, wheelStopTransforms.length);
    stopInst.castShadow = true;
    stopInst.receiveShadow = true;
    wheelStopTransforms.forEach((m, idx) => stopInst.setMatrixAt(idx, m));
    stopInst.instanceMatrix.needsUpdate = true;
    urbanGroup.add(stopInst);

    // Garitas de control vehicular con barrera (acceso Norte por Av. Trino Meleán y salida Sur)
    addAccessBooth(3.2, -13.6, -0.35);
    addAccessBooth(-11.4, 3.4, 0.22);

    // 3. CALLES, ISLAS Y ACERAS PERIMETRALES EN 3D
    // Av. Trino Meleán (Troncal 5): isla central elevada con vegetación, palmeras y postes dobles
    const trinoPts = [[-16.5, -12.2], [-9.5, -14.6], [-2.0, -17.1], [6.5, -19.9]];
    addCurbStrip(trinoPts, 0.65, 0.14, grassIslandMat, concreteMat);
    // Acera sur de Av. Trino Meleán separando la avenida del estacionamiento
    addCurbStrip([[-14.5, -10.8], [-5.2, -13.9], [4.8, -17.2]], 0.52, 0.13, concreteMat, yellowCurbMat);
    [[-14.0, -13.1], [-8.5, -14.9], [-2.8, -16.8], [3.0, -18.7]].forEach(([tx, tz], i) => {
      addStreetLamp(tx, tz, 0.32, true, 2.8);
      if (i % 2 === 0) addPalmTree(tx + 1.6, tz - 0.55, 2.75);
    });

    // Redoma de Araure (aro de brocal elevado + jardín central + palmeras)
    const redomaCurb = new THREE.Mesh(
      new THREE.CylinderGeometry(4.25, 4.35, 0.16, 36),
      concreteMat
    );
    redomaCurb.position.set(-19.5, 0.08, -14.8);
    redomaCurb.receiveShadow = true;
    const redomaGrass = new THREE.Mesh(
      new THREE.CylinderGeometry(3.95, 4.10, 0.24, 32),
      grassIslandMat
    );
    redomaGrass.position.set(-19.5, 0.14, -14.8);
    redomaGrass.receiveShadow = true;
    urbanGroup.add(redomaCurb, redomaGrass);
    addPalmTree(-19.5, -14.8, 3.1);
    addPalmTree(-18.4, -15.5, 2.6);
    addPalmTree(-20.4, -14.0, 2.5);

    // Av. Lanceros de Araure (acera/brocal perimetral oeste + postes de alumbrado)
    const lancerosCurb = [[-16.8, -9.0], [-17.2, -4.4], [-15.5, 1.4], [-12.2, 9.2], [-8.4, 18.0]];
    addCurbStrip(lancerosCurb, 0.48, 0.13, concreteMat, yellowCurbMat);
    [[-16.9, -6.5], [-16.3, -1.2], [-14.0, 5.2], [-10.5, 13.5]].forEach(([lx, lz]) => {
      addStreetLamp(lx, lz, 0.25, false, 2.4);
    });

    // Calle 5 (acera perimetral Este del mall + postes)
    const calle5Curb = [[14.8, -19.5], [13.7, -8.0], [12.4, 4.0], [10.8, 18.5]];
    addCurbStrip(calle5Curb, 0.55, 0.13, concreteMat);
    [[14.2, -13.5], [13.4, -5.0], [12.5, 3.5], [11.5, 12.0]].forEach(([cx, cz]) => {
      addStreetLamp(cx, cz, MALL_TILT, false, 2.35);
    });

    // 4. ROTONDA DEL HOTEL GH BUENAVENTURA EN 3D (brocal circular, jardín, palmera y bolardos)
    const rotBase = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.14, 24), concreteMat);
    rotBase.position.set(-0.2, 0.07, 6.5);
    rotBase.castShadow = true;
    rotBase.receiveShadow = true;
    const rotGrass = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.22, 20), grassIslandMat);
    rotGrass.position.set(-0.2, 0.13, 6.5);
    rotGrass.receiveShadow = true;
    urbanGroup.add(rotBase, rotGrass);
    addPalmTree(-0.2, 6.5, 2.25);

    // Bolardos metálicos en la rotonda del Hotel GH y frente a los accesos A, B, C (InstancedMesh)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      dummy.position.set(-0.2 + Math.cos(a) * 1.12, 0.16, 6.5 + Math.sin(a) * 1.12);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bollardTransforms.push(dummy.matrix.clone());
    }
    [MALL_ENTRANCES.A, MALL_ENTRANCES.B, MALL_ENTRANCES.C].forEach(([ex, ez]) => {
      for (let b = -2; b <= 2; b++) {
        dummy.position.set(ex - 0.62, 0.26, ez + b * 0.48);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bollardTransforms.push(dummy.matrix.clone());
      }
    });
    const bollardGeo = new THREE.CylinderGeometry(0.036, 0.042, 0.34, 8);
    const bollardInst = new THREE.InstancedMesh(bollardGeo, darkMetalMat, bollardTransforms.length);
    bollardInst.castShadow = true;
    bollardTransforms.forEach((m, idx) => bollardInst.setMatrixAt(idx, m));
    bollardInst.instanceMatrix.needsUpdate = true;
    urbanGroup.add(bollardInst);

    terrainGroup.add(urbanGroup);
  }

  // GRAN NAVE / GALPÓN BLANCO-CREMA AL SUROESTE DEL HOTEL GH (concreto + techo metálico acanalado)
  const annexGroup = new THREE.Group();
  annexGroup.position.set(-4.3, 0, 11.4);
  annexGroup.rotation.y = 0.37;

  const annexBody = new THREE.Mesh(
    new THREE.BoxGeometry(6.9, 2.4, 10.2),
    new THREE.MeshStandardMaterial({
      color: 0xEDEAE3,
      map: PBR.stuccoLight.map,
      bumpMap: PBR.stuccoLight.bumpMap,
      bumpScale: 0.025,
      roughness: 0.72
    })
  );
  annexBody.position.y = 1.2;
  annexBody.castShadow = true;
  annexBody.receiveShadow = true;

  const annexRoof = createHippedRoof(7.05, 10.3, 0.72, 0xF3F1EC, 0.65, 8.8);
  annexRoof.position.y = 2.4;
  // Anexo escalonado lateral oeste (exacto a la silueta blanca en la foto satelital)
  const annexNotch = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 1.85, 5.2),
    new THREE.MeshStandardMaterial({
      color: 0xEFECE6,
      map: PBR.stuccoLight.map,
      bumpMap: PBR.stuccoLight.bumpMap,
      bumpScale: 0.02,
      roughness: 0.72
    })
  );
  annexNotch.position.set(-4.1, 0.925, -1.5);
  annexNotch.castShadow = true;
  annexNotch.receiveShadow = true;
  annexGroup.add(annexBody, annexRoof, annexNotch);
  terrainGroup.add(annexGroup);

  // Autos decorativos en columna frontal alineados exactamente al centro de su puesto pintado
  const decoColors = [0xE4E0DA, 0x4E5257, 0xA89C8E, 0x7A4E42, 0x3D4B59, 0xD2C8BA];
  [2, 4, 6, 11, 13, 15, 16].forEach((slotIdx, i) => {
    const z = -9.6 + (slotIdx + 0.5) * 0.72;
    const x = 4.35 - (z + 9.6) * 0.11;
    const c = createStylizedCar(decoColors[i % decoColors.length], false);
    c.position.set(x, 0.03, z);
    c.rotation.y = Math.PI / 2 - 0.11;
    terrainGroup.add(c);
  });
  // Algunos autos en el bloque norte (Tiendas Daka) alineados al rayado diagonal (tilt 0.24)
  [2, 5, 8].forEach((col, i) => {
    const t = 0.24;
    const dist = (col + 0.5) * 0.68;
    const perp = 0.41; // lado Sur del eje norte
    const x = 2.2 - Math.cos(t) * dist - Math.sin(t) * perp;
    const z = -13.6 + Math.sin(t) * dist + Math.cos(t) * perp;
    const c = createStylizedCar(decoColors[(i + 2) % decoColors.length], false);
    c.position.set(x, 0.03, z);
    c.rotation.y = t;
    terrainGroup.add(c);
  });

  // Etiquetas geográficas limpias (idénticas a los hitos de la foto satelital)
  const addGeoLabel = (txt, sub, x, y, z, bg = 'rgba(46,32,25,0.82)', scale = 1) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabelTexture(txt, bg, '#FFFDF9', sub), transparent: true }));
    sp.scale.set((sub ? 4.8 : 4.0) * scale, (sub ? 1.32 : 0.88) * scale, 1);
    sp.position.set(x, y, z);
    terrainGroup.add(sp);
  };
  addGeoLabel('AV. TRINO MELEÁN', 'Troncal 5 · Redoma', -5.2, 1.9, -16.8, '#4E3A2F', 1.05);
  addGeoLabel('AV. LANCEROS DE ARAURE', '', -15.6, 1.5, 9.5, '#4E3A2F', 0.92);
  addGeoLabel('CALLE 5', '', 15.8, 1.4, 2.0, '#5A483E', 0.72);
  addGeoLabel('HOTEL GH BUENAVENTURA', 'Torre GH', 1.2, 7.6, 9.2, '#5C3B30', 0.96);
  addGeoLabel('SANTOPADRE®', 'Tacos', -11.4, 2.1, -9.2, '#8F593B', 0.72);
  addGeoLabel('ASADOS OK', '', -6.8, 1.8, 4.4, '#8F593B', 0.68);
  addGeoLabel('TIENDAS DAKA', 'Acceso Norte', 5.2, 3.8, -12.8, '#2C5985', 0.82);

  // Puestos interactivos de estacionamiento (encaje 100% pixel-perfect dentro del rayado blanco)
  const padGeo = new THREE.PlaneGeometry(PARK_GRID.stallW - 0.08, PARK_GRID.stallD - 0.08);
  padGeo.rotateX(-Math.PI / 2);

  PARKING_BAYS.forEach((bay) => {
    const bayGroup = new THREE.Group();
    bayGroup.position.set(bay.x, 0.04, bay.z);

    const padMat = new THREE.MeshStandardMaterial({
      color: bay.occupied ? 0x8F8A82 : 0x6BA65B,
      emissive: bay.occupied ? 0x000000 : 0x3D7A2E,
      emissiveIntensity: bay.occupied ? 0 : 0.34,
      roughness: 0.8,
      transparent: true,
      opacity: bay.occupied ? 0.25 : 0.72
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.rotation.y = bay.rotY;
    pad.userData = {
      kind: 'bay',
      id: bay.id,
      label: `Puesto ${bay.id} · Zona ${bay.zone}`,
      sub: bay.occupied ? 'Ocupado' : 'Disponible · Toca para estacionar'
    };
    bayGroup.add(pad);
    interactiveMeshes.push(pad);

    if (bay.occupied) {
      const car = createStylizedCar(bay.carColor, false);
      car.rotation.y = bay.rotY;
      bayGroup.add(car);
    }

    terrainGroup.add(bayGroup);
    bayObjects.set(bay.id, { bay, group: bayGroup, pad, padMat });
  });
}

// Auto interactivo del usuario
const userCar = createStylizedCar(0xC85A34, true);
userCar.visible = false;
terrainGroup.add(userCar);
const userCarTarget = { x: 0, z: 0, active: false };

function syncUserCar(immediate = false) {
  if (!state.parkedBay) {
    userCar.visible = false;
    userCarTarget.active = false;
  } else {
    const bayObj = bayObjects.get(state.parkedBay);
    if (bayObj) {
      const { bay } = bayObj;
      userCar.visible = true;
      userCar.rotation.y = bay.rotY;
      if (immediate || reduceMotion) {
        userCar.position.set(bay.x, 0.05, bay.z);
        userCarTarget.active = false;
      } else {
        userCar.position.set(bay.x - 1.5, 0.05, bay.z);
        userCarTarget.x = bay.x;
        userCarTarget.z = bay.z;
        userCarTarget.active = true;
      }
    }
  }

  bayObjects.forEach(({ bay, pad, padMat }) => {
    const isMine = state.parkedBay === bay.id;
    const isRec = state.recommendedBay === bay.id;
    if (isMine) {
      padMat.color.setHex(0xC85A34);
      padMat.emissive.setHex(0xA84724);
      padMat.emissiveIntensity = 0.6;
      padMat.opacity = 0.9;
      pad.userData.sub = 'Tu carro está estacionado aquí';
    } else if (isRec && !bay.occupied) {
      padMat.color.setHex(0xE8AE38);
      padMat.emissive.setHex(0xC08314);
      padMat.emissiveIntensity = 0.6;
      padMat.opacity = 0.9;
      pad.userData.sub = 'Recomendado · Más cercano a tu destino';
    } else if (bay.occupied) {
      padMat.color.setHex(0x8F8A82);
      padMat.emissive.setHex(0x000000);
      padMat.emissiveIntensity = 0;
      padMat.opacity = 0.22;
      pad.userData.sub = 'Ocupado';
    } else {
      padMat.color.setHex(0x6BA65B);
      padMat.emissive.setHex(0x3D7A2E);
      padMat.emissiveIntensity = 0.34;
      padMat.opacity = 0.72;
      pad.userData.sub = 'Disponible · Toca para estacionar';
    }
  });
  updateParkBadge();
}

// --- HUELLA EXACTA DEL EDIFICIO C.C. BUENAVENTURA (para pisos interiores) ---
const MALL_FOOTPRINT = [
  [13.8, -16.4], [7.2, -16.4], [6.4, -12.0], [5.8, -10.8],
  [5.0,  -3.5],  [4.3,   2.8], [3.9,   6.4], [4.2,  11.8],
  [7.0,  13.2], [10.4,  11.0], [11.8,  4.8], [12.8, -4.0], [13.8, -12.0]
];

function buildStoreBlock(store, cfg, parentGroup) {
  const st = BV.status(store);
  const hasOffer = BV.offers.some((o) => o.s === store.id);
  const group = new THREE.Group();
  group.position.set(cfg.x, 0.28, cfg.z);

  const tintColor = new THREE.Color(store.tint || '#EFE6DA');
  const catHex = CAT_HEX[store.c] || 0xA0704F;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: st.on ? tintColor : tintColor.clone().multiplyScalar(0.76),
    map: PBR.stuccoLight.map,
    bumpMap: PBR.stuccoLight.bumpMap,
    bumpScale: 0.02,
    emissive: st.on ? new THREE.Color(catHex) : new THREE.Color(0x000000),
    emissiveIntensity: st.on ? 0.12 : 0,
    roughness: 0.55,
    metalness: 0.06
  });

  const h = 1.45;
  const body = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, h, cfg.d), bodyMat);
  body.position.y = h / 2;
  body.rotation.y = MALL_TILT;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData = {
    kind: 'store',
    id: store.id,
    label: store.n,
    sub: `${store.loc} · ${st.on ? 'Abierto' : 'Cerrado'}${hasOffer ? ' · Oferta activa' : ''}`
  };
  group.add(body);
  interactiveMeshes.push(body);

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.w + 0.06, 0.16, cfg.d + 0.06),
    new THREE.MeshStandardMaterial({ color: catHex, roughness: 0.45 })
  );
  trim.position.y = h + 0.08;
  trim.rotation.y = MALL_TILT;
  group.add(trim);

  const signTex = makeLabelTexture(store.n, '#2E2019', '#FFFDF9', store.t);
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex, transparent: true }));
  sign.scale.set(2.9, 0.88, 1);
  sign.position.set(0, h + 0.72, 0);
  sign.name = 'storeSign';
  group.add(sign);

  if (hasOffer) {
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: 0xD9603B, emissive: 0xC84B28, emissiveIntensity: 0.75, roughness: 0.25 })
    );
    beacon.position.set(cfg.w * 0.4, h + 0.52, -cfg.d * 0.35);
    group.add(beacon);
    offerBeacons.push({ mesh: beacon, baseY: h + 0.52, phase: Math.random() * Math.PI * 2 });
  }

  parentGroup.add(group);
  storeObjects.set(store.id, { store, cfg, group, body, bodyMat, sign });
}

// --- NIVEL AGRÍCOLA (Planta Baja) ---
{
  const slab = new THREE.Mesh(
    extrudePolygon(MALL_FOOTPRINT, 0.28),
    new THREE.MeshStandardMaterial({
      color: 0xFFFFFF,
      map: PBR.floorTileA.map,
      bumpMap: PBR.floorTileA.bumpMap,
      bumpScale: 0.015,
      roughness: 0.38,
      metalness: 0.08
    })
  );
  slab.castShadow = true;
  slab.receiveShadow = true;
  levelAgricola.add(slab);

  // Fachada perimetral exterior real (vidrio arquitectónico tintado en planta baja)
  const walls = new THREE.Mesh(
    extrudePolygon(MALL_FOOTPRINT, 2.05),
    new THREE.MeshStandardMaterial({
      color: 0xCFD8DC,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    })
  );
  walls.position.y = 0.28;
  levelAgricola.add(walls);

  BV.stores.forEach((s) => {
    const cfg = STORE_LAYOUT[s.id];
    if (cfg && cfg.floor === 1) buildStoreBlock(s, cfg, levelAgricola);
  });
}

// --- NIVEL GRANERO (Piso 2 + Cinex Local G-181 en Bloque Norte) ---
{
  const slab = new THREE.Mesh(
    extrudePolygon(MALL_FOOTPRINT, 0.26),
    new THREE.MeshStandardMaterial({
      color: 0xFFFFFF,
      map: PBR.floorTileB.map,
      bumpMap: PBR.floorTileB.bumpMap,
      bumpScale: 0.015,
      roughness: 0.36,
      metalness: 0.08
    })
  );
  slab.castShadow = true;
  slab.receiveShadow = true;
  levelGranero.add(slab);

  const walls2 = new THREE.Mesh(
    extrudePolygon(MALL_FOOTPRINT, 1.95),
    new THREE.MeshStandardMaterial({
      color: 0xC8D2D8,
      roughness: 0.16,
      metalness: 0.32,
      transparent: true,
      opacity: 0.3,
      depthWrite: false
    })
  );
  walls2.position.y = 0.26;
  levelGranero.add(walls2);

  BV.stores.forEach((s) => {
    const cfg = STORE_LAYOUT[s.id];
    if (cfg && cfg.floor === 2) buildStoreBlock(s, cfg, levelGranero);
  });

  // CINEX real (Nivel Granero, Local G-181 — extremo Noreste del edificio)
  const cineBlock = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 1.85, 3.8),
    new THREE.MeshStandardMaterial({ color: 0x35251D, emissive: 0x5A3624, emissiveIntensity: 0.24, roughness: 0.45 })
  );
  cineBlock.position.set(10.8, 1.18, -14.1);
  cineBlock.rotation.y = MALL_TILT;
  cineBlock.castShadow = true;
  cineBlock.userData = {
    kind: 'cinema-portal',
    id: 'cinema',
    label: 'Cinex · Buenaventura',
    sub: 'Nivel Granero (Local G-181) · Toca para ver la sala'
  };
  levelGranero.add(cineBlock);
  interactiveMeshes.push(cineBlock);

  const cineSign = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: makeLabelTexture('CINEX', '#A0704F', '#FFFDF9', 'Local G-181 · Ver sala'), transparent: true })
  );
  cineSign.scale.set(3.8, 1.1, 1);
  cineSign.position.set(10.8, 3.3, -14.1);
  levelGranero.add(cineSign);
}

// --- CUBIERTAS ICÓNICAS REALES DEL C.C. BUENAVENTURA (lámina metálica + claraboyas acristaladas) ---
{
  const oliveRoof = 0x4E5B49;   // Techo metálico verde-oliva oscuro exacto de la foto
  const slateRoof = 0x474543;   // Techo gris pizarra del bloque Norte (Cinex/Daka)
  const frameWhite = 0xF5F3EC;  // Claraboyas blancas luminosas
  const parapetMat = new THREE.MeshStandardMaterial({
    color: 0xDBD4C9,
    map: PBR.stuccoWarm.map,
    bumpMap: PBR.stuccoWarm.bumpMap,
    bumpScale: 0.025,
    roughness: 0.78
  });

  // Parapeto perimetral superior
  const parapet = new THREE.Mesh(extrudePolygon(MALL_FOOTPRINT, 0.35), parapetMat);
  parapet.castShadow = true;
  parapet.receiveShadow = true;
  roofGroup.add(parapet);

  // MÓDULO 1: Bloque Norte plano oscuro (Cinex / Tiendas Daka / ColoretesMakeup / Frontuari)
  const northBlock = new THREE.Group();
  northBlock.position.set(10.5, 0.25, -14.0);
  northBlock.rotation.y = MALL_TILT;
  const nbMain = new THREE.Mesh(
    new THREE.BoxGeometry(6.6, 1.25, 4.4),
    new THREE.MeshStandardMaterial({
      color: 0xFFFFFF,
      map: PBR.slateRoof.map,
      bumpMap: PBR.slateRoof.bumpMap,
      bumpScale: 0.05,
      roughness: 0.56,
      metalness: 0.32
    })
  );
  nbMain.position.y = 0.625;
  nbMain.castShadow = true;
  nbMain.receiveShadow = true;
  // Equipos de climatización y volumen superior de salas Cinex
  const cineRoofBox = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.75, 2.8),
    new THREE.MeshStandardMaterial({
      color: 0xD8D4CE,
      map: PBR.slateRoof.map,
      bumpMap: PBR.slateRoof.bumpMap,
      bumpScale: 0.04,
      roughness: 0.58,
      metalness: 0.28
    })
  );
  cineRoofBox.position.set(1.2, 1.55, -0.4);
  cineRoofBox.castShadow = true;
  // Clicable directo desde el techo exterior para entrar a Cinex POV!
  cineRoofBox.userData = {
    kind: 'cinema-portal',
    id: 'cinema',
    label: 'Cinex · Buenaventura',
    sub: 'Local G-181 · Toca para ver la sala y elegir asiento'
  };
  interactiveMeshes.push(cineRoofBox);
  northBlock.add(nbMain, cineRoofBox);
  roofGroup.add(northBlock);

  // MÓDULO 2: Nave Norte con techo piramidal verde-oliva + claraboya blanca E–O
  const pavNorth = createHippedRoof(6.2, 3.6, 1.15, oliveRoof, 3.6, 0.78);
  pavNorth.position.set(9.7, 0.25, -9.6);
  pavNorth.rotation.y = MALL_TILT;
  roofGroup.add(pavNorth);

  // MÓDULO 3: GRAN ATRIO CENTRAL EN "H" (la firma visual más icónica del Buenaventura!)
  const atriumH = new THREE.Group();
  atriumH.position.set(8.8, 0.25, -3.4);
  atriumH.rotation.y = MALL_TILT;
  // Base verde-oliva inclinada alrededor del atrio
  const atriumShell = createHippedRoof(7.2, 8.2, 0.95, 0x566250, 5.2, 6.2);
  atriumH.add(atriumShell);
  // Patios oscuros interiores entre los brazos de la "H"
  const courtMat = new THREE.MeshStandardMaterial({
    color: 0x3D3935,
    map: PBR.slateRoof.map,
    roughness: 0.8
  });
  const courtN = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 2.3), courtMat);
  courtN.position.set(0, 1.05, -1.9);
  const courtS = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 2.3), courtMat);
  courtS.position.set(0, 1.05,  1.9);
  // Claraboyas blancas acristaladas formando exactamente la "H" luminosa
  const skyMat = new THREE.MeshStandardMaterial({
    color: frameWhite,
    map: PBR.skylight,
    emissive: 0xFFF5DF,
    emissiveIntensity: 0.14,
    roughness: 0.16,
    metalness: 0.26
  });
  const armW = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 6.6), skyMat);
  armW.position.set(-1.75, 1.12, 0);
  const armE = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 6.6), skyMat);
  armE.position.set( 1.75, 1.12, 0);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.36, 1.05), skyMat);
  bridge.position.set(0, 1.14, 0);
  atriumH.add(courtN, courtS, armW, armE, bridge);
  roofGroup.add(atriumH);

  // MÓDULO 4: Nave Sur-Central con techo piramidal verde-oliva + claraboya blanca E–O
  const pavSouthMid = createHippedRoof(6.1, 3.5, 1.12, oliveRoof, 3.5, 0.72);
  pavSouthMid.position.set(7.9, 0.25, 2.7);
  pavSouthMid.rotation.y = MALL_TILT;
  roofGroup.add(pavSouthMid);

  // MÓDULO 5: GRAN ALA DIAGONAL SUR (~38° NE→SW, sin invadir Nave Sur-Central) + Pirámide cuadrada + rincón terracota a ras de Calle 5
  const diagWing = createHippedRoof(3.9, 7.5, 1.32, oliveRoof, 0.56, 5.0);
  diagWing.position.set(7.5, 0.25, 8.8);
  diagWing.rotation.y = -0.68;
  roofGroup.add(diagWing);

  const smallPyr = createHippedRoof(2.6, 2.6, 0.92, 0x55624E, 0.78, 0.78);
  smallPyr.position.set(5.3, 0.25, 6.2);
  smallPyr.rotation.y = MALL_TILT;
  roofGroup.add(smallPyr);

  // Rincón terracota alineado al ras del borde Este junto a Calle 5
  const sePatch = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.28, 3.0),
    new THREE.MeshStandardMaterial({ color: 0x8F4D3A, roughness: 0.75 })
  );
  sePatch.position.set(9.1, 0.27, 10.1);
  sePatch.rotation.y = -0.68;
  roofGroup.add(sePatch);

  // 3 unidades circulares blancas de aire acondicionado en el borde sur (detalle exacto de la foto!)
  const acMat = new THREE.MeshStandardMaterial({ color: 0xEAE6DE, roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const ac = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.35, 14), acMat);
    ac.position.set(6.4 + i * 0.72, 0.35, 13.4 - i * 0.24);
    roofGroup.add(ac);
  }
}

/* -------------------------------------------------------------------------- */
/*  RUTA ANIMADA 3D REAL (Parking ↔ Pasillo vehicular ↔ Acceso ↔ Local)       */
/* -------------------------------------------------------------------------- */
const routeGroup = new THREE.Group();
mallGroup.add(routeGroup);
let routeCurve = null;
const routeBeads = [];

function clearRoute() {
  while (routeGroup.children.length) {
    const ch = routeGroup.children.pop();
    if (ch.geometry) ch.geometry.dispose();
    if (ch.material) ch.material.dispose();
  }
  routeBeads.length = 0;
  routeCurve = null;
}

function buildRoute3D() {
  clearRoute();
  if (state.mode === 'cinema') return;

  const yG = 0.26;
  const y1 = levelAgricola.position.y + 0.5;
  const y2 = levelGranero.position.y + 0.5;

  // En modo Parking: sale del puesto hacia el pasillo vehicular y llega a la fachada Oeste del mall
  if (state.mode === 'parking') {
    const bayId = state.parkedBay || state.recommendedBay;
    if (!bayId) return;
    const bay = PARKING_BAYS.find((b) => b.id === bayId);
    if (!bay) return;
    const ent = MALL_ENTRANCES[bay.zone] || MALL_ENTRANCES.B;
    const aisleZ = bay.z + (bay.rotY > 1 ? -1.15 : 1.15);
    const pts = [
      new THREE.Vector3(bay.x, yG, bay.z),
      new THREE.Vector3(bay.x, yG, aisleZ),
      new THREE.Vector3(3.0, yG, aisleZ - (3.0 - bay.x) * 0.11),
      new THREE.Vector3(ent[0], yG, ent[1])
    ];
    routeCurve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.22);
    routeGroup.add(new THREE.Mesh(
      new THREE.TubeGeometry(routeCurve, 44, 0.14, 8, false),
      new THREE.MeshStandardMaterial({ color: 0xD95A32, emissive: 0xE86A42, emissiveIntensity: 0.72, roughness: 0.3 })
    ));
    const beadGeo = new THREE.SphereGeometry(0.22, 10, 10);
    for (let i = 0; i < 4; i++) {
      const bead = new THREE.Mesh(beadGeo, new THREE.MeshBasicMaterial({ color: 0xFFF2D6 }));
      routeGroup.add(bead);
      routeBeads.push({ mesh: bead, offset: i / 4 });
    }
    return;
  }

  if (!state.routeTarget) return;

  const points = [];
  const bay = state.parkedBay ? PARKING_BAYS.find((b) => b.id === state.parkedBay) : null;

  if (state.routeTarget === 'car' && bay) {
    const ent = MALL_ENTRANCES[bay.zone] || MALL_ENTRANCES.B;
    const aisleZ = bay.z + (bay.rotY > 1 ? -1.15 : 1.15);
    points.push(new THREE.Vector3(8.6, y2, -3.4));
    points.push(new THREE.Vector3(8.4, y1, -3.4));
    points.push(new THREE.Vector3(ent[0], yG, ent[1]));
    points.push(new THREE.Vector3(3.0, yG, aisleZ));
    points.push(new THREE.Vector3(bay.x, yG, aisleZ));
    points.push(new THREE.Vector3(bay.x, yG, bay.z));
  } else {
    const targetZone = state.routeTarget === 'cinema' ? 'A' : (STORE_LAYOUT[state.routeTarget]?.zone || 'B');
    const ent = MALL_ENTRANCES[bay ? bay.zone : targetZone] || MALL_ENTRANCES.B;

    if (bay) {
      const aisleZ = bay.z + (bay.rotY > 1 ? -1.15 : 1.15);
      points.push(new THREE.Vector3(bay.x, yG, bay.z));
      points.push(new THREE.Vector3(bay.x, yG, aisleZ));
      points.push(new THREE.Vector3(3.0, yG, aisleZ));
      points.push(new THREE.Vector3(ent[0], yG, ent[1]));
    } else {
      points.push(new THREE.Vector3(ent[0] - 2.2, yG, ent[1]));
      points.push(new THREE.Vector3(ent[0], yG, ent[1]));
    }

    if (state.routeTarget === 'cinema') {
      points.push(new THREE.Vector3(8.5, y1, -9.8));
      points.push(new THREE.Vector3(9.4, y2, -11.5));
      points.push(new THREE.Vector3(10.8, y2, -14.0));
    } else {
      const cfg = STORE_LAYOUT[state.routeTarget];
      if (!cfg) return;
      if (cfg.isHotel) {
        points.push(new THREE.Vector3(cfg.door[0], yG, cfg.door[1]));
        points.push(new THREE.Vector3(cfg.x, y1, cfg.z));
      } else if (cfg.floor === 1) {
        points.push(new THREE.Vector3(cfg.door[0], y1, cfg.door[1]));
        points.push(new THREE.Vector3(cfg.x, y1, cfg.z));
      } else {
        points.push(new THREE.Vector3(8.2, y1, -3.4));
        points.push(new THREE.Vector3(8.2, y2, -3.8));
        points.push(new THREE.Vector3(cfg.x, y2, cfg.z));
      }
    }
  }

  if (points.length < 2) return;
  routeCurve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.2);
  routeGroup.add(new THREE.Mesh(
    new THREE.TubeGeometry(routeCurve, 72, 0.15, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xD95A32, emissive: 0xE86A42, emissiveIntensity: 0.72, roughness: 0.3 })
  ));
  const beadGeo = new THREE.SphereGeometry(0.24, 12, 12);
  for (let i = 0; i < 6; i++) {
    const bead = new THREE.Mesh(beadGeo, new THREE.MeshBasicMaterial({ color: 0xFFF2D6 }));
    routeGroup.add(bead);
    routeBeads.push({ mesh: bead, offset: i / 6 });
  }
}

/* -------------------------------------------------------------------------- */
/*  2. SALA DE CINE 3D (Cinex Local G-181) + PANTALLA DINÁMICA + VISTA POV    */
/* -------------------------------------------------------------------------- */
const cinemaGroup = new THREE.Group();
cinemaGroup.visible = false;
scene.add(cinemaGroup);

const seatObjects = new Map();
const cinemaInteractive = [];

const screenCanvas = document.createElement('canvas');
screenCanvas.width = 640;
screenCanvas.height = 280;
const screenCtx = screenCanvas.getContext('2d');
const screenTexture = new THREE.CanvasTexture(screenCanvas);
screenTexture.colorSpace = THREE.SRGBColorSpace;
screenTexture.wrapS = THREE.RepeatWrapping;
screenTexture.repeat.x = -1;
screenTexture.offset.x = 1;

function drawCinemaScreen(t) {
  const movie = MOVIES[state.movieIdx];
  const [c1, c2, c3] = movie.palette;
  const w = screenCanvas.width, h = screenCanvas.height;

  const grad = screenCtx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, c2);
  grad.addColorStop(0.55, c1);
  grad.addColorStop(1, c2);
  screenCtx.fillStyle = grad;
  screenCtx.fillRect(0, 0, w, h);

  screenCtx.save();
  screenCtx.globalAlpha = 0.25;
  for (let i = 0; i < 3; i++) {
    const cx = w * (0.25 + i * 0.26) + Math.sin(t * 0.7 + i * 2) * 52;
    const cy = h * 0.45 + Math.cos(t * 0.5 + i) * 24;
    const rg = screenCtx.createRadialGradient(cx, cy, 10, cx, cy, 180);
    rg.addColorStop(0, c3);
    rg.addColorStop(1, 'transparent');
    screenCtx.fillStyle = rg;
    screenCtx.fillRect(0, 0, w, h);
  }
  screenCtx.restore();

  screenCtx.fillStyle = 'rgba(12, 8, 6, 0.85)';
  screenCtx.fillRect(0, 0, w, 24);
  screenCtx.fillRect(0, h - 24, w, 24);

  screenCtx.fillStyle = '#FFFDF9';
  screenCtx.font = '800 36px "Bricolage Grotesque", sans-serif';
  screenCtx.textAlign = 'center';
  screenCtx.fillText(movie.title.toUpperCase(), w / 2, h * 0.47);
  screenCtx.font = '500 16px "Onest", sans-serif';
  screenCtx.fillStyle = c3;
  screenCtx.fillText(`CINEX BUENAVENTURA · ${movie.sala} · ${movie.times[state.showtimeIdx]}`, w / 2, h * 0.61);

  screenTexture.needsUpdate = true;
  screenBounceLight.color.set(c1);
  screenBounceLight.intensity = 15 + Math.sin(t * 2.2) * 2.5;
}

{
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x241914, roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1D1410, roughness: 0.92 });
  const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.3, 18), floorMat);
  baseFloor.position.set(0, -0.15, 0);
  cinemaGroup.add(baseFloor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(17.5, 8.6, 0.3), wallMat);
  backWall.position.set(0, 4.1, -9.1);
  cinemaGroup.add(backWall);

  [-8.6, 8.6].forEach((x) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.3, 8.6, 18), wallMat);
    side.position.set(x, 4.1, 0);
    cinemaGroup.add(side);
  });

  const screenGeo = new THREE.CylinderGeometry(18, 18, 5.6, 32, 1, true, Math.PI - 0.36, 0.72);
  const screenMesh = new THREE.Mesh(
    screenGeo,
    new THREE.MeshBasicMaterial({ map: screenTexture, side: THREE.BackSide })
  );
  screenMesh.position.set(0, 4.2, 9.6);
  cinemaGroup.add(screenMesh);

  const stageBar = new THREE.Mesh(
    new THREE.BoxGeometry(14.2, 0.4, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x35251E, roughness: 0.7 })
  );
  stageBar.position.set(0, 0.2, -8.1);
  cinemaGroup.add(stageBar);

  const stepMat = new THREE.MeshStandardMaterial({ color: 0x2B1E18, roughness: 0.85 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xF5B971 });

  ROWS.forEach((rowLetter, rIdx) => {
    const y = 0.25 + rIdx * 0.44;
    const z = -2.6 + rIdx * 1.48;

    const riser = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.44, 1.45), stepMat);
    riser.position.set(0, y - 0.22, z);
    cinemaGroup.add(riser);

    [-0.78, 0.78].forEach((lx) => {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.06), ledMat);
      led.position.set(lx, y + 0.02, z - 0.71);
      cinemaGroup.add(led);
    });

    for (let c = 1; c <= COLS; c++) {
      const seatId = `${rowLetter}${c}`;
      const isLeft = c <= 5;
      const offsetFromAisle = isLeft ? -(6 - c) : (c - 5);
      const x = offsetFromAisle * 1.18 + (isLeft ? -0.35 : 0.35);
      const occupied = OCCUPIED_SEATS.has(seatId);
      const isSweet = (rowLetter === 'C' || rowLetter === 'D' || rowLetter === 'E') && c >= 4 && c <= 7;

      const seatGroup = new THREE.Group();
      seatGroup.position.set(x, y, z);

      const mat = new THREE.MeshStandardMaterial({ color: 0x8F5B42, roughness: 0.58 });
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.74), mat);
      cushion.position.set(0, 0.28, 0);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.88, 0.2), mat);
      back.position.set(0, 0.68, 0.3);
      back.rotation.x = -0.14;
      const armMat = new THREE.MeshStandardMaterial({ color: 0x261B16, roughness: 0.7 });
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.68), armMat);
      armL.position.set(-0.44, 0.42, 0.04);
      const armR = armL.clone();
      armR.position.x = 0.44;

      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 1.08, 0.9),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(0, 0.56, 0.08);
      hit.userData = {
        kind: 'seat',
        id: seatId,
        label: `Fila ${rowLetter} · Asiento ${c}`,
        sub: occupied ? 'Ocupado' : isSweet ? 'Zona óptima · Toca para seleccionar' : 'Disponible · Toca para seleccionar'
      };

      seatGroup.add(cushion, back, armL, armR, hit);
      cinemaGroup.add(seatGroup);
      cinemaInteractive.push(hit);

      seatObjects.set(seatId, {
        id: seatId, row: rowLetter, col: c, rIdx, x, y, z, occupied, isSweet,
        group: seatGroup, mat, hit
      });
    }
  });
}

function getSeatScore(seatId) {
  const s = seatObjects.get(seatId);
  if (!s) return { pct: 90, label: 'Buena vista', angle: '12°' };
  const idealZ = 1.1;
  const dz = Math.abs(s.z - idealZ);
  const dx = Math.abs(s.x);
  const pct = Math.max(64, Math.min(99, Math.round(99 - dx * 3.1 - dz * 3.6)));
  const angleDeg = Math.round(Math.atan2(dx, Math.abs(s.z + 8.4)) * (180 / Math.PI));
  const label = pct >= 93 ? 'Zona óptima (vista + audio)' : pct >= 84 ? 'Muy buena vista' : s.rIdx <= 1 ? 'Muy cerca de pantalla' : 'Vista lateral';
  return { pct, label, angle: `${angleDeg}°` };
}

function syncSeatColors() {
  seatObjects.forEach((s) => {
    const selected = state.selectedSeats.includes(s.id);
    if (s.occupied) {
      s.mat.color.setHex(0x3B2D26);
      s.mat.emissive.setHex(0x000000);
      s.mat.emissiveIntensity = 0;
      s.group.position.y = s.y;
    } else if (selected) {
      s.mat.color.setHex(0xE89B54);
      s.mat.emissive.setHex(0xC86B2B);
      s.mat.emissiveIntensity = 0.52;
      s.group.position.y = s.y + 0.08;
    } else if (state.highlightSweet && s.isSweet) {
      s.mat.color.setHex(0x88B376);
      s.mat.emissive.setHex(0x4E8A3E);
      s.mat.emissiveIntensity = 0.35;
      s.group.position.y = s.y + 0.03;
    } else {
      s.mat.color.setHex(0x8F5B42);
      s.mat.emissive.setHex(0x000000);
      s.mat.emissiveIntensity = 0;
      s.group.position.y = s.y;
    }
  });
}

function enterSeatPOV(seatId) {
  const s = seatObjects.get(seatId);
  if (!s) return;
  state.povSeat = seatId;
  setCameraFov(58);
  controls.minDistance = 4;
  controls.maxDistance = 18;
  controls.maxPolarAngle = Math.PI * 0.65;
  flyTo([s.x, s.y + 1.18, s.z + 0.14], [s.x * 0.12, 3.85, -8.4], 0.095);
  renderTopBar();
  renderHUD();
}

function exitSeatPOV() {
  state.povSeat = null;
  setCameraFov(42);
  controls.minDistance = 6;
  controls.maxDistance = 26;
  controls.maxPolarAngle = Math.PI * 0.48;
  flyTo([0, 9.2, 13.8], [0, 2.4, -3.2], 0.085);
  renderTopBar();
  renderHUD();
}

/* -------------------------------------------------------------------------- */
/*  Visibilidad de techos, niveles interiores y encuadres de cámara           */
/* -------------------------------------------------------------------------- */
function updateMallVisibility() {
  const f = state.floorFilter;
  const inParking = state.mode === 'parking';
  terrainGroup.visible = true;

  const interiorActive = !inParking && (!state.showRoof || state.exploded || f === '1' || f === '2');
  roofGroup.visible = inParking || (!interiorActive && f === 'all');
  levelAgricola.visible = inParking || f === 'all' || f === '1' || f === '0';
  levelGranero.visible = inParking || f === 'all' || f === '2';

  // Ocultar letreros de tiendas cuando el techo cerrado está puesto (vista exterior limpia como la foto!)
  storeObjects.forEach((obj) => {
    if (obj.sign) obj.sign.visible = interiorActive;
  });

  if (state.exploded && !inParking && f === 'all') {
    levelTargetY.agricola = 0.12;
    levelTargetY.granero = 5.6;
    levelTargetY.roof = 10.2;
  } else {
    levelTargetY.agricola = 0.12;
    levelTargetY.granero = 2.35;
    levelTargetY.roof = 4.45;
  }
}

function resetCamera() {
  if (state.mode === 'mall') {
    setCameraFov(40);
    controls.minDistance = 8;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI * 0.47;
    if (state.floorFilter === '2') flyTo([-8, 22, 16], [8.6, levelTargetY.granero + 0.8, -3.5]);
    else if (state.floorFilter === '1') flyTo([-9, 21, 18], [8.2, 1.0, -1.5]);
    else if (state.floorFilter === '0') flyTo([-15, 22, 12], [-4.5, 0.3, -4.0]);
    else flyTo([-14, 34, 24], [0.5, state.exploded ? 2.8 : 0.8, 0.2]);
  } else if (state.mode === 'cinema') {
    if (state.povSeat) exitSeatPOV();
    else {
      setCameraFov(42);
      controls.minDistance = 6;
      controls.maxDistance = 26;
      controls.maxPolarAngle = Math.PI * 0.48;
      flyTo([0, 9.2, 13.8], [0, 2.4, -3.2]);
    }
  } else {
    setCameraFov(40);
    controls.minDistance = 7;
    controls.maxDistance = 54;
    controls.maxPolarAngle = Math.PI * 0.46;
    flyTo([-16, 23, 14], [-4.4, 0.3, -4.2]);
  }
}

function setMode(nextMode, skipCamera = false) {
  state.mode = nextMode;
  const isCinema = nextMode === 'cinema';
  mallGroup.visible = !isCinema;
  mallLights.visible = !isCinema;
  cinemaGroup.visible = isCinema;
  cinemaLights.visible = isCinema;
  stageEl.classList.toggle('cinema-bg', isCinema);

  modesEl.querySelectorAll('[role="tab"]').forEach((b) => {
    b.setAttribute('aria-selected', String(b.dataset.mode === nextMode));
  });

  if (isCinema) {
    state.povSeat = null;
    syncSeatColors();
    hintEl.textContent = 'Toca un asiento libre para ver la pantalla desde ahí';
  } else if (nextMode === 'parking') {
    updateMallVisibility();
    syncUserCar(true);
    buildRoute3D();
    hintEl.textContent = 'Toca un puesto verde para guardar dónde dejaste tu carro';
  } else {
    updateMallVisibility();
    buildRoute3D();
    hintEl.textContent = 'Mueve el mapa o toca cualquier tienda para ubicarte';
  }

  if (!skipCamera) resetCamera();
  renderTopBar();
  renderHUD();
}

function focusStore(storeId) {
  if (storeId === 'cinex') {
    setMode('cinema');
    return;
  }
  const obj = storeObjects.get(storeId);
  if (!obj) return;
  state.selectedStore = storeId;
  state.showRoof = false;
  state.floorFilter = String(obj.cfg.floor);
  if (state.mode !== 'mall') setMode('mall', true);
  setCameraFov(40);
  updateMallVisibility();
  const baseY = obj.cfg.floor === 2 ? levelTargetY.granero : levelTargetY.agricola;
  const { x, z } = obj.cfg;
  flyTo([x - 10.5, baseY + 12.0, z + 10.5], [x, baseY + 0.8, z]);
  renderTopBar();
  renderHUD();
}

/* -------------------------------------------------------------------------- */
/*  Interacción por puntero                                                   */
/* -------------------------------------------------------------------------- */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };
let hoveredTarget = null;

function getRaycastHits(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  if (state.mode === 'cinema') {
    return raycaster.intersectObjects(cinemaInteractive, false);
  }
  const activePool = interactiveMeshes.filter((m) => {
    let p = m;
    while (p) {
      if (!p.visible) return false;
      p = p.parent;
    }
    if (state.mode === 'parking') return m.userData.kind === 'bay';
    return true;
  });
  return raycaster.intersectObjects(activePool, false);
}

renderer.domElement.addEventListener('pointermove', (e) => {
  const hits = getRaycastHits(e.clientX, e.clientY);
  const hit = hits[0] ? hits[0].object : null;
  hoveredTarget = hit;
  stageEl.classList.toggle('pointer', Boolean(hit));

  if (hit && hit.userData.label) {
    const rect = stageEl.getBoundingClientRect();
    const x = Math.min(rect.width - 210, Math.max(12, e.clientX - rect.left + 14));
    const y = Math.max(12, e.clientY - rect.top - 48);
    tipEl.innerHTML = `${BV.esc(hit.userData.label)}<small>${BV.esc(hit.userData.sub || '')}</small>`;
    tipEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    tipEl.classList.add('show');
  } else {
    tipEl.classList.remove('show');
  }
});

renderer.domElement.addEventListener('pointerleave', () => {
  hoveredTarget = null;
  stageEl.classList.remove('pointer');
  tipEl.classList.remove('show');
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  if (dist > 7) return;

  const hits = getRaycastHits(e.clientX, e.clientY);
  if (!hits.length) return;
  const data = hits[0].object.userData;

  if (data.kind === 'store') {
    focusStore(data.id);
  } else if (data.kind === 'cinema-portal') {
    setMode('cinema');
    BV.toast('Sala de Cinex · Toca un asiento para ver la pantalla desde ahí');
  } else if (data.kind === 'seat') {
    const seat = seatObjects.get(data.id);
    if (!seat || seat.occupied) {
      BV.toast('Ese asiento ya está ocupado');
      return;
    }
    const idx = state.selectedSeats.indexOf(data.id);
    if (idx > -1) {
      if (state.selectedSeats.length > 1) state.selectedSeats.splice(idx, 1);
      if (state.povSeat === data.id) state.povSeat = null;
    } else {
      if (state.selectedSeats.length >= 6) {
        BV.toast('Puedes elegir hasta 6 asientos a la vez');
        return;
      }
      state.selectedSeats.push(data.id);
    }
    syncSeatColors();
    if (state.povSeat) enterSeatPOV(data.id);
    else renderHUD();
  } else if (data.kind === 'bay') {
    const bay = PARKING_BAYS.find((b) => b.id === data.id);
    if (!bay) return;
    if (bay.occupied) {
      BV.toast(`El puesto ${bay.id} está ocupado. Prueba uno verde.`);
      return;
    }
    parkAt(bay.id);
  }
});

function parkAt(bayId, silent = false) {
  const bay = PARKING_BAYS.find((b) => b.id === bayId);
  if (!bay || bay.occupied) return;
  state.parkedBay = bayId;
  state.parkedAt = Date.now();
  state.recommendedBay = null;
  saveParking();
  syncUserCar(false);
  buildRoute3D();
  if (state.mode === 'parking') {
    flyTo([bay.x - 8, 12.5, bay.z + 9], [bay.x + 1.5, 0.4, bay.z]);
  }
  if (!silent) BV.toast(`Tu carro quedó guardado en el puesto ${bayId}`);
  renderHUD();
}

/* -------------------------------------------------------------------------- */
/*  HUD, barra flotante y controles                                           */
/* -------------------------------------------------------------------------- */
function formatElapsed(ts) {
  if (!ts) return '00:00';
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  return h > 0 ? `${h}h ${pad(m % 60)}m` : `${pad(m)}:${pad(s % 60)}`;
}

function updateParkBadge() {
  if (!state.parkedBay) {
    parkBadge.hidden = true;
    return;
  }
  parkBadge.hidden = false;
  parkBadgeText.textContent = `Tu carro · ${state.parkedBay} · ${formatElapsed(state.parkedAt)}`;
}

setInterval(() => {
  if (state.parkedBay) {
    updateParkBadge();
    const timerEl = document.getElementById('hudParkTimer');
    if (timerEl) timerEl.textContent = formatElapsed(state.parkedAt);
  }
}, 1000);

parkBadge.addEventListener('click', () => {
  setMode('parking', true);
  const bay = PARKING_BAYS.find((b) => b.id === state.parkedBay);
  if (bay) flyTo([bay.x - 8.5, 13, bay.z + 9.5], [bay.x + 1.5, 0.4, bay.z]);
});

function renderTopBar() {
  if (state.mode === 'mall') {
    barControlsEl.innerHTML = `
      <button type="button" class="b3d" data-roof="toggle" aria-pressed="${!state.showRoof}">${state.showRoof ? 'Ver por dentro' : 'Ver por fuera'}</button>
      <button type="button" class="b3d" data-floor="all" aria-pressed="${state.floorFilter === 'all'}">Todo</button>
      <button type="button" class="b3d" data-floor="2" aria-pressed="${state.floorFilter === '2'}">Granero</button>
      <button type="button" class="b3d" data-floor="1" aria-pressed="${state.floorFilter === '1'}">Agrícola</button>
      <button type="button" class="b3d" data-explode="1" aria-pressed="${state.exploded}">Ver pisos</button>
      <button type="button" class="b3d" data-topview="1">Desde arriba</button>
    `;
  } else if (state.mode === 'cinema') {
    const activeSeat = state.povSeat || state.selectedSeats[state.selectedSeats.length - 1] || 'D5';
    barControlsEl.innerHTML = `
      <button type="button" class="b3d" data-pov="toggle" aria-pressed="${Boolean(state.povSeat)}">${state.povSeat ? 'Ver toda la sala' : `Ver desde ${activeSeat}`}</button>
      <button type="button" class="b3d" data-sweet="1" aria-pressed="${state.highlightSweet}">Mejores asientos</button>
    `;
  } else {
    barControlsEl.innerHTML = `
      <button type="button" class="b3d" data-zone="A">Zona A · Daka</button>
      <button type="button" class="b3d" data-zone="B">Zona B · Central</button>
      <button type="button" class="b3d" data-zone="C">Zona C · Hotel</button>
      <button type="button" class="b3d" data-qr="B2">Guardar puesto B2</button>
    `;
  }
}

barControlsEl.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.roof) {
    state.showRoof = !state.showRoof;
    if (state.showRoof) { state.exploded = false; state.floorFilter = 'all'; }
    updateMallVisibility();
    renderTopBar();
    renderHUD();
  } else if (b.dataset.topview) {
    state.showRoof = true;
    state.exploded = false;
    state.floorFilter = 'all';
    updateMallVisibility();
    flyTo([-1.8, 56, 2.2], [-1.8, 0, -1.6]);
    renderTopBar();
  } else if (b.dataset.floor) {
    state.floorFilter = b.dataset.floor;
    if (b.dataset.floor === '1' || b.dataset.floor === '2') state.showRoof = false;
    updateMallVisibility();
    resetCamera();
    renderTopBar();
    renderHUD();
  } else if (b.dataset.explode) {
    state.exploded = !state.exploded;
    if (state.exploded) { state.floorFilter = 'all'; state.showRoof = false; }
    updateMallVisibility();
    resetCamera();
    renderTopBar();
    setTimeout(buildRoute3D, 360);
  } else if (b.dataset.pov) {
    if (state.povSeat) exitSeatPOV();
    else enterSeatPOV(state.selectedSeats[state.selectedSeats.length - 1] || 'D5');
  } else if (b.dataset.sweet) {
    state.highlightSweet = !state.highlightSweet;
    syncSeatColors();
    renderTopBar();
  } else if (b.dataset.zone) {
    const zFocus = { A: [-3.5, -9.2], B: [-3.8, -4.4], C: [-4.2, 0.8] }[b.dataset.zone];
    flyTo([zFocus[0] - 9, 14, zFocus[1] + 9], [zFocus[0] + 1, 0.3, zFocus[1]]);
  } else if (b.dataset.qr) {
    parkAt(b.dataset.qr);
    BV.toast('Listo: tu carro quedó guardado en el puesto B2');
  }
});

function renderHUD() {
  if (state.mode === 'mall') renderMallHUD();
  else if (state.mode === 'cinema') renderCinemaHUD();
  else renderParkingHUD();
}

function renderMallHUD() {
  const s = state.selectedStore ? BV.byId[state.selectedStore] : null;
  const routeInfo = state.routeTarget ? (() => {
    const targetName = state.routeTarget === 'cinema'
      ? 'Cinex · Local G-181 (Granero)'
      : state.routeTarget === 'car'
        ? `Tu carro (Puesto ${state.parkedBay})`
        : (BV.byId[state.routeTarget]?.n || '');
    const originName = state.routeTarget === 'car'
      ? 'Nivel Granero'
      : state.parkedBay ? `Tu carro (${state.parkedBay})` : 'Entrada principal';
    return `<div class="route-banner">
      <span>Camino sugerido</span>
      <b>${BV.esc(originName)} → ${BV.esc(targetName)}</b>
      <small>A unos 2 minutos caminando</small>
      <button type="button" data-action="clear-route">Quitar camino</button>
    </div>`;
  })() : '';

  if (s) {
    const st = BV.status(s);
    const offer = BV.offers.find((o) => o.s === s.id);
    const vitrina = VITRINA_ITEMS[s.id];
    const contact = s.wa
      ? `<a class="pill dark" href="https://wa.me/${s.wa}" target="_blank" rel="noopener">Escribir por WhatsApp</a>`
      : s.tel
        ? `<a class="pill dark" href="tel:${s.tel}">Llamar al local</a>`
        : '';

    hudEl.innerHTML = `
      <div class="hud-top">
        <div>
          <span class="hud-kicker">${BV.esc(s.c)} · ${BV.esc(s.t)}</span>
          <h3 class="hud-title">${BV.esc(s.n)}</h3>
          <p class="hud-sub">${BV.esc(s.loc)}</p>
        </div>
        <button type="button" class="hud-chip" data-action="back-stores">Todos</button>
      </div>
      <div class="hud-card">
        <span class="status ${st.on ? 'on' : 'off'}" style="margin:0"><i></i>${st.label}</span>
        ${offer ? `<div class="hud-offer"><small>Oferta de hoy</small>${BV.esc(offer.title)}</div>` : ''}
        <div class="hud-acts">
          <button type="button" class="pill clay" data-action="route-store" data-id="${s.id}">
            ${state.parkedBay ? `Cómo llegar desde mi carro (${state.parkedBay})` : 'Cómo llegar desde la entrada'}
          </button>
          ${vitrina ? `<button type="button" class="pill light" data-action="open-vitrina" data-id="${s.id}">Ver producto de cerca (${BV.esc(vitrina.price)})</button>` : ''}
          ${contact}
        </div>
      </div>
      ${routeInfo}
      <div class="hud-list">
        ${BV.stores.map((item) => `
          <button type="button" class="hud-item" data-pick-store="${item.id}" aria-current="${item.id === s.id}">
            <span class="dot" style="background:${item.tint};box-shadow:inset 0 0 0 2px ${item.mono}44"></span>
            <span class="meta"><strong>${BV.esc(item.n)}</strong><small>${BV.esc(item.loc)}</small></span>
          </button>
        `).join('')}
      </div>
    `;
    return;
  }

  hudEl.innerHTML = `
    <div>
      <span class="hud-kicker">Araure, Portuguesa</span>
      <h3 class="hud-title">C.C. Buenaventura</h3>
      <p class="hud-sub">Toca cualquier tienda para ver dónde queda, cómo llegar desde tu carro o qué tiene hoy en vitrina.</p>
    </div>
    ${routeInfo}
    <div class="hud-list">
      ${BV.stores.map((item) => {
        const hasV = Boolean(VITRINA_ITEMS[item.id]);
        return `
          <button type="button" class="hud-item" data-pick-store="${item.id}">
            <span class="dot" style="background:${item.tint};box-shadow:inset 0 0 0 2px ${item.mono}44"></span>
            <span class="meta">
              <strong>${BV.esc(item.n)}</strong>
              <small>${BV.esc(item.loc)}${hasV ? ' · Ver producto' : ''}</small>
            </span>
          </button>
        `;
      }).join('')}
      <button type="button" class="hud-item" data-action="go-cinema">
        <span class="dot" style="background:#35251D"></span>
        <span class="meta"><strong>Cinex Buenaventura</strong><small>Nivel Granero · Local G-181 · Elegir asiento</small></span>
      </button>
    </div>
  `;
}

function renderCinemaHUD() {
  const movie = MOVIES[state.movieIdx];
  const combo = COMBOS[state.comboIdx];
  const focusSeat = state.povSeat || state.selectedSeats[state.selectedSeats.length - 1] || 'D5';
  const score = getSeatScore(focusSeat);
  const total = state.selectedSeats.length * movie.price + combo.price;

  const waText = encodeURIComponent(
    `Hola, quiero consultar entradas en Cinex Buenaventura: "${movie.title}" (${movie.times[state.showtimeIdx]}), asientos ${state.selectedSeats.join(', ')}${combo.price ? ` + ${combo.label}` : ''}. Total estimado: $${total}.`
  );

  hudEl.innerHTML = `
    <div>
      <span class="hud-kicker">Cinex · Nivel Granero (G-181)</span>
      <h3 class="hud-title">${BV.esc(movie.title)}</h3>
      <p class="hud-sub">${BV.esc(movie.sala)} · Elige tus asientos y mira cómo se ve la pantalla antes de pagar.</p>
    </div>

    <div class="hud-pills">
      ${MOVIES.map((m, i) => `<button type="button" class="hud-chip" data-movie="${i}" aria-pressed="${i === state.movieIdx}">${BV.esc(m.title)}</button>`).join('')}
    </div>

    <div class="hud-pills">
      ${movie.times.map((tm, i) => `<button type="button" class="hud-chip" data-time="${i}" aria-pressed="${i === state.showtimeIdx}">${BV.esc(tm)}</button>`).join('')}
    </div>

    <div class="hud-metric-grid">
      <div class="hud-metric"><span>Tu asiento</span><b>${BV.esc(focusSeat)}</b></div>
      <div class="hud-metric"><span>Vista</span><b>${score.pct}%</b></div>
      <div class="hud-metric"><span>Ángulo</span><b>${score.angle}</b></div>
    </div>

    <div class="hud-card">
      <div class="hud-row"><span>Qué tal se ve</span><b>${BV.esc(score.label)}</b></div>
      <div class="hud-row"><span>Elegidos (${state.selectedSeats.length})</span><b>${BV.esc(state.selectedSeats.join(', ') || 'Ninguno')}</b></div>
      <div class="seat-legend">
        <span><i style="background:#8F5B42"></i>Libre</span>
        <span><i style="background:#E89B54"></i>Tu selección</span>
        <span><i style="background:#3B2D26"></i>Ocupada</span>
      </div>
      <div class="hud-pills">
        ${COMBOS.map((c, i) => `<button type="button" class="hud-chip" data-combo="${i}" aria-pressed="${i === state.comboIdx}">${BV.esc(c.label)}${c.price ? ` (+$${c.price})` : ''}</button>`).join('')}
      </div>
      <div class="hud-row" style="padding-top:4px;border-top:1px solid var(--line)"><span>Total estimado</span><b>$${total}</b></div>
      <div class="hud-acts">
        <button type="button" class="pill clay" data-action="toggle-pov">
          ${state.povSeat ? 'Volver a ver la sala' : `Probar vista desde ${BV.esc(focusSeat)}`}
        </button>
        <a class="pill dark" href="https://wa.me/584143546984?text=${waText}" target="_blank" rel="noopener">Reservar por WhatsApp</a>
        <button type="button" class="pill light" data-action="route-cinema">Cómo llegar al cine desde mi carro</button>
      </div>
    </div>
  `;
}

function renderParkingHUD() {
  const freeByZone = { A: 0, B: 0, C: 0 };
  PARKING_BAYS.forEach((b) => {
    if (!b.occupied && b.id !== state.parkedBay) freeByZone[b.zone]++;
  });

  const destOptions = [
    `<option value="">¿A dónde vas? Te digo dónde estacionar…</option>`,
    ...BV.stores.map((s) => `<option value="${s.id}" ${state.destFilter === s.id ? 'selected' : ''}>${BV.esc(s.n)} (${BV.esc(s.loc)})</option>`),
    `<option value="cinema" ${state.destFilter === 'cinema' ? 'selected' : ''}>Cinex Buenaventura (Local G-181)</option>`
  ].join('');

  hudEl.innerHTML = `
    <div>
      <span class="hud-kicker">Frente al centro comercial</span>
      <h3 class="hud-title">Estacionamiento</h3>
      <p class="hud-sub">Toca un puesto verde para marcar dónde dejaste tu carro y volver directo al salir.</p>
    </div>

    <div class="hud-metric-grid">
      <div class="hud-metric"><span>Zona A · Daka</span><b>${freeByZone.A} libres</b></div>
      <div class="hud-metric"><span>Zona B · Ent.</span><b>${freeByZone.B} libres</b></div>
      <div class="hud-metric"><span>Zona C · Hotel</span><b>${freeByZone.C} libres</b></div>
    </div>

    <div class="hud-card">
      <label for="destSelect" style="font-size:12px;font-weight:600;color:var(--cocoa)">¿A qué tienda o sala vas?</label>
      <select id="destSelect" class="hud-select">${destOptions}</select>
      ${state.recommendedBay ? `<small style="color:var(--clay-d);font-weight:500">Te queda más cerca el puesto <b>${state.recommendedBay}</b> (marcado en amarillo).</small>` : ''}
    </div>

    ${state.parkedBay ? `
      <div class="hud-card">
        <div class="hud-row"><span>Tu carro está en</span><b>Puesto ${BV.esc(state.parkedBay)}</b></div>
        <div class="hud-row"><span>Tiempo estacionado</span><b id="hudParkTimer">${formatElapsed(state.parkedAt)}</b></div>
        <div class="hud-acts">
          <button type="button" class="pill clay" data-action="route-to-car">Cómo volver a mi carro</button>
          <button type="button" class="pill light" data-action="unpark">Ya salí · Liberar puesto</button>
        </div>
      </div>
    ` : `
      <div class="hud-card">
        <p class="hud-sub" style="margin:0">Todavía no has marcado tu puesto. Toca cualquier casilla verde en el estacionamiento o prueba:</p>
        <div class="hud-acts">
          <button type="button" class="pill dark" data-action="quick-park">Marcar mi carro en el puesto B2</button>
        </div>
      </div>
    `}
  `;
}

hudEl.addEventListener('click', (e) => {
  const el = e.target.closest('button');
  if (!el) return;

  if (el.dataset.pickStore) { focusStore(el.dataset.pickStore); return; }
  if (el.dataset.movie !== undefined) { state.movieIdx = Number(el.dataset.movie); state.showtimeIdx = 0; renderHUD(); return; }
  if (el.dataset.time !== undefined) { state.showtimeIdx = Number(el.dataset.time); renderHUD(); return; }
  if (el.dataset.combo !== undefined) { state.comboIdx = Number(el.dataset.combo); renderHUD(); return; }

  switch (el.dataset.action) {
    case 'back-stores':
      state.selectedStore = null;
      state.floorFilter = 'all';
      state.showRoof = true;
      state.exploded = false;
      updateMallVisibility();
      resetCamera();
      renderTopBar();
      renderHUD();
      break;
    case 'go-cinema':
      setMode('cinema');
      break;
    case 'route-store':
      state.routeTarget = el.dataset.id;
      state.floorFilter = 'all';
      state.showRoof = false;
      state.exploded = true;
      updateMallVisibility();
      setTimeout(() => { buildRoute3D(); }, 280);
      flyTo([-16, 26, 22], [3.5, 2.2, -1.5]);
      renderTopBar();
      renderHUD();
      BV.toast('Camino marcado hasta la tienda');
      break;
    case 'clear-route':
      state.routeTarget = null;
      clearRoute();
      renderHUD();
      break;
    case 'open-vitrina':
      openVitrina(el.dataset.id);
      break;
    case 'toggle-pov':
      if (state.povSeat) exitSeatPOV();
      else enterSeatPOV(state.selectedSeats[state.selectedSeats.length - 1] || 'D5');
      break;
    case 'route-cinema':
      if (!state.parkedBay) parkAt('A2', true);
      state.routeTarget = 'cinema';
      state.floorFilter = 'all';
      state.showRoof = false;
      state.exploded = true;
      setMode('mall', true);
      setTimeout(() => { buildRoute3D(); }, 280);
      flyTo([-14, 24, 14], [4.5, 2.6, -8.5]);
      BV.toast(`Camino marcado desde tu puesto ${state.parkedBay} hasta Cinex`);
      break;
    case 'quick-park':
      parkAt('B2');
      break;
    case 'unpark':
      state.parkedBay = null;
      state.parkedAt = null;
      if (state.routeTarget === 'car') state.routeTarget = null;
      saveParking();
      syncUserCar(true);
      clearRoute();
      renderHUD();
      BV.toast('Puesto liberado. ¡Buen regreso!');
      break;
    case 'route-to-car':
      state.routeTarget = 'car';
      state.floorFilter = 'all';
      state.showRoof = false;
      state.exploded = true;
      setMode('mall', true);
      setTimeout(() => { buildRoute3D(); }, 280);
      flyTo([-18, 26, 20], [1, 2.0, -2]);
      BV.toast(`Camino marcado hacia tu carro en el puesto ${state.parkedBay}`);
      break;
  }
});

hudEl.addEventListener('change', (e) => {
  if (e.target.id !== 'destSelect') return;
  const dest = e.target.value;
  state.destFilter = dest;
  if (!dest) {
    state.recommendedBay = null;
    syncUserCar(true);
    buildRoute3D();
    renderHUD();
    return;
  }
  const idealZone = dest === 'cinema' ? 'A' : (STORE_LAYOUT[dest]?.zone || 'B');
  const candidate = PARKING_BAYS.find((b) => b.zone === idealZone && !b.occupied && b.id !== state.parkedBay)
    || PARKING_BAYS.find((b) => !b.occupied && b.id !== state.parkedBay);
  if (candidate) {
    state.recommendedBay = candidate.id;
    syncUserCar(true);
    buildRoute3D();
    flyTo([candidate.x - 8, 13, candidate.z + 9], [candidate.x + 2, 0.4, candidate.z]);
    BV.toast(`Mejor puesto para tu destino: ${candidate.id} (Zona ${candidate.zone})`);
  }
  renderHUD();
});

modesEl.addEventListener('click', (e) => {
  const b = e.target.closest('[role="tab"]');
  if (!b || b.dataset.mode === state.mode) return;
  setMode(b.dataset.mode);
});

btnReset.addEventListener('click', resetCamera);

/* -------------------------------------------------------------------------- */
/*  3. MODAL VITRINA 3D (Visor interactivo 360° por tienda)                   */
/* -------------------------------------------------------------------------- */
const vModal = document.getElementById('vitrinaModal');
const vStage = document.getElementById('vitrinaStage');
const vClose = document.getElementById('vitrinaClose');
const vDone = document.getElementById('vitrinaDone');
const vStoreEl = document.getElementById('vitrinaStore');
const vTitleEl = document.getElementById('vitrinaTitle');
const vDescEl = document.getElementById('vitrinaDesc');
const vSwatchesEl = document.getElementById('vitrinaSwatches');
const vCtaEl = document.getElementById('vitrinaCta');

let vRenderer = null, vScene = null, vCamera = null, vControls = null, vGroup = null;
let vRaf = 0, vActiveStore = null, vVariantIdx = 0;

function initVitrinaEngine() {
  if (vRenderer) return;
  vRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  vRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  vRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  vStage.insertBefore(vRenderer.domElement, vClose);

  vScene = new THREE.Scene();
  vCamera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  vCamera.position.set(0, 2.2, 5.2);

  vControls = new OrbitControls(vCamera, vRenderer.domElement);
  vControls.enableDamping = true;
  vControls.enablePan = false;
  vControls.minDistance = 3;
  vControls.maxDistance = 8;

  vScene.add(new THREE.HemisphereLight(0xFFF9F0, 0xC4B09B, 1.3));
  const dl = new THREE.DirectionalLight(0xFFF5E6, 1.5);
  dl.position.set(4, 7, 5);
  vScene.add(dl);
  const rim = new THREE.DirectionalLight(0xE0C6A8, 0.65);
  rim.position.set(-5, 3, -4);
  vScene.add(rim);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.65, 0.28, 36),
    new THREE.MeshStandardMaterial({ color: 0xEFE6DA, roughness: 0.78 })
  );
  ped.position.y = -0.95;
  vScene.add(ped);

  vGroup = new THREE.Group();
  vScene.add(vGroup);
}

function buildVitrinaProduct(item, variant) {
  while (vGroup.children.length) vGroup.remove(vGroup.children[0]);

  if (item.type === 'shoe') {
    const soleMat = new THREE.MeshStandardMaterial({ color: variant.sole, roughness: 0.65 });
    const upperMat = new THREE.MeshStandardMaterial({ color: variant.color, roughness: 0.38 });
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 2.2), soleMat);
    sole.position.set(0, -0.58, 0);
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.62, 0.56), soleMat);
    heel.position.set(0, -0.5, -0.78);
    const footbed = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 2.05), new THREE.MeshStandardMaterial({ color: 0xEEDFC9, roughness: 0.7 }));
    footbed.position.set(0, -0.46, 0.02);
    footbed.rotation.x = 0.22;
    const strap1 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 12, 24, Math.PI), upperMat);
    strap1.position.set(0, -0.34, 0.52);
    const strap2 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.1, 12, 24, Math.PI), upperMat);
    strap2.position.set(0, -0.14, -0.05);
    const heelBack = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.66, 20, 1, true, Math.PI * 0.6, Math.PI * 0.8), upperMat);
    heelBack.material.side = THREE.DoubleSide;
    heelBack.position.set(0, 0.02, -0.68);
    const ankle = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.075, 10, 24), upperMat);
    ankle.rotation.x = Math.PI / 2;
    ankle.position.set(0, 0.34, -0.68);
    vGroup.add(sole, heel, footbed, strap1, strap2, heelBack, ankle);
    vGroup.position.y = 0.12;
  } else if (item.type === 'coffee') {
    const cupMat = new THREE.MeshStandardMaterial({ color: variant.color, roughness: 0.28 });
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.78, 0.12, 32), cupMat);
    saucer.position.y = -0.74;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.54, 1.05, 32), cupMat);
    cup.position.y = -0.18;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 12, 24), cupMat);
    handle.position.set(0.76, -0.18, 0);
    const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 32), new THREE.MeshStandardMaterial({ color: variant.foam, roughness: 0.6 }));
    foam.position.y = 0.32;
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: 0xFFF7EB, roughness: 0.5 }));
    heart.scale.set(1.2, 0.18, 1.0);
    heart.position.y = 0.37;
    vGroup.add(saucer, cup, handle, foam, heart);
    vGroup.position.y = 0.05;
  } else if (item.type === 'phone') {
    const frameMat = new THREE.MeshStandardMaterial({ color: variant.color, roughness: 0.26, metalness: 0.45 });
    const phone = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.22, 0.14), frameMat);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.08), new THREE.MeshStandardMaterial({ color: 0x1E1A18, emissive: variant.accent, emissiveIntensity: 0.4, roughness: 0.12, metalness: 0.3 }));
    scr.position.z = 0.075;
    const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.06), new THREE.MeshStandardMaterial({ color: variant.accent, roughness: 0.3, metalness: 0.5 }));
    camBox.position.set(-0.24, 0.72, -0.09);
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1, metalness: 0.8 });
    [[-0.34, 0.82], [-0.14, 0.82], [-0.24, 0.62]].forEach(([x, y]) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16), lensMat);
      l.rotation.x = Math.PI / 2;
      l.position.set(x, y, -0.12);
      vGroup.add(l);
    });
    vGroup.add(phone, scr, camBox);
    vGroup.position.y = 0.35;
  } else {
    const board = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.14, 28), new THREE.MeshStandardMaterial({ color: variant.color, roughness: 0.72 }));
    board.position.y = -0.68;
    const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.54), new THREE.MeshStandardMaterial({ color: 0xF2D388, roughness: 0.65 }));
    cheese.position.set(-0.36, -0.48, 0.22);
    cheese.rotation.y = 0.3;
    const bread = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0xD9A96E, roughness: 0.8 }));
    bread.position.set(0.35, -0.54, 0.38);
    const wineStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.22, 0.56, 16), new THREE.MeshStandardMaterial({ color: 0xFFFDF9, transparent: true, opacity: 0.55, roughness: 0.1 }));
    wineStem.position.set(0.42, -0.34, -0.36);
    const wineCup = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.14, 0.44, 20), new THREE.MeshStandardMaterial({ color: variant.wine, transparent: true, opacity: 0.88, roughness: 0.15 }));
    wineCup.position.set(0.42, 0.08, -0.36);
    vGroup.add(board, cheese, bread, wineStem, wineCup);
    vGroup.position.y = 0.05;
  }
}

function updateVitrinaUI() {
  const item = VITRINA_ITEMS[vActiveStore];
  const store = BV.byId[vActiveStore];
  const variant = item.variants[vVariantIdx];

  vStoreEl.textContent = `${store.n} · Destacado`;
  vTitleEl.textContent = `${item.name} · ${item.price}`;
  vDescEl.textContent = item.desc;

  vSwatchesEl.innerHTML = item.variants.map((v, i) => `
    <button type="button" class="swatch" data-vi="${i}" aria-pressed="${i === vVariantIdx}">
      <i style="background:${v.hex}"></i>${BV.esc(v.label)}
    </button>
  `).join('');

  const msg = encodeURIComponent(`Hola ${store.n}, vi en Buenaventura Digital "${item.name}" en versión "${variant.label}". ¿Lo tienen disponible?`);
  vCtaEl.href = store.wa ? `https://wa.me/${store.wa}?text=${msg}` : `#t-${store.id}`;
  vCtaEl.textContent = store.wa ? `Pedir (${variant.label}) por WhatsApp` : 'Ver datos de la tienda';

  buildVitrinaProduct(item, variant);
}

function openVitrina(storeId) {
  if (!VITRINA_ITEMS[storeId]) return;
  vActiveStore = storeId;
  vVariantIdx = 0;
  initVitrinaEngine();
  vModal.hidden = false;
  requestAnimationFrame(() => vModal.classList.add('open'));

  const w = vStage.clientWidth || 500;
  const h = vStage.clientHeight || 300;
  vRenderer.setSize(w, h, false);
  vCamera.aspect = w / h;
  vCamera.updateProjectionMatrix();

  updateVitrinaUI();
  const loopV = () => {
    vRaf = requestAnimationFrame(loopV);
    if (!reduceMotion && vGroup) vGroup.rotation.y += 0.008;
    vControls.update();
    vRenderer.render(vScene, vCamera);
  };
  cancelAnimationFrame(vRaf);
  loopV();
}

function closeVitrina() {
  vModal.classList.remove('open');
  cancelAnimationFrame(vRaf);
  setTimeout(() => { vModal.hidden = true; }, 220);
}

vSwatchesEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-vi]');
  if (!b) return;
  vVariantIdx = Number(b.dataset.vi);
  updateVitrinaUI();
});
vClose.addEventListener('click', closeVitrina);
vDone.addEventListener('click', closeVitrina);
vModal.addEventListener('click', (e) => { if (e.target === vModal) closeVitrina(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !vModal.hidden) closeVitrina(); });

/* -------------------------------------------------------------------------- */
/*  Bucle de render eficiente                                                 */
/* -------------------------------------------------------------------------- */
let isVisible = true;
const resizeStage = () => {
  const w = stageEl.clientWidth;
  const h = stageEl.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
};
resizeStage();
if ('ResizeObserver' in window) {
  let resizeRaf = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(resizeStage);
  }).observe(stageEl);
} else {
  window.addEventListener('resize', resizeStage);
}

if ('IntersectionObserver' in window) {
  new IntersectionObserver((entries) => {
    isVisible = entries[0].isIntersecting;
  }, { threshold: 0.05 }).observe(stageEl);
}

const clock = new THREE.Clock();
let lastScreenDraw = 0;

function animate() {
  requestAnimationFrame(animate);
  if (!isVisible || document.hidden) return;

  const t = clock.getElapsedTime();

  if (camAnim.active) {
    camera.position.lerp(camAnim.pos, camAnim.speed);
    controls.target.lerp(camAnim.target, camAnim.speed);
    if (camera.position.distanceTo(camAnim.pos) < 0.05 && controls.target.distanceTo(camAnim.target) < 0.05) {
      camAnim.active = false;
    }
  }
  controls.update();

  if (state.mode !== 'cinema') {
    const lerpSpeed = reduceMotion ? 1 : 0.1;
    levelAgricola.position.y += (levelTargetY.agricola - levelAgricola.position.y) * lerpSpeed;
    levelGranero.position.y += (levelTargetY.granero - levelGranero.position.y) * lerpSpeed;
    roofGroup.position.y += (levelTargetY.roof - roofGroup.position.y) * lerpSpeed;

    storeObjects.forEach((obj) => {
      const isActive = state.selectedStore === obj.store.id || (hoveredTarget && hoveredTarget.userData.id === obj.store.id);
      const targetY = isActive ? 0.54 : 0.28;
      obj.group.position.y += (targetY - obj.group.position.y) * 0.16;
    });

    if (!reduceMotion) {
      offerBeacons.forEach((b) => {
        b.mesh.rotation.y = t * 1.8 + b.phase;
        b.mesh.position.y = b.baseY + Math.sin(t * 2.6 + b.phase) * 0.12;
      });
    }

    if (userCarTarget.active) {
      userCar.position.x += (userCarTarget.x - userCar.position.x) * 0.12;
      userCar.position.z += (userCarTarget.z - userCar.position.z) * 0.12;
      if (Math.hypot(userCarTarget.x - userCar.position.x, userCarTarget.z - userCar.position.z) < 0.03) {
        userCar.position.x = userCarTarget.x;
        userCar.position.z = userCarTarget.z;
        userCarTarget.active = false;
      }
    }
    const carPin = userCar.getObjectByName('userCarPin');
    if (carPin && !reduceMotion) {
      carPin.position.y = 1.65 + Math.sin(t * 3) * 0.1;
    }

    if (routeCurve && routeBeads.length) {
      routeBeads.forEach((b) => {
        const u = ((t * 0.18) + b.offset) % 1;
        routeCurve.getPointAt(u, b.mesh.position);
      });
    }
  } else if (t - lastScreenDraw > 0.05) {
    lastScreenDraw = t;
    drawCinemaScreen(t);
  }

  renderer.render(scene, camera);
}

/* -------------------------------------------------------------------------- */
/*  Arranque + soporte QR (?park=B2, ?store=baruj, ?mode=cinema)              */
/* -------------------------------------------------------------------------- */
syncUserCar(true);
syncSeatColors();
drawCinemaScreen(0);
setMode('mall');

const params = new URLSearchParams(window.location.search);
if (params.get('park')) {
  const code = params.get('park').toUpperCase();
  if (PARKING_BAYS.some((b) => b.id === code && !b.occupied)) {
    setMode('parking', true);
    parkAt(code);
  }
} else if (params.get('store') && storeObjects.has(params.get('store'))) {
  focusStore(params.get('store'));
} else if (params.get('mode') === 'cinema') {
  setMode('cinema');
}

window.BV3D = { focusStore, setMode, openVitrina, parkAt };
animate();
