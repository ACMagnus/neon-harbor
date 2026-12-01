import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ============================================================
   NEON HARBOR — 3D open-city vertical slice
   Original procedural city / vehicles / characters. No GTA assets.
   ============================================================ */

const $ = (id) => document.getElementById(id);
window.addEventListener('error', (e) => { const el = document.getElementById('loadStatus'); if (el) el.textContent = '运行错误: ' + (e.message || 'unknown'); });
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const angleWrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const angleDamp = (a, b, k, dt) => a + angleWrap(b - a) * (1 - Math.exp(-k * dt));
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

let seed = 20261130;
function srnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const srr = (a, b) => a + srnd() * (b - a);
const sri = (a, b) => Math.floor(srr(a, b + 1));
const spick = (arr) => arr[Math.floor(srnd() * arr.length)];
const schance = (p) => srnd() < p;

const hasTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const IS_MOBILE = hasTouch && Math.min(innerWidth, innerHeight) < 900;
if (hasTouch) document.body.classList.add('mobile');
if (IS_MOBILE) document.body.classList.add('lowfx');

/* ---------------- renderer / scene ---------------- */
const canvas = $('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !IS_MOBILE, powerPreference: 'high-performance', stencil: false });
} catch (e) {
  $('loadStatus').textContent = 'WebGL 不可用，请换浏览器';
  throw e;
}
const MAX_PR = IS_MOBILE ? 1.35 : 1.75;
let pixelRatio = Math.min(devicePixelRatio || 1, MAX_PR);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
// Desktop gets one 1024px moon shadow map; it is the cheapest way to make the
// city feel grounded instead of a stack of glowing boxes. Mobile stays unshadowed.
renderer.shadowMap.enabled = !IS_MOBILE;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060d);
scene.fog = new THREE.Fog(0x050811, 78, 380);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.08, 800);
camera.position.set(118, 92, 142);

/* thin rain streaks anchored to the camera: cheap atmosphere and wet-road cue */
let rain = null, rainSpeed = 0, rainLen = 0;
function buildRain() {
  const count = IS_MOBILE ? 260 : 620;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 6);
  for (let i = 0; i < count; i++) {
    const x = rand(-20, 20), y = rand(-7, 15), z = rand(-32, -2), l = rand(.32, .86);
    pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
    pos[i * 6 + 3] = x + .025; pos[i * 6 + 4] = y - l; pos[i * 6 + 5] = z;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xa9cfe8, transparent: true, opacity: IS_MOBILE ? .12 : .18, depthWrite: false, fog: true }));
  rain.frustumCulled = false; rain.visible = false; camera.add(rain);
}
function updateRain(dt) {
  if (!rain || !rain.visible) return;
  const a = rain.geometry.attributes.position.array;
  const n = a.length / 6;
  for (let i = 0; i < n; i++) {
    const k = i * 6;
    const fall = (22 + (i % 11) * 1.8) * dt;
    a[k + 1] -= fall; a[k + 4] -= fall;
    if (a[k + 1] < -8) {
      const x = rand(-20, 20), y = rand(13, 18), z = rand(-32, -2), l = rand(.32, .86);
      a[k] = x; a[k + 1] = y; a[k + 2] = z;
      a[k + 3] = x + .025; a[k + 4] = y - l; a[k + 5] = z;
    }
  }
  rain.geometry.attributes.position.needsUpdate = true;
}

let composer = null;
if (!IS_MOBILE) {
  composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.62, 0.55, 0.78);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}

/* ---------------- lights ---------------- */
scene.add(new THREE.HemisphereLight(0x7198ff, 0x101725, 1.10));
scene.add(new THREE.AmbientLight(0x2b3f63, 1.12));
const moonLight = new THREE.DirectionalLight(0xb4ccff, 1.30);
moonLight.position.set(-120, 180, 80);
moonLight.castShadow = !IS_MOBILE;
if (moonLight.castShadow) {
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.left = -175; moonLight.shadow.camera.right = 175;
  moonLight.shadow.camera.top = 175; moonLight.shadow.camera.bottom = -175;
  moonLight.shadow.camera.near = 20; moonLight.shadow.camera.far = 460;
  moonLight.shadow.bias = -0.0006; moonLight.shadow.normalBias = .035;
}
scene.add(moonLight);
const fillLight = new THREE.DirectionalLight(0xff4f9a, 0.35);
fillLight.position.set(140, 60, -150);
scene.add(fillLight);
scene.add(camera);
const camFill = new THREE.PointLight(0x9fdcff, 2.1, 9, 2);
camFill.position.set(0, 0, 0);
camera.add(camFill);
// soft local fill so the player silhouette stays readable against the night road
const playerRim = new THREE.PointLight(0x8fd6ff, IS_MOBILE ? .25 : .35, 5, 2);
playerRim.visible = false;
scene.add(playerRim);

/* ---------------- helpers ---------------- */
function canvasTexture(canvas, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return t;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.22, 'rgba(255,255,255,.75)');
  rg.addColorStop(0.55, 'rgba(255,255,255,.18)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  return canvasTexture(c);
}
function shadowTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  rg.addColorStop(0, 'rgba(0,0,0,.72)'); rg.addColorStop(0.55, 'rgba(0,0,0,.38)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  return canvasTexture(c);
}
const GLOW = glowTexture();
const SHADOW = shadowTexture();

/* headlight for the current player car */
const headlight = new THREE.SpotLight(0xffe0b0, 0, 75, 0.55, 0.6, 1.2);
headlight.position.set(0, 2, 0);
scene.add(headlight);
scene.add(headlight.target);
{
  const pg = new THREE.PlaneGeometry(9, 20); pg.rotateX(-Math.PI / 2);
  headlightPool = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: GLOW, color: 0xffcf9a, transparent: true, opacity: .05, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  headlightPool.visible = false; scene.add(headlightPool);
}
// one reusable brake/reverse glow that travels with whichever car the player is driving
const brakeGlowMat = new THREE.MeshBasicMaterial({ map: GLOW, color: 0xff243f, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const brakeGlow = new THREE.Mesh(mergeGeometries([
  new THREE.PlaneGeometry(.46, .20).translate(-.35, .66, 0),
  new THREE.PlaneGeometry(.46, .20).translate(.35, .66, 0)
], false), brakeGlowMat);
brakeGlow.visible = false; brakeGlow.renderOrder = 4; scene.add(brakeGlow);

function colorize(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
function box(w, h, d, x, y, z, color) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return colorize(g, color);
}
function canvas2d(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function rayBox(ox, oy, oz, dx, dy, dz, b, maxT) {
  let tmin = 0, tmax = maxT;
  const axes = [[ox, dx, b.x0, b.x1], [oy, dy, b.y0, b.y1], [oz, dz, b.z0, b.z1]];
  for (let i = 0; i < 3; i++) {
    const [o, d, lo, hi] = axes[i];
    if (Math.abs(d) < 1e-8) { if (o < lo || o > hi) return -1; continue; }
    let t1 = (lo - o) / d, t2 = (hi - o) / d;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  return tmin;
}
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = ox - cx, ly = oy - cy, lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz;
  const c = lx * lx + ly * ly + lz * lz - r * r;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const s = Math.sqrt(disc);
  let t = -b - s;
  if (t < 0) t = -b + s;
  return t;
}

/* ---------------- city constants ---------------- */
const N = 7, SP = 84, ROAD = 18, HALF = (N - 1) * SP / 2;
const GRID = Array.from({ length: N }, (_, i) => (i - (N - 1) / 2) * SP);
const BLOCK = SP - ROAD;
const solids = [];
const buildings = [];
const buildingMeshes = [];
const blockCenters = [];
for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) blockCenters.push({ x: (GRID[i] + GRID[i + 1]) / 2, z: (GRID[j] + GRID[j + 1]) / 2, i, j });
const PARK = { x: (GRID[3] + GRID[4]) / 2, z: (GRID[3] + GRID[4]) / 2 };
// Covered night market: an actual walk-in interior, not a painted storefront.
const MARKET = {
  x: -28.5, z: 44, w: 23, d: 26, floorY: .34, r: 4.8, sign: 'NIGHT MARKET',
  entrance: { x: -16.4, z: 44 }, doorZ0: 38, doorZ1: 50,
  vendors: [
    { x: -38.4, z: 38.8, name: '热食', desc: '生命 +40', price: 25, kind: 'health', hp: 40 },
    { x: -38.4, z: 44.0, name: '防弹衣', desc: '护甲 +50', price: 70, kind: 'armor', armor: 50 },
    { x: -38.4, z: 49.2, name: '能量饮料', desc: '生命 +20 · 护甲 +15', price: 40, kind: 'combo', hp: 20, armor: 15 }
  ]
};
const MARKET_RESERVE = { x0: -42.5, x1: -15.5, z0: 29.5, z1: 58.5 };

// H15: two small walk-in shops on the same west-side frontage as the market.
// They are deliberately compact: real doors, glass, counters and shelves rather
// than another painted storefront. One vendor per shop keeps draw calls in check.
// H18 wet-sidewalk neon spill. These reuse the existing instanced puddle
// draw call instead of adding another transparent mesh.
const SHOP_REFLECTION_STRIPS = [
  [-13.3, 17.7, 7.8, 2.6, '#57f4ff'],
  [-12.5, 21.6, 4.8, 1.35, '#bdf8ff'],
  [-13.3, 64.1, 7.8, 2.7, '#ff9a4d'],
  [-12.5, 67.9, 4.8, 1.35, '#ffd09a'],
  [-11.9, 41.5, 8.6, 2.2, '#ff3f9a'],
  [-11.9, 47.2, 6.2, 1.6, '#ffb35c']
];
const SHOPS = [
  {
    id: 'mart', kind: 'mart', sign: '24H MART', letters: 'MART', cn: '便利店',
    subtitle: '便利店 · 24 小时营业', x: -28, z: 18, w: 22, d: 15,
    floorY: .34, h: 4.8, doorZ0: 15.0, doorZ1: 21.0, accent: '#57f4ff',
    entrance: { x: -16.4, z: 18 },
    vendors: [{ x: -34.2, z: 18, name: '便利店套餐', desc: '生命 +30 · 护甲 +25', price: 45, kind: 'combo', hp: 30, armor: 25 }]
  },
  {
    id: 'noodle', kind: 'noodle', sign: 'NOODLE HOUSE', letters: 'NOODLE', cn: '面馆',
    subtitle: '面馆 · 热汤现煮', x: -28, z: 64.5, w: 22, d: 12.5,
    floorY: .34, h: 5.0, doorZ0: 61.8, doorZ1: 67.2, accent: '#ff9a4d',
    entrance: { x: -16.4, z: 64.5 },
    vendors: [{ x: -34.2, z: 64.5, name: '招牌牛肉面', desc: '生命 +55', price: 28, kind: 'health', hp: 55 }]
  },
  {
    // H19: third walk-in interior, on the north half of the same west frontage.
    id: 'pharmacy', kind: 'pharmacy', sign: 'PHARMACY', letters: 'PHARMACY', cn: '药局',
    subtitle: '药局 · 24 小时急救', x: -28, z: -18, w: 22, d: 13,
    floorY: .34, h: 4.6, doorZ0: -21.0, doorZ1: -15.0, accent: '#43f5a0',
    entrance: { x: -16.4, z: -18 },
    vendors: [{ x: -34.2, z: -18, name: '急救包', desc: '生命 +35 · 护甲 +10', price: 35, kind: 'combo', hp: 35, armor: 10 }]
  },
  {
    // H19: pawn shop with a caged counter and locked display cases.
    id: 'pawn', kind: 'pawn', sign: 'PAWN SHOP', letters: 'PAWN', cn: '当铺',
    subtitle: '当铺 · 收当抵押', x: -28, z: -58, w: 22, d: 13,
    floorY: .34, h: 4.7, doorZ0: -61.0, doorZ1: -55.0, accent: '#ffd166',
    entrance: { x: -16.4, z: -58 },
    vendors: [{ x: -34.2, z: -58, name: '二手防弹衣', desc: '护甲 +45', price: 58, kind: 'armor', armor: 45 }]
  },
  {
    // H20: barber between pawn and pharmacy. Chairs face the mirror wall.
    id: 'barber', kind: 'barber', sign: 'BARBER', letters: 'BARBER', cn: '理发店',
    subtitle: '理发店 · 修面刮胡', x: -28, z: -38, w: 22, d: 12.6,
    floorY: .34, h: 4.5, doorZ0: -40.6, doorZ1: -35.4, accent: '#7ab8ff',
    entrance: { x: -16.4, z: -38 },
    vendors: [{ x: -34.2, z: -38, name: '修面 + 发型', desc: '生命 +25', price: 18, kind: 'health', hp: 25 }]
  },
  {
    // H20: hardware store one block south of the pawn shop, clear of the
    // night-market reserve; pegboard, tool crates and a workbench.
    id: 'hardware', kind: 'hardware', sign: 'HARDWARE', letters: 'HARDWARE', cn: '五金店',
    subtitle: '五金 · 工具锁具', x: -28, z: -98, w: 22, d: 12.6,
    floorY: .34, h: 4.6, doorZ0: -100.6, doorZ1: -95.4, accent: '#ffb347',
    entrance: { x: -16.4, z: -98 },
    vendors: [{ x: -34.2, z: -98, name: '工具箱', desc: '生命 +15 · 护甲 +20', price: 48, kind: 'combo', hp: 15, armor: 20 }]
  }
];
const shopVendors = [];

// H16: light repeatable jobs that make the two interiors part of the loop.
// The boards are separate meshes so H15's shop triangle count stays stable.
const SHOP_JOBS = [
  {
    id: 'mart', name: '便利店补货', sign: 'JOBS', cn: '补货', accent: '#57f4ff',
    reward: 180, limit: 110, board: { x: -20.0, z: 12.35 },
    points: [{ x: -36.2, z: 12.2 }, { x: -36.2, z: 18.0 }, { x: -36.2, z: 23.8 }]
  },
  {
    id: 'noodle', name: '面馆外卖', sign: 'JOBS', cn: '外卖', accent: '#ff9a4d',
    reward: 240, limit: 125, board: { x: -20.0, z: 69.35 }, pickup: { x: -31.0, z: 64.5 }
  }
];
const shopJobBoards = [];

function isOnBlock(x, z) {
  for (let i = 0; i < blockCenters.length; i++) {
    const b = blockCenters[i];
    if (Math.abs(x - b.x) <= BLOCK / 2 && Math.abs(z - b.z) <= BLOCK / 2) return true;
  }
  return false;
}
function groundAt(x, z) {
  if (x > MARKET.x - MARKET.w / 2 && x < MARKET.x + MARKET.w / 2 && z > MARKET.z - MARKET.d / 2 && z < MARKET.z + MARKET.d / 2) return MARKET.floorY;
  for (const sh of SHOPS) {
    if (x > sh.x - sh.w / 2 && x < sh.x + sh.w / 2 && z > sh.z - sh.d / 2 && z < sh.z + sh.d / 2) return sh.floorY;
  }
  return isOnBlock(x, z) ? 0.28 : 0.02;
}

/* ---------------- facade textures ---------------- */
const NEON = [0x57f4ff, 0xff3f9a, 0xffd166, 0x8f7bff, 0x43f5a0];
const FACADE_ACCENTS = ['#57f4ff', '#ff3f9a', '#ffd166', '#8f7bff'];
function makeFacade(accent) {
  const W = 256, H = 512;
  const alb = canvas2d(W, H), emi = canvas2d(W, H), bmp = canvas2d(W, H);
  const a = alb.getContext('2d'), e = emi.getContext('2d'), b = bmp.getContext('2d');
  a.fillStyle = '#111823'; a.fillRect(0, 0, W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  b.fillStyle = '#7a7a7a'; b.fillRect(0, 0, W, H);
  // rain streaks and concrete mottling
  for (let i = 0; i < 60; i++) {
    a.fillStyle = `rgba(255,255,255,${srr(0.008, 0.026)})`;
    a.fillRect(srr(0, W), srr(0, H), srr(4, 34), srr(1, 5));
  }
  for (let i = 0; i < 18; i++) {
    const x = srr(0, W), y = srr(0, H), len = srr(18, 90);
    const gr = a.createLinearGradient(x, y, x, y + len);
    gr.addColorStop(0, 'rgba(0,0,0,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = gr; a.fillRect(x, y, srr(1, 4), len);
  }
  // floor bands and vertical bay divisions give the texture a real rhythm
  for (let y = 0; y < H; y += 64) {
    a.fillStyle = 'rgba(0,0,0,.46)'; a.fillRect(0, y, W, 5);
    a.fillStyle = 'rgba(190,210,230,.08)'; a.fillRect(0, y + 5, W, 2);
    b.fillStyle = '#9b9b9b'; b.fillRect(0, y, W, 5);
  }
  const cols = 4, rows = 8, cw = W / cols, rh = H / rows;
  const winColors = ['#ffd9a0', '#ffe9c9', '#fff1d6', '#e8f4ff', '#ffd9a0', '#b6d8ff', '#ff9ad5', '#ffe0b8'];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw + 12, y = row * rh + 14, w = cw - 24, h = rh - 25;
      // concrete surround, recessed frame and two-pane glazing
      a.fillStyle = 'rgba(128,143,160,.22)'; a.fillRect(x - 8, y - 8, w + 16, h + 16);
      a.fillStyle = '#05080d'; a.fillRect(x - 4, y - 4, w + 8, h + 8);
      a.strokeStyle = 'rgba(175,200,225,.34)'; a.lineWidth = 3; a.strokeRect(x - 3, y - 3, w + 6, h + 6);
      a.fillStyle = 'rgba(255,255,255,.055)'; a.fillRect(x - 7, y - 7, w + 14, 2);
      a.fillStyle = '#0c141e'; a.fillRect(x, y, w, h);
      const lit = schance(0.38);
      const c = spick(winColors);
      if (lit) {
        const gr = a.createLinearGradient(x, y, x, y + h);
        gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(20,28,40,.2)');
        a.globalAlpha = srr(.24, .50); a.fillStyle = gr; a.fillRect(x + 1, y + 1, w - 2, h - 2); a.globalAlpha = 1;
        // silhouettes: blinds / curtains / furniture
        a.fillStyle = 'rgba(4,8,14,.55)';
        if (schance(.5)) for (let k = 0; k < 4; k++) a.fillRect(x + 2, y + 6 + k * 9, w - 4, 2);
        else a.fillRect(x + w * .55, y + h * .35, w * .36, h * .62);
        e.save(); e.shadowColor = c; e.shadowBlur = 10; e.fillStyle = c; e.globalAlpha = srr(0.40, 0.92);
        e.globalAlpha *= .82; e.fillRect(x + 2, y + 2, w - 4, h - 4); e.restore();
      } else {
        a.fillStyle = 'rgba(120,150,180,.045)'; a.fillRect(x + 2, y + 2, w - 4, h * .38);
      }
      // mullions and sill
      a.fillStyle = 'rgba(6,10,16,.95)'; a.fillRect(x + w * .5 - 2, y, 4, h);
      a.fillStyle = 'rgba(190,210,230,.20)'; a.fillRect(x - 5, y + h + 3, w + 10, 3);
      b.fillStyle = '#d0d0d0'; b.fillRect(x - 4, y - 4, w + 8, h + 8);
      b.fillStyle = '#3f3f3f'; b.fillRect(x, y, w, h);
    }
  }
  // edge neon strips and a dark structural pilaster at each bay
  a.fillStyle = accent; a.globalAlpha = 0.22; a.fillRect(0, 0, 4, H); a.fillRect(W - 4, 0, 4, H);
  a.globalAlpha = 1;
  e.fillStyle = accent; e.globalAlpha = 0.50; e.fillRect(0, 0, 3, H); e.fillRect(W - 3, 0, 3, H); e.globalAlpha = 1;
  for (let col = 1; col < cols; col++) {
    a.fillStyle = 'rgba(0,0,0,.34)'; a.fillRect(col * cw - 3, 0, 6, H);
    b.fillStyle = '#b8b8b8'; b.fillRect(col * cw - 3, 0, 6, H);
  }
  const map = canvasTexture(alb); map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const em = canvasTexture(emi); em.wrapS = em.wrapT = THREE.RepeatWrapping;
  const bump = canvasTexture(bmp, false); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, emissiveMap: em, bumpMap: bump };
}

const facadeMats = FACADE_ACCENTS.map((accent, i) => {
  const tex = makeFacade(accent);
  return new THREE.MeshStandardMaterial({
    map: tex.map, emissiveMap: tex.emissiveMap, emissive: 0xffffff,
    emissiveIntensity: IS_MOBILE ? .74 : .9, roughness: 0.72, metalness: 0.18,
    bumpMap: tex.bumpMap, bumpScale: .22, side: THREE.DoubleSide
  });
});
const roofMat = new THREE.MeshStandardMaterial({ color: 0x080b11, roughness: 0.88, metalness: 0.22 });

/* ---------------- geometry buffers ---------------- */
function newBuf() { return { p: [], n: [], u: [], i: [] }; }
function pushQuad(b, A, B, C, D, N_, u1, v1) {
  const base = b.p.length / 3;
  b.p.push(...A, ...B, ...C, ...D);
  for (let k = 0; k < 4; k++) b.n.push(...N_);
  b.u.push(0, 0, u1, 0, u1, v1, 0, v1);
  b.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
function makeGeo(b) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
  g.setIndex(b.i);
  g.computeBoundingSphere();
  return g;
}

/* ---------------- ground / roads / sidewalks ---------------- */
const cityGroup = new THREE.Group();
scene.add(cityGroup);
const landmarks = { arch: null, nova: null, garage: null, market: null, shops: [] };

function buildGround() {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), new THREE.MeshStandardMaterial({ color: 0x04060b, roughness: 0.96, metalness: 0.04 }));
  g.rotation.x = -Math.PI / 2; g.position.y = -0.08; g.receiveShadow = !IS_MOBILE; scene.add(g);
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(620, 620), new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeAsphaltTexture(), roughness: 0.36, metalness: 0.32 }));
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.y = 0.0; asphalt.receiveShadow = !IS_MOBILE; scene.add(asphalt);

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x4a5666, roughness: 0.76, metalness: 0.12 });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeSidewalkTexture(), roughness: 0.82, metalness: 0.08 });
  const walkGeo = new THREE.BoxGeometry(1, 1, 1);
  const walks = new THREE.InstancedMesh(walkGeo, walkMat, blockCenters.length);
  const curbs = new THREE.InstancedMesh(walkGeo, curbMat, blockCenters.length * 4);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let ci = 0;
  blockCenters.forEach((b, i) => {
    p.set(b.x, 0.14, b.z); s.set(BLOCK, 0.28, BLOCK); m.compose(p, q, s); walks.setMatrixAt(i, m);
    const half = BLOCK / 2;
    const edges = [
      [b.x, b.z - half, BLOCK, .55], [b.x, b.z + half, BLOCK, .55],
      [b.x - half, b.z, .55, BLOCK], [b.x + half, b.z, .55, BLOCK]
    ];
    edges.forEach(([x, z, w, d]) => {
      p.set(x, 0.17, z); s.set(w, .34, d); m.compose(p, q, s); curbs.setMatrixAt(ci++, m);
    });
  });
  walks.instanceMatrix.needsUpdate = true; curbs.instanceMatrix.needsUpdate = true;
  walks.receiveShadow = curbs.receiveShadow = !IS_MOBILE;
  cityGroup.add(walks, curbs);

  // road markings
  const mark = newBuf();
  const y = 0.025;
  for (let i = 0; i < N; i++) {
    const x = GRID[i];
    for (let z = -262; z < 262; z += 7) {
      let skip = false;
      for (let j = 0; j < N; j++) if (Math.abs(z - GRID[j]) < 14) skip = true;
      if (skip) continue;
      const zz = z + 1.7;
      pushQuad(mark, [x - .09, y, zz - 1.5], [x + .09, y, zz - 1.5], [x + .09, y, zz + 1.5], [x - .09, y, zz + 1.5], [0, 1, 0], 1, 1);
    }
    const z = GRID[i];
    for (let x2 = -262; x2 < 262; x2 += 7) {
      let skip = false;
      for (let j = 0; j < N; j++) if (Math.abs(x2 - GRID[j]) < 14) skip = true;
      if (skip) continue;
      const xx = x2 + 1.7;
      pushQuad(mark, [xx - 1.5, y, z - .09], [xx + 1.5, y, z - .09], [xx + 1.5, y, z + .09], [xx - 1.5, y, z + .09], [0, 1, 0], 1, 1);
    }
  }
  // crosswalks near intersections
  for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
    const x = GRID[i], z = GRID[j];
    for (let s2 = -1; s2 <= 1; s2 += 2) {
      for (let k = 0; k < 6; k++) {
        const off = -7 + k * 2.5;
        // north/south approaches
        pushQuad(mark, [x + off - .8, y, z + s2 * 10.2], [x + off + .8, y, z + s2 * 10.2], [x + off + .8, y, z + s2 * 12.4], [x + off - .8, y, z + s2 * 12.4], [0, 1, 0], 1, 1);
        pushQuad(mark, [x + s2 * 10.2, y, z + off - .8], [x + s2 * 10.2, y, z + off + .8], [x + s2 * 12.4, y, z + off + .8], [x + s2 * 12.4, y, z + off - .8], [0, 1, 0], 1, 1);
      }
    }
  }
  const markMesh = new THREE.Mesh(makeGeo(mark), new THREE.MeshBasicMaterial({ color: 0xb9c8d8, transparent: true, opacity: 0.44, toneMapped: false, side: THREE.DoubleSide }));
  markMesh.renderOrder = 1; cityGroup.add(markMesh);

  // wet-road puddles: one instanced draw call. H18 adds six elongated neon
  // spills on the shop sidewalk as extra instances of the same mesh.
  const puddleGeo = new THREE.PlaneGeometry(1, 1); puddleGeo.rotateX(-Math.PI / 2);
  const puddleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: GLOW, transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const basePuddles = IS_MOBILE ? 18 : 34;
  const puddles = new THREE.InstancedMesh(puddleGeo, puddleMat, basePuddles + SHOP_REFLECTION_STRIPS.length);
  const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), ps = new THREE.Vector3(), pp = new THREE.Vector3();
  const pcol = new THREE.Color();
  for (let i = 0; i < basePuddles; i++) {
    const pt = randomRoadPoint(22, 246);
    pp.set(pt.x, .038, pt.z); ps.set(rand(1.4, 5.2), 1, rand(2.6, 9.5)); pm.compose(pp, pq, ps); puddles.setMatrixAt(i, pm);
    puddles.setColorAt(i, pcol.set(0x63b9e8));
  }
  SHOP_REFLECTION_STRIPS.forEach(([x, z, w, d, color], k) => {
    pp.set(x, .292, z); ps.set(w, 1, d); pm.compose(pp, pq, ps);
    const i = basePuddles + k;
    puddles.setMatrixAt(i, pm); puddles.setColorAt(i, pcol.set(color));
  });
  puddles.instanceMatrix.needsUpdate = true;
  if (puddles.instanceColor) puddles.instanceColor.needsUpdate = true;
  puddles.name = 'wet-road-puddles'; puddles.renderOrder = 2; cityGroup.add(puddles);
}


/* ---------------- surface / storefront textures ---------------- */
function makeAsphaltTexture() {
  const c = canvas2d(256, 256), g = c.getContext('2d');
  g.fillStyle = '#2b3746'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 22 + Math.floor(Math.random() * 34);
    g.fillStyle = `rgba(${v},${v + 4},${v + 11},${Math.random() * .55})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  for (let i = 0; i < 14; i++) {
    g.strokeStyle = 'rgba(0,0,0,.30)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(Math.random() * 256, 0); g.lineTo(Math.random() * 256, 256); g.stroke();
  }
  // wet patches catch the street lights and stop the road reading as black paper
  for (let i = 0; i < 8; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 14 + Math.random() * 34;
    const rg = g.createRadialGradient(x, y, 1, x, y, r);
    rg.addColorStop(0, 'rgba(130,180,220,.13)'); rg.addColorStop(1, 'rgba(130,180,220,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(55, 55); return t;
}
function makeSidewalkTexture() {
  const c = canvas2d(128, 128), g = c.getContext('2d');
  g.fillStyle = '#424e5e'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) {
    g.strokeStyle = 'rgba(6,10,16,.48)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, 30, 30);
    g.fillStyle = `rgba(255,255,255,${Math.random() * .025})`; g.fillRect(x + 2, y + 2, 28, 28);
  }
  for (let i = 0; i < 80; i++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(Math.random() * 128, Math.random() * 128, 1, 1); }
  const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 7); return t;
}
function makeStorefrontTexture(variant) {
  const W = 512, H = 256, c = canvas2d(W, H), g = c.getContext('2d');
  g.fillStyle = '#080c12'; g.fillRect(0, 0, W, H);
  const names = ['RAMEN 24H', 'PAWN', 'LIQUOR', 'CYBER', 'HOTEL'];
  const accents = ['#ff9a3d', '#ffd166', '#57f4ff', '#ff3f9a', '#8f7bff'];
  const accent = accents[variant % accents.length];
  // wall bands
  for (let y = 0; y < H; y += 24) { g.fillStyle = 'rgba(255,255,255,.028)'; g.fillRect(0, y, W, 2); }
  // window bays
  const bays = [[18, 190], [222, 118], [356, 72], [448, 50]];
  bays.forEach(([x, w], bi) => {
    const lit = bi !== 3 || Math.random() < .55;
    const base = bi === 1 ? '#57f4ff' : bi === 2 ? '#ff3f9a' : '#ffc46b';
    g.fillStyle = '#05080d'; g.fillRect(x - 4, 54, w + 8, 174);
    g.strokeStyle = accent; g.lineWidth = 2; g.globalAlpha = .55; g.strokeRect(x - 3, 55, w + 6, 172); g.globalAlpha = 1;
    if (lit) {
      const grd = g.createLinearGradient(x, 60, x, 220);
      grd.addColorStop(0, base); grd.addColorStop(.55, 'rgba(255,230,180,.35)'); grd.addColorStop(1, 'rgba(20,25,35,.1)');
      g.fillStyle = grd; g.globalAlpha = .48; g.fillRect(x, 62, w, 156); g.globalAlpha = 1;
      // silhouettes / shelves
      g.fillStyle = 'rgba(8,12,18,.72)';
      for (let k = 0; k < 3; k++) g.fillRect(x + 8 + k * (w / 3), 130 + (k % 2) * 18, w / 5, 70);
      g.fillStyle = 'rgba(255,255,255,.5)';
      for (let k = 0; k < 6; k++) g.fillRect(x + 8, 88 + k * 18, w - 16, 3);
    }
    // mullions
    g.fillStyle = '#0a0f16';
    g.fillRect(x + w * .5 - 2, 58, 4, 170);
    g.fillRect(x, 165, w, 3);
  });
  // door
  g.fillStyle = '#05080d'; g.fillRect(198, 92, 22, 136);
  g.fillStyle = accent; g.globalAlpha = .7; g.fillRect(288, 210, 34, 18); g.globalAlpha = 1;
  // awning
  g.fillStyle = 'rgba(2,4,8,.96)';
  g.beginPath(); g.moveTo(0, 28); g.lineTo(W, 28); g.lineTo(W - 18, 58); g.lineTo(18, 58); g.closePath(); g.fill();
  g.strokeStyle = accent; g.lineWidth = 2; g.globalAlpha = .8; g.stroke(); g.globalAlpha = 1;
  // no repeating fascia text: individual 3D signs carry the shop names
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(20, 42, 70, 3);
  // grime
  for (let i = 0; i < 50; i++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(Math.random() * W, 160 + Math.random() * 96, Math.random() * 30, 1); }
  const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/* ---------------- buildings ---------------- */
function buildBuildings() {
  const groups = facadeMats.map(() => newBuf());
  const roof = newBuf();
  const trimParts = [];
  const neonStripData = [];
  let count = 0;
  blockCenters.forEach((blk) => {
    if (Math.abs(blk.x - PARK.x) < 1 && Math.abs(blk.z - PARK.z) < 1) return;
    const lots = [];
    const r = srnd();
    if (r < 0.52) {
      const gap = srr(4, 8), lw = (BLOCK - gap - 8) / 2, lh = (BLOCK - gap - 8) / 2;
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        lots.push({ x: blk.x - lw / 2 - gap / 2 + a * (lw + gap), z: blk.z - lh / 2 - gap / 2 + b * (lh + gap), w: lw, d: lh });
      }
    } else if (r < 0.78) {
      const gap = srr(5, 9), lw = (BLOCK - gap - 8) / 2, lh = BLOCK - 12;
      lots.push({ x: blk.x - lw / 2 - gap / 2, z: blk.z, w: lw, d: lh });
      lots.push({ x: blk.x + lw / 2 + gap / 2, z: blk.z, w: lw, d: lh });
    } else {
      lots.push({ x: blk.x, z: blk.z, w: BLOCK - srr(13, 19), d: BLOCK - srr(13, 19) });
    }
    lots.forEach((lot) => {
      if (schance(0.08)) return;
      if (lot.x + lot.w / 2 > MARKET_RESERVE.x0 && lot.x - lot.w / 2 < MARKET_RESERVE.x1 &&
          lot.z + lot.d / 2 > MARKET_RESERVE.z0 && lot.z - lot.d / 2 < MARKET_RESERVE.z1) return;
      if (SHOPS.some(sh => lot.x + lot.w / 2 > sh.x - sh.w / 2 - 1 && lot.x - lot.w / 2 < sh.x + sh.w / 2 + 1 &&
          lot.z + lot.d / 2 > sh.z - sh.d / 2 - 1 && lot.z - lot.d / 2 < sh.z + sh.d / 2 + 1)) return;
      const w = lot.w * srr(0.82, 0.95), d = lot.d * srr(0.82, 0.95);
      if (w < 7 || d < 7) return;
      const centrality = 1 - Math.min(1, Math.hypot(lot.x, lot.z) / 300);
      const h = srr(8, 22) + centrality * srr(0, 27) + (schance(0.16) ? srr(10, 26) : 0);
      const variant = sri(0, facadeMats.length - 1);
      const g = groups[variant];
      const x0 = lot.x - w / 2, x1 = lot.x + w / 2, z0 = lot.z - d / 2, z1 = lot.z + d / 2, y0 = 0.3, y1 = y0 + h;
      const uW = Math.max(0.6, w / 12), uD = Math.max(0.6, d / 12), vH = Math.max(0.7, h / 24);
      pushQuad(g, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uW, vH);
      pushQuad(g, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uW, vH);
      pushQuad(g, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uD, vH);
      pushQuad(g, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uD, vH);
      pushQuad(roof, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], 1, 1);
      buildings.push({ x: lot.x, z: lot.z, w, d, h, y1, variant, accent: FACADE_ACCENTS[variant] });
      solids.push({ x0, x1, z0, z1, y0: 0, y1, building: true });
      count++;
      // Actual facade depth: plinth, cornice, floor bands and corner piers.
      // One merged mesh keeps this to a single draw call even for ~70 buildings.
      const trimCol = variant === 0 ? '#1a2735' : variant === 1 ? '#2a2230' : variant === 2 ? '#2a2920' : '#222238';
      trimParts.push(box(w + .30, .62, d + .30, lot.x, y0 + .31, lot.z, '#121923'));
      trimParts.push(box(w + .34, .20, d + .34, lot.x, y0 + .10, lot.z, '#080c12'));
      trimParts.push(box(w + .22, .30, d + .22, lot.x, y1 - .15, lot.z, trimCol));
      trimParts.push(box(w + .12, .13, d + .12, lot.x, y1 - .34, lot.z, '#0d141e'));
      for (const ry of [.28, .52, .76]) {
        trimParts.push(box(w + .13, .11, d + .13, lot.x, y0 + h * ry, lot.z, '#101822'));
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        trimParts.push(box(.17, h * .92, .17, lot.x + sx * (w / 2 - .02), y0 + h * .46, lot.z + sz * (d / 2 - .02), trimCol));
      }
      // neon base / roofline strips
      const side = sri(0, 3);
      const c = new THREE.Color(FACADE_ACCENTS[variant]);
      if (side === 0) {
        neonStripData.push({ x: lot.x, y: .55, z: z1 + .1, sx: w * .9, sy: .16, sz: .1, c });
        neonStripData.push({ x: lot.x, y: y1 - .1, z: z1 + .1, sx: w * .9, sy: .12, sz: .1, c });
      } else if (side === 1) {
        neonStripData.push({ x: lot.x, y: .55, z: z0 - .1, sx: w * .9, sy: .16, sz: .1, c });
        neonStripData.push({ x: lot.x, y: y1 - .1, z: z0 - .1, sx: w * .9, sy: .12, sz: .1, c });
      } else if (side === 2) {
        neonStripData.push({ x: x1 + .1, y: .55, z: lot.z, sx: .1, sy: .16, sz: d * .9, c });
        neonStripData.push({ x: x1 + .1, y: y1 - .1, z: lot.z, sx: .1, sy: .12, sz: d * .9, c });
      } else {
        neonStripData.push({ x: x0 - .1, y: .55, z: lot.z, sx: .1, sy: .16, sz: d * .9, c });
        neonStripData.push({ x: x0 - .1, y: y1 - .1, z: lot.z, sx: .1, sy: .12, sz: d * .9, c });
      }
    });
  });
  groups.forEach((b, i) => {
    if (!b.i.length) return;
    const mesh = new THREE.Mesh(makeGeo(b), facadeMats[i]);
    mesh.frustumCulled = false; mesh.castShadow = !IS_MOBILE; mesh.receiveShadow = !IS_MOBILE;
    cityGroup.add(mesh); buildingMeshes.push(mesh);
  });
  if (roof.i.length) {
    const mesh = new THREE.Mesh(makeGeo(roof), roofMat);
    mesh.frustumCulled = false; mesh.castShadow = !IS_MOBILE; mesh.receiveShadow = !IS_MOBILE;
    cityGroup.add(mesh); buildingMeshes.push(mesh);
  }
  if (trimParts.length) {
    const trimMesh = new THREE.Mesh(mergeGeometries(trimParts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .26 }));
    trimMesh.castShadow = !IS_MOBILE; trimMesh.receiveShadow = !IS_MOBILE;
    cityGroup.add(trimMesh);
  }
  // neon strips
  const stripGeo = new THREE.BoxGeometry(1, 1, 1);
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const strips = new THREE.InstancedMesh(stripGeo, stripMat, neonStripData.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  neonStripData.forEach((d, i) => {
    p.set(d.x, d.y, d.z); s.set(d.sx, d.sy, d.sz); m.compose(p, q, s);
    strips.setMatrixAt(i, m); strips.setColorAt(i, d.c);
  });
  strips.instanceMatrix.needsUpdate = true; if (strips.instanceColor) strips.instanceColor.needsUpdate = true;
  cityGroup.add(strips);
  buildStorefronts();
  buildRoofDetails();
  buildSidewalkDetails();
  buildTrafficLights();
  buildRain();
  if (!IS_MOBILE) buildFireEscapes();
  buildFacadeDetails();
  buildShopShutters();
  makeSigns();
  makeSkyline();
}


/* ---------------- storefronts / rooftops / street props ---------------- */
const storefrontMats = [0,1,2,3,4].map(v => {
  const tex = makeStorefrontTexture(v);
  return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .58, roughness: .52, metalness: .14 });
});
function buildStorefronts() {
  const bufs = storefrontMats.map(() => newBuf());
  const awnings = [];
  buildings.forEach((b, idx) => {
    let best = 1e9, axis = 'x', dir = 1;
    const vx = (b.x - GRID[0]); // unused
    for (const gx of GRID) { const d = Math.abs(b.x - gx); if (d < best) { best = d; axis = 'x'; dir = gx < b.x ? -1 : 1; } }
    for (const gz of GRID) { const d = Math.abs(b.z - gz); if (d < best) { best = d; axis = 'z'; dir = gz < b.z ? -1 : 1; } }
    const v = idx % storefrontMats.length, buf = bufs[v];
    const y0 = .32, y1 = 3.55;
    let ax = b.x, az = b.z, sx = 0, sz = 0;
    if (axis === 'x') {
      const x = b.x + dir * (b.w / 2 + .06);
      const z0 = b.z - b.d / 2 + .35, z1 = b.z + b.d / 2 - .35;
      if (dir > 0) pushQuad(buf, [x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], [1,0,0], (z1-z0)/17, 1);
      else pushQuad(buf, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [-1,0,0], (z1-z0)/17, 1);
      ax = x + dir * .62; az = b.z; sx = 1.15; sz = b.d * .84;
    } else {
      const z = b.z + dir * (b.d / 2 + .06);
      const x0 = b.x - b.w / 2 + .35, x1 = b.x + b.w / 2 - .35;
      if (dir > 0) pushQuad(buf, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0,0,1], (x1-x0)/17, 1);
      else pushQuad(buf, [x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], [0,0,-1], (x1-x0)/17, 1);
      ax = b.x; az = z + dir * .62; sx = b.w * .84; sz = 1.15;
    }
    awnings.push({ x: ax, y: 3.58, z: az, sx, sy: .12, sz, c: new THREE.Color(['#7a1f2b','#1f6f8b','#8a6a1f','#3a2a5a','#1f5a3a'][idx % 5]) });
  });
  bufs.forEach((b, i) => { if (b.i.length) cityGroup.add(new THREE.Mesh(makeGeo(b), storefrontMats[i])); });
  if (awnings.length) {
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7, metalness: .2 }), awnings.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    awnings.forEach((a, i) => { p.set(a.x, a.y, a.z); sc.set(a.sx, a.sy, a.sz); m.compose(p, q, sc); inst.setMatrixAt(i, m); inst.setColorAt(i, a.c); });
    inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; cityGroup.add(inst);
  }
}
function buildRoofDetails() {
  const parts = [];
  const antennaPts = [];
  buildings.forEach((b) => {
    const n = 1 + Math.floor(srnd() * 3);
    for (let i = 0; i < n; i++) {
      const w = srr(1.1, Math.max(1.5, b.w * .24)), d = srr(1.1, Math.max(1.5, b.d * .24)), h = srr(.5, 1.5);
      const x = b.x + srr(-b.w * .3, b.w * .3), z = b.z + srr(-b.d * .3, b.d * .3);
      parts.push(box(w, h, d, x, b.y1 + h / 2, z, i % 2 ? '#1b2432' : '#2a2320'));
      if (schance(.22)) {
        const ah = srr(2.4, 6.5);
        parts.push(box(.06, ah, .06, x, b.y1 + ah / 2, z, '#2b3442'));
        antennaPts.push(x, b.y1 + ah, z);
      }
    }
    if (schance(.34)) {
      const bw = srr(2.6, 4.2), bd = srr(2.2, 3.6), bh = srr(1.8, 2.8);
      const bx = b.x + srr(-b.w * .18, b.w * .18), bz = b.z + srr(-b.d * .18, b.d * .18);
      parts.push(box(bw, bh, bd, bx, b.y1 + bh / 2, bz, '#222b37'));
      parts.push(box(bw + .2, .16, bd + .2, bx, b.y1 + bh + .08, bz, '#0b111a'));
    }
    if (b.h > 15 && schance(.30)) {
      const tx = b.x + srr(-b.w * .25, b.w * .25), tz = b.z + srr(-b.d * .25, b.d * .25);
      const tank = new THREE.CylinderGeometry(1.15, 1.3, 2.1, 12);
      tank.translate(tx, b.y1 + 2.2, tz); parts.push(colorize(tank, '#3a4655'));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(.10, 1.2, .10, tx + sx * .82, b.y1 + .6, tz + sz * .82, '#26313e'));
    }
  });
  if (parts.length) {
    const mesh = new THREE.Mesh(mergeGeometries(parts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .28 }));
    cityGroup.add(mesh);
  }
  if (antennaPts.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(antennaPts, 3));
    cityGroup.add(new THREE.Points(g, new THREE.PointsMaterial({ map: GLOW, color: 0xff334d, size: 2.2, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })));
  }
}
function buildStreetProps() {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  // bollards near intersection corners
  const bollards = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      bollards.push([GRID[i] + sx * 10.8, GRID[j] + sz * 10.8]);
    }
  }
  const bInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(.11, .13, .85, 7), new THREE.MeshStandardMaterial({ color: 0x303b4e, roughness: .55, metalness: .55 }), bollards.length);
  bollards.forEach(([x, z], i) => { p.set(x, .72, z); sc.set(1,1,1); m.compose(p,q,sc); bInst.setMatrixAt(i,m); });
  bInst.instanceMatrix.needsUpdate = true; cityGroup.add(bInst);
  // trash bins along blocks
  const bins = [];
  for (let i = 0; i < 30; i++) {
    const b = blockCenters[Math.floor(Math.random() * blockCenters.length)];
    const side = Math.floor(Math.random() * 4), off = rand(-25, 25);
    const x = side < 2 ? b.x + off : b.x + (side === 2 ? -32 : 32);
    const z = side < 2 ? b.z + (side === 0 ? -32 : 32) : b.z + off;
    bins.push([x, z]);
  }
  const binInst = new THREE.InstancedMesh(new THREE.BoxGeometry(.55, .9, .55), new THREE.MeshStandardMaterial({ color: 0x202a38, roughness: .7, metalness: .3 }), bins.length);
  bins.forEach(([x, z], i) => { p.set(x, .74, z); m.compose(p,q,sc); binInst.setMatrixAt(i,m); });
  binInst.instanceMatrix.needsUpdate = true; cityGroup.add(binInst);
  // hydrants
  const hyd = [];
  for (let i = 0; i < 18; i++) {
    const b = blockCenters[Math.floor(Math.random() * blockCenters.length)];
    hyd.push([b.x + rand(-30, 30), b.z + (Math.random() < .5 ? -32.6 : 32.6)]);
  }
  const hydInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .2, .62, 8), new THREE.MeshStandardMaterial({ color: 0x8f2434, roughness: .6, metalness: .3 }), hyd.length);
  hyd.forEach(([x, z], i) => { p.set(x, .6, z); m.compose(p,q,sc); hydInst.setMatrixAt(i,m); });
  hydInst.instanceMatrix.needsUpdate = true; cityGroup.add(hydInst);
  // manhole covers
  const man = [];
  for (let i = 0; i < 26; i++) { const p2 = randomRoadPoint(0, 260); man.push([p2.x, p2.z]); }
  const manInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(.52, .52, .04, 16), new THREE.MeshStandardMaterial({ color: 0x26303e, roughness: .5, metalness: .6 }), man.length);
  man.forEach(([x, z], i) => { p.set(x, .035, z); m.compose(p,q,sc); manInst.setMatrixAt(i,m); });
  manInst.instanceMatrix.needsUpdate = true; cityGroup.add(manInst);
  // vending machines with emissive fronts
  const vend = [];
  for (let i = 0; i < 10; i++) {
    const b = blockCenters[Math.floor(Math.random() * blockCenters.length)];
    vend.push([b.x + rand(-28, 28), b.z + (Math.random() < .5 ? -32.9 : 32.9)]);
  }
  const vendInst = new THREE.InstancedMesh(new THREE.BoxGeometry(.82, 1.65, .62), new THREE.MeshStandardMaterial({ color: 0x1a2638, roughness: .4, metalness: .3, emissive: 0x0a2030, emissiveIntensity: .7 }), vend.length);
  vend.forEach(([x, z], i) => { p.set(x, 1.1, z); m.compose(p,q,sc); vendInst.setMatrixAt(i,m); });
  vendInst.instanceMatrix.needsUpdate = true; cityGroup.add(vendInst);
}

/* ---------------- closed shop shutters at street level ---------------- */
// Ground floors were still painted storefronts. A few real roll-down shutters,
// frames, steps and security lamps make the sidewalk read as a working street
// after hours without pretending every shop is enterable.
function buildShopShutters() {
  const parts = [], glowParts = [];
  let shutters = 0;
  const near = buildings
    .filter(b => b.h > 10 && Math.abs(b.x) < 96 && b.z > -110 && b.z < 112)
    .sort((a, b) => Math.hypot(a.x, a.z - 24) - Math.hypot(b.x, b.z - 24))
    .slice(0, IS_MOBILE ? 4 : 6);
  near.forEach((b) => {
    const towardX = -b.x, towardZ = 24 - b.z;
    let axis, dir;
    if (b.d >= b.w) { axis = 'x'; dir = towardX >= 0 ? 1 : -1; }
    else { axis = 'z'; dir = towardZ >= 0 ? 1 : -1; }
    const faceX = b.x + dir * (b.w / 2 + .02);
    const faceZ = b.z + dir * (b.d / 2 + .02);
    const frontage = axis === 'x' ? b.d : b.w;
    const fbox = (along, y, out, wa, h, dep, color) => {
      if (axis === 'x') return box(dep, h, wa, faceX + dir * out, y, b.z + along, color);
      return box(wa, h, dep, b.x + along, y, faceZ + dir * out, color);
    };
    const sw = Math.min(3.15, frontage * .31);
    const n = frontage > 30 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const along = (n === 2 ? (i ? 1 : -1) : 1) * frontage * .21;
      const cy = 1.58, hgt = 2.62;
      parts.push(fbox(along, cy, .075, sw, hgt, .055, '#47525e'));
      // corrugated slats
      for (let k = 0; k < 8; k++) {
        parts.push(fbox(along, cy - hgt / 2 + .18 + k * .29, .105, sw * .94, .032, .035, '#65717d'));
      }
      // frame and header
      for (const a of [-sw / 2 - .10, sw / 2 + .10]) parts.push(fbox(along + a, cy, .11, .14, 3.02, .16, '#202831'));
      parts.push(fbox(along, 3.01, .11, sw + .36, .18, .18, '#2b343e'));
      // two concrete steps
      parts.push(fbox(along, .10, .38, sw + .55, .18, .62, '#5c6269'));
      parts.push(fbox(along, .27, .26, sw + .38, .14, .38, '#686e75'));
      // small security lamp above the shutter
      const lamp = fbox(along, 2.92, .20, .52, .075, .05, '#ffffff');
      colorize(lamp, '#ffc37a'); glowParts.push(lamp);
      shutters++;
    }
  });
  if (!parts.length) return;
  const geo = mergeGeometries(parts, false);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .42 }));
  mesh.name = 'shop-shutters'; mesh.castShadow = false; mesh.receiveShadow = !IS_MOBILE;
  cityGroup.add(mesh);
  if (glowParts.length) {
    const gm = new THREE.Mesh(mergeGeometries(glowParts, false), new THREE.MeshBasicMaterial({ color: 0xffc37a, transparent: true, opacity: .7, toneMapped: false, depthWrite: false }));
    gm.name = 'shop-security-glow'; cityGroup.add(gm);
  }
  globalThis.__H14 = Object.assign(globalThis.__H14 || {}, { shutters, shutterTriangles: (geo.index ? geo.index.count : geo.attributes.position.count) / 3 });
}

/* ---------------- neon signs ---------------- */
function signTexture(text, color, vertical = false) {
  const W = vertical ? 96 : 384, H = vertical ? 384 : 108;
  const c = canvas2d(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(4,7,12,.92)';
  g.fillRect(3, 3, W - 6, H - 6);
  g.strokeStyle = color; g.lineWidth = 2; g.globalAlpha = .8; g.strokeRect(5, 5, W - 10, H - 10);
  g.globalAlpha = 1;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 18; g.fillStyle = '#fff8ff';
  if (vertical) {
    const chars = text.split('');
    const fs = Math.min(64, (H - 40) / chars.length);
    g.font = `900 ${fs}px "Noto Sans SC",system-ui`;
    chars.forEach((ch, i) => g.fillText(ch, W / 2, 24 + fs * (i + .5)));
  } else {
    g.font = `900 ${Math.min(58, W / (text.length * .72))}px "Arial Black","Noto Sans SC",system-ui`;
    g.fillText(text, W / 2, H / 2 + 2);
  }
  return canvasTexture(c);
}
/* ---------------- H18 storefront detail ---------------- */
// Tiny 5x7 pixel font. It is deliberately blocky: the letters are built as
// merged extruded bars, so they read as physical signage without a font asset.
const PIXEL5X7 = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  B: ['11110','10001','10001','11110','10001','10001','11110'],
  C: ['01110','10001','10000','10000','10000','10001','01110'],
  D: ['11110','10001','10001','10001','10001','10001','11110'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  H: ['10001','10001','10001','11111','10001','10001','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10101','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  W: ['10001','10001','10001','10101','10101','11011','10001'],
  Y: ['10001','10001','01010','00100','00100','00100','00100']
};
function pixelSignBars(text, x, y, z, cell, depth, color, out) {
  const chars = [...text.toUpperCase()];
  const glyphs = chars.map(ch => PIXEL5X7[ch] || null);
  const cols = glyphs.reduce((n, g) => n + (g ? g[0].length + 1 : 0), 0) - 1;
  // Viewed from the street (+X) screen right is -Z, so lay letters down the
  // negative Z axis; otherwise the physical sign reads mirrored.
  const z0 = z + cols * cell / 2 - cell / 2;
  let runs = 0, cursor = 0;
  glyphs.forEach(glyph => {
    if (!glyph) return;
    const gw = glyph[0].length;
    for (let row = 0; row < 7; row++) {
      const bits = glyph[row];
      let run = -1;
      for (let col = 0; col <= gw; col++) {
        const on = col < gw && bits[col] === '1';
        if (on && run < 0) run = col;
        if ((!on || col === gw) && run >= 0) {
          const end = col - 1;
          const zc = z0 - (cursor + (run + end) / 2) * cell;
          out.push(box(depth, cell * 1.02, (end - run + 1) * cell * 1.02, x, y + (3 - row) * cell, zc, color));
          runs++;
          run = -1;
        }
      }
    }
    cursor += gw + 1;
  });
  return { runs, width: cols * cell };
}
function shopFasciaTexture(subtitle, accent, title = '') {
  const W = 512, H = 128, c = canvas2d(W, H), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, 'rgba(12,21,32,.96)');
  bg.addColorStop(.55, 'rgba(4,9,16,.97)');
  bg.addColorStop(1, 'rgba(2,5,10,.98)');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = accent; g.globalAlpha = .72; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10);
  g.globalAlpha = 1;
  // two thin light rails frame the extruded letters without washing them out
  g.fillStyle = accent; g.globalAlpha = .20;
  g.fillRect(24, 18, W - 48, 2); g.fillRect(24, 78, W - 48, 1);
  g.globalAlpha = 1;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (title) {
    g.shadowColor = accent; g.shadowBlur = 16;
    g.fillStyle = '#eaf9ff';
    g.font = '900 38px "Arial Black","Noto Sans SC",system-ui';
    g.fillText(title, W / 2, 47);
    g.shadowBlur = 0;
  }
  g.shadowColor = accent; g.shadowBlur = 10;
  g.fillStyle = '#eaf9ff';
  g.font = '600 27px "Noto Sans SC","Microsoft YaHei",system-ui';
  g.fillText(subtitle, W / 2, 103);
  g.shadowBlur = 0;
  return canvasTexture(c);
}
function glassReflectionTexture() {
  const W = 128, H = 256, c = canvas2d(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const lg = g.createLinearGradient(0, 0, W, H);
  lg.addColorStop(0, 'rgba(255,255,255,0)');
  lg.addColorStop(.30, 'rgba(255,255,255,.05)');
  lg.addColorStop(.48, 'rgba(255,255,255,.34)');
  lg.addColorStop(.56, 'rgba(255,255,255,.06)');
  lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W * .54, H * .48); g.rotate(-.42);
  for (let i = -3; i <= 3; i++) {
    const x = i * 29;
    const gg = g.createLinearGradient(x, 0, x + 12, 0);
    gg.addColorStop(0, 'rgba(255,255,255,0)');
    gg.addColorStop(.5, `rgba(255,255,255,${.13 - Math.abs(i) * .012})`);
    gg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gg; g.fillRect(x, -H, 12, H * 2);
  }
  g.restore();
  return canvasTexture(c);
}
function buildShopShopfrontDetail(signBars, glassQuads) {
  // physical letters sit 7 cm proud of the glowing fascia panel
  for (const sh of SHOPS) {
    const frontX = sh.x + sh.w / 2;
    const text = sh.letters || '';
    // New H19 shops use the fascia title on mobile instead of adding another
    // 1.5k+ triangles; the two H15 shops keep their physical letters.
    const flatOnMobile = IS_MOBILE && sh.kind !== 'mart' && sh.kind !== 'noodle';
    sh.signBars = 0; sh.signTriangles = 0; sh.glassQuads = 0;
    if (!flatOnMobile) {
      const cell = text.length > 6 ? .075 : .095;
      const info = pixelSignBars(text, frontX + .25, sh.h - .08, sh.z, cell, .12, sh.accent, signBars);
      sh.signLetters = text;
      sh.signRuns = info.runs;
      sh.signBars = info.runs;
      sh.signTriangles = info.runs * 12;
    }
  }
  // diagonal sky/neon streaks on the shop glass, tinted per storefront
  for (const sh of SHOPS) {
    const frontX = sh.x + sh.w / 2;
    const z = sh.z;
    const sideZ0 = z - sh.d / 2 + .22, sideZ1 = z + sh.d / 2 - .22;
    const segments = [[sideZ0, sh.doorZ0 - .15], [sh.doorZ1 + .15, sideZ1]];
    for (const [a, b] of segments) {
      const len = b - a;
      if (len < .4) continue;
      const geo = new THREE.PlaneGeometry(len - .55, 2.15);
      geo.rotateY(Math.PI / 2);
      geo.translate(frontX - .33, 1.82, (a + b) / 2);
      colorize(geo, sh.accent);
      glassQuads.push(geo);
      sh.glassQuads++;
    }
  }
}
function makeSigns() {
  const texts = ['HOTEL', '24H', '拉面', 'NEON', 'CLUB', '旅馆', 'CYBER', 'BAR', '夜宵', 'ARCADE', 'TAXI', '剧场'];
  const colors = ['#57f4ff', '#ff3f9a', '#ffd166', '#8f7bff', '#43f5a0'];
  const candidates = buildings.filter(b => b.h > 11 && b.w > 10);
  for (let i = 0; i < Math.min(14, candidates.length); i++) {
    const b = candidates[Math.floor(srnd() * candidates.length)];
    const face = sri(0, 3);
    const color = colors[sri(0, colors.length - 1)];
    const text = texts[i % texts.length];
    const vertical = i % 5 === 0;
    const tex = signTexture(text, color, vertical);
    const w = vertical ? 1.5 : 6.4, h = vertical ? 6.2 : 2.0;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.FrontSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    let x, z, ry;
    if (face === 0) { x = b.x + srr(-b.w * .25, b.w * .25); z = b.z + b.d / 2 + .12; ry = 0; }
    else if (face === 1) { x = b.x + srr(-b.w * .25, b.w * .25); z = b.z - b.d / 2 - .12; ry = Math.PI; }
    else if (face === 2) { x = b.x + b.w / 2 + .12; z = b.z + srr(-b.d * .25, b.d * .25); ry = Math.PI / 2; }
    else { x = b.x - b.w / 2 - .12; z = b.z + srr(-b.d * .25, b.d * .25); ry = -Math.PI / 2; }
    mesh.position.set(x, srr(3.5, Math.max(4, b.h - 1.6)), z);
    mesh.rotation.y = ry;
    cityGroup.add(mesh);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: new THREE.Color(color), transparent: true, opacity: .24, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.copy(mesh.position); glow.scale.set(w * 1.9, h * 2.6, 1); glow.position.y += 0; cityGroup.add(glow);
  }
  // vertical blade signs
  for (let i = 0; i < 3; i++) {
    const b = candidates[(i * 7 + 3) % candidates.length]; if (!b) continue;
    const color = colors[i % colors.length];
    const tex = signTexture(['夜', '酒', 'HOTEL'][i], color, true);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    mesh.position.set(b.x + b.w / 2 + .6, b.h * .55, b.z);
    mesh.rotation.y = 0; cityGroup.add(mesh);
  }
}

/* ---------------- skyline / sky ---------------- */
function makeSkyline() {
  const buf = { p: [], n: [], u: [], i: [] };
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU + srr(-.04, .04);
    const r = srr(340, 470), w = srr(14, 40), d = srr(14, 40), h = srr(24, 110);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    pushQuad(buf, [x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], [0, 0, 1], 1, 1);
    pushQuad(buf, [x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], [0, 0, -1], 1, 1);
    pushQuad(buf, [x0, h, z0], [x0, h, z1], [x1, h, z1], [x1, h, z0], [0, 1, 0], 1, 1);
  }
  const mesh = new THREE.Mesh(makeGeo(buf), new THREE.MeshBasicMaterial({ color: 0x070b14, fog: true, side: THREE.DoubleSide }));
  cityGroup.add(mesh);
  const sp2 = [], sc2 = [];
  for (let i = 0; i < (IS_MOBILE ? 260 : 520); i++) {
    const a = Math.random() * TAU, r = srr(335, 475), y = srr(4, 105);
    sp2.push(Math.cos(a) * r, y, Math.sin(a) * r);
    const c = new THREE.Color(['#57f4ff','#ffd166','#ff3f9a','#8fa6ff'][i % 4]);
    sc2.push(c.r, c.g, c.b);
  }
  const sg2 = new THREE.BufferGeometry(); sg2.setAttribute('position', new THREE.Float32BufferAttribute(sp2, 3)); sg2.setAttribute('color', new THREE.Float32BufferAttribute(sc2, 3));
  cityGroup.add(new THREE.Points(sg2, new THREE.PointsMaterial({ map: GLOW, size: 1.8, vertexColors: true, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false, fog: true })));
  // sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(650, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color(0x010208) }, bot: { value: new THREE.Color(0x0b1730) } },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h=clamp(normalize(vP).y*.5+.5,0.0,1.0); gl_FragColor=vec4(mix(bot,top,pow(h,.7)),1.0); }'
  }));
  scene.add(sky);
  // stars
  const sg = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * TAU, y = Math.pow(Math.random(), .7) * 420 + 40, r = Math.sqrt(1 - Math.pow(y / 650, 2)) * 620;
    sp.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xbfe8ff, size: 1.6, transparent: true, opacity: .8, depthWrite: false, fog: false, sizeAttenuation: true })));
  // moon
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0x9fd6ff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  moon.position.set(-230, 250, -300); moon.scale.set(54, 54, 1); scene.add(moon);
}

/* ---------------- park / street props ---------------- */
function buildPark() {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(58, 58), new THREE.MeshStandardMaterial({ color: 0x1a4a33, roughness: .96 }));
  g.rotation.x = -Math.PI / 2; g.position.set(PARK.x, .3, PARK.z); cityGroup.add(g);
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x2b3240, roughness: .8 });
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(7, 56), pathMat); p1.rotation.x = -Math.PI / 2; p1.position.set(PARK.x, .315, PARK.z); cityGroup.add(p1);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(56, 7), pathMat); p2.rotation.x = -Math.PI / 2; p2.position.set(PARK.x, .316, PARK.z); cityGroup.add(p2);
  // fountain
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, .55, 24), new THREE.MeshStandardMaterial({ color: 0x2d3546, roughness: .65, metalness: .35 }));
  base.position.set(PARK.x, .58, PARK.z); cityGroup.add(base);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, .12, 24), new THREE.MeshBasicMaterial({ color: 0x3fe8ff, transparent: true, opacity: .55, toneMapped: false }));
  water.position.set(PARK.x, .9, PARK.z); cityGroup.add(water);
  // trees
  const n = 20;
  const trunkGeo = new THREE.CylinderGeometry(.18, .3, 2.8, 6);
  const crownGeo = new THREE.IcosahedronGeometry(1, 0);
  const trunk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x2d1d14, roughness: 1 }), n);
  const crown = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0x1d5a3b, roughness: .9, flatShading: true }), n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let x, z, tries = 0;
    do { x = PARK.x + rand(-25, 25); z = PARK.z + rand(-25, 25); tries++; } while ((Math.abs(x - PARK.x) < 6 || Math.abs(z - PARK.z) < 6) && tries < 30);
    p.set(x, 1.7, z); sc.set(1, rand(.8, 1.35), 1); m.compose(p, q, sc); trunk.setMatrixAt(i, m);
    p.set(x, 3.4 * sc.y, z); const s2 = rand(1.6, 2.8); sc.set(s2, s2 * rand(.9, 1.25), s2); m.compose(p, q, sc); crown.setMatrixAt(i, m);
  }
  trunk.instanceMatrix.needsUpdate = true; crown.instanceMatrix.needsUpdate = true; cityGroup.add(trunk, crown);
  // park lamps
  const pts = [];
  [[PARK.x - 20, PARK.z], [PARK.x + 20, PARK.z], [PARK.x, PARK.z - 20], [PARK.x, PARK.z + 20]].forEach(([x, z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 3.2, 5), new THREE.MeshStandardMaterial({ color: 0x333b4c, metalness: .6, roughness: .4 }));
    pole.position.set(x, 1.8, z); cityGroup.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9ff6ff, toneMapped: false }));
    bulb.position.set(x, 3.45, z); cityGroup.add(bulb); pts.push(x, 3.45, z);
  });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  cityGroup.add(new THREE.Points(pg, new THREE.PointsMaterial({ map: GLOW, color: 0x7fe8ff, size: 5, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })));
}


/* ---------------- harbor edge / city boundary ---------------- */
function buildHarborEdge() {
  const parts = [];
  const containerColors = ['#6e2430','#1d5540','#1d456e','#6e5420','#3a2a58','#563030','#244a5c'];
  const rows = IS_MOBILE ? 2 : 3;
  for (let r = 0; r < rows; r++) for (let i = 0; i < (IS_MOBILE ? 8 : 15); i++) {
    const x = -225 + i * 32 + rand(-4, 4);
    const z = 312 + r * 13 + rand(-2, 2);
    const w = rand(19, 27), h = rand(5.5, 10), d = rand(9, 12);
    if (Math.abs(x) < 42) continue;
    const col = containerColors[(i + r) % containerColors.length];
    parts.push(box(w, h, d, x, h / 2 + .16, z, col));
    parts.push(box(w * 1.002, .28, d * 1.002, x, h + .08, z, '#0a111b'));
    if (i % 3 === 0) parts.push(box(w, .10, .08, x, h * .62, z - d / 2 - .03, '#ffb35c'));
  }
  // gantry cranes
  for (const x of [-170, -55, 60, 175]) {
    for (const sx of [-1, 1]) {
      parts.push(box(.55, 30, .55, x + sx * 7, 15, 332, '#202b3a'));
      parts.push(box(.35, .35, 46, x + sx * 7, 29.6, 316, '#202b3a'));
    }
    parts.push(box(15, .5, .5, x, 30, 332, '#202b3a'));
    parts.push(box(.5, .5, 52, x, 30, 316, '#202b3a'));
    parts.push(box(4.2, 2.0, 3.0, x, 27.6, 310, '#b8482a'));
    parts.push(box(.55, 1.0, .55, x, 31.0, 306, '#b8482a'));
  }
  if (parts.length) cityGroup.add(new THREE.Mesh(mergeGeometries(parts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .66, metalness: .38 })));

  // quay deck under the containers
  const nearQuay = new THREE.Mesh(new THREE.BoxGeometry(520, .30, 14), new THREE.MeshStandardMaterial({ color: 0x0c1420, roughness: .78, metalness: .22 }));
  nearQuay.position.set(0, .02, 259); cityGroup.add(nearQuay);
  const farQuay = new THREE.Mesh(new THREE.BoxGeometry(520, .30, 64), new THREE.MeshStandardMaterial({ color: 0x0c1420, roughness: .78, metalness: .22 }));
  farQuay.position.set(0, .02, 335); cityGroup.add(farQuay);
  // dark harbor water beyond the south quay
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1200, 560), new THREE.MeshStandardMaterial({ color: 0x03111f, emissive: 0x041b2c, emissiveIntensity: .9, roughness: .20, metalness: .66 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, .03, 545); cityGroup.add(water);
  const moonPath = new THREE.Mesh(new THREE.PlaneGeometry(22, 150), new THREE.MeshBasicMaterial({ color: 0x78dcff, transparent: true, opacity: .055, blending: THREE.AdditiveBlending, depthWrite: false }));
  moonPath.rotation.x = -Math.PI / 2; moonPath.position.set(0, .05, 345); cityGroup.add(moonPath);
  // dock light reflections
  const glints = [];
  for (let i = 0; i < (IS_MOBILE ? 18 : 34); i++) {
    const w = rand(1.2, 5.5), z = rand(262, 340), x = rand(-250, 250);
    const c = new THREE.Color(['#57f4ff', '#ffb35c', '#ff3f9a'][i % 3]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, rand(8, 26)), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: rand(.05, .16), blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, .06, z); cityGroup.add(m);
  }
  // quay rail
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, 1.35, .16), new THREE.MeshStandardMaterial({ color: 0x2d394a, metalness: .65, roughness: .45 }), 86);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1,1,1), pv = new THREE.Vector3();
  for (let i = 0; i < 86; i++) { pv.set(-252 + i * 6, .78, 257.2); m4.compose(pv, q, sc); posts.setMatrixAt(i, m4); }
  posts.instanceMatrix.needsUpdate = true; cityGroup.add(posts);
  cityGroup.add(new THREE.Mesh(new THREE.BoxGeometry(510, .10, .10), new THREE.MeshStandardMaterial({ color: 0x2d394a, metalness: .7, roughness: .35 })).translateX(0).translateY(1.18).translateZ(257.2));
  cityGroup.add(new THREE.Mesh(new THREE.BoxGeometry(510, .08, .08), new THREE.MeshStandardMaterial({ color: 0x2d394a, metalness: .7, roughness: .35 })).translateX(0).translateY(.78).translateZ(257.2));

  const edgeNeon = new THREE.Mesh(new THREE.BoxGeometry(510, .08, .08), new THREE.MeshBasicMaterial({ color: 0xffb35c, toneMapped: false }));
  edgeNeon.position.set(0, 1.32, 257.2); cityGroup.add(edgeNeon);
  const farNeon = new THREE.Mesh(new THREE.BoxGeometry(510, .08, .08), new THREE.MeshBasicMaterial({ color: 0x57f4ff, toneMapped: false }));
  farNeon.position.set(0, 1.25, 303.2); cityGroup.add(farNeon);
  // neon SOUTH DOCK sign on the quay
  const signTex = signTexture('SOUTH DOCK', '#57f4ff', false);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(28, 5), signMat);
  sign.position.set(0, 13.5, 360); sign.rotation.y = Math.PI; cityGroup.add(sign);
  const signGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0x57f4ff, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false }));
  signGlow.position.set(0, 13.5, 360.5); signGlow.scale.set(40, 13, 1); cityGroup.add(signGlow);

  // quay lamps
  const lp = [];
  for (let i = 0; i < 14; i++) lp.push(-238 + i * 36, 5.4, 260);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  cityGroup.add(new THREE.Points(lg, new THREE.PointsMaterial({ map: GLOW, color: 0xffc37a, size: 5.5, transparent: true, opacity: .62, blending: THREE.AdditiveBlending, depthWrite: false })));
  for (let i = 0; i < (IS_MOBILE ? 2 : 5); i++) {
    const pl = new THREE.PointLight(0xffb36a, IS_MOBILE ? 14 : 32, 42, 2);
    pl.position.set(-190 + i * 95, 6, 259); scene.add(pl);
  }

  const cp = [], cc = [];
  for (let i = 0; i < 30; i++) {
    const x = -238 + i * 16, y = 2.4 + (i % 4) * 1.6;
    cp.push(x, y, 308.5);
    const c = new THREE.Color(['#ffb35c','#57f4ff','#ff5b6e'][i % 3]); cc.push(c.r, c.g, c.b);
  }
  for (const x of [-170, -55, 60, 175]) { cp.push(x, 31.2, 306); cc.push(1, .12, .08); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  cityGroup.add(new THREE.Points(cg, new THREE.PointsMaterial({ map: GLOW, size: 3.2, vertexColors: true, transparent: true, opacity: .78, blending: THREE.AdditiveBlending, depthWrite: false })));
  for (const x of (IS_MOBILE ? [0] : [-160, 0, 160])) {
    const pl = new THREE.PointLight(0xffc07a, IS_MOBILE ? 16 : 38, 70, 2);
    pl.position.set(x, 9, 328); scene.add(pl);
  }
  // hard city boundary on north / east / west: low seawall + neon line
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a111d, roughness: .82, metalness: .22 });
  const wallGeoLong = new THREE.BoxGeometry(520, 5, 1.4), wallGeoShort = new THREE.BoxGeometry(1.4, 5, 520);
  const north = new THREE.Mesh(wallGeoLong, wallMat); north.position.set(0, 2.5, -257); cityGroup.add(north);
  const east = new THREE.Mesh(wallGeoShort, wallMat); east.position.set(257, 2.5, 0); cityGroup.add(east);
  const west = new THREE.Mesh(wallGeoShort, wallMat); west.position.set(-257, 2.5, 0); cityGroup.add(west);
  const neonMat = new THREE.MeshBasicMaterial({ color: 0x57f4ff, toneMapped: false });
  for (const [w, h, x, z] of [[520, .12, 0, -256.2], [.12, 520, 256.2, 0], [.12, 520, -256.2, 0]]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w, .12, h), neonMat); strip.position.set(x, 4.9, z); cityGroup.add(strip);
  }
  solids.push({ x0: -260, x1: 260, z0: -259, z1: -255, y0: 0, y1: 5, building: true });
  solids.push({ x0: 255, x1: 259, z0: -260, z1: 260, y0: 0, y1: 5, building: true });
  solids.push({ x0: -259, x1: -255, z0: -260, z1: 260, y0: 0, y1: 5, building: true });
  solids.push({ x0: -255, x1: 255, z0: 256.4, z1: 258.2, y0: 0, y1: 1.4, building: true });
}

/* ---------------- night market ---------------- */
const marketVendors = [];
function buildMarket() {
  const { x, z, w, d } = MARKET;
  const y0 = MARKET.floorY, frontX = x + w / 2, backX = x - w / 2;
  const parts = [], neon = [], glass = [];
  const addSolid = (cx, cz, sw, sd, h = 6.4) => solids.push({ x0: cx - sw / 2, x1: cx + sw / 2, z0: cz - sd / 2, z1: cz + sd / 2, y0: 0, y1: h, building: true });

  // slab, walls and roof
  parts.push(box(w, .10, d, x, y0 - .05, z, '#44505e'));
  parts.push(box(w - 1.4, .035, d - 1.4, x, y0 + .015, z, '#35414f'));
  parts.push(box(.46, 6.4, d, backX + .23, 3.2, z, '#354353'));
  parts.push(box(w, 6.4, .46, x, 3.2, z - d / 2 + .23, '#354353'));
  parts.push(box(w, 6.4, .46, x, 3.2, z + d / 2 - .23, '#354353'));
  const sideSeg = (MARKET.doorZ0 - (z - d / 2)) - .4;
  const sideSeg2 = (z + d / 2) - MARKET.doorZ1 - .4;
  parts.push(box(.46, 6.4, sideSeg, frontX - .23, 3.2, z - d / 2 + .4 + sideSeg / 2, '#354353'));
  parts.push(box(.46, 6.4, sideSeg2, frontX - .23, 3.2, MARKET.doorZ1 + .4 + sideSeg2 / 2, '#354353'));
  parts.push(box(.6, 1.15, d, frontX - .3, 5.95, z, '#18222e'));
  parts.push(box(w + .4, .32, d + .4, x, 6.58, z, '#111923'));
  for (let i = 0; i < 5; i++) parts.push(box(w + .2, .10, .16, x, 6.35, z - d / 2 + 3 + i * 5, '#273344'));
  neon.push(box(.08, .10, d - 1.2, frontX - .02, 6.30, z, '#ffb35c'));
  neon.push(box(w - 1.0, .08, .08, x, 6.31, z + d / 2 - .04, '#ffb35c'));

  // stall counters and long back shelf
  const stallZ = [38.8, 44, 49.2];
  const stallCols = ['#d0553f', '#39a8a0', '#d8a33a'];
  const productCols = ['#e7c46a', '#d05c5c', '#68c89a', '#7da7d8', '#e0e0d2', '#b979c8'];
  for (let si = 0; si < 3; si++) {
    const sz = stallZ[si];
    parts.push(box(1.15, 1.12, 3.25, -37.35, y0 + .56, sz, '#6c4c36'));
    parts.push(box(1.32, .10, 3.5, -37.35, y0 + 1.13, sz, '#141b24'));
    parts.push(box(3.9, .10, 4.25, -37.6, 3.42, sz, '#101820'));
    parts.push(box(3.9, .34, .09, -37.6, 3.26, sz - 2.1, stallCols[si]));
    neon.push(box(3.65, .035, .035, -37.6, 3.23, sz - 2.15, stallCols[si]));
    // awning ribs & products
    for (let k = 0; k < 4; k++) parts.push(box(.08, .38, .08, -39.3 + k * 1.1, 3.58, sz - 2.05, '#202a36'));
    for (let k = 0; k < 7; k++) {
      const px = -38.0 + (k % 4) * .62, pz = sz - 1.2 + Math.floor(k / 4) * 1.2;
      parts.push(box(.34, .22, .28, px, y0 + 1.30, pz, productCols[(k + si) % productCols.length]));
    }
    // shelf behind, with small lit cubbies
    parts.push(box(1.05, 2.6, 3.7, -39.25, y0 + 1.3, sz, '#463329'));
    for (let k = 0; k < 3; k++) {
      parts.push(box(.06, .07, 3.0, -38.70, y0 + .65 + k * .6, sz, '#0b1018'));
      if (k < 2) neon.push(box(.04, .035, 2.6, -38.66, y0 + .68 + k * .6, sz, stallCols[si]));
    }
    addSolid(-37.35, sz, 1.35, 3.5, 1.2);
    addSolid(-39.25, sz, 1.1, 3.8, 2.8);
  }
  // central produce table leaves a walkway around it
  parts.push(box(4.6, .82, 2.0, -28.0, y0 + .41, 53.0, '#3b2a22'));
  for (let k = 0; k < 8; k++) parts.push(box(.42, .25, .36, -30.2 + (k % 4) * 1.45, y0 + .95, 52.7 + Math.floor(k / 4) * .6, productCols[(k + 2) % productCols.length]));
  addSolid(-28.0, 53.0, 4.8, 2.2, .9);

  // columns, threshold and hanging bulbs
  for (const zz of [MARKET.doorZ0, MARKET.doorZ1]) {
    parts.push(box(.5, 6.4, .5, frontX - .25, 3.2, zz, '#293646'));
    neon.push(box(.08, 5.4, .08, frontX - .02, 3.0, zz, '#57f4ff'));
  }
  neon.push(box(.10, .08, MARKET.doorZ1 - MARKET.doorZ0, frontX - .04, y0 + .04, (MARKET.doorZ0 + MARKET.doorZ1) / 2, '#57f4ff'));
  const bulbPts = [];
  for (const [bx, bz] of [[-33.5, 36.4], [-27.5, 36.4], [-21.5, 36.4], [-33.5, 51.5], [-27.5, 51.5], [-21.5, 51.5]]) {
    parts.push(box(.05, .9, .05, bx, 5.0, bz, '#1b2430'));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd39a, toneMapped: false }));
    bulb.position.set(bx, 4.55, bz); cityGroup.add(bulb);
    bulbPts.push(bx, 4.55, bz);
  }

  const mesh = new THREE.Mesh(mergeGeometries(parts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .24 }));
  mesh.name = 'market'; mesh.castShadow = !IS_MOBILE; mesh.receiveShadow = !IS_MOBILE; cityGroup.add(mesh);
  const neonMesh = new THREE.Mesh(mergeGeometries(neon, false), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  neonMesh.name = 'market-neon'; cityGroup.add(neonMesh);
  if (glass.length) cityGroup.add(new THREE.Mesh(mergeGeometries(glass, false), new THREE.MeshPhysicalMaterial({ color: 0x8adfff, transparent: true, opacity: .13, roughness: .08, metalness: .2, side: THREE.DoubleSide })));

  // collision: perimeter walls, front jamb segments, counters and shelf
  addSolid(backX + .23, z, .5, d, 6.5);
  addSolid(x, z - d / 2 + .23, w, .5, 6.5);
  addSolid(x, z + d / 2 - .23, w, .5, 6.5);
  addSolid(frontX - .23, z - d / 2 + .4 + sideSeg / 2, .5, sideSeg, 6.5);
  addSolid(frontX - .23, MARKET.doorZ1 + .4 + sideSeg2 / 2, .5, sideSeg2, 6.5);

  // sign at the open front
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 2.2), new THREE.MeshBasicMaterial({ map: signTexture('NIGHT MARKET', '#ffb35c', false), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  sign.position.set(frontX + .08, 7.25, z); sign.rotation.y = Math.PI / 2; sign.name = 'market-sign'; cityGroup.add(sign);
  const signGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xffb35c, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false }));
  signGlow.position.set(frontX + .12, 7.25, z); signGlow.scale.set(14, 5, 1); cityGroup.add(signGlow);
  const cn = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 4.4), new THREE.MeshBasicMaterial({ map: signTexture('夜市', '#57f4ff', true), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  cn.position.set(frontX + .09, 4.15, z - d / 2 + 3.6); cn.rotation.y = Math.PI / 2; cityGroup.add(cn);

  // warm interior light + visible bulbs
  const lamp = new THREE.PointLight(0xffb066, IS_MOBILE ? 62 : 120, 35, 1.65);
  lamp.position.set(-29, 4.7, 44); scene.add(lamp);
  const lamp2 = new THREE.PointLight(0xffd39a, IS_MOBILE ? 30 : 62, 25, 1.7);
  lamp2.position.set(-21, 4.4, 44); scene.add(lamp2);
  neon.push(box(15, .05, .12, -28.5, 5.55, 44, '#ffd6a0'));
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bulbPts, 3));
  cityGroup.add(new THREE.Points(bg, new THREE.PointsMaterial({ map: GLOW, color: 0xffc07a, size: 2.8, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false })));

  // vendors stand behind each counter, facing the entrance
  MARKET.vendors.forEach((v, i) => {
    const g = buildPedestrian('vendor');
    g.position.set(v.x, y0 + .01, v.z);
    g.rotation.y = Math.PI / 2;
    scene.add(g);
    marketVendors.push({ ...v, venue: '夜市', group: g });
  });
  // a few static customers make the market feel occupied without adding more AI
  [[-25.4, 50.1, -Math.PI * .62], [-34.6, 38.6, -Math.PI / 2], [-34.4, 44.1, -Math.PI / 2], [-34.5, 49.3, -Math.PI / 2], [-22.6, 41.4, Math.PI / 2]].forEach(([sx, sz, ry], i) => {
    const g = buildPedestrian('civilian');
    g.position.set(sx, y0 + .01, sz); g.rotation.y = ry; scene.add(g);
  });

  landmarks.market = { x, z, w, d, sign: 'NIGHT MARKET', entrance: { ...MARKET.entrance } };
}


/* ---------------- H15 walk-in shops ---------------- */
// Two compact storefronts on the same west frontage as the night market.
// Each one has a real door gap in its collision shell, glass windows, interior
// counters/shelves, and a vendor you can walk up to.
function shopGlass(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g;
}
// H19 static counter hand: the two new stores merge their vendor into the shop
// batch instead of spawning another pedestrian group (saves 4 draw calls on
// mobile, where every merchant is seen through the same doorway).
function vendorFigureGeo(x, y, z, rot = Math.PI / 2, coat = '#d8d0b8') {
  const p = [];
  p.push(box(.44, .70, .30, 0, 1.02, 0, coat));
  p.push(box(.46, .09, .31, 0, .70, 0, '#111722'));
  p.push(box(.17, .55, .19, -.13, .36, 0, '#141824'));
  p.push(box(.17, .55, .19, .13, .36, 0, '#141824'));
  p.push(box(.19, .08, .20, -.13, .09, .02, '#080b10'));
  p.push(box(.19, .08, .20, .13, .09, .02, '#080b10'));
  p.push(box(.11, .42, .13, -.34, 1.00, 0, coat));
  p.push(box(.11, .42, .13, .34, 1.00, 0, coat));
  p.push(box(.12, .10, .14, -.34, .78, 0, '#1a2230'));
  p.push(box(.12, .10, .14, .34, .78, 0, '#1a2230'));
  p.push(box(.34, .60, .03, 0, .98, .165, '#6d4a2e'));
  const head = colorize(new THREE.SphereGeometry(.185, 6, 4).translate(0, 1.55, 0), '#d8aa84');
  p.push(head);
  p.push(box(.30, .10, .28, 0, 1.72, 0, '#0d1016'));
  const g = mergeGeometries(p, false);
  g.rotateY(rot); g.translate(x, y, z);
  return g;
}
function makeShopDetailAtlas() {
  // H21: one small atlas carries every storefront mat, open plaque and blade
  // sign. All quads merge into a single transparent mesh, so the extra street
  // detail costs one draw call instead of eighteen.
  const cell = 128, cols = 8, rows = 4;
  const c = canvas2d(cell * cols, cell * rows), g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const cells = {};
  const rr = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  const uvOf = idx => {
    const x = (idx % cols) * cell, y = Math.floor(idx / cols) * cell, p = 4;
    return { u0: (x + p) / c.width, u1: (x + cell - p) / c.width, v0: 1 - (y + cell - p) / c.height, v1: 1 - (y + p) / c.height };
  };
  const drawCell = (idx, fn) => {
    const x = (idx % cols) * cell, y = Math.floor(idx / cols) * cell;
    g.save(); g.translate(x, y); fn(g); g.restore();
  };
  const glyphs = { mart: '24', noodle: '面', pharmacy: '十', pawn: '$', barber: '剪', hardware: '工' };
  const hours = { mart: '24 小时', noodle: '11-23', pharmacy: '24 小时', pawn: '10-20', barber: '10-19', hardware: '08-20' };
  SHOPS.forEach((sh, i) => {
    const ac = sh.accent;
    drawCell(i, gg => {
      gg.fillStyle = '#071018'; rr(gg, 5, 5, 118, 118, 13); gg.fill();
      gg.strokeStyle = ac; gg.lineWidth = 3; gg.globalAlpha = .9; gg.stroke(); gg.globalAlpha = 1;
      gg.fillStyle = ac; gg.fillRect(14, 10, 100, 4);
      gg.textAlign = 'center'; gg.textBaseline = 'middle';
      gg.fillStyle = ac; gg.font = '700 9px ui-monospace, monospace'; gg.fillText('NEON HARBOR', 64, 25);
      gg.fillStyle = '#effdff'; gg.font = '900 35px "Noto Sans SC", sans-serif'; gg.fillText(sh.cn, 64, 59);
      gg.fillStyle = ac; gg.font = '800 10px ui-monospace, monospace'; gg.fillText(sh.sign, 64, 88);
      gg.strokeStyle = ac; gg.lineWidth = 2; gg.beginPath(); gg.moveTo(30, 105); gg.lineTo(98, 105); gg.stroke();
    });
    drawCell(6 + i, gg => {
      gg.shadowColor = ac; gg.shadowBlur = 14;
      gg.fillStyle = '#061018'; rr(gg, 10, 10, 108, 108, 22); gg.fill();
      gg.strokeStyle = ac; gg.lineWidth = 3; gg.stroke();
      gg.shadowBlur = 0;
      gg.textAlign = 'center'; gg.textBaseline = 'middle';
      gg.fillStyle = ac; gg.font = '900 43px "Noto Sans SC", sans-serif'; gg.fillText(glyphs[sh.id] || '·', 64, 57);
      gg.fillStyle = '#effdff'; gg.font = '700 9px ui-monospace, monospace'; gg.fillText(sh.cn, 64, 96);
    });
    drawCell(12 + i, gg => {
      gg.fillStyle = '#061018'; rr(gg, 6, 10, 116, 108, 11); gg.fill();
      gg.strokeStyle = ac; gg.lineWidth = 3; gg.globalAlpha = .85; gg.stroke(); gg.globalAlpha = 1;
      gg.textAlign = 'center'; gg.textBaseline = 'middle';
      gg.fillStyle = '#effdff'; gg.font = '800 14px ui-monospace, monospace'; gg.fillText('OPEN', 64, 38);
      gg.fillStyle = ac; gg.font = '900 13px "Noto Sans SC", sans-serif'; gg.fillText(hours[sh.id] || '10-22', 64, 63);
      gg.fillStyle = 'rgba(220,247,255,.62)'; gg.font = '600 8px ui-monospace, monospace'; gg.fillText('NEON HARBOR', 64, 88);
      gg.fillStyle = ac; gg.beginPath(); gg.arc(64, 104, 3, 0, TAU); gg.fill();
    });
    cells[sh.id] = { mat: uvOf(i), blade: uvOf(6 + i), plaque: uvOf(12 + i) };
  });
  const tex = canvasTexture(c);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return { tex, cells };
}
function applyShopDetailUV(geo, uv) {
  const a = geo.attributes.uv;
  for (let i = 0; i < a.count; i++) {
    const u = a.getX(i), v = a.getY(i);
    a.setXY(i, uv.u0 + u * (uv.u1 - uv.u0), uv.v0 + v * (uv.v1 - uv.v0));
  }
  return geo;
}

function buildShops() {
  const parts = [], neon = [], glass = [], jobParts = [], jobNeon = [];
  const signBars = [], glassQuads = [];
  const mobileSigns = [];
  const h21Parts = [], detailQuads = [];
  const h22Parts = [];
  const detailAtlas = makeShopDetailAtlas();
  let barberPoleBands = 0, barberPoleTriangles = 0, hardwareProps = 0, hardwarePropTriangles = 0;
  let shopAwningPanels = 0, shopAwningBrackets = 0, shopDoorSteps = 0, shopDoorPulls = 0;
  const addSolid = (cx, cz, sw, sd, h) => solids.push({ x0: cx - sw / 2, x1: cx + sw / 2, z0: cz - sd / 2, z1: cz + sd / 2, y0: 0, y1: h, building: true });
  for (const sh of SHOPS) {
    const triStart = parts.length;
    const { x, z, w, d, floorY: y0, h } = sh;
    const frontX = x + w / 2, backX = x - w / 2;
    const doorH = 2.8, doorW = sh.doorZ1 - sh.doorZ0;
    const sideZ0 = z - d / 2 + .22, sideZ1 = z + d / 2 - .22;

    // floor slab, tiled interior and wall shell
    parts.push(box(w, .12, d, x, y0 - .06, z, '#35404d'));
    parts.push(box(w - 1.0, .04, d - 1.0, x, y0 + .02, z, '#66717c'));
    const tileLines = sh.kind === 'barber' || sh.kind === 'hardware' ? 2 : (IS_MOBILE ? 2 : 5);
    for (let i = 0; i < tileLines; i++) parts.push(box(.045, .012, d - 1.5, backX + 1.4 + i * (w - 2.8) / Math.max(1, tileLines - 1), y0 + .045, z, '#303a44'));
    parts.push(box(.46, h, d, backX + .23, h / 2, z, '#2b3643'));
    parts.push(box(w, h, .46, x, h / 2, z - d / 2 + .23, '#2b3643'));
    parts.push(box(w, h, .46, x, h / 2, z + d / 2 - .23, '#2b3643'));

    // glass storefront either side of the door: low base, header, glass, mullions
    const segments = [[sideZ0, sh.doorZ0 - .15], [sh.doorZ1 + .15, sideZ1]];
    for (const [a, b] of segments) {
      const len = b - a;
      if (len < .4) continue;
      const cz = (a + b) / 2;
      parts.push(box(.42, .62, len, frontX - .21, .31, cz, '#26313d'));
      parts.push(box(.42, h - 3.1, len, frontX - .21, (h + 3.1) / 2, cz, '#26313d'));
      glass.push(shopGlass(.06, 2.48, len - .34, frontX - .40, 1.81, cz));
      const mullions = IS_MOBILE ? 2 : 3;
      for (let k = 0; k < mullions; k++) parts.push(box(.10, 2.62, .08, frontX - .34, 1.75, a + .19 + k * (len - .38) / (mullions - 1), '#141d27'));
      addSolid(frontX - .21, cz, .42, len, h);
    }
    // door jambs and header leave a real 6m opening
    parts.push(box(.48, doorH + .35, .32, frontX - .24, (doorH + .35) / 2, sh.doorZ0 - .16, '#1b2531'));
    parts.push(box(.48, doorH + .35, .32, frontX - .24, (doorH + .35) / 2, sh.doorZ1 + .16, '#1b2531'));
    parts.push(box(.5, h - doorH, doorW + .7, frontX - .25, (doorH + h) / 2, z, '#1b2531'));
    parts.push(box(.8, .06, doorW, frontX - .1, y0 + .03, z, '#131b24'));
    // roof, parapet and canopy
    parts.push(box(w + .6, .28, d + .6, x, h + .14, z, '#121b26'));
    parts.push(box(w + .3, .42, .18, x, h + .34, z - d / 2 - .08, '#1d2936'));
    parts.push(box(w + .3, .42, .18, x, h + .34, z + d / 2 + .08, '#1d2936'));
    parts.push(box(1.25, .14, doorW + 1.3, frontX + .55, 3.42, z, '#1d2835'));
    for (const zz of [sh.doorZ0 - .55, sh.doorZ1 + .55]) parts.push(box(1.18, .10, .10, frontX + .55, 3.30, zz, sh.accent));
    neon.push(box(.08, .07, d - 1.5, frontX - .02, h - .08, z, sh.accent));
    neon.push(box(.07, .06, doorW + .7, frontX + 1.16, 3.50, z, sh.accent));

    // H18 fascia: a recessed light-box, Chinese sub-line, and extruded 3D letters
    parts.push(box(.24, 1.58, 9.62, frontX + .03, h - .55, z, '#091018'));
    const signTex = shopFasciaTexture(sh.subtitle, sh.accent, IS_MOBILE && sh.kind !== 'mart' && sh.kind !== 'noodle' ? sh.letters : '');
    if (IS_MOBILE) {
      mobileSigns.push({ sh, tex: signTex });
    } else {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.10), new THREE.MeshBasicMaterial({
        map: signTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
      }));
      sign.position.set(frontX + .16, h - .18, z); sign.rotation.y = Math.PI / 2; sign.name = 'shop-sign-' + sh.id; cityGroup.add(sign);
    }

    if (sh.kind === 'mart') {
      // checkout island, back shelves, fridge and ceiling strips
      const cx = -32.6;
      parts.push(box(1.15, 1.05, 5.8, cx, y0 + .53, z, '#6b4a32'));
      parts.push(box(1.42, .09, 6.1, cx, y0 + 1.08, z, '#171f28'));
      parts.push(box(.42, .26, .62, cx + .12, y0 + 1.24, z - 1.1, '#202b36'));
      parts.push(box(.46, .18, .40, cx + .08, y0 + 1.42, z - 1.1, '#8adfff'));
      addSolid(cx, z, 1.45, 5.9, 1.15);
      const shelfX = backX + .78;
      parts.push(box(1.0, 2.65, 7.6, shelfX, y0 + 1.33, z, '#4a3428'));
      for (let k = 0; k < 3; k++) {
        parts.push(box(.08, .06, 6.9, shelfX + .52, y0 + .78 + k * .62, z, '#111923'));
        neon.push(box(.045, .028, 6.8, shelfX + .57, y0 + .805 + k * .62, z, '#c8f6ff'));
      }
      for (const dz of [-2.8, 0, 2.8]) parts.push(box(.90, 2.45, .07, shelfX + .02, y0 + 1.28, z + dz, '#2e231d'));
      const prodCols = ['#e7c46a', '#d05c5c', '#68c89a', '#7da7d8', '#e0e0d2', '#b979c8'];
      const martProducts = IS_MOBILE ? 8 : 12;
      for (let k = 0; k < martProducts; k++) parts.push(box(.30, .26, .34, shelfX + .72, y0 + .94 + (k % 3) * .62, z - 3.1 + Math.floor(k / 3) * 2.05, prodCols[k % prodCols.length]));
      addSolid(shelfX, z, 1.1, 7.7, 2.8);
      // basket stack by the door and a low promo rack
      const basketCount = IS_MOBILE ? 2 : 4;
      for (let k = 0; k < basketCount; k++) parts.push(box(.58, .24, .44, -20.8, y0 + .14 + k * .26, sh.doorZ1 + 1.0, k % 2 ? '#2d7f86' : '#3e9aa0'));
      parts.push(box(2.4, 1.15, .80, -23.0, y0 + .58, z + d / 2 - 2.0, '#2a3541'));
      const promoCount = IS_MOBILE ? 2 : 4;
      for (let k = 0; k < promoCount; k++) parts.push(box(.34, .24, .30, -24.0 + (k % 2) * .72, y0 + 1.0, z + d / 2 - 2.0 + (k > 1 ? .30 : -.30), prodCols[(k + 2) % prodCols.length]));
      // glass-door drink fridge on the north wall
      parts.push(box(3.4, 2.55, .92, -24.2, y0 + 1.27, z - d / 2 + 1.12, '#1b2633'));
      glass.push(shopGlass(3.0, 2.0, .05, -24.2, y0 + 1.42, z - d / 2 + 1.62));
      for (let k = 0; k < 5; k++) neon.push(box(.04, .04, .58, -25.5 + k * .64, y0 + .95, z - d / 2 + 1.62, '#57f4ff'));
      // south wall shelves
      parts.push(box(5.4, 2.1, .92, -25.6, y0 + 1.05, z + d / 2 - 1.12, '#3b2a22'));
      for (let k = 0; k < 3; k++) parts.push(box(4.8, .06, .04, -25.6, y0 + .72 + k * .58, z + d / 2 - 1.60, '#111923'));
      const southProducts = IS_MOBILE ? 6 : 8;
      for (let k = 0; k < southProducts; k++) parts.push(box(.32, .25, .28, -27.7 + (k % 4) * 1.35, y0 + .87 + Math.floor(k / 4) * .58, z + d / 2 - 1.55, prodCols[(k + 3) % prodCols.length]));
      addSolid(-25.6, z + d / 2 - 1.1, 5.6, 1.0, 2.2);
      for (let k = 0; k < 3; k++) neon.push(box(5.2, .055, .10, -28.2, 4.05, z - 4.6 + k * 4.6, '#c8f6ff'));
    } else if (sh.kind === 'noodle') {
      // noodle counter, stools, kitchen block, bowls and red lanterns
      const cx = -32.4;
      parts.push(box(1.3, 1.12, 7.6, cx, y0 + .56, z, '#6b3a2d'));
      parts.push(box(1.58, .10, 7.9, cx, y0 + 1.12, z, '#171f28'));
      addSolid(cx, z, 1.6, 7.7, 1.2);
      const stools = IS_MOBILE ? 2 : 3;
      for (let k = 0; k < stools; k++) {
        const sz = z + (k - (stools - 1) / 2) * 2.3;
        parts.push(cylGeo(.28, .32, .55, 8, -30.65, y0 + .28, sz, '#2a2119'));
        parts.push(cylGeo(.35, .35, .08, 8, -30.65, y0 + .60, sz, '#8a3a2c'));
      }
      // kitchen counter and stock pots
      parts.push(box(1.25, 1.45, 7.8, backX + .78, y0 + .72, z, '#3a2a24'));
      parts.push(box(1.45, .10, 8.0, backX + .78, y0 + 1.47, z, '#161e27'));
      for (let k = 0; k < 3; k++) {
        const pz = z - 2.4 + k * 2.4;
        parts.push(cylGeo(.52, .46, .52, 10, backX + .78, y0 + 1.72, pz, '#59616a'));
        parts.push(cylGeo(.40, .40, .05, 10, backX + .78, y0 + 1.99, pz, '#262e37'));
        neon.push(cylGeo(.48, .48, .035, 10, backX + .78, y0 + 1.69, pz, '#ff7a3d'));
      }
      addSolid(backX + .78, z, 1.45, 7.9, 2.0);
      // two small tables along the south wall
      for (const tz of [z - 3.8, z + 3.8]) {
        parts.push(box(2.4, .10, 1.15, -24.8, y0 + .76, tz, '#4c3326'));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(.10, .76, .10, -24.8 + sx * .95, y0 + .38, tz + sz * .42, '#202a35'));
        addSolid(-24.8, tz, 2.5, 1.25, .9);
      }
      // red lanterns and steam
      for (const lz of [z - 4.4, z + 4.4]) {
        parts.push(box(.05, .65, .05, -28.0, 3.75, lz, '#2b1b18'));
        parts.push(colorize(new THREE.SphereGeometry(.22, 8, 5).translate(-28.0, 3.35, lz).scale(1, 1.3, 1), '#ff5a3c'));
        neon.push(box(.10, .04, .10, -28.0, 3.05, lz, '#ffb066'));
      }
      const steamPuffs = IS_MOBILE ? 6 : 10;
      for (let k = 0; k < steamPuffs; k++) neon.push(box(.04, .04, .04, backX + 1.4 + (k % 5) * .45, 2.15 + (k % 3) * .22, z - 2.8 + Math.floor(k / 5) * 5.6, '#ffb066'));
      for (let k = 0; k < 3; k++) neon.push(box(5.6, .06, .10, -27.0, 4.20, z - 3.2 + k * 3.2, '#ffd6a0'));
    } else if (sh.kind === 'pharmacy') {
      // pharmacy: checkout, medicine shelves, green cross, cold-chain cabinet
      const cx = -32.7;
      parts.push(box(1.10, 1.08, 5.2, cx, y0 + .54, z, '#d7dde2'));
      parts.push(box(1.34, .09, 5.5, cx, y0 + 1.10, z, '#edf3f5'));
      parts.push(box(.42, .24, .56, cx + .10, y0 + 1.26, z - 1.0, '#26313d'));
      parts.push(box(.44, .18, .38, cx + .06, y0 + 1.43, z - 1.0, '#43f5a0'));
      addSolid(cx, z, 1.35, 5.3, 1.15);
      const shelfX = backX + .82;
      parts.push(box(1.0, 2.60, 7.4, shelfX, y0 + 1.30, z, '#c8d1d5'));
      for (let k = 0; k < 3; k++) {
        parts.push(box(.07, .06, 6.8, shelfX + .52, y0 + .78 + k * .62, z, '#1a2530'));
        neon.push(box(.04, .028, 6.7, shelfX + .57, y0 + .805 + k * .62, z, '#b8ffe5'));
      }
      for (const dz of [-2.6, 0, 2.6]) parts.push(box(.88, 2.38, .06, shelfX + .02, y0 + 1.24, z + dz, '#7f8d94'));
      const medCols = ['#e8f4f6', '#9fe8c0', '#6db9df', '#e8d27a', '#d98d8d'];
      const medBoxes = IS_MOBILE ? 10 : 15;
      for (let k = 0; k < medBoxes; k++) parts.push(box(.26, .22, .30, shelfX + .72, y0 + .96 + (k % 3) * .62, z - 3.0 + Math.floor(k / 3) * 1.28, medCols[k % medCols.length]));
      addSolid(shelfX, z, 1.1, 7.5, 2.7);
      // illuminated green cross on the back wall
      neon.push(box(.055, .96, .16, backX + 1.02, y0 + 2.64, z - .55, '#43f5a0'));
      neon.push(box(.055, .16, .72, backX + 1.02, y0 + 2.64, z - .55, '#43f5a0'));
      // cold-chain medicine cabinet on the south wall
      parts.push(box(3.0, 2.1, .88, -24.6, y0 + 1.05, z + d / 2 - 1.10, '#dbe4e8'));
      glass.push(shopGlass(2.55, 1.62, .05, -24.6, y0 + 1.28, z + d / 2 - 1.57));
      for (let k = 0; k < 3; k++) neon.push(box(.035, .035, .52, -25.6 + k * .85, y0 + .83, z + d / 2 - 1.58, '#43f5a0'));
      addSolid(-24.6, z + d / 2 - 1.08, 3.1, .95, 2.15);
      // low waiting bench and ceiling strips
      parts.push(box(2.6, .16, .62, -23.4, y0 + .55, z - d / 2 + 1.45, '#30404a'));
      for (const sx of [-1, 1]) parts.push(box(.10, .50, .50, -24.6 + (sx > 0 ? 2.4 : 0), y0 + .27, z - d / 2 + 1.45, '#1c2933'));
      for (let k = 0; k < 3; k++) neon.push(box(4.6, .055, .10, -28.0, 4.00, z - 3.4 + k * 3.4, '#b8ffe5'));
    } else if (sh.kind === 'pawn') {
      // pawn shop: caged counter, steel lockers, display pedestals
      const cx = -32.7;
      parts.push(box(1.12, 1.10, 6.4, cx, y0 + .55, z, '#4a3a2a'));
      parts.push(box(1.36, .10, 6.7, cx, y0 + 1.12, z, '#171f28'));
      // brass cage bars on the customer side
      const cageBars = IS_MOBILE ? 6 : 9;
      for (let k = 0; k < cageBars; k++) parts.push(box(.055, 1.42, .055, cx + .72, y0 + 1.82, z - 3.0 + k * (6.0 / (cageBars - 1)), '#b98c45'));
      parts.push(box(.07, .07, 5.9, cx + .72, y0 + 2.50, z, '#b98c45'));
      parts.push(box(.42, .24, .54, cx + .10, y0 + 1.28, z - 1.25, '#202b36'));
      addSolid(cx, z, 1.35, 6.5, 1.2);
      // back wall lockers and a heavy safe
      for (let k = 0; k < 3; k++) {
        const lz = z - 2.8 + k * 2.8;
        parts.push(box(1.0, 2.15, 1.05, backX + .92, y0 + 1.08, lz, '#3c4650'));
        parts.push(box(.05, 1.85, .82, backX + 1.43, y0 + 1.10, lz, '#56636d'));
        neon.push(box(.035, .30, .05, backX + 1.46, y0 + 1.72, lz, '#ffd166'));
      }
      parts.push(box(1.35, 1.40, 1.55, backX + 1.15, y0 + .70, z + 4.0, '#27323b'));
      parts.push(cylGeo(.18, .18, .10, 10, backX + 1.85, y0 + .82, z + 4.0, '#c9a24d'));
      addSolid(backX + 1.0, z, 1.5, 7.9, 2.2);
      // two display pedestals with watches and a guitar case
      for (const [px, pz, col] of [[-25.8, z - 2.7, '#d9b96a'], [-25.8, z + 2.7, '#8adfff']]) {
        parts.push(box(.90, .78, .90, px, y0 + .39, pz, '#26313b'));
        parts.push(box(1.00, .06, 1.00, px, y0 + .81, pz, '#3f4d58'));
        glass.push(shopGlass(.86, .36, .86, px, y0 + 1.02, pz));
        neon.push(box(.05, .18, .05, px, y0 + .98, pz, col));
        addSolid(px, pz, 1.0, 1.0, .9);
      }
      // hanging work lamp and ceiling trim
      parts.push(box(.04, .55, .04, -28.5, 3.85, z, '#171f24'));
      parts.push(cylGeo(.20, .30, .18, 8, -28.5, 3.52, z, '#c9a24d'));
      neon.push(cylGeo(.12, .12, .03, 8, -28.5, 3.42, z, '#ffd166'));
      for (let k = 0; k < 2; k++) neon.push(box(5.2, .055, .10, -28.0, 4.10, z - 2.4 + k * 4.8, '#ffd166'));
    } else if (sh.kind === 'barber') {
      // H20 compact barber: cash counter, two chairs facing the mirror wall.
      const cx = -32.9;
      parts.push(box(1.05, 1.02, 4.4, cx, y0 + .51, z, '#3a2a22'));
      parts.push(box(1.28, .08, 4.7, cx, y0 + 1.06, z, '#121b25'));
      parts.push(box(.34, .22, .46, cx + .08, y0 + 1.20, z - .8, '#d3a54f'));
      addSolid(cx, z, 1.3, 4.5, 1.1);
      for (const dz of [-2.3, 2.3]) {
        parts.push(box(.74, .16, .74, -24.9, y0 + .70, z + dz, '#18232d'));
        parts.push(box(.20, .50, .20, -24.9, y0 + .34, z + dz, '#8d9299'));
        parts.push(box(.74, .72, .16, -24.9, y0 + 1.06, z + dz - .29, '#24333f'));
        addSolid(-24.9, z + dz, .80, .80, .95);
        if (dz < 0) parts.push(box(.08, 1.55, 1.10, backX + .55, y0 + 1.62, z + dz, '#1a2430'));
        glass.push(shopGlass(.04, 1.36, .94, backX + .62, y0 + 1.62, z + dz));
      }
      for (let k = 0; k < 2; k++) parts.push(box(.15, .23, .15, cx + .30, y0 + 1.19, z - 1.4 + k * 1.4, ['#d9b96a', '#6db9df'][k]));
      neon.push(box(2.2, .04, .08, -23.7, y0 + 2.15, z + d / 2 - 1.15, '#7ab8ff'));
    } else if (sh.kind === 'hardware') {
      // H20 compact hardware: pegboard, tool crates and a workbench.
      const cx = -32.9;
      parts.push(box(1.06, 1.04, 4.2, cx, y0 + .52, z, '#4a3526'));
      parts.push(box(1.30, .08, 4.5, cx, y0 + 1.07, z, '#121b25'));
      addSolid(cx, z, 1.3, 4.3, 1.1);
      parts.push(box(.06, 1.95, 5.6, backX + .52, y0 + 1.18, z, '#26313a'));
      for (let k = 0; k < 3; k++) parts.push(box(.10, .30 + (k % 2) * .14, .12, backX + .60, y0 + 1.02 + (k % 2) * .42, z - 1.8 + k * 1.2, ['#d9b96a', '#8d99a3', '#c96d5a'][k]));
      parts.push(box(2.4, .14, .62, -24.1, y0 + .72, z + d / 2 - 1.10, '#5a4030'));
      parts.push(box(.16, .72, .16, -25.0, y0 + .36, z + d / 2 - 1.10, '#202a34'));
      parts.push(box(.16, .72, .16, -23.2, y0 + .36, z + d / 2 - 1.10, '#202a34'));
      addSolid(-24.1, z + d / 2 - 1.08, 2.5, .70, .82);
      parts.push(box(.74, .58, .66, -35.0, y0 + .29, z - 1.2, '#39434b'));
      neon.push(box(4.2, .055, .10, -28.0, 3.95, z, '#ffb347'));
    }

    // H21 storefront dressing: a shared-atlas mat, open plaque and projecting
    // blade sign for every shop, plus two physical props that read at street
    // level. Props live in their own batch so the H15/H20 shop totals stay
    // comparable, and the atlas quads cost one extra draw call total.
    const detail = detailAtlas.cells[sh.id];
    const bladeZ = sh.doorZ1 + .72;
    h21Parts.push(box(.52, .055, .055, frontX + .26, 3.58, bladeZ, '#1b2733'));
    for (const flip of [0, Math.PI]) {
      const bq = new THREE.PlaneGeometry(.84, .84);
      applyShopDetailUV(bq, detail.blade);
      bq.rotateY(flip);
      bq.translate(frontX + .63, 3.16, bladeZ);
      detailQuads.push(bq);
    }
    const pq = new THREE.PlaneGeometry(.62, .62);
    applyShopDetailUV(pq, detail.plaque);
    pq.rotateY(Math.PI / 2);
    pq.translate(frontX + .045, 2.12, sh.doorZ0 - .58);
    detailQuads.push(pq);
    const mq = new THREE.PlaneGeometry(1.55, 1.55);
    applyShopDetailUV(mq, detail.mat);
    mq.rotateX(-Math.PI / 2); mq.rotateY(Math.PI / 2);
    mq.translate(frontX + .62, .292, sh.z);
    detailQuads.push(mq);

    if (sh.kind === 'barber') {
      // Classic rotating-pole silhouette built from six open cylinder bands.
      const poleZ = sh.doorZ1 + .55;
      const poleCols = ['#ff3f5a', '#f1f7ff', '#3d7dff', '#f1f7ff', '#ff3f5a', '#f1f7ff'];
      for (let k = 0; k < poleCols.length; k++) {
        const bg = new THREE.CylinderGeometry(.095, .095, .20, 8, 1, true);
        bg.translate(frontX + .50, 1.68 + k * .20, poleZ);
        colorize(bg, poleCols[k]);
        h21Parts.push(bg);
        barberPoleBands++;
        barberPoleTriangles += 16;
      }
      h21Parts.push(box(.50, .045, .045, frontX + .23, 2.86, poleZ, '#1b2733'));
      h21Parts.push(box(.50, .045, .045, frontX + .23, 1.54, poleZ, '#1b2733'));
    }
    if (sh.kind === 'hardware') {
      // Two timber crates, a steel drum and an A-frame board outside the door.
      h21Parts.push(box(.74, .50, .62, -15.55, .53, -102.3, '#7a5530'));
      h21Parts.push(box(.66, .46, .56, -15.53, .99, -102.3, '#8d6338'));
      h21Parts.push(cylGeo(.31, .35, .74, 8, -15.55, .65, -93.2, '#5b6d7a'));
      const pa = new THREE.BoxGeometry(.07, .84, .62);
      pa.rotateZ(.16); pa.translate(-15.26, .70, -94.3); colorize(pa, '#6a7883'); h21Parts.push(pa);
      const pb = new THREE.BoxGeometry(.07, .84, .62);
      pb.rotateZ(-.16); pb.translate(-15.38, .70, -94.3); colorize(pb, '#56636f'); h21Parts.push(pb);
      h21Parts.push(box(.10, .14, .58, -15.32, 1.14, -94.3, '#ffb347'));
      hardwareProps += 4;
      hardwarePropTriangles += 24 + 32 + 36;
    }

    // H22 street dressing: a real cloth awning, two concrete steps and brass
    // door pulls. All six shops share one vertex-colored mesh, so the entire
    // set costs one draw call. Panels alternate cream/accent to read at night.
    const awningY = 3.70, awningOut = 1.62, awningW = 8.4;
    for (let k = 0; k < 3; k++) {
      const panel = new THREE.BoxGeometry(awningOut, .07, awningW / 3 - .035);
      panel.rotateZ(-.10);
      panel.translate(frontX + awningOut / 2, awningY, z - awningW / 3 + k * awningW / 3);
      colorize(panel, k === 1 ? sh.accent : '#d8d2c0');
      h22Parts.push(panel);
      shopAwningPanels++;
    }
    h22Parts.push(box(.12, .24, awningW, frontX + awningOut, awningY - .24, z, sh.accent));
    for (const sz of [-1, 1]) {
      h22Parts.push(box(1.55, .06, .06, frontX + .78, awningY - .19, z + sz * 4.0, '#1c2833'));
      shopAwningBrackets++;
    }
    h22Parts.push(box(1.50, .12, doorW - .45, frontX + .52, .06, z, '#3b4650'));
    h22Parts.push(box(.76, .12, doorW - .85, frontX + .86, .18, z, '#4a5660'));
    shopDoorSteps += 2;
    for (const dz of [sh.doorZ0 - .34, sh.doorZ1 + .34]) {
      h22Parts.push(box(.06, .52, .06, frontX - .30, 1.22, dz, '#c8d2d8'));
      shopDoorPulls++;
    }

    const lampColor = sh.kind === 'mart' ? 0xc8f6ff : sh.kind === 'noodle' ? 0xffb066 : sh.kind === 'pharmacy' ? 0xb8ffe5 : sh.kind === 'barber' ? 0x9fd0ff : sh.kind === 'hardware' ? 0xffc070 : 0xffd38a;
    const lamp = new THREE.PointLight(lampColor, IS_MOBILE ? 38 : 72, 21, 1.8);
    lamp.position.set(x - 1.5, 3.35, z); scene.add(lamp);
    if (sh.id === 'mart') {
      const backLamp = new THREE.PointLight(0xbfe8ff, IS_MOBILE ? 22 : 38, 12, 1.8);
      backLamp.position.set(backX + 2.0, 2.9, z); scene.add(backLamp);
    }

    const v = sh.vendors[0];
    // All four counter staff are merged into the shop batch. They are static
    // NPCs, so two draw calls per vendor would be pure waste on mobile.
    const vendorCoat = sh.kind === 'pharmacy' ? '#dfe8e2' : sh.kind === 'pawn' ? '#5a4630' : sh.kind === 'barber' ? '#2c3440' : sh.kind === 'hardware' ? '#a9572c' : '#d8d0b8';
    parts.push(vendorFigureGeo(v.x, y0 + .01, v.z, Math.PI / 2, vendorCoat));
    shopVendors.push({ ...v, venue: sh.sign, shop: sh.id, group: null });
    sh.triangles = Math.round(parts.slice(triStart).reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0));
    landmarks.shops.push({ id: sh.id, sign: sh.sign, cn: sh.cn, x, z, w, d, entrance: { ...sh.entrance } });
  }

  // H19/H20 mobile sign budget: every fascia texture would be another draw
  // call. Pack all 512px tiles into one atlas and merge the quads into one mesh.
  let mobileSignDrawCalls = 0;
  if (IS_MOBILE && mobileSigns.length) {
    const atlasW = mobileSigns.length * 512;
    const atlas = canvas2d(atlasW, 128), ag = atlas.getContext('2d');
    ag.clearRect(0, 0, atlasW, 128);
    const quads = [];
    mobileSigns.forEach(({ sh, tex }, i) => {
      ag.drawImage(tex.image, i * 512, 0);
      const geo = new THREE.PlaneGeometry(9.2, 1.10);
      const uv = geo.attributes.uv;
      const u0 = (i * 512 + 3) / atlasW, u1 = ((i + 1) * 512 - 3) / atlasW;
      for (let k = 0; k < uv.count; k++) uv.setX(k, u0 + uv.getX(k) * (u1 - u0));
      geo.rotateY(Math.PI / 2);
      geo.translate(sh.x + sh.w / 2 + .16, sh.h - .18, sh.z);
      quads.push(geo);
    });
    const sm = new THREE.Mesh(mergeGeometries(quads, false), new THREE.MeshBasicMaterial({
      map: canvasTexture(atlas), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
    }));
    sm.name = 'shop-signs-mobile'; cityGroup.add(sm);
    mobileSignDrawCalls = 1;
  }

  buildShopShopfrontDetail(signBars, glassQuads);
  // The extruded letters share the existing H15 neon batch (same material),
  // so they add zero draw calls on mobile.
  neon.push(...signBars);

  // H16 job kiosks: one small terminal inside each shop, separate from the
  // H15 shop mesh so the existing triangle regression stays valid.
  for (const j of SHOP_JOBS) {
    const sh = SHOPS.find(s => s.id === j.id);
    if (!sh) continue;
    const bx = j.board.x, bz = j.board.z, y0 = sh.floorY;
    jobParts.push(box(.64, .12, .40, bx, y0 + .06, bz, '#0b1118'));
    jobParts.push(box(.48, 1.03, .28, bx, y0 + .59, bz, '#18232e'));
    jobParts.push(box(.68, .10, .34, bx, y0 + 1.14, bz, '#101b24'));
    jobNeon.push(box(.50, .56, .02, bx, y0 + 1.25, bz + .155, j.accent));
    jobParts.push(box(.40, .46, .02, bx, y0 + 1.25, bz + .17, '#07131a'));
    jobParts.push(box(.26, .04, .015, bx, y0 + 1.16, bz + .185, '#dffbff'));
    const jobSign = new THREE.Mesh(new THREE.PlaneGeometry(.95, .32), new THREE.MeshBasicMaterial({
      map: signTexture(j.sign, j.accent, false), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
    }));
    jobSign.position.set(bx, y0 + 1.78, bz + .19);
    jobSign.rotation.y = j.id === 'mart' ? 0 : Math.PI;
    jobSign.name = 'job-sign-' + j.id; cityGroup.add(jobSign);
    shopJobBoards.push({ id: j.id, name: j.name, x: bx, z: bz, sign: jobSign });
  }
  let jobTriangles = 0;
  if (jobParts.length) {
    const jg = mergeGeometries(jobParts, false);
    jobTriangles = (jg.index ? jg.index.count : jg.attributes.position.count) / 3;
    const jm = new THREE.Mesh(jg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .48 }));
    jm.name = 'shop-job-boards'; jm.castShadow = false; jm.receiveShadow = !IS_MOBILE; cityGroup.add(jm);
    const jn = new THREE.Mesh(mergeGeometries(jobNeon, false), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    jn.name = 'shop-job-neon'; cityGroup.add(jn);
  }

  let signTriangles = 0, glassReflectionTriangles = 0, puddleReflectionTriangles = 0;
  const triOf = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  signTriangles = signBars.reduce((n, g) => n + triOf(g), 0);
  glassReflectionTriangles = glassQuads.reduce((n, g) => n + triOf(g), 0);
  puddleReflectionTriangles = SHOP_REFLECTION_STRIPS.length * 2;
  if (glassQuads.length) {
    const rg = mergeGeometries(glassQuads, false);
    const rm = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({
      map: glassReflectionTexture(), vertexColors: true, transparent: true, opacity: .34,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
    }));
    rm.name = 'shop-glass-reflect'; rm.renderOrder = 2; cityGroup.add(rm);
  }

  let shopTriangles = 0, neonTriangles = 0, glassTriangles = 0;
  if (parts.length) {
    const geo = mergeGeometries(parts, false);
    shopTriangles = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .74, metalness: .26 }));
    mesh.name = 'shops'; mesh.castShadow = false; mesh.receiveShadow = !IS_MOBILE; cityGroup.add(mesh);
  }
  if (neon.length) {
    const ng = mergeGeometries(neon, false); neonTriangles = (ng.index ? ng.index.count : ng.attributes.position.count) / 3;
    const nm = new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    nm.name = 'shop-neon'; cityGroup.add(nm);
  }
  if (glass.length) {
    const gg = mergeGeometries(glass, false); glassTriangles = (gg.index ? gg.index.count : gg.attributes.position.count) / 3;
    const gm = new THREE.Mesh(gg, new THREE.MeshPhysicalMaterial({ color: 0x8adfff, transparent: true, opacity: .13, roughness: .08, metalness: .2, depthWrite: false, side: THREE.DoubleSide }));
    gm.name = 'shop-glass'; cityGroup.add(gm);
  }

  let detailTriangles = 0, exteriorPropTriangles = 0;
  if (h21Parts.length) {
    const hg = mergeGeometries(h21Parts, false);
    exteriorPropTriangles = triOf(hg);
    const hm = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .64, metalness: .38 }));
    hm.name = 'shop-detail-props'; hm.castShadow = false; hm.receiveShadow = !IS_MOBILE; cityGroup.add(hm);
  }
  if (detailQuads.length) {
    const dg = mergeGeometries(detailQuads, false);
    detailTriangles = triOf(dg);
    const dm = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({
      map: detailAtlas.tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.FrontSide, alphaTest: .01
    }));
    dm.name = 'shop-detail-decals'; dm.renderOrder = 3; cityGroup.add(dm);
  }
  let streetDressingTriangles = 0;
  if (h22Parts.length) {
    const sg = mergeGeometries(h22Parts, false);
    streetDressingTriangles = triOf(sg);
    const sm = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .66, metalness: .20 }));
    sm.name = 'shop-street-dressing'; sm.castShadow = false; sm.receiveShadow = !IS_MOBILE; cityGroup.add(sm);
  }
  globalThis.__H15 = { shops: SHOPS.length, vendors: shopVendors.length, triangles: Math.round(shopTriangles), neonTriangles: Math.round(neonTriangles), glassTriangles: Math.round(glassTriangles), entrances: SHOPS.map(sh => ({ id: sh.id, x: sh.entrance.x, z: sh.entrance.z })) };
  globalThis.__H16 = { jobs: SHOP_JOBS.length, boards: shopJobBoards.length, jobTriangles: Math.round(jobTriangles), boardsData: SHOP_JOBS.map(j => ({ id: j.id, name: j.name, x: j.board.x, z: j.board.z, reward: j.reward, limit: j.limit })) };
  globalThis.__H18 = {
    signLetters: SHOPS.map(sh => sh.signLetters || sh.letters).join('+'),
    signBars: signBars.length,
    signTriangles: Math.round(signTriangles),
    fasciaTextures: SHOPS.length,
    glassReflections: glassQuads.length,
    glassReflectionTriangles: Math.round(glassReflectionTriangles),
    puddleReflections: SHOP_REFLECTION_STRIPS.length,
    puddleReflectionTriangles: Math.round(puddleReflectionTriangles),
    newDrawCalls: 1
  };
  globalThis.__H19 = {
    shops: SHOPS.length,
    vendors: shopVendors.length,
    newShops: SHOPS.filter(sh => sh.kind === 'pharmacy' || sh.kind === 'pawn').map(sh => ({ id: sh.id, sign: sh.sign, entrance: { ...sh.entrance }, signBars: sh.signBars, signTriangles: sh.signTriangles, glassQuads: sh.glassQuads, triangles: sh.triangles })),
    newShopTriangles: SHOPS.filter(sh => sh.kind === 'pharmacy' || sh.kind === 'pawn').reduce((n, sh) => n + (sh.triangles || 0), 0),
    shopTrianglesById: Object.fromEntries(SHOPS.map(sh => [sh.id, sh.triangles || 0])),
    totalShopTriangles: Math.round(shopTriangles),
    totalNeonTriangles: Math.round(neonTriangles),
    totalGlassTriangles: Math.round(glassTriangles),
    mobileSignAtlas: IS_MOBILE ? mobileSigns.length : 0,
    mobileSignDrawCalls,
    mobileFlatSigns: IS_MOBILE ? SHOPS.filter(sh => !sh.signBars).map(sh => sh.id) : []
  };
  globalThis.__H20 = {
    shops: SHOPS.length,
    vendors: shopVendors.length,
    newShops: SHOPS.filter(sh => sh.kind === 'barber' || sh.kind === 'hardware').map(sh => ({ id: sh.id, sign: sh.sign, entrance: { ...sh.entrance }, signBars: sh.signBars, signTriangles: sh.signTriangles, glassQuads: sh.glassQuads, triangles: sh.triangles })),
    newShopTriangles: SHOPS.filter(sh => sh.kind === 'barber' || sh.kind === 'hardware').reduce((n, sh) => n + (sh.triangles || 0), 0),
    shopTrianglesById: Object.fromEntries(SHOPS.map(sh => [sh.id, sh.triangles || 0])),
    totalShopTriangles: Math.round(shopTriangles),
    totalNeonTriangles: Math.round(neonTriangles),
    mobileSignAtlas: IS_MOBILE ? mobileSigns.length : 0,
    mobileSignDrawCalls,
    mobileFlatSigns: IS_MOBILE ? SHOPS.filter(sh => !sh.signBars).map(sh => sh.id) : []
  };
  globalThis.__H21 = {
    shops: SHOPS.length,
    detailEntries: SHOPS.map(sh => ({
      id: sh.id,
      mat: { x: sh.x + sh.w / 2 + .62, y: .292, z: sh.z },
      plaque: { x: sh.x + sh.w / 2 + .045, y: 2.12, z: sh.doorZ0 - .58 },
      blade: { x: sh.x + sh.w / 2 + .63, y: 3.16, z: sh.doorZ1 + .72 }
    })),
    atlasCells: SHOPS.length * 3,
    atlasSize: [detailAtlas.tex.image.width, detailAtlas.tex.image.height],
    detailQuads: detailQuads.length,
    detailTriangles: Math.round(detailTriangles),
    detailDrawCalls: 1,
    barberPoleBands,
    barberPoleTriangles: Math.round(barberPoleTriangles),
    hardwareProps,
    hardwarePropTriangles: Math.round(hardwarePropTriangles),
    exteriorPropTriangles: Math.round(exteriorPropTriangles),
    newDrawCalls: 2
  };
  globalThis.__H22 = {
    shops: SHOPS.length,
    awnings: SHOPS.length,
    awningPanels: shopAwningPanels,
    awningBrackets: shopAwningBrackets,
    doorSteps: shopDoorSteps,
    doorPulls: shopDoorPulls,
    triangles: Math.round(streetDressingTriangles),
    drawCalls: 1,
    awningEntries: SHOPS.map(sh => ({ id: sh.id, x: sh.x + sh.w / 2 + .81, y: 3.70, z: sh.z, out: 1.62, width: 8.4 })),
    mobilePedHead: IS_MOBILE ? [6, 4] : [9, 7],
    mobilePedEyes: !IS_MOBILE,
    mobileTreeLobes: IS_MOBILE ? 2 : 3,
    mobileTraffic: IS_MOBILE ? 9 : 26,
    mapPins: [
      { id: 'pharmacy', ox: 20, oy: 24 },
      { id: 'pawn', ox: 20, oy: -24 }
    ]
  };
}

/* ---------------- landmarks ---------------- */
// Two hand-placed landmarks make the skyline readable without adding many draw calls.
function buildLandmarks() {
  const archZ = 231;
  const parts = [], neon = [];
  for (const sx of [-1, 1]) {
    parts.push(box(2.2, 16, 2.2, sx * 12, 8, archZ, '#182536'));
    parts.push(box(3.2, .55, 3.2, sx * 12, .28, archZ, '#0b111a'));
    neon.push(box(2.42, .16, 2.42, sx * 12, 1.1, archZ, '#57f4ff'));
    neon.push(box(2.42, .10, 2.42, sx * 12, 15.25, archZ, '#ff3f9a'));
  }
  parts.push(box(27, 1.25, 1.9, 0, 16.25, archZ, '#1a2636'));
  parts.push(box(23, .35, 2.5, 0, 15.35, archZ, '#0d1522'));
  // truss diagonals approximated with short vertical/horizontal strips
  for (const x of [-8.5, -4.25, 0, 4.25, 8.5]) {
    parts.push(box(.28, 2.1, .28, x, 17.5, archZ, '#263449'));
    neon.push(box(.10, 1.5, .10, x, 18.2, archZ - 1.02, '#ffd166'));
  }
  neon.push(box(26, .12, .12, 0, 15.58, archZ - 1.18, '#57f4ff'));
  neon.push(box(26, .12, .12, 0, 15.58, archZ + 1.18, '#57f4ff'));
  neon.push(box(23, .08, .08, 0, 2.0, archZ - 1.18, '#ff3f9a'));
  const archStruct = new THREE.Mesh(mergeGeometries(parts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .46 }));
  archStruct.name = 'landmark-arch'; cityGroup.add(archStruct);
  const archNeon = new THREE.Mesh(mergeGeometries(neon, false), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  archNeon.name = 'landmark-arch-neon'; cityGroup.add(archNeon);

  const tex = signTexture('NEON HARBOR', '#57f4ff', false);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.6), mat);
  sign.position.set(0, 13.3, archZ - .98); sign.rotation.y = Math.PI; sign.name = 'landmark-arch-sign'; cityGroup.add(sign);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0x57f4ff, transparent: true, opacity: .30, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(0, 13.3, archZ - 1.05); glow.scale.set(30, 10, 1); cityGroup.add(glow);
  // warm/cool halo under the gate; one light is enough for mobile
  const gateLight = new THREE.PointLight(0x57f4ff, IS_MOBILE ? 18 : 40, 46, 2);
  gateLight.position.set(0, 9.5, archZ - 4); scene.add(gateLight);
  // pillar collision only; the beam is above the player and cars
  solids.push({ x0: -13.15, x1: -10.85, z0: archZ - 1.15, z1: archZ + 1.15, y0: 0, y1: 16.5, building: true });
  solids.push({ x0: 10.85, x1: 13.15, z0: archZ - 1.15, z1: archZ + 1.15, y0: 0, y1: 16.5, building: true });
  landmarks.arch = { x: 0, z: archZ, h: 18.2, sign: 'NEON HARBOR' };

  // NOVA beacon on the tallest central tower
  let tower = null;
  for (const b of buildings) {
    if (b.h < 28) continue;
    if (!tower || b.h > tower.h) tower = b;
  }
  if (!tower) return;
  const y = tower.y1;
  const tparts = [], tneon = [];
  tparts.push(box(1.7, 15, 1.7, tower.x, y + 7.5, tower.z, '#141f2e'));
  tparts.push(box(4.8, .4, 4.8, tower.x, y + .2, tower.z, '#263449'));
  for (const yy of [5.2, 9.4, 13.0]) {
    const ring = new THREE.TorusGeometry(4.2, .13, 6, 28);
    ring.rotateX(Math.PI / 2); ring.translate(tower.x, y + yy, tower.z); tneon.push(colorize(ring, '#57f4ff'));
  }
  // four cross arms
  for (const a of [0, Math.PI / 2]) {
    const arm = new THREE.BoxGeometry(.18, .18, 7.8); arm.rotateY(a); arm.translate(tower.x, y + 7.5, tower.z);
    tneon.push(colorize(arm, '#ff3f9a'));
  }
  const novaStruct = new THREE.Mesh(mergeGeometries(tparts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .5 }));
  novaStruct.name = 'landmark-nova'; cityGroup.add(novaStruct);
  const novaNeon = new THREE.Mesh(mergeGeometries(tneon, false), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  novaNeon.name = 'landmark-nova-neon'; cityGroup.add(novaNeon);
  const ntex = signTexture('NOVA', '#ff3f9a', false);
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 3.2), new THREE.MeshBasicMaterial({ map: ntex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  nm.position.set(tower.x, y + 10.4, tower.z); nm.rotation.y = Math.atan2(-tower.x, -tower.z); nm.name = 'landmark-nova-sign'; cityGroup.add(nm);
  const ng = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xff3f9a, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false }));
  ng.position.set(tower.x, y + 10.4, tower.z); ng.scale.set(16, 7, 1); cityGroup.add(ng);
  landmarks.nova = { x: tower.x, z: tower.z, h: y + 15, sign: 'NOVA' };
}

function buildStreetlights() {
  const positions = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    positions.push([GRID[i] + 11, GRID[j] + 11], [GRID[i] - 11, GRID[j] - 11]);
  }
  const poleGeo = new THREE.CylinderGeometry(.07, .1, 5.2, 5);
  const bulbGeo = new THREE.SphereGeometry(.17, 7, 5);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a3040, roughness: .5, metalness: .65 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, positions.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const pts = [];
  positions.forEach(([x, z], i) => {
    p.set(x, 2.6, z); m.compose(p, q, s); poles.setMatrixAt(i, m);
    p.set(x, 5.2, z); m.compose(p, q, s); bulbs.setMatrixAt(i, m);
    pts.push(x, 5.2, z);
  });
  poles.instanceMatrix.needsUpdate = true; bulbs.instanceMatrix.needsUpdate = true;
  cityGroup.add(poles, bulbs);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  cityGroup.add(new THREE.Points(pg, new THREE.PointsMaterial({ map: GLOW, color: 0xffcf99, size: 7, transparent: true, opacity: .62, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })));
  // one instanced pool per lamp: warm light on the pavement without 90 point lights
  const poolGeo = new THREE.PlaneGeometry(1, 1); poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({ map: GLOW, color: 0xffc07a, transparent: true, opacity: .095, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, positions.length);
  const pp = new THREE.Vector3(), ps = new THREE.Vector3(17, 1, 17), ps2 = new THREE.Vector3(22, 1, 22);
  positions.forEach(([x, z], i) => { pp.set(x, .043, z); m.compose(pp, q, ps); pools.setMatrixAt(i, m); });
  pools.instanceMatrix.needsUpdate = true; pools.renderOrder = 2; cityGroup.add(pools);
  // faint pools between intersections keep long blocks from going pitch black
  const mids = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N - 1; j++) {
    const zm = (GRID[j] + GRID[j + 1]) / 2;
    mids.push([GRID[i] + 7.2, zm], [GRID[i] - 7.2, zm]);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N - 1; i++) {
    const xm = (GRID[i] + GRID[i + 1]) / 2;
    mids.push([xm, GRID[j] + 7.2], [xm, GRID[j] - 7.2]);
  }
  const keptMids = mids.filter((_, i) => i % 4 === 0);
  const midPools = new THREE.InstancedMesh(poolGeo, new THREE.MeshBasicMaterial({ map: GLOW, color: 0xffb474, transparent: true, opacity: .05, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), keptMids.length);
  keptMids.forEach(([x, z], i) => { pp.set(x, .041, z); m.compose(pp, q, ps2); midPools.setMatrixAt(i, m); });
  midPools.instanceMatrix.needsUpdate = true; midPools.renderOrder = 2; cityGroup.add(midPools);
  // neon ground haze near buildings
  const hp = [], hc = [];
  for (let i = 0; i < 60; i++) {
    const b = buildings[i % buildings.length]; if (!b) continue;
    const c = new THREE.Color(b.accent);
    hp.push(b.x + rand(-b.w / 2, b.w / 2), .35, b.z + rand(-b.d / 2, b.d / 2));
    hc.push(c.r, c.g, c.b);
  }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3));
  cityGroup.add(new THREE.Points(hg, new THREE.PointsMaterial({ map: GLOW, size: 10, vertexColors: true, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false })));
}


/* ---------------- street furniture / fire escapes ---------------- */
function insideAnyBuilding(x, z, m = 1) {
  return buildings.some(b => Math.abs(x - b.x) < b.w / 2 + m && Math.abs(z - b.z) < b.d / 2 + m);
}
function inMarketReserve(x, z, m = 1) {
  if (x > MARKET_RESERVE.x0 - m && x < MARKET_RESERVE.x1 + m && z > MARKET_RESERVE.z0 - m && z < MARKET_RESERVE.z1 + m) return true;
  return SHOPS.some(sh => x > sh.x - sh.w / 2 - m && x < sh.x + sh.w / 2 + m && z > sh.z - sh.d / 2 - m && z < sh.z + sh.d / 2 + m);
}
function cylGeo(rt, rb, h, seg, x, y, z, color) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.translate(x, y, z); return colorize(g, color);
}
function benchGeo(rot, x, z) {
  const p = [];
  p.push(box(2.15, .12, .60, 0, .57, 0, '#5b3b26'));
  p.push(box(2.15, .52, .10, 0, .84, .27, '#452d1e'));
  p.push(box(.10, .56, .52, -.86, .30, 0, '#1a222c'));
  p.push(box(.10, .56, .52, .86, .30, 0, '#1a222c'));
  p.push(box(.09, .42, .58, -.86, .78, .01, '#27313d'));
  p.push(box(.09, .42, .58, .86, .78, .01, '#27313d'));
  p.push(box(2.15, .06, .06, 0, .42, 0, '#212a34'));
  const g = mergeGeometries(p, false); g.rotateY(rot); g.translate(x, 0, z); return g;
}
function binGeo(x, z) {
  const p = [];
  p.push(cylGeo(.29, .33, .82, 8, 0, .43, 0, '#1d3a31'));
  p.push(cylGeo(.36, .36, .09, 8, 0, .88, 0, '#101b17'));
  p.push(cylGeo(.31, .31, .04, 8, 0, .95, 0, '#284b3e'));
  p.push(box(.20, .06, .03, 0, .98, .31, '#080b09'));
  const g = mergeGeometries(p, false); g.translate(x, 0, z); return g;
}
function hydrantGeo(x, z) {
  const p = [];
  p.push(cylGeo(.15, .18, .48, 7, 0, .25, 0, '#9d302f'));
  p.push(cylGeo(.18, .20, .09, 7, 0, .53, 0, '#b54a42'));
  p.push(cylGeo(.08, .09, .17, 6, 0, .64, 0, '#6d2424'));
  p.push(box(.50, .11, .13, 0, .36, 0, '#7b2929'));
  p.push(box(.14, .14, .16, 0, .36, .10, '#c9c1a9'));
  const g = mergeGeometries(p, false); g.translate(x, 0, z); return g;
}
function planterGeo(x, z) {
  const p = [];
  p.push(box(1.55, .48, 1.35, 0, .25, 0, '#3a414a'));
  p.push(box(1.40, .08, 1.20, 0, .52, 0, '#1b211f'));
  p.push(colorize(new THREE.SphereGeometry(.58, 5, 4).translate(-.28, .82, 0).scale(1, .85, 1), '#1b4a33'));
  p.push(colorize(new THREE.SphereGeometry(.52, 5, 4).translate(.32, .78, .12).scale(1, .9, 1), '#245c3d'));
  p.push(colorize(new THREE.SphereGeometry(.38, 5, 4).translate(.02, .98, -.18), '#2e6b45'));
  const g = mergeGeometries(p, false); g.translate(x, 0, z); return g;
}
function newsboxGeo(x, z, rot) {
  const p = [];
  p.push(box(.52, 1.02, .40, 0, .55, 0, '#1f3d59'));
  p.push(box(.44, .48, .02, 0, .72, .215, '#6f9db6'));
  p.push(box(.44, .06, .03, 0, .94, .215, '#b7d5de'));
  p.push(box(.10, .08, .42, 0, .06, 0, '#101820'));
  const g = mergeGeometries(p, false); g.rotateY(rot); g.translate(x, 0, z); return g;
}
function treeGeo(x, z, scale = 1) {
  const p = [];
  p.push(box(.16, 1.55, .16, 0, .78, 0, '#2c2119'));
  p.push(box(.52, .08, .52, 0, .04, 0, '#252d34'));
  // H22 mobile LOD: two 5x3 canopy lobes instead of three 6x4 lobes.
  // 23 street trees save ~1.9k triangles; the silhouette still reads at 390px.
  const seg = IS_MOBILE ? [5, 3] : [6, 4];
  p.push(colorize(new THREE.SphereGeometry(.95, seg[0], seg[1]).translate(0, 2.25, 0).scale(1, .78, 1), '#1d412d'));
  p.push(colorize(new THREE.SphereGeometry(.78, seg[0], seg[1]).translate(-.55, 2.05, .12).scale(1, .8, 1), '#245139'));
  if (!IS_MOBILE) p.push(colorize(new THREE.SphereGeometry(.72, 6, 4).translate(.48, 2.12, -.15).scale(1, .78, 1), '#2b5d40'));
  const g = mergeGeometries(p, false);
  g.scale(scale, scale, scale); g.translate(x, 0, z); return g;
}
function buildSidewalkDetails() {
  const parts = [];
  blockCenters.forEach((blk, bi) => {
    const propCount = IS_MOBILE ? 1 : 2;
    for (let k = 0; k < propCount; k++) {
      const side = (bi + k) % 4;
      const off = BLOCK / 2 - 2.35;
      const along = -18 + ((bi * 11 + k * 19) % 36);
      let x = 0, z = 0, rot = 0;
      if (side === 0) { x = blk.x + off; z = blk.z + along; rot = Math.PI / 2; }
      else if (side === 1) { x = blk.x - off; z = blk.z + along; rot = -Math.PI / 2; }
      else if (side === 2) { x = blk.x + along; z = blk.z + off; rot = Math.PI; }
      else { x = blk.x + along; z = blk.z - off; rot = 0; }
      if (insideAnyBuilding(x, z, 1.15) || inMarketReserve(x, z, 1.2)) continue;
      const t = (bi * 3 + k * 5) % 5;
      if (t === 0) parts.push(benchGeo(rot, x, z));
      else if (t === 1) parts.push(binGeo(x, z));
      else if (t === 2) parts.push(hydrantGeo(x, z));
      else if (t === 3) parts.push(planterGeo(x, z));
      else parts.push(newsboxGeo(x, z, rot));
    }
  });
  // street trees on the wide sidewalks
  let treeCount = 0, treeSkips = 0;
  blockCenters.forEach((blk, bi) => {
    if (IS_MOBILE && bi % 2) return;
    const side = (bi + 2) % 4, off = BLOCK / 2 - 1.65;
    const along = -16 + ((bi * 17) % 32);
    let x = 0, z = 0;
    if (side === 0) { x = blk.x + off; z = blk.z + along; }
    else if (side === 1) { x = blk.x - off; z = blk.z + along; }
    else if (side === 2) { x = blk.x + along; z = blk.z + off; }
    else { x = blk.x + along; z = blk.z - off; }
    if (insideAnyBuilding(x, z, 1.25) || inMarketReserve(x, z, 1.4)) { treeSkips++; return; }
    parts.push(treeGeo(x, z, .9 + ((bi * 7) % 5) * .035)); treeCount++;
  });
  // hand-placed row trees keep the spawn street from reading as an empty runway
  [[-10.6, 12], [-10.6, 36], [-10.6, 60], [10.6, 12], [10.6, 36], [10.6, 60], [-14.8, 34], [-14.8, 54], [14.8, 30]].forEach(([x, z], i) => {
    if (IS_MOBILE && i % 2) return;
    if (insideAnyBuilding(x, z, .6) || inMarketReserve(x, z, .8)) return;
    parts.push(treeGeo(x, z, 1.05)); treeCount++;
  });
  // one bench and bin in the opening view
  if (!insideAnyBuilding(-10.4, 29.5, .6) && !inMarketReserve(-10.4, 29.5, .8)) parts.push(benchGeo(-Math.PI / 2, -10.4, 29.5));
  if (!insideAnyBuilding(10.4, 28.5, .6) && !inMarketReserve(10.4, 28.5, .8)) parts.push(binGeo(10.4, 28.5));
  globalThis.__H12_DETAILS = { sidewalkParts: parts.length, treeCount, treeSkips };
  if (!parts.length) return;
  const mesh = new THREE.Mesh(mergeGeometries(parts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .2 }));
  mesh.name = 'sidewalk-details'; mesh.castShadow = false; mesh.receiveShadow = !IS_MOBILE; cityGroup.add(mesh);
}
function buildFireEscapes() {
  const parts = [];
  const metal = '#252c35', rail = '#1b222a', grille = '#5a6470';
  buildings.forEach((b) => {
    if (b.w < 9 || b.d < 9 || b.h < 13) return;
    let blk = blockCenters[0], bd = Infinity;
    for (const c of blockCenters) { const d = (c.x - b.x) ** 2 + (c.z - b.z) ** 2; if (d < bd) { bd = d; blk = c; } }
    const faces = [
      { axis: 'x', dir: 1, gap: (blk.x + BLOCK / 2) - (b.x + b.w / 2) },
      { axis: 'x', dir: -1, gap: (b.x - b.w / 2) - (blk.x - BLOCK / 2) },
      { axis: 'z', dir: 1, gap: (blk.z + BLOCK / 2) - (b.z + b.d / 2) },
      { axis: 'z', dir: -1, gap: (b.z - b.d / 2) - (blk.z - BLOCK / 2) }
    ].sort((a, c) => a.gap - c.gap);
    const f = faces[0];
    if (f.gap > 9) return;
    const outward = f.dir;
    const facePos = f.axis === 'x' ? b.x + outward * (b.w / 2) : b.z + outward * (b.d / 2);
    const width = Math.min(3.4, (f.axis === 'x' ? b.d : b.w) - 3);
    if (width < 2.4) return;
    const levels = b.h > 24 ? [.34, .60, .82] : [.46, .74];
    levels.forEach((lv, li) => {
      const y = b.h * lv;
      if (y < 5 || y > b.h - 2) return;
      const px = f.axis === 'x' ? facePos + outward * .56 : b.x;
      const pz = f.axis === 'z' ? facePos + outward * .56 : b.z;
      const alongW = width, depth = 1.02;
      if (f.axis === 'x') {
        parts.push(box(depth, .08, alongW, px, y, pz, metal));
        parts.push(box(.05, .06, alongW, px + outward * .49, y + 1.02, pz, rail));
        parts.push(box(.05, .06, alongW, px + outward * .49, y + .52, pz, rail));
        for (let s = -1; s <= 1; s += 2) {
          parts.push(box(.05, 1.10, .05, px + outward * .49, y + .55, pz + s * alongW / 2, rail));
          parts.push(box(depth, .05, .05, px, y + 1.02, pz + s * alongW / 2, rail));
        }
        // ladder down at one end
        if (li > 0) {
          const lz = pz + alongW / 2 - .35;
          for (let s = -1; s <= 1; s += 2) parts.push(box(.04, 4.0, .04, px + s * .34, y - 2.0, lz, rail));
          for (let ry = 0; ry < 7; ry++) parts.push(box(.72, .035, .035, px, y - .55 - ry * .48, lz, rail));
        }
      } else {
        parts.push(box(alongW, .08, depth, px, y, pz, metal));
        parts.push(box(alongW, .06, .05, px, y + 1.02, pz + outward * .49, rail));
        parts.push(box(alongW, .06, .05, px, y + .52, pz + outward * .49, rail));
        for (let s = -1; s <= 1; s += 2) {
          parts.push(box(.05, 1.10, .05, px + s * alongW / 2, y + .55, pz + outward * .49, rail));
          parts.push(box(.05, .05, depth, px + s * alongW / 2, y + 1.02, pz, rail));
        }
        if (li > 0) {
          const lx = px + alongW / 2 - .35;
          for (let s = -1; s <= 1; s += 2) parts.push(box(.04, 4.0, .04, lx, y - 2.0, pz + s * .34, rail));
          for (let ry = 0; ry < 7; ry++) parts.push(box(.035, .035, .72, lx, y - .55 - ry * .48, pz, rail));
        }
      }
    });
    // a couple of window AC units on the same street face
    for (let ai = 0; ai < 2; ai++) {
      const ay = 4.8 + ((b.h * .17 + ai * 4.7) % Math.max(3, b.h - 7));
      const aw = (f.axis === 'x' ? b.d : b.w) * .36;
      const ax = f.axis === 'x' ? facePos + outward * .22 : b.x + (ai ? aw : -aw) * .5;
      const az = f.axis === 'z' ? facePos + outward * .22 : b.z + (ai ? aw : -aw) * .5;
      if (f.axis === 'x') {
        parts.push(box(.42, .36, .56, ax, ay, az, '#8b96a1'));
        parts.push(box(.03, .24, .38, ax + outward * .22, ay, az, grille));
      } else {
        parts.push(box(.56, .36, .42, ax, ay, az, '#8b96a1'));
        parts.push(box(.38, .24, .03, ax, ay, az + outward * .22, grille));
      }
    }
  });
  if (!parts.length) return;
  const mesh = new THREE.Mesh(mergeGeometries(parts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .38 }));
  mesh.name = 'fire-escapes'; mesh.castShadow = false; mesh.receiveShadow = !IS_MOBILE; cityGroup.add(mesh);
}

/* ---------------- balconies / AC units / drainpipes ---------------- */
// The facade texture gives windows their rhythm, but a flat wall still reads as
// cardboard up close. These are real protruding balconies and service clutter,
// merged into one vertex-colored mesh and limited to the blocks around spawn.
function buildFacadeDetails() {
  const parts = [], glowParts = [];
  let balconies = 0, acUnits = 0, drains = 0;
  const near = buildings
    .filter(b => b.h > 10 && Math.abs(b.x) < 96 && b.z > -110 && b.z < 112)
    .sort((a, b) => Math.hypot(a.x, a.z - 24) - Math.hypot(b.x, b.z - 24))
    .slice(0, IS_MOBILE ? 4 : 14);
  near.forEach((b) => {
    // Long facades face the avenue; end walls face the cross street. Choose
    // between the two long faces using the spawn direction so the balconies
    // land on the wall the player sees, not a hidden courtyard or gable.
    const towardX = -b.x, towardZ = 24 - b.z;
    let axis, dir;
    if (b.d >= b.w) { axis = 'x'; dir = towardX >= 0 ? 1 : -1; }
    else { axis = 'z'; dir = towardZ >= 0 ? 1 : -1; }
    const faceX = b.x + dir * (b.w / 2 + .02);
    const faceZ = b.z + dir * (b.d / 2 + .02);
    const frontage = axis === 'x' ? b.d : b.w;
    const fbox = (along, y, out, wa, h, dep, color) => {
      if (axis === 'x') return box(dep, h, wa, faceX + dir * out, y, b.z + along, color);
      return box(wa, h, dep, b.x + along, y, faceZ + dir * out, color);
    };
    const depth = .92, width = Math.min(2.7, frontage - 3.2);
    if (width < 1.8) return;
    const cols = frontage > 22 ? 2 : 1;
    const span = Math.min(frontage - 4.2, 12.5);
    const alongs = cols === 2 ? [-span * .27, span * .27] : [0];
    const levels = b.h > 27 ? 3 : b.h > 15 ? 2 : 1;
    for (let li = 0; li < levels; li++) {
      const y = 5.55 + li * 3.35;
      if (y > b.y1 - 1.9) continue;
      alongs.forEach((along) => {
        // concrete slab and its dark underside lip
        parts.push(fbox(along, y, depth / 2, width, .11, depth, '#6e747d'));
        parts.push(fbox(along, y - .075, depth / 2, width + .06, .08, depth + .06, '#171d25'));
        // front and side railings
        parts.push(fbox(along, y + .91, depth - .04, width, .05, .05, '#52616e'));
        parts.push(fbox(along, y + .50, depth - .04, width, .04, .04, '#37434f'));
        for (const a of [-width / 2 + .04, width / 2 - .04]) {
          parts.push(fbox(along + a, y + .47, depth - .04, .045, .94, .045, '#45525f'));
          parts.push(fbox(along + a, y + .91, depth / 2, .045, .045, depth, '#52616e'));
        }
        // one solid privacy divider gives the balcony a readable side profile
        parts.push(fbox(along - width / 2 + .03, y + .52, depth / 2, .055, 1.0, depth, '#35424e'));
        // two L-brackets under the slab
        for (const a of [-width * .32, width * .32]) {
          parts.push(fbox(along + a, y - .23, depth * .34, .055, .055, depth * .68, '#151b22'));
        }
        // recessed balcony door behind the railing, with a warm interior panel
        parts.push(fbox(along, y + 1.12, .035, 1.02, 2.06, .04, '#0a1017'));
        const gp = fbox(along, y + 1.12, .055, .74, 1.72, .012, '#ffffff');
        colorize(gp, '#ffb06a');
        glowParts.push(gp);
        // small warm strip under the slab edge, like a service light
        const us = fbox(along, y - .105, depth - .08, width * .74, .022, .03, '#ffffff');
        colorize(us, '#ffa858');
        glowParts.push(us);
        // a few flats hang laundry; keep it sparse so it reads as a home, not bunting
        if (schance(.34)) {
          const cc = spick(['#a65a5c', '#c8b894', '#55758c', '#8d6d9b']);
          parts.push(fbox(along - .22, y + 1.20, depth - .02, .26, .58, .035, cc));
          parts.push(fbox(along + .16, y + 1.26, depth - .02, .22, .48, .035, cc));
        }
        balconies++;
      });
    }
    // AC boxes on the same street face, with a darker louver strip
    for (let ai = 0; ai < 2; ai++) {
      const along = (ai ? 1 : -1) * (frontage * .30);
      const y = 5.0 + ((b.h * .19 + ai * 3.1) % Math.max(2.4, b.h - 7.5));
      parts.push(fbox(along, y, .23, .54, .38, .42, '#8d98a3'));
      parts.push(fbox(along, y, .445, .38, .22, .025, '#56616c'));
      acUnits++;
    }
    // one drainpipe at a facade edge, with two wall brackets
    const edge = frontage / 2 - .55;
    parts.push(fbox(edge, b.y1 / 2 + .1, .12, .12, b.y1 - .5, .12, '#28333d'));
    for (const yy of [2.0, Math.min(b.y1 - 1, 8.5)]) parts.push(fbox(edge, yy, .21, .22, .07, .19, '#1b242c'));
    drains++;
  });
  if (!parts.length) return;
  const geo = mergeGeometries(parts, false);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .79, metalness: .24, emissive: 0x111820, emissiveIntensity: .55 }));
  mesh.name = 'facade-details'; mesh.castShadow = false; mesh.receiveShadow = !IS_MOBILE;
  cityGroup.add(mesh);
  if (glowParts.length) {
    const gg = mergeGeometries(glowParts, false);
    const glow = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: 0xffb06a, transparent: true, opacity: IS_MOBILE ? .34 : .44, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.name = 'facade-balcony-glow';
    cityGroup.add(glow);
  }
  globalThis.__H14 = { buildings: near.length, balconies, acUnits, drains, triangles: (geo.index ? geo.index.count : geo.attributes.position.count) / 3 };
}


/* ---------------- intersection traffic signals ---------------- */
// H25: signals are no longer painted. Two heads per junction (one for each
// travel axis) share one instanced lens mesh, so the whole city still costs
// one draw call for the lamps while their colours update every frame.
const SIGNAL_CYCLE = 36, SIGNAL_GREEN = 14, SIGNAL_AMBER = 3, SIGNAL_OFFSET = 18;
let signalClock = 0;
const signalHeads = [];
let signalLensMesh = null, signalGlow = null;
const signalTmpColor = new THREE.Color();
const SIGNAL_LAMPS = {
  red: ['#ff3344', '#3a1115', '#123a20'],
  amber: ['#3a1115', '#ffb347', '#123a20'],
  green: ['#3a1115', '#3a2a10', '#43f5a0']
};
const SIGNAL_BRIGHT = { red: '#ff3344', amber: '#ffb347', green: '#43f5a0' };
function signalStateAt(i, j) {
  const raw = signalClock + (((i + j) & 1) ? SIGNAL_OFFSET : 0);
  const t = ((raw % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  const z = t < SIGNAL_GREEN ? 'green' : t < SIGNAL_GREEN + SIGNAL_AMBER ? 'amber' : 'red';
  const x = t >= SIGNAL_OFFSET && t < SIGNAL_OFFSET + SIGNAL_GREEN ? 'green'
    : t >= SIGNAL_OFFSET + SIGNAL_GREEN && t < SIGNAL_OFFSET + SIGNAL_GREEN + SIGNAL_AMBER ? 'amber' : 'red';
  return { x, z };
}
function updateSignals(dt) {
  if (dt) signalClock = (signalClock + dt) % SIGNAL_CYCLE;
  if (!signalLensMesh) return;
  let lensDirty = false, glowDirty = false;
  for (const h of signalHeads) {
    const level = signalStateAt(h.i, h.j)[h.axis];
    const cols = SIGNAL_LAMPS[level];
    for (let k = 0; k < 3; k++) {
      signalLensMesh.setColorAt(h.lensBase + k, signalTmpColor.set(cols[k]));
    }
    lensDirty = true;
    const gy = 4.78 + .34 - (level === 'green' ? 2 : level === 'amber' ? 1 : 0) * .34;
    const ga = signalGlow.geometry.attributes;
    ga.position.array[h.glowIndex * 3 + 1] = gy;
    const bright = signalTmpColor.set(SIGNAL_BRIGHT[level]);
    ga.color.array[h.glowIndex * 3] = bright.r;
    ga.color.array[h.glowIndex * 3 + 1] = bright.g;
    ga.color.array[h.glowIndex * 3 + 2] = bright.b;
    glowDirty = true;
  }
  if (lensDirty && signalLensMesh.instanceColor) signalLensMesh.instanceColor.needsUpdate = true;
  if (glowDirty) {
    signalGlow.geometry.attributes.position.needsUpdate = true;
    signalGlow.geometry.attributes.color.needsUpdate = true;
  }
}
function buildTrafficLights() {
  const metal = [], lensData = [], glowData = [];
  const poleCol = '#202a35', armCol = '#2a3542', headCol = '#0f161e';
  for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
    // Mobile only keeps the 3x3 downtown junctions signalized: the other 16
    // are outside the narrow phone view and cost ~4k triangles.
    if (IS_MOBILE && (i % 2 === 0 || j % 2 === 0)) continue;
    const x = GRID[i], z = GRID[j];
    // One z-facing head and one x-facing head per junction. The z head sits on
    // the south-east corner, the x head on the north-west corner; each arm
    // reaches over the near lane, so the pair reads as a real four-way signal.
    const heads = [
      { sx: 1, sz: 1, axis: 'z' },
      { sx: -1, sz: -1, axis: 'x' }
    ];
    for (const H of heads) {
      const px = x + H.sx * 10.7, pz = z + H.sz * 10.7;
      metal.push(cylGeo(.075, .11, 5.2, 6, px, 2.6, pz, poleCol));
      metal.push(box(.42, .20, .42, px, .10, pz, '#111923'));
      metal.push(box(.14, .72, .14, px, 5.02, pz, poleCol));
      // both arms reach inward along X; the head turns to face the junction
      const ax = px - H.sx * 3.1;
      metal.push(box(3.4, .10, .10, ax, 5.30, pz, armCol));
      metal.push(box(.10, .10, .70, px - H.sx * .38, 5.18, pz, armCol));
      const hx = px - H.sx * 5.7, hy = 4.78;
      if (H.axis === 'z') {
        metal.push(box(.38, 1.18, .36, hx, hy, pz, headCol));
        metal.push(box(.46, .08, .44, hx, hy + .62, pz, '#070b10'));
      } else {
        metal.push(box(.36, 1.18, .38, hx, hy, pz, headCol));
        metal.push(box(.44, .08, .46, hx, hy + .62, pz, '#070b10'));
      }
      const face = H.axis === 'z' ? pz + (H.sz > 0 ? -.20 : .20) : hx + (H.sx < 0 ? .20 : -.20);
      const base = lensData.length;
      for (let k = 0; k < 3; k++) {
        lensData.push({
          x: H.axis === 'z' ? hx : face,
          y: hy + .34 - k * .34,
          z: H.axis === 'z' ? face : pz,
          ry: H.axis === 'z' ? 0 : Math.PI / 2
        });
      }
      signalHeads.push({ i, j, axis: H.axis, lensBase: base, glowIndex: glowData.length });
      glowData.push({ x: H.axis === 'z' ? hx : face, y: hy + .34, z: H.axis === 'z' ? face : pz });
    }
  }
  if (metal.length) {
    const m = new THREE.Mesh(mergeGeometries(metal, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .55 }));
    m.name = 'traffic-signals'; m.castShadow = !IS_MOBILE; m.receiveShadow = !IS_MOBILE; cityGroup.add(m);
  }
  if (lensData.length) {
    const geo = new THREE.BoxGeometry(.20, .16, .035);
    signalLensMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), lensData.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    const yAxis = new THREE.Vector3(0, 1, 0);
    lensData.forEach((d, idx) => {
      p.set(d.x, d.y, d.z); q.setFromAxisAngle(yAxis, d.ry);
      m4.compose(p, q, s); signalLensMesh.setMatrixAt(idx, m4);
      signalLensMesh.setColorAt(idx, signalTmpColor.set('#3a1115'));
    });
    signalLensMesh.instanceMatrix.needsUpdate = true;
    signalLensMesh.name = 'traffic-signal-lenses';
    cityGroup.add(signalLensMesh);
  }
  if (glowData.length) {
    const g = new THREE.BufferGeometry();
    const pos = [], col = [];
    for (const d of glowData) { pos.push(d.x, d.y, d.z); col.push(1, 0, 0); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    signalGlow = new THREE.Points(g, new THREE.PointsMaterial({ map: GLOW, size: 2.4, vertexColors: true, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    signalGlow.name = 'traffic-signal-glow'; cityGroup.add(signalGlow);
  }
  updateSignals(0);
}

/* key street pools of light */
function buildCityLights() {
  const allSpots = [[0, 0], [84, 0], [-84, 0], [0, 84], [0, -84], [84, 84], [-84, -84], [0, 168], [0, -168], [168, 0], [-168, 0]];
  const spots = IS_MOBILE ? allSpots.slice(0, 6) : allSpots;
  for (const [x, z] of spots) {
    const l = new THREE.PointLight(0xffb474, 55, 34, 2.0);
    l.position.set(x, 6.2, z); scene.add(l);
  }
  const cyan = new THREE.PointLight(0x57f4ff, 40, 30, 2);
  cyan.position.set(0, 5, 60); scene.add(cyan);
  const park = new THREE.PointLight(0x7fffd0, 30, 24, 2);
  park.position.set(PARK.x, 6, PARK.z); scene.add(park);
}

/* ---------------- vehicles ---------------- */
const carBodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .56 });
const carLightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CAR_TYPES = {
  sedan: { l: 4.35, w: 1.88, h: 1.42, colors: ['#c9d1d9', '#2e3a59', '#7a1f2b', '#d8a23a', '#365a4a', '#5b4b8a', '#b8b8c0', '#1f6f8b'] },
  taxi: { l: 4.5, w: 1.92, h: 1.5, colors: ['#e8b93a'] },
  sports: { l: 4.6, w: 1.98, h: 1.2, colors: ['#57f4ff', '#ff3f9a', '#ffd166', '#e9eef8', '#43f5a0'] },
  van: { l: 5.2, w: 2.08, h: 1.92, colors: ['#9fb3c8', '#3b4b63', '#6b3a44', '#d9d3c3'] },
  police: { l: 4.7, w: 1.98, h: 1.55, colors: ['#e9eef8'] }
};
// 车型差异：跑车快而脆，面包车慢但耐撞，出租车介于轿车与面包车之间。
const VEHICLE_STATS = {
  sedan: { name: '轿车', accel: 13, maxSpeed: 40, brake: 25, handling: 1.55, grip: 1, hp: 110 },
  taxi: { name: '出租车', accel: 12.5, maxSpeed: 38, brake: 24, handling: 1.5, grip: 1, hp: 115 },
  sports: { name: '跑车', accel: 19, maxSpeed: 52, brake: 29, handling: 1.72, grip: 1.14, hp: 85 },
  van: { name: '面包车', accel: 10.5, maxSpeed: 31, brake: 20, handling: 1.28, grip: .88, hp: 165 },
  police: { name: '警车', accel: 15, maxSpeed: 44, brake: 27, handling: 1.65, grip: 1.08, hp: 150 }
};
function tbox(w, h, d, x, y, z, color, topX = 1, topZ = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (topX !== 1 || topZ !== 1) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0.0001) { p.setX(i, p.getX(i) * topX); p.setZ(i, p.getZ(i) * topZ); }
    }
    p.needsUpdate = true; g.computeVertexNormals();
  }
  g.translate(x, y, z);
  return colorize(g, color);
}
function buildCarGeometry(type, color) {
  const t = CAR_TYPES[type] || CAR_TYPES.sedan, l = t.l, w = t.w, h = t.h;
  const parts = [];
  const dark = '#05080d', glass = '#07121e', trim = '#0b111a', chrome = '#8ca2b8';
  // main body
  parts.push(tbox(w, .34, l, 0, .59, 0, color, .985, .975));
  parts.push(tbox(w * .96, .20, l * .92, 0, .80, 0, color, .94, .95));
  // hood + trunk wedges
  parts.push(tbox(w * .92, .10, l * .26, 0, .82, l * .36, color, .95, .70));
  parts.push(tbox(w * .92, .10, l * .22, 0, .82, -l * .38, color, .95, .78));
  // cabin (tapered)
  parts.push(tbox(w * .84, .46, l * .54, 0, 1.02, -.02, color, .70, .70));
  parts.push(tbox(w * .68, .055, l * .38, 0, 1.27, -.02, color, .96, .94));
  // glazing
  parts.push(box(w * .86, .025, l * .37, 0, 1.12, -.02, glass));
  parts.push(box(.025, .22, l * .33, -w * .425, 1.12, -.02, glass));
  parts.push(box(.025, .22, l * .33, w * .425, 1.12, -.02, glass));
  parts.push(box(w * .58, .22, .03, 0, 1.12, l * .27, glass));
  parts.push(box(w * .58, .20, .03, 0, 1.12, -l * .28, glass));
  // pillars
  parts.push(box(.06, .28, .06, -w * .40, 1.08, l * .20, color));
  parts.push(box(.06, .28, .06, w * .40, 1.08, l * .20, color));
  parts.push(box(.06, .28, .06, -w * .40, 1.08, -l * .20, color));
  parts.push(box(.06, .28, .06, w * .40, 1.08, -l * .20, color));
  // skirts, bumpers, grille
  parts.push(box(w * 1.01, .10, l * .66, 0, .40, 0, trim));
  parts.push(box(w * .98, .16, .26, 0, .50, l * .505, dark));
  parts.push(box(w * .98, .16, .26, 0, .50, -l * .505, dark));
  parts.push(box(w * .34, .12, .06, 0, .66, l * .518, '#141c28'));
  parts.push(box(.52, .12, .045, 0, .55, -l * .518, '#dfe8f2'));
  // mirrors and handles
  for (const sx of [-1, 1]) {
    parts.push(box(.20, .10, .16, sx * w * .53, 1.03, l * .16, color));
    parts.push(box(.09, .035, .25, sx * w * .505, .82, l * .06, chrome));
    parts.push(box(.09, .035, .25, sx * w * .505, .82, -l * .12, chrome));
  }
  // wheels
  const wr = h * .235, ww = .24;
  const wheel = new THREE.CylinderGeometry(wr, wr, ww, 12);
  wheel.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(wr * .48, wr * .48, ww + .02, 10);
  hub.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const g2 = wheel.clone(); g2.translate(sx * (w * .5 - .01), wr + .06, sz * l * .31); parts.push(colorize(g2, '#040507'));
    const g3 = hub.clone(); g3.translate(sx * (w * .5 + .005), wr + .06, sz * l * .31); parts.push(colorize(g3, '#6e7c8c'));
  }
  // exhaust
  parts.push(box(.12, .12, .22, w * .28, .38, -l * .51, '#3a4656'));
  // sports spoiler
  if (type === 'sports') {
    parts.push(box(w * .82, .055, .26, 0, 1.16, -l * .47, color));
    parts.push(box(.05, .18, .08, -w * .28, 1.06, -l * .47, trim));
    parts.push(box(.05, .18, .08, w * .28, 1.06, -l * .47, trim));
  }
  // taxi light
  if (type === 'taxi') parts.push(box(.62, .18, .34, 0, 1.36, -.02, '#ffd166'));
  if (type === 'police') {
    parts.push(box(w * .96, .13, l * .52, 0, .99, 0, '#1a2334'));
    parts.push(box(.025, .18, l * .58, -w * .502, .82, 0, '#0c1422'));
    parts.push(box(.025, .18, l * .58, w * .502, .82, 0, '#0c1422'));
    parts.push(box(w * .34, .07, .02, 0, .88, -l * .505, '#e8eef8'));
  }
  const bodyGeo = mergeGeometries(parts, false);
  // lights
  const lights = [];
  for (const sx of [-1, 1]) {
    lights.push(box(.36, .14, .06, sx * w * .31, .70, l * .512, '#fff4d2'));
    lights.push(box(.30, .12, .06, sx * w * .33, .64, -l * .512, '#ff243f'));
  }
  const lightGeo = mergeGeometries(lights, false);
  return { bodyGeo, lightGeo, l, w, h };
}
function createVehicle(type, color, opts = {}) {
  const t = CAR_TYPES[type] || CAR_TYPES.sedan;
  const gdata = buildCarGeometry(type, color || pick(t.colors));
  const group = new THREE.Group();
  const bodyMesh = new THREE.Mesh(gdata.bodyGeo, carBodyMat);
  const lightMesh = new THREE.Mesh(gdata.lightGeo, carLightMat);
  group.add(bodyMesh, lightMesh);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(t.w + 1.8, t.l + 1.8), new THREE.MeshBasicMaterial({ map: SHADOW, transparent: true, opacity: .58, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = .012; group.add(sh);
  let barMat = null;
  if (type === 'police') {
    barMat = new THREE.MeshBasicMaterial({ color: 0xff2038, toneMapped: false });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(t.w * .68, .11, .24), barMat);
    bar.position.set(0, 1.33, 0); group.add(bar);
  }
  scene.add(group);
  const vs = VEHICLE_STATS[type] || VEHICLE_STATS.sedan;
  return {
    group, bodyMesh, lightMesh, shadowMesh: sh, barMat, type, color: color || t.colors[0], l: t.l, w: t.w, h: t.h,
    pos: new THREE.Vector3(), heading: 0, speed: 0, steer: 0, hp: vs.hp, maxHp: vs.hp, stats: vs, smokeT: 0, destroyed: false,
    isTraffic: false, isParked: true, isCop: false, isPlayer: false, node: { i: 0, j: 0 }, dir: 0,
    target: new THREE.Vector3(), stuck: 0, cool: 1, bob: rand(0, TAU)
  };
}
function laneOffset(dir) {
  if (dir === 0) return { x: 0, z: 4.4 };
  if (dir === 1) return { x: -4.4, z: 0 };
  if (dir === 2) return { x: 0, z: -4.4 };
  return { x: 4.4, z: 0 };
}
function setTrafficTarget(car, i, j, dir) {
  car.node.i = i; car.node.j = j; car.dir = dir;
  const ni = clamp(i + (dir === 0 ? 1 : dir === 2 ? -1 : 0), 0, N - 1);
  const nj = clamp(j + (dir === 1 ? 1 : dir === 3 ? -1 : 0), 0, N - 1);
  const o = laneOffset(dir);
  car.toNode = { i: ni, j: nj };
  car.target.set(GRID[ni] + o.x, .02, GRID[nj] + o.z);
}
function validTrafficDirs(i, j) {
  const dirs = [];
  for (let k = 0; k < 4; k++) {
    const ni = clamp(i + (k === 0 ? 1 : k === 2 ? -1 : 0), 0, N - 1);
    const nj = clamp(j + (k === 1 ? 1 : k === 3 ? -1 : 0), 0, N - 1);
    if (ni !== i || nj !== j) dirs.push(k);
  }
  return dirs;
}
function spawnTrafficCar(initI, initJ, initDir) {
  const car = createVehicle(pick(['sedan', 'sedan', 'taxi', 'van', 'sports']), null);
  car.isTraffic = true; car.isParked = false;
  // H25 mobile: nine moving cars can put nine fake-shadow quads into the
  // frame. Hide them on phones so signal-aware queues stay inside 120 calls.
  if (IS_MOBILE) car.shadowMesh.visible = false;
  const i = initI === undefined ? randi(0, N - 1) : clamp(initI | 0, 0, N - 1);
  const j = initJ === undefined ? randi(0, N - 1) : clamp(initJ | 0, 0, N - 1);
  const allowed = validTrafficDirs(i, j);
  let dir = initDir === undefined ? pick(allowed.length ? allowed : [0]) : ((initDir | 0) % 4 + 4) % 4;
  if (allowed.length && !allowed.includes(dir)) dir = pick(allowed);
  const o = laneOffset(dir);
  car.pos.set(GRID[i] + o.x, .02, GRID[j] + o.z);
  car.heading = Math.atan2((dir === 0 ? 1 : dir === 2 ? -1 : 0), (dir === 1 ? 1 : dir === 3 ? -1 : 0));
  setTrafficTarget(car, i, j, dir);
  car.speed = rand(6, 11); car.baseSpeed = rand(8, 14);
  traffic.push(car);
  return car;
}
function spawnParkedCar(x, z, heading, type, color) {
  const car = createVehicle(type || pick(['sedan', 'sedan', 'sports', 'van']), color || null);
  car.isParked = true; car.isTraffic = false;
  car.pos.set(x, groundAt(x, z) + .02, z); car.heading = heading; car.speed = 0;
  parked.push(car); syncVehicle(car); return car;
}
function spawnCopCar() {
  const p = randomRoadPoint(100, 190);
  const car = createVehicle('police', '#e9eef8');
  car.isCop = true; car.isParked = false; car.hp = car.maxHp = 150;
  car.pos.set(p.x, .02, p.z); car.heading = Math.atan2(player.pos.x - p.x, player.pos.z - p.z);
  car.speed = 0; car.cool = 1.2; cops.push(car); syncVehicle(car); return car;
}
function syncVehicle(car) {
  car.group.position.copy(car.pos);
  car.group.rotation.y = car.heading;
}

/* ---------------- player ---------------- */
const player = {
  pos: new THREE.Vector3(0, .28, 24), vel: new THREE.Vector3(), heading: 0,
  hp: 100, armor: 0, cash: 420, dead: false, inCar: null, jumpV: 0, grounded: true, walkT: 0,
  shootCool: 0, group: null, legs: [], aimDir: new THREE.Vector3(0, 0, -1), hurtFlash: 0
};
function buildPlayerModel() {
  const g = new THREE.Group();
  const jacket = new THREE.MeshStandardMaterial({ color: 0x24354e, roughness: .8, metalness: .05, emissive: 0x07121e, emissiveIntensity: .08 });
  const jacketDark = new THREE.MeshStandardMaterial({ color: 0x070b12, roughness: .95, metalness: 0 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: .88 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd6a27c, roughness: .82 });
  const boot = new THREE.MeshStandardMaterial({ color: 0x05080d, roughness: .75 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x27434d, roughness: .72, metalness: .12, emissive: 0x000000, emissiveIntensity: 0 });
  const hot = new THREE.MeshStandardMaterial({ color: 0xc23a70, roughness: .6, metalness: .1 });
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(.36, .2, .26), pants);
  pelvis.position.y = .86; g.add(pelvis);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.46, .5, .28), jacket);
  torso.position.y = 1.16; g.add(torso);
  const vest = new THREE.Mesh(new THREE.BoxGeometry(.40, .38, .30), jacketDark);
  vest.position.set(0, 1.14, .01); g.add(vest);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(.38, .055, .27), jacketDark);
  belt.position.y = .9; g.add(belt);
  // backpack + straps
  const pack = new THREE.Mesh(new THREE.BoxGeometry(.36, .42, .18), jacketDark);
  pack.position.set(0, 1.12, -.26); g.add(pack);
  const packLine = new THREE.Mesh(new THREE.BoxGeometry(.26, .045, .02), jacketDark);
  packLine.position.set(0, 1.18, -.36); g.add(packLine);
  const packLine2 = new THREE.Mesh(new THREE.BoxGeometry(.26, .045, .02), jacketDark);
  packLine2.position.set(0, 1.08, -.36); g.add(packLine2);
  // neck / head / visor
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, .12, 7), skin);
  neck.position.y = 1.45; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.195, 14, 10), skin);
  head.position.y = 1.62; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.202, 12, 9, 0, TAU, 0, Math.PI * .52), new THREE.MeshStandardMaterial({ color: 0x070a10, roughness: .9 }));
  hair.position.y = 1.64; g.add(hair);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(.035, .028, .018), new THREE.MeshBasicMaterial({ color: 0x23160f }));
    eye.position.set(sx * .065, 1.655, .183); g.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(.075, .014, .012), new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: .9 }));
    brow.position.set(sx * .065, 1.695, .18); g.add(brow);
  }
  // shoulders
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(.16, .16, .25), jacket);
    shoulder.position.set(sx * .29, 1.32, 0); g.add(shoulder);
  }
  // arms (pivot at shoulder)
  player.arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sx * .32, 1.31, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(.135, .34, .16), jacket);
    upper.position.y = -.17; arm.add(upper);
    const fore = new THREE.Mesh(new THREE.BoxGeometry(.11, .32, .14), jacketDark);
    fore.position.y = -.49; arm.add(fore);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(.095, .11, .12), skin);
    hand.position.y = -.68; arm.add(hand);
    g.add(arm); player.arms.push(arm);
  }
  // legs (pivot at hip)
  player.legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(sx * .13, .82, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(.17, .4, .20), pants);
    thigh.position.y = -.2; leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(.14, .36, .17), pants);
    shin.position.y = -.56; leg.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(.17, .12, .30), boot);
    shoe.position.set(0, -.76, .045); leg.add(shoe);
    g.add(leg); player.legs.push(leg);
  }
  // holster
  const holster = new THREE.Mesh(new THREE.BoxGeometry(.11, .22, .16), jacketDark);
  holster.position.set(.25, .73, -.02); g.add(holster);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), new THREE.MeshBasicMaterial({ map: SHADOW, transparent: true, opacity: .5, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = .012; g.add(contact);
  g.position.copy(player.pos); scene.add(g); player.group = g;
}
function buildPedestrian(kind = 'civilian') {
  const g = new THREE.Group();
  const armed = kind === 'armed', brawler = kind === 'brawler', vendor = kind === 'vendor';
  const jacket = vendor ? '#d8d0b8' : armed ? pick(['#3a2024', '#2f2b22', '#252a35']) : brawler ? pick(['#5b2a2a', '#3d3a2a']) : pick(['#d9c7a7', '#9fb3c8', '#c88f8f', '#8fc8a0', '#c8b48f', '#a79fc8', '#e0ddd4']);
  const parts = [];
  parts.push(box(.44, .7, .3, 0, 1.02, 0, jacket));
  parts.push(box(.46, .09, .31, 0, .70, 0, '#111722'));
  parts.push(box(.17, .55, .19, -.13, .36, 0, '#141824'));
  parts.push(box(.17, .55, .19, .13, .36, 0, '#141824'));
  parts.push(box(.19, .08, .20, -.13, .09, .02, '#080b10'));
  parts.push(box(.19, .08, .20, .13, .09, .02, '#080b10'));
  parts.push(box(.11, .42, .13, -.34, 1.0, 0, jacket));
  parts.push(box(.11, .42, .13, .34, 1.0, 0, jacket));
  parts.push(box(.12, .10, .14, -.34, .78, 0, '#1a2230'));
  parts.push(box(.12, .10, .14, .34, .78, 0, '#1a2230'));
  if (vendor) parts.push(box(.42, .62, .03, 0, 1.02, .165, '#6d4a2e'));
  if (brawler) parts.push(box(.50, .13, .30, 0, 1.29, 0, '#1b2028'));
  if (armed) {
    // red bandana + a visible machine pistol on the right hip
    parts.push(box(.30, .08, .025, 0, 1.50, .176, '#c9353f'));
    parts.push(box(.07, .11, .34, .36, .80, .10, '#080b10'));
    parts.push(box(.05, .07, .15, .36, .73, .24, '#252c38'));
  }
  if (Math.random() < .55) parts.push(box(.34, .38, .15, 0, 1.10, -.22, '#2a3342'));
  if (!IS_MOBILE && Math.random() < .45) parts.push(box(.46, .07, .02, 0, 1.09, -.16, '#0d121b'));
  const skin = new THREE.Color('#d8aa84');
  // H22 mobile LOD: keep the 20 walkers, but drop each head from 9x7
  // to 6x4 segments and skip the two tiny eye boxes. At 390 px the face
  // is sub-pixel; this buys ~900 triangles for the new shop awnings.
  const head = new THREE.SphereGeometry(.185, IS_MOBILE ? 6 : 9, IS_MOBILE ? 4 : 7); head.translate(0, 1.55, 0);
  const n = head.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = skin.r; col[i * 3 + 1] = skin.g; col[i * 3 + 2] = skin.b; }
  head.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(head);
  parts.push(box(.30, .10, .28, 0, 1.72, 0, '#0d1016'));
  if (!IS_MOBILE) {
    parts.push(box(.04, .035, .018, -.062, 1.565, .175, '#24170f'));
    parts.push(box(.04, .035, .018, .062, 1.565, .175, '#24170f'));
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts, false), carBodyMat);
  mesh.castShadow = !IS_MOBILE; mesh.receiveShadow = !IS_MOBILE;
  g.add(mesh);
  // Mobile skips 1 shadow draw call per pedestrian. With 30+ walkers this is
  // the difference between 117 and 131 calls when the camera looks down a
  // crowded sidewalk; the low-poly silhouette still reads at 390 px.
  if (!IS_MOBILE) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ map: SHADOW, transparent: true, opacity: .45, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = .012; g.add(sh);
  }
  scene.add(g);
  return g;
}

/* ---------------- world state ---------------- */
const traffic = [], parked = [], cops = [], peds = [], pickups = [], effects = [], tracers = [];
let wanted = 0, heat = 0, copTimer = 2, heatGrace = 0;
const ESCAPE_RANGE = 90, ESCAPE_TIME = 8, ESCAPE_GRACE = 3, COP_CAP = 6;
let playerCar = null;
let mission = null, missionCooldown = 0, missionsDone = 0, missionStreak = 0;
const hitReactStats = { stuns: 0, dodgeDist: 0 };
let enemyHpTarget = null, enemyHpTimer = 0;
const MISSION_FAIL_FEE = 120, CHAIN_STEP = .1, CHAIN_CAP = .5;
let gameStarted = false, paused = false, manualMode = false;
const MISSION_PO = new THREE.Vector3(0, .28, 60);
const GARAGE = { x: -11.6, z: 23.4, spawnX: -6.2, spawnZ: 23.4, r: 5.2 };
let garageOpen = false, garageLoaner = null;
let mapOpen = false, mapTimer = 0, settingsOpen = false;
const AUDIO_KEY = 'neonHarborAudioV1';
const audioSettings = { volume: 78, muted: false, engine: 100, sfx: 100 };
let hornT = 0, hornCount = 0;
let beacon = null, beaconRing = null, beaconBeam = null;
let headlightOn = false;
let headlightPool = null;

/* pickups */
const PICKUP_TYPES = ['cash', 'health', 'armor'];
const pickupColors = { cash: 0x43f5a0, health: 0xff4d6d, armor: 0x4da6ff };
let pickupMesh = null, pickupGlow = null, pickupData = [];

/* mission car reference */
let missionCar = null, taxiPed = null;

/* input */
const keys = {};
const mobile = { x: 0, y: 0, active: false, gas: false, brake: false, shooting: false, lookId: null, lastX: 0, lastY: 0 };
let camYaw = 0, camPitch = 0.30, camDist = 6.2, lookTimer = 0, pointerLocked = false, dragging = false;
let shotCount = 0;
let audio = null;

/* ---------------- collision ---------------- */
function resolveCircle(pos, r) {
  let hit = false;
  for (let i = 0; i < solids.length; i++) {
    const b = solids[i];
    if (pos.x + r < b.x0 || pos.x - r > b.x1 || pos.z + r < b.z0 || pos.z - r > b.z1) continue;
    const nx = clamp(pos.x, b.x0, b.x1), nz = clamp(pos.z, b.z0, b.z1);
    let dx = pos.x - nx, dz = pos.z - nz, d = Math.hypot(dx, dz);
    if (d < r) {
      if (d < 1e-5) { dx = pos.x - (b.x0 + b.x1) / 2; dz = pos.z - (b.z0 + b.z1) / 2; d = Math.hypot(dx, dz) || 1; }
      pos.x += dx / d * (r - d); pos.z += dz / d * (r - d); hit = true;
    }
  }
  pos.x = clamp(pos.x, -295, 295); pos.z = clamp(pos.z, -295, 295);
  return hit;
}
function resolveCar(pos, car) {
  let hit = false;
  const r = 1.35;
  for (const off of [-car.l * .28, car.l * .28]) {
    const px = pos.x + Math.sin(car.heading) * off, pz = pos.z + Math.cos(car.heading) * off;
    const tmp = new THREE.Vector3(px, 0, pz);
    if (resolveCircle(tmp, r)) {
      pos.x += tmp.x - px; pos.z += tmp.z - pz; hit = true;
    }
  }
  return hit;
}

/* ---------------- traffic ai ---------------- */
function updateTraffic(dt) {
  for (const car of traffic) {
    if (!car.isTraffic || car === playerCar) continue;
    if (car.yieldT > 0) car.yieldT = Math.max(0, car.yieldT - dt);
    const dx = car.target.x - car.pos.x, dz = car.target.z - car.pos.z;
    const d = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz);
    car.heading = angleDamp(car.heading, want, 4.8, dt);
    const da = Math.abs(angleWrap(want - car.heading));
    let sp = car.baseSpeed * (da > .8 ? .48 : da > .35 ? .72 : 1);
    if (car.yieldT > 0) sp = Math.min(sp, 1.4);

    // H25: obey the junction the car is approaching. Stop 11.2m before the
    // centre (outside the crosswalk); amber is treated as red unless the car
    // is already too close to stop safely.
    const tn = car.toNode || car.node;
    const cx = GRID[tn.i], cz = GRID[tn.j];
    const dCenter = Math.hypot(cx - car.pos.x, cz - car.pos.z);
    const sigAxis = (car.dir % 2 === 0) ? 'x' : 'z';
    const sig = signalStateAt(tn.i, tn.j)[sigAxis];
    car.sigHold = false;
    if (dCenter > 9.2 && (sig === 'red' || (sig === 'amber' && dCenter > 14))) {
      sp = Math.min(sp, Math.max(0, (dCenter - 11.2) * 1.15));
      car.sigHold = dCenter < 18;
    }

    // Keep a gap to the car ahead in the same lane. This turns a red light
    // into an actual queue instead of overlapping stopped cars.
    let gap = Infinity;
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    for (const other of traffic) {
      if (other === car || !other.isTraffic || other === playerCar) continue;
      const ox = other.pos.x - car.pos.x, oz = other.pos.z - car.pos.z;
      const ahead = ox * fx + oz * fz;
      if (ahead <= 0 || ahead > 20) continue;
      if (Math.abs(ox * fz - oz * fx) < 3.1) gap = Math.min(gap, ahead);
    }
    if (gap < 20) sp = Math.min(sp, Math.max(0, (gap - 7) * 1.15));
    car.queueHold = gap < 10;

    const toPlayer = player.pos;
    const pdx = toPlayer.x - car.pos.x, pdz = toPlayer.z - car.pos.z;
    const pd = Math.hypot(pdx, pdz);
    if (pd < 12) {
      const ang = Math.atan2(pdx, pdz);
      if (Math.abs(angleWrap(ang - car.heading)) < .7) sp = Math.min(sp, Math.max(0, (pd - 4) * 1.1));
    }
    car.speed = damp(car.speed, sp, 2.4, dt);
    car.pos.x += Math.sin(car.heading) * car.speed * dt;
    car.pos.z += Math.cos(car.heading) * car.speed * dt;
    car.pos.y = groundAt(car.pos.x, car.pos.z) + .02;
    if (d < 3.5) {
      const ti = car.toNode ? car.toNode.i : car.node.i;
      const tj = car.toNode ? car.toNode.j : car.node.j;
      let opts = validTrafficDirs(ti, tj).filter(k => k !== (car.dir + 2) % 4);
      if (!opts.length) opts = validTrafficDirs(ti, tj);
      if (opts.length) {
        car.dir = (opts.includes(car.dir) && Math.random() < .55) ? car.dir : pick(opts);
        setTrafficTarget(car, ti, tj, car.dir);
      }
    }
    if (car.speed < .4 && !car.sigHold && !car.queueHold) car.stuck += dt; else car.stuck = 0;
    if (car.stuck > 6) {
      const i = randi(0, N - 1), j = randi(0, N - 1), allowed = validTrafficDirs(i, j);
      if (allowed.length) {
        const dir = pick(allowed), o = laneOffset(dir);
        car.pos.set(GRID[i] + o.x, .02, GRID[j] + o.z); setTrafficTarget(car, i, j, dir); car.speed = 0; car.stuck = 0;
      }
    }
    syncVehicle(car);
  }
}

/* ---------------- police ---------------- */
// 警车不做直线穿楼：远距离先沿路网到下一个路口，近距离再直扑玩家。
function copWaypoint(c, tx, tz) {
  const dx = tx - c.pos.x, dz = tz - c.pos.z;
  if (Math.hypot(dx, dz) < 34) return { x: tx, z: tz };
  const ci = clamp(Math.round((c.pos.x - GRID[0]) / SP), 0, N - 1);
  const cj = clamp(Math.round((c.pos.z - GRID[0]) / SP), 0, N - 1);
  const gx = GRID[ci], gz = GRID[cj];
  const onX = Math.abs(c.pos.x - gx) < 11;
  const onZ = Math.abs(c.pos.z - gz) < 11;
  let ni = ci, nj = cj;
  if (onX && !onZ) {
    nj = clamp(cj + Math.sign(tz - gz), 0, N - 1);
  } else if (onZ && !onX) {
    ni = clamp(ci + Math.sign(tx - gx), 0, N - 1);
  } else if (onX && onZ) {
    if (Math.abs(tx - gx) >= Math.abs(tz - gz)) ni = clamp(ci + Math.sign(tx - gx), 0, N - 1);
    else nj = clamp(cj + Math.sign(tz - gz), 0, N - 1);
  }
  return { x: GRID[ni], z: GRID[nj] };
}
function updatePolice(dt) {
  if (wanted > 0) {
    // 先给增援一个到场窗口，避免警车还没到场就“秒脱警”。
    heatGrace = Math.max(0, heatGrace - dt);
    let near = 1e9;
    for (const c of cops) near = Math.min(near, dist2(c.pos.x, c.pos.z, player.pos.x, player.pos.z));
    if (heatGrace <= 0) {
      if (near > ESCAPE_RANGE) heat = Math.min(ESCAPE_TIME, heat + dt);
      else heat = Math.max(0, heat - dt * 1.6);
      if (heat >= ESCAPE_TIME) {
        wanted = Math.max(0, wanted - 1); heat = 0; heatGrace = 1.2;
        if (wanted === 0) { toast('你甩掉了警察'); } else toast('通缉降到 ' + '★'.repeat(wanted));
      }
    } else heat = 0;
  } else if (cops.length) {
    for (const c of cops) removeCar(c);
    cops.length = 0;
  }
  copTimer -= dt;
  if (wanted > 0 && cops.length < Math.min(COP_CAP, wanted + 1) && copTimer <= 0) {
    spawnCopCar(); copTimer = Math.max(1.5, 3.6 - wanted * .35);
  }
  for (let i = cops.length - 1; i >= 0; i--) {
    const c = cops[i];
    if (c.isPlayer) continue;
    const tx = player.pos.x, tz = player.pos.z;
    const dx = tx - c.pos.x, dz = tz - c.pos.z, d = Math.hypot(dx, dz);
    const wp = copWaypoint(c, tx, tz);
    const want = Math.atan2(wp.x - c.pos.x, wp.z - c.pos.z);
    c.heading = angleDamp(c.heading, want, 2.6 + Math.min(3.4, d / 22), dt);
    const da = Math.abs(angleWrap(want - c.heading));
    let targetSpeed = d > 28 ? 23 : d > 10 ? 13 : 0;
    if (da > 1.1 && d < 18) targetSpeed = 2;
    c.speed = damp(c.speed, targetSpeed, 1.7, dt);
    const px = c.pos.x, pz = c.pos.z;
    c.pos.x += Math.sin(c.heading) * c.speed * dt;
    c.pos.z += Math.cos(c.heading) * c.speed * dt;
    c.pos.y = .02;
    if (resolveCar(c.pos, c)) { c.speed *= -.25; if (Math.abs(c.speed) > 4) { damageCar(c, 8); } }
    if (d < 4.4 && !player.dead) {
      c.cool -= dt;
      if (c.cool <= 0) { c.cool = .75; hurtPlayer(player.inCar ? 8 : 11); }
    }
    if (!player.inCar && d < 26) {
      c.cool -= dt;
      if (c.cool <= 0) {
        c.cool = 1.35;
        const ox = c.pos.x, oy = 1.15, oz = c.pos.z;
        const ex = player.pos.x, ey = 1.1, ez = player.pos.z;
        const dx2 = ex - ox, dy2 = ey - oy, dz2 = ez - oz, dd = Math.hypot(dx2, dy2, dz2) || 1;
        addTracer(new THREE.Vector3(ox, oy, oz), new THREE.Vector3(ex, ey, ez), 0xff5a6e);
        muzzleFlash(new THREE.Vector3(ox + dx2 / dd * 1.2, oy, oz + dz2 / dd * 1.2), 0xff5a6e);
        if (Math.random() < .62) hurtPlayer(6 + wanted * 1.2);
        sfx('gun');
      }
    }
    if (c.speed < .5) c.stuck += dt; else c.stuck = 0;
    if (c.stuck > 5) {
      const p = randomRoadPoint(50, 85);
      c.pos.set(p.x, .02, p.z); c.speed = 0; c.stuck = 0;
    } else if (d > 300) {
      removeCar(c); removeFrom(cops, c); continue;
    }
    if (c.barMat) {
      const ph = Math.floor(performance.now() / 140) % 2;
      c.barMat.color.setHex(ph ? 0xff2038 : 0x2f6bff);
    }
    syncVehicle(c);
  }
}
function damageCar(c, n) {
  if (!c || c.destroyed) return;
  c.hp -= n;
  if (c.hp > 0) return;
  destroyVehicle(c);
}
function destroyVehicle(c) {
  if (!c || c.destroyed) return;
  c.destroyed = true;
  const x = c.pos.x, z = c.pos.z;
  c.hp = 0;
  if (player.inCar === c) {
    exitCar(true);
    hurtPlayer(62);
    toast('车辆损毁 · 你被甩出车外');
  }
  explode(x, z);
  if (c.isCop) crime(1);
  removeCar(c);
  removeFrom(cops, c); removeFrom(traffic, c); removeFrom(parked, c);
}
function removeFrom(arr, item) { const i = arr.indexOf(item); if (i >= 0) arr.splice(i, 1); }
function removeCar(c) { if (c.group.parent) c.group.parent.remove(c.group); }

/* ---------------- peds ---------------- */
function randomPedKind() {
  const r = Math.random();
  if (r < .13) return 'armed';
  if (r < .26) return 'brawler';
  return 'civilian';
}
function pedTuning(kind) {
  if (kind === 'armed') return { hp: 110, speed: 1.5 };
  if (kind === 'brawler') return { hp: 90, speed: 1.65 };
  return { hp: 60, speed: 1.45 };
}
function makePed(x, z, kind = randomPedKind()) {
  const tune = pedTuning(kind);
  const g = buildPedestrian(kind);
  const ped = {
    group: g, kind, hp: tune.hp, maxHp: tune.hp,
    pos: new THREE.Vector3(x, groundAt(x, z), z), heading: rand(0, TAU), speed: tune.speed,
    flee: 0, aggro: 0, cool: rand(.8, 1.8), hitT: 0, burst: 0,
    stun: 0, dodgeDir: Math.random() < .5 ? -1 : 1,
    down: false, t: rand(0, 10), baseY: groundAt(x, z), color: 0
  };
  g.position.copy(ped.pos); g.rotation.y = ped.heading; peds.push(ped);
  return ped;
}
function spawnPed() {
  const b = pick(blockCenters);
  let x, z, tries = 0;
  do {
    x = b.x + rand(-BLOCK * .44, BLOCK * .44); z = b.z + rand(-BLOCK * .44, BLOCK * .44); tries++;
  } while (insideBuilding(x, z, .7) && tries < 40);
  return makePed(x, z);
}
function spawnPedAt(x, z, kind = null) {
  if (insideBuilding(x, z, .5)) z += 4;
  return makePed(x, z, kind || randomPedKind());
}
function insideBuilding(x, z, pad = 0) {
  for (const b of solids) if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad) return true;
  return false;
}
function provokePeds(x, z, radius = 30) {
  for (const p of peds) {
    if (p.down) continue;
    const d = dist2(p.pos.x, p.pos.z, x, z);
    if (d > radius) continue;
    if (p.kind === 'armed') p.aggro = Math.max(p.aggro, 15);
    else if (p.kind === 'brawler' && d < radius * .68) p.aggro = Math.max(p.aggro, 12);
    else p.flee = Math.max(p.flee, 6.5);
  }
}
function pedShoot(p, d) {
  const inCar = !!player.inCar;
  const tx = inCar ? player.inCar.pos.x : player.pos.x;
  const tz = inCar ? player.inCar.pos.z : player.pos.z;
  const ty = (inCar ? player.inCar.pos.y + .82 : player.pos.y + 1.12);
  const ox = p.pos.x + Math.sin(p.heading) * .42, oz = p.pos.z + Math.cos(p.heading) * .42;
  const oy = p.pos.y + 1.16;
  const dx = tx - ox, dy = ty - oy, dz = tz - oz, len = Math.hypot(dx, dy, dz) || 1;
  const aim = new THREE.Vector3(dx / len, dy / len, dz / len);
  const hit = Math.random() < clamp(.78 - d * .012, .38, .80);
  const end = hit ? new THREE.Vector3(tx, ty, tz) : new THREE.Vector3(tx, ty, tz).add(new THREE.Vector3(rand(-2.2, 2.2), rand(.2, 2.4), rand(-2.2, 2.2)));
  addTracer(new THREE.Vector3(ox, oy, oz), end, 0xff5a6e);
  muzzleFlash(new THREE.Vector3(ox, oy, oz), 0xff6a7a);
  sfx('gun');
  if (hit) {
    if (inCar) damageCar(player.inCar, 6 + Math.random() * 5);
    else hurtPlayer(4.5 + Math.random() * 4.5);
  }
  p.burst = .12;
}
function damagePed(p, amount, point = null) {
  if (!p || p.down) return false;
  p.hp -= amount; p.hitT = .22;
  if (p.kind === 'armed' || p.kind === 'brawler') {
    p.aggro = Math.max(p.aggro, 14);
    if (p.hp > 0) {
      p.stun = Math.max(p.stun, rand(.25, .45));
      p.dodgeDir = Math.random() < .5 ? -1 : 1;
      p.cool = Math.max(p.cool, .38);
      hitReactStats.stuns++;
      enemyHpTarget = p; enemyHpTimer = 3;
    }
  } else p.flee = Math.max(p.flee, 8);
  if (point) burst(point.x, point.z, 0xffb0a0, 6);
  if (p.hp > 0) return false;
  p.down = true; p.hp = 0;
  if (enemyHpTarget === p) { enemyHpTarget = null; enemyHpTimer = 0; }
  p.group.rotation.z = 0;
  burst(p.pos.x, p.pos.z, 0xffc9a0, 12);
  if (p.kind === 'armed') toast('击倒武装路人');
  else if (p.kind === 'brawler') toast('击倒街头拳手');
  else toast('路人倒下');
  return true;
}
function updatePeds(dt) {
  for (const p of peds) {
    if (p.down) { p.group.rotation.z = damp(p.group.rotation.z, Math.PI / 2, 6, dt); continue; }
    if (p.hitT > 0) p.hitT = Math.max(0, p.hitT - dt);
    if (p.burst > 0) p.burst = Math.max(0, p.burst - dt);
    p.cool = Math.max(0, p.cool - dt);
    const pd = dist2(p.pos.x, p.pos.z, player.pos.x, player.pos.z);
    // A non-lethal hit interrupts the attack and shifts the ped sideways.
    if (p.stun > 0) {
      p.stun = Math.max(0, p.stun - dt);
      p.heading = Math.atan2(player.pos.x - p.pos.x, player.pos.z - p.pos.z);
      if (!player.dead) {
        const step = 3.2 * p.dodgeDir * dt;
        const tx = p.pos.x + Math.cos(p.heading) * step;
        const tz = p.pos.z - Math.sin(p.heading) * step;
        if (!insideBuilding(tx, tz, .3)) {
          hitReactStats.dodgeDist += Math.hypot(tx - p.pos.x, tz - p.pos.z);
          p.pos.x = tx; p.pos.z = tz;
        } else p.dodgeDir *= -1;
      }
      p.pos.x = clamp(p.pos.x, -285, 285); p.pos.z = clamp(p.pos.z, -285, 285);
      p.pos.y = groundAt(p.pos.x, p.pos.z);
      p.group.position.set(p.pos.x, p.pos.y + (p.hitT > 0 ? Math.sin(p.hitT * 80) * .04 : 0), p.pos.z);
      p.group.rotation.y = p.heading;
      p.group.rotation.z = p.hitT > 0 ? Math.sin(p.hitT * 55) * .11 : 0;
      continue;
    }
    // Armed pedestrians hold ground and shoot; brawlers close in and punch.
    if (p.aggro > 0 && (p.kind === 'armed' || p.kind === 'brawler') && !player.dead) {
      p.aggro = Math.max(0, p.aggro - dt);
      if (pd > 32) p.aggro = 0;
      else {
        p.flee = 0;
        p.heading = Math.atan2(player.pos.x - p.pos.x, player.pos.z - p.pos.z);
        if (p.kind === 'armed' && pd > 10) {
          const tx = p.pos.x + Math.sin(p.heading) * 2.6 * dt, tz = p.pos.z + Math.cos(p.heading) * 2.6 * dt;
          if (!insideBuilding(tx, tz, .3)) { p.pos.x = tx; p.pos.z = tz; }
        } else if (p.kind === 'brawler' && pd > 1.5) {
          const tx = p.pos.x + Math.sin(p.heading) * 4.2 * dt, tz = p.pos.z + Math.cos(p.heading) * 4.2 * dt;
          if (!insideBuilding(tx, tz, .3)) { p.pos.x = tx; p.pos.z = tz; }
        }
        if (p.kind === 'armed' && p.cool <= 0 && pd < 27 && lineOfSight({ x: p.pos.x, y: p.pos.y + 1.16, z: p.pos.z }, { x: player.pos.x, y: player.pos.y + 1.1, z: player.pos.z })) {
          p.cool = rand(1.0, 1.7);
          pedShoot(p, pd);
        } else if (p.kind === 'brawler' && p.cool <= 0 && pd < 1.9) {
          p.cool = rand(.9, 1.35);
          hurtPlayer(4 + Math.random() * 3.5); camShake(2.4); sfx('crash');
          burst(player.pos.x, player.pos.z, 0xffc9a0, 5);
        }
        p.pos.x = clamp(p.pos.x, -285, 285); p.pos.z = clamp(p.pos.z, -285, 285);
        p.pos.y = groundAt(p.pos.x, p.pos.z);
        p.group.position.set(p.pos.x, p.pos.y + (p.hitT > 0 ? Math.sin(p.hitT * 80) * .035 : 0), p.pos.z);
        p.group.rotation.y = p.heading;
        p.group.rotation.z = p.hitT > 0 ? Math.sin(p.hitT * 55) * .06 : 0;
        continue;
      }
    }
    if (pd < 8 || (playerCar && dist2(p.pos.x, p.pos.z, playerCar.pos.x, playerCar.pos.z) < 7)) p.flee = Math.max(p.flee, 2.2);
    if (p.flee > 0) {
      p.flee -= dt;
      p.heading = Math.atan2(p.pos.x - player.pos.x, p.pos.z - player.pos.z) + rand(-.25, .25);
      p.speed = 4.1;
    } else {
      p.speed = pedTuning(p.kind).speed;
      p.t -= dt;
      if (p.t <= 0) { p.t = rand(2, 6); p.heading += rand(-1.4, 1.4); }
    }
    const nx = p.pos.x + Math.sin(p.heading) * p.speed * dt;
    const nz = p.pos.z + Math.cos(p.heading) * p.speed * dt;
    if (insideBuilding(nx, nz, .3)) { p.heading += Math.PI / 2; }
    else { p.pos.x = nx; p.pos.z = nz; }
    p.pos.x = clamp(p.pos.x, -285, 285); p.pos.z = clamp(p.pos.z, -285, 285);
    p.pos.y = groundAt(p.pos.x, p.pos.z);
    p.group.position.set(p.pos.x, p.pos.y + Math.abs(Math.sin(performance.now() * .008 + p.t)) * .035, p.pos.z);
    p.group.rotation.y = p.heading;
    if (playerCar && Math.abs(playerCar.speed) > 4 && dist2(playerCar.pos.x, playerCar.pos.z, p.pos.x, p.pos.z) < 2.3) {
      damagePed(p, 200); crime(1); p.flee = 8;
    }
  }
}

/* ---------------- pickups ---------------- */
// 任务点不能落进建筑或海堤，否则车会被碰撞推离标记导致无法结算。
function safeRoadPoint(minD = 0, maxD = 999) {
  for (let tries = 0; tries < 90; tries++) {
    const p = randomRoadPoint(minD, maxD);
    if (Math.abs(p.x) > 232 || Math.abs(p.z) > 232) continue;
    if (insideBuilding(p.x, p.z, 2.4)) continue;
    return p;
  }
  // Deterministic far-edge road fallback: never drop a job marker on the
  // spawn block when the random sampler cannot find a clear point.
  return { x: GRID[0] + 4.4, z: GRID[0] + 4.4 };
}
function randomRoadPoint(minD = 0, maxD = 999) {
  for (let tries = 0; tries < 60; tries++) {
    const vertical = Math.random() < .5;
    const line = GRID[randi(0, N - 1)];
    const along = rand(-255, 255);
    const x = vertical ? line + rand(-5, 5) : along;
    const z = vertical ? along : line + rand(-5, 5);
    if (dist2(x, z, player.pos.x, player.pos.z) >= minD && dist2(x, z, player.pos.x, player.pos.z) <= maxD) return { x, z };
  }
  return { x: GRID[2], z: GRID[2] };
}
function initPickups() {
  pickupData = [];
  for (let i = 0; i < 24; i++) {
    const type = i < 16 ? 'cash' : i < 20 ? 'health' : 'armor';
    const p = randomRoadPoint(30, 270);
    pickupData.push({ type, x: p.x, z: p.z, active: true, timer: 0, phase: rand(0, TAU) });
  }
  pickupMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.34, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), pickupData.length);
  pickupData.forEach((p, i) => pickupMesh.setColorAt(i, new THREE.Color(pickupColors[p.type])));
  pickupMesh.instanceColor.needsUpdate = true;
  scene.add(pickupMesh);
  const pos = new Float32Array(pickupData.length * 3), col = new Float32Array(pickupData.length * 3);
  pickupData.forEach((p, i) => { const c = new THREE.Color(pickupColors[p.type]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; pos[i * 3 + 1] = -100; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  pickupGlow = new THREE.Points(g, new THREE.PointsMaterial({ map: GLOW, size: 2.0, vertexColors: true, transparent: true, opacity: .44, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(pickupGlow);
  updatePickupInstances(0);
}
function updatePickupInstances(dt) {
  if (!pickupMesh) return;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const posAttr = pickupGlow.geometry.attributes.position;
  pickupData.forEach((pd, i) => {
    if (!pd.active) {
      s.set(0.001, 0.001, 0.001); p.set(0, -100, 0); m.compose(p, q, s); pickupMesh.setMatrixAt(i, m);
      posAttr.setY(i, -100); return;
    }
    pd.phase += dt * 2.2;
    const yy = groundAt(pd.x, pd.z) + 1.1 + Math.sin(pd.phase) * .18;
    p.set(pd.x, yy, pd.z); s.set(1, 1, 1); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), pd.phase * .7);
    m.compose(p, q, s); pickupMesh.setMatrixAt(i, m);
    posAttr.setXYZ(i, pd.x, yy, pd.z);
  });
  pickupMesh.instanceMatrix.needsUpdate = true; posAttr.needsUpdate = true;
  if (pickupMesh.instanceColor) pickupMesh.instanceColor.needsUpdate = true;
}
function updatePickups(dt) {
  if (!pickupMesh) return;
  const px = player.inCar ? player.inCar.pos.x : player.pos.x;
  const pz = player.inCar ? player.inCar.pos.z : player.pos.z;
  for (const pd of pickupData) {
    if (!pd.active) { pd.timer -= dt; if (pd.timer <= 0) { const p = randomRoadPoint(35, 260); pd.x = p.x; pd.z = p.z; pd.active = true; } continue; }
    if (dist2(px, pz, pd.x, pd.z) < (player.inCar ? 2.8 : 1.9)) {
      pd.active = false; pd.timer = 22;
      if (pd.type === 'cash') { player.cash += 120; sfx('cash'); toast('+ $120'); }
      else if (pd.type === 'health') {
        player.hp = Math.min(100, player.hp + 35); sfx('health');
        if (player.inCar) { player.inCar.hp = Math.min(player.inCar.maxHp, player.inCar.hp + 45); toast('生命 +35 · 车辆维修 +45'); }
        else toast('生命 +35');
      }
      else { player.armor = Math.min(100, player.armor + 35); sfx('armor'); toast('护甲 +35'); }
      burst(pd.x, pd.z, pickupColors[pd.type], 8);
    }
  }
  updatePickupInstances(dt);
}

/* ---------------- player / car control ---------------- */
function portalAt() {
  if (player.inCar || player.dead) return null;
  let best = null, bd = 5.2;
  const dm = dist2(player.pos.x, player.pos.z, MARKET.entrance.x, MARKET.entrance.z);
  if (dm < bd && player.pos.x > MARKET.x + MARKET.w / 2 - 1.2) {
    bd = dm;
    best = { kind: 'market', sign: 'NIGHT MARKET', z: MARKET.z, floorY: MARKET.floorY,
      frontX: MARKET.x + MARKET.w / 2, entrance: MARKET.entrance };
  }
  for (const sh of SHOPS) {
    const d = dist2(player.pos.x, player.pos.z, sh.entrance.x, sh.entrance.z);
    if (d < bd && player.pos.x > sh.x + sh.w / 2 - 1.2) {
      bd = d;
      best = { kind: 'shop', id: sh.id, sign: sh.sign, z: sh.z, floorY: sh.floorY,
        frontX: sh.x + sh.w / 2, entrance: sh.entrance };
    }
  }
  return best;
}
function nearMarketEntrance() {
  const p = portalAt();
  return !!p && p.kind === 'market';
}
function nearShopEntrance(id = null) {
  const p = portalAt();
  return p && p.kind === 'shop' && (!id || p.id === id) ? p : null;
}
function nearestVendor() {
  if (player.inCar || player.dead) return null;
  let best = null, bd = 4.2;
  for (const list of [marketVendors, shopVendors]) for (const v of list) {
    const d = dist2(player.pos.x, player.pos.z, v.x, v.z);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}
function enterPortal(p = portalAt()) {
  if (!p) return false;
  player.pos.set(p.frontX - 3.2, p.floorY, p.z);
  player.heading = -Math.PI / 2;
  player.group.position.copy(player.pos); player.group.rotation.y = player.heading;
  camTarget.copy(player.pos).add(new THREE.Vector3(0, 1.4, 0));
  toast(p.kind === 'market' ? '进入夜市 · 走到摊位前按 E 购买' : '进入 ' + p.sign + ' · 走到柜台前按 E 购买');
  return true;
}
function enterMarket() {
  const p = portalAt();
  return !!p && p.kind === 'market' && enterPortal(p);
}
function enterShop(id) {
  const p = portalAt();
  return !!p && p.kind === 'shop' && (!id || p.id === id) && enterPortal(p);
}
function nearJobBoard() {
  if (player.inCar || player.dead || mission) return null;
  let best = null, bd = 2.5;
  for (const j of SHOP_JOBS) {
    const d = dist2(player.pos.x, player.pos.z, j.board.x, j.board.z);
    if (d < bd) { bd = d; best = j; }
  }
  return best;
}
function startShopJob(j = nearJobBoard()) {
  if (!j || mission || player.dead || missionCooldown > 0) return false;
  clearTaxiPed();
  if (j.id === 'mart') {
    const pts = j.points.map(p => ({ x: p.x, z: p.z }));
    mission = {
      type: 'shopStock', job: j.id, name: j.name, desc: '把 3 箱货补到货架',
      timer: j.limit, limit: j.limit, reward: j.reward, pts, pi: 0,
      marker: new THREE.Vector3(pts[0].x, .3, pts[0].z)
    };
    setBeacon(mission.marker.x, mission.marker.z, 0xffd166);
  } else {
    const dest = safeRoadPoint(45, 95);
    mission = {
      type: 'shopDelivery', job: j.id, name: j.name, desc: '到柜台取餐',
      timer: j.limit, limit: j.limit, reward: j.reward, stage: 0,
      marker: new THREE.Vector3(j.pickup.x, .3, j.pickup.z),
      dest: new THREE.Vector3(dest.x, .3, dest.z)
    };
    setBeacon(mission.marker.x, mission.marker.z, 0xffd166);
  }
  toast('兼职开始 · ' + mission.name + ' · $' + mission.reward);
  $('mission').hidden = false;
  return true;
}
function buyVendor(v = nearestVendor()) {
  if (!v) return false;
  if (player.cash < v.price) { toast('现金不足 · ' + v.name + ' 需要 $' + v.price); return false; }
  player.cash -= v.price;
  if (v.hp) player.hp = Math.min(100, player.hp + v.hp);
  if (v.armor) player.armor = Math.min(100, player.armor + v.armor);
  sfx(v.kind === 'armor' ? 'armor' : 'health');
  burst(v.x, v.z, v.kind === 'armor' ? 0x4da6ff : 0x43f5a0, 10);
  toast((v.venue || '夜市') + ' · ' + v.name + ' ' + v.desc + ' · -$' + v.price);
  return true;
}
function nearGarage() {
  return !player.inCar && !player.dead && dist2(player.pos.x, player.pos.z, GARAGE.x, GARAGE.z) < GARAGE.r;
}
function clearDriveInput() {
  for (const k in keys) keys[k] = false;
  mobile.gas = false; mobile.brake = false; mobile.shooting = false;
}
function openGarage(force = false) {
  if (garageOpen || settingsOpen || player.dead) return false;
  if (!force && !nearGarage()) return false;
  if (player.inCar) {
    if (!force) return false;
    exitCar(true);
  }
  garageOpen = true; $('garage').hidden = false; $('prompt').hidden = true;
  document.body.classList.add('garage-open');
  const tg = $('touchGarage'); if (tg) tg.classList.remove('near');
  clearDriveInput();
  if (document.pointerLockElement) document.exitPointerLock && document.exitPointerLock();
  return true;
}
function closeGarage() {
  if (!garageOpen) return;
  garageOpen = false; $('garage').hidden = true; clearDriveInput();
  document.body.classList.remove('garage-open');
}
function removeGarageLoaner() {
  const c = garageLoaner;
  if (!c || c === player.inCar) return;
  removeFrom(parked, c); removeFrom(traffic, c); removeFrom(cops, c);
  removeCar(c); c.destroyed = true; garageLoaner = null;
}
function chooseGarageCar(type) {
  if (!garageOpen) return false;
  const vs = VEHICLE_STATS[type]; if (!vs) return false;
  closeGarage();
  removeGarageLoaner();
  const car = spawnParkedCar(GARAGE.spawnX, GARAGE.spawnZ, 0, type);
  car.isGarage = true; garageLoaner = car;
  enterCar(car);
  return true;
}
function honk() {
  if (!player.inCar) return false;
  hornCount++; hornT = .55; sfx('horn');
  const car = player.inCar;
  for (const c of traffic) {
    if (dist2(car.pos.x, car.pos.z, c.pos.x, c.pos.z) < 24) c.yieldT = Math.max(c.yieldT || 0, 1.1);
  }
  return true;
}
function nearestCar(maxD = 4.8) {
  let best = null, bd = maxD;
  for (const arr of [parked, traffic, cops]) for (const c of arr) {
    if (c.isPlayer) continue;
    const d = dist2(player.pos.x, player.pos.z, c.pos.x, c.pos.z);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function enterCar(car) {
  if (!car || player.dead) return;
  player.inCar = car; car.isPlayer = true; car.isTraffic = false; car.isParked = true;
  player.group.visible = false;
  playerRim.visible = false;
  if (car.isCop) { crime(2); removeFrom(cops, car); parked.push(car); car.isCop = true; }
  else if (!parked.includes(car)) {
    if (traffic.includes(car)) removeFrom(traffic, car);
    if (!parked.includes(car)) parked.push(car);
    if (wanted === 0 && !car.isGarage) crime(1);
  }
  car.speed = Math.max(car.speed, 0);
  player.pos.copy(car.pos); player.heading = car.heading;
  camYaw = car.heading + Math.PI; lookTimer = 0;
  headlight.intensity = 0; headlightOn = true;
  if (brakeGlow.parent) brakeGlow.parent.remove(brakeGlow);
  car.group.add(brakeGlow); brakeGlow.visible = true;
  brakeGlow.position.set(0, 0, -car.l * .54); brakeGlow.scale.set(car.w / 1.95, 1, 1);
  brakeGlowMat.color.setHex(0xff243f); brakeGlowMat.opacity = .28;
  setEnterLabel(true); document.body.classList.add('driving');
  const vs = car.stats || VEHICLE_STATS.sedan;
  toast(car.isCop ? '抢了一辆警车 · 通缉 +2' : (car.isGarage ? '车库车辆 ' : '抢到 ') + vs.name + ' · 极速 ' + Math.round(vs.maxSpeed * 3.6) + ' km/h');
  sfx('door');
}
function exitCar(force = false) {
  if (!player.inCar) return;
  const car = player.inCar;
  if (!force && Math.abs(car.speed) > 8) { toast('车速太快，先减速'); return; }
  const side = car.heading + Math.PI / 2;
  const ex = car.pos.x + Math.sin(side) * 2.4, ez = car.pos.z + Math.cos(side) * 2.4;
  const tmp = new THREE.Vector3(ex, 0, ez);
  resolveCircle(tmp, .45);
  player.pos.set(tmp.x, 0, tmp.z); player.pos.y = groundAt(tmp.x, tmp.z);
  player.heading = car.heading; player.group.visible = true; player.group.position.copy(player.pos);
  car.isPlayer = false; car.isParked = true; car.speed = 0; car.isTraffic = false;
  if (!parked.includes(car)) parked.push(car);
  player.inCar = null; headlight.intensity = 0; headlightOn = false; if (headlightPool) headlightPool.visible = false;
  if (brakeGlow.parent) brakeGlow.parent.remove(brakeGlow); brakeGlow.visible = false;
  setEnterLabel(false); document.body.classList.remove('driving');
  camYaw = car.heading + Math.PI; lookTimer = 0;
  sfx('door');
}
function setEnterLabel(inCar) {
  document.querySelectorAll('[data-touch="enter"] span').forEach(el => el.textContent = inCar ? '下车' : '上车');
}
function updatePlayerOnFoot(dt) {
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz -= 1;
  if (keys.KeyS || keys.ArrowDown) iz += 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (mobile.active) { ix += mobile.x; iz += mobile.y; }
  const len = Math.hypot(ix, iz);
  if (len > .08) {
    ix /= Math.max(1, len); iz /= Math.max(1, len);
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const dx = fx * (-iz) + rx * ix, dz = fz * (-iz) + rz * ix;
    const dl = Math.hypot(dx, dz) || 1;
    const sprint = keys.ShiftLeft || keys.ShiftRight;
    const sp = sprint ? 7.2 : 4.4;
    player.pos.x += dx / dl * sp * dt;
    player.pos.z += dz / dl * sp * dt;
    player.heading = angleDamp(player.heading, Math.atan2(dx / dl, dz / dl), 12, dt);
    player.walkT += dt * sp * 1.4;
    if (player.grounded && Math.random() < .08) sfx('step');
  }
  resolveCircle(player.pos, .43);
  player.pos.y = groundAt(player.pos.x, player.pos.z);
  // jump
  if ((keys.Space) && player.grounded) { player.jumpV = 5.3; player.grounded = false; }
  if (!player.grounded) {
    player.jumpV -= 16 * dt; player.pos.y += player.jumpV * dt;
    const gy = groundAt(player.pos.x, player.pos.z);
    if (player.pos.y <= gy) { player.pos.y = gy; player.grounded = true; player.jumpV = 0; }
  }
  player.group.position.copy(player.pos);
  player.group.rotation.y = player.heading;
  playerRim.visible = true;
  playerRim.position.set(player.pos.x, player.pos.y + 1.55, player.pos.z);
  const moving = len > .08;
  const sw = moving ? Math.sin(player.walkT) * .62 : 0;
  if (player.legs.length) {
    player.legs[0].rotation.x = damp(player.legs[0].rotation.x, sw, 14, dt);
    player.legs[1].rotation.x = damp(player.legs[1].rotation.x, -sw, 14, dt);
    player.arms[0].rotation.x = damp(player.arms[0].rotation.x, -sw * .75, 12, dt);
    player.arms[1].rotation.x = damp(player.arms[1].rotation.x, sw * .75, 12, dt);
  }
  player.aimDir.set(Math.sin(player.heading), 0, Math.cos(player.heading));
}
function updatePlayerCar(dt) {
  const car = playerCar;
  let throttle = 0, brake = 0, steer = 0;
  if (keys.KeyW || keys.ArrowUp) throttle = 1;
  if (keys.KeyS || keys.ArrowDown) brake = 1;
  if (keys.KeyA || keys.ArrowLeft) steer -= 1;
  if (keys.KeyD || keys.ArrowRight) steer += 1;
  if (mobile.active) { if (mobile.y < -.15) throttle = 1; if (mobile.y > .15) brake = 1; steer += mobile.x; }
  if (mobile.gas) throttle = 1;
  if (mobile.brake) brake = 1;
  steer = clamp(steer, -1, 1);
  const handbrake = keys.ShiftLeft || keys.ShiftRight || keys.Space;
  const vs = car.stats || VEHICLE_STATS.sedan;
  const hurtFactor = car.hp < car.maxHp * .25 ? .8 : 1;
  const maxSpeed = vs.maxSpeed * (car.hp < car.maxHp * .15 ? .82 : 1);
  if (throttle) car.speed += vs.accel * hurtFactor * dt;
  else if (brake) car.speed -= (car.speed > .5 ? vs.brake : 10) * dt;
  else car.speed *= 1 - 1.1 * dt;
  if (handbrake) car.speed *= 1 - 2.4 * dt;
  car.speed = clamp(car.speed, -12, maxSpeed);
  const grip = handbrake ? .55 : vs.grip;
  car.steer = damp(car.steer, steer * .62, 9, dt);
  if (Math.abs(car.speed) > .3) {
    const turn = car.steer * clamp(Math.abs(car.speed) / 9, 0, 1) * vs.handling * grip;
    car.heading -= turn * dt * (car.speed < 0 ? -1 : 1);
  }
  const px = car.pos.x, pz = car.pos.z;
  car.pos.x += Math.sin(car.heading) * car.speed * dt;
  car.pos.z += Math.cos(car.heading) * car.speed * dt;
  const impact = Math.abs(car.speed);
  if (resolveCar(car.pos, car)) {
    if (impact > 7) {
      hurtPlayer((impact - 6) * 1.5);
      car.hp -= Math.min(70, (impact - 6) * 2.4);
      car.speed *= -.18; camShake(8); sfx('crash'); burst(car.pos.x, car.pos.z, 0xffc07a, 7);
      if (car.hp <= 0) { destroyVehicle(car); return; }
    } else car.speed *= .3;
  }
  car.pos.y = damp(car.pos.y, groundAt(car.pos.x, car.pos.z) + .02, 10, dt);
  // traffic collision
  for (const other of traffic) {
    if (other === car || !other.isTraffic) continue;
    const d = dist2(car.pos.x, car.pos.z, other.pos.x, other.pos.z);
    if (d < 3.1 && d > .01) {
      const dx = (car.pos.x - other.pos.x) / d, dz = (car.pos.z - other.pos.z) / d;
      car.pos.x += dx * (3.1 - d) * .6; car.pos.z += dz * (3.1 - d) * .6;
      other.pos.x -= dx * (3.1 - d) * .4; other.pos.z -= dz * (3.1 - d) * .4;
      other.speed *= .5; car.speed *= .72; camShake(4); sfx('crash');
      if (Math.abs(car.speed) > 10) crime(1);
      if (impact > 9) {
        damageCar(other, (impact - 8) * 2.6);
        car.hp -= Math.min(45, (impact - 8) * 1.3);
        if (car.hp <= 0) { destroyVehicle(car); return; }
      }
    }
  }
  // peds
  for (const p of peds) {
    if (p.down) continue;
    if (Math.abs(car.speed) > 4 && dist2(car.pos.x, car.pos.z, p.pos.x, p.pos.z) < 2.1) { damagePed(p, 200); crime(1); }
  }
  if (car.hp < car.maxHp * .35) {
    car.smokeT -= dt;
    if (car.smokeT <= 0) {
      car.smokeT = .18;
      burst(car.pos.x + Math.sin(car.heading) * car.l * .32, car.pos.z + Math.cos(car.heading) * car.l * .32, 0x8aa0b8, 2);
    }
  }
  player.pos.copy(car.pos); player.heading = car.heading;
  syncVehicle(car);
  headlight.intensity = 520;
  headlight.position.set(car.pos.x + Math.sin(car.heading) * 2.1, car.pos.y + 1.1, car.pos.z + Math.cos(car.heading) * 2.1);
  headlight.target.position.set(car.pos.x + Math.sin(car.heading) * 28, 0.4, car.pos.z + Math.cos(car.heading) * 28);
  if (headlightPool) {
    headlightPool.visible = true;
    headlightPool.position.set(car.pos.x + Math.sin(car.heading) * 14, groundAt(car.pos.x + Math.sin(car.heading) * 14, car.pos.z + Math.cos(car.heading) * 14) + .05, car.pos.z + Math.cos(car.heading) * 14);
    headlightPool.rotation.y = car.heading; headlightPool.rotation.x = 0;
  }
  // rear lamps: white reversing, bright red while braking/handbraking, dim red otherwise
  const braking = brake > 0 || handbrake;
  if (brakeGlow.visible) {
    if (car.speed < -.5) { brakeGlowMat.color.setHex(0xfff3cf); brakeGlowMat.opacity = .95; }
    else if (braking) { brakeGlowMat.color.setHex(0xff243f); brakeGlowMat.opacity = .95; }
    else { brakeGlowMat.color.setHex(0xff243f); brakeGlowMat.opacity = .26; }
  }
}

/* ---------------- shooting / effects ---------------- */
function cameraRay() {
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  camera.getWorldPosition(origin);
  camera.getWorldDirection(dir);
  return { origin, dir };
}
function lineOfSight(origin, target) {
  const dx = target.x - origin.x, dy = target.y - origin.y, dz = target.z - origin.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / len, uy = dy / len, uz = dz / len;
  let best = len;
  for (const b of solids) {
    const t = rayBox(origin.x, origin.y, origin.z, ux, uy, uz, b, best);
    if (t >= 0 && t < best) best = t;
  }
  return best >= len - .4;
}
function shoot() {
  if (player.dead || player.shootCool > 0) return;
  player.shootCool = .15; shotCount++;
  let origin, dir;
  if (playerCar) {
    origin = new THREE.Vector3(playerCar.pos.x + Math.sin(playerCar.heading) * 2.3, 1.0, playerCar.pos.z + Math.cos(playerCar.heading) * 2.3);
    dir = new THREE.Vector3(Math.sin(playerCar.heading), 0, Math.cos(playerCar.heading));
    if (hasTouch) {
      const t = autoAimTarget(origin, dir, 45);
      if (t) dir.copy(t).sub(origin).normalize();
    }
  } else {
    const cr = cameraRay();
    origin = new THREE.Vector3(player.pos.x + Math.sin(player.heading) * .28, player.pos.y + 1.18, player.pos.z + Math.cos(player.heading) * .28);
    const aimPoint = cr.origin.clone().addScaledVector(cr.dir, 90);
    dir = aimPoint.sub(origin).normalize();
    if (hasTouch) {
      const t = autoAimTarget(origin, dir, 38);
      if (t) dir.copy(t).sub(origin).normalize();
    }
  }
  // nearest wall
  let wallT = 120;
  for (const b of solids) {
    const t = rayBox(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, b, wallT);
    if (t >= 0 && t < wallT) wallT = t;
  }
  let hitTarget = null, hitT = wallT, hitPoint = origin.clone().addScaledVector(dir, wallT);
  for (const c of cops) {
    if (c.isPlayer) continue;
    const t = raySphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, c.pos.x, c.pos.y + .85, c.pos.z, 2.25);
    if (t > 0 && t < hitT) { hitT = t; hitTarget = { kind: 'cop', obj: c }; hitPoint = origin.clone().addScaledVector(dir, t); }
  }
  for (const p of peds) {
    if (p.down) continue;
    const t = raySphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, p.pos.x, p.pos.y + .95, p.pos.z, .82);
    if (t > 0 && t < hitT) { hitT = t; hitTarget = { kind: 'ped', obj: p }; hitPoint = origin.clone().addScaledVector(dir, t); }
  }
  addTracer(origin, hitPoint, 0xffe9a8);
  muzzleFlash(origin, 0xffe9a8);
  sfx('gun'); camShake(2.2);
  provokePeds(player.pos.x, player.pos.z, 30);
  if (hitTarget) {
    if (hitTarget.kind === 'cop') {
      const c = hitTarget.obj; damageCar(c, 36); burst(hitPoint.x, hitPoint.z, 0xffd166, 8); toast('击中警察');
    } else {
      damagePed(hitTarget.obj, 34, hitPoint);
    }
  } else if (wallT < 118) {
    burst(hitPoint.x, hitPoint.z, 0x9ec9ff, 4);
  }
  if (wanted === 0) crime(1);
  player.aimDir.copy(dir);
}
function autoAimTarget(origin, forward, maxD) {
  let best = null, bestD = maxD;
  const fwd = new THREE.Vector2(forward.x, forward.z).normalize();
  for (const c of cops) {
    const dx = c.pos.x - origin.x, dz = c.pos.z - origin.z, d = Math.hypot(dx, dz);
    if (d > bestD) continue;
    const dot = (dx * fwd.x + dz * fwd.y) / (d || 1);
    if (dot < .55) continue;
    best = new THREE.Vector3(c.pos.x, c.pos.y + .9, c.pos.z); bestD = d;
  }
  if (!best) {
    for (const p of peds) {
      if (p.down) continue;
      const dx = p.pos.x - origin.x, dz = p.pos.z - origin.z, d = Math.hypot(dx, dz);
      if (d > Math.min(24, bestD)) continue;
      const dot = (dx * fwd.x + dz * fwd.y) / (d || 1);
      if (dot < .55) continue;
      best = new THREE.Vector3(p.pos.x, p.pos.y + .9, p.pos.z); bestD = d;
    }
  }
  return best;
}
function addTracer(a, b, color) {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const line = new THREE.Line(geo, mat); scene.add(line);
  tracers.push({ line, life: .09, max: .09 });
}
function muzzleFlash(pos, color) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.position.copy(pos); s.scale.set(.9, .9, 1); scene.add(s);
  effects.push({ obj: s, life: .07, max: .07, kind: 'flash' });
}
function burst(x, z, color, n) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) {
    pos[i * 3] = x; pos[i * 3 + 1] = .7; pos[i * 3 + 2] = z;
    const a = Math.random() * TAU, s = rand(1.5, 6);
    vel.push([Math.cos(a) * s, rand(1, 4), Math.sin(a) * s]);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: GLOW, color, size: .5, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(m); effects.push({ obj: m, vel, life: .7, max: .7, kind: 'burst' });
}
function explode(x, z) {
  burst(x, z, 0xff8a3d, 26); burst(x, z, 0xffe28a, 16);
  const light = new THREE.PointLight(0xff7a3d, 30, 24); light.position.set(x, 2, z); scene.add(light);
  effects.push({ obj: light, life: .25, max: .25, kind: 'light' });
  camShake(12); sfx('crash');
}
function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i]; e.life -= dt;
    if (e.kind === 'burst') {
      const p = e.obj.geometry.attributes.position;
      for (let j = 0; j < e.vel.length; j++) {
        e.vel[j][1] -= 9 * dt;
        p.setXYZ(j, p.getX(j) + e.vel[j][0] * dt, p.getY(j) + e.vel[j][1] * dt, p.getZ(j) + e.vel[j][2] * dt);
      }
      p.needsUpdate = true; e.obj.material.opacity = clamp(e.life / e.max, 0, 1);
    } else if (e.kind === 'light') {
      e.obj.intensity = 30 * clamp(e.life / e.max, 0, 1);
    } else {
      e.obj.material.opacity = clamp(e.life / e.max, 0, 1);
    }
    if (e.life <= 0) { scene.remove(e.obj); if (e.obj.geometry) e.obj.geometry.dispose(); if (e.obj.material) e.obj.material.dispose(); effects.splice(i, 1); }
  }
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i]; t.life -= dt; t.line.material.opacity = clamp(t.life / t.max, 0, 1);
    if (t.life <= 0) { scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); tracers.splice(i, 1); }
  }
}
function camShake(n) { shake = Math.max(shake, n); }
let shake = 0;

/* ---------------- health / wanted ---------------- */
function hurtPlayer(n) {
  if (player.dead) return;
  if (player.armor > 0) { const a = Math.min(player.armor, n); player.armor -= a; n -= a; }
  player.hp -= n; player.hurtFlash = .35;
  if (player.hp <= 0) die();
}
function crime(n) {
  if (player.dead) return;
  wanted = Math.min(5, wanted + n); heat = 0; heatGrace = ESCAPE_GRACE;
  if (wanted > 0 && n > 0) toast('通缉等级 ' + '★'.repeat(wanted));
}
function die() {
  if (player.dead) return;
  player.dead = true; player.hp = 0;
  $('wastedSub').textContent = '医疗费 $300';
  $('wasted').hidden = false;
  if (player.inCar) exitCar(true);
  mission = null; missionCar = null;
  $('mission').hidden = true; hideBeacon();
  if (audio) audio.engineGain.gain.value = 0;
}
function respawn() {
  player.dead = false; player.hp = 100; player.armor = 0; player.cash = Math.max(0, player.cash - 300);
  missionStreak = 0;
  clearTaxiPed();
  playerRim.visible = true;
  player.pos.set(PARK.x, .28, PARK.z + 4); player.heading = Math.PI;
  player.group.visible = true; player.group.position.copy(player.pos);
  player.inCar = null; playerCar = null; headlight.intensity = 0; if (headlightPool) headlightPool.visible = false;
  if (brakeGlow.parent) brakeGlow.parent.remove(brakeGlow); brakeGlow.visible = false;
  wanted = 0; heat = 0; heatGrace = 0;
  for (const c of cops) removeCar(c); cops.length = 0;
  mission = null; missionCar = null; missionCooldown = 3;
  $('wasted').hidden = true; camYaw = 0; camPitch = .30; camDist = 6.6; camTarget.copy(player.pos).add(new THREE.Vector3(0, 1.45, 0));
  toast('你在医院醒来 · 损失 $300');
}

/* ---------------- missions ---------------- */
let beaconGem = null, beaconDot = null;
function createBeacon() {
  beacon = new THREE.Group();
  beaconRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, .09, 8, 48), new THREE.MeshBasicMaterial({ color: 0x57f4ff, transparent: true, opacity: .9, toneMapped: false, depthWrite: false }));
  beaconRing.rotation.x = Math.PI / 2; beaconRing.position.y = .22; beacon.add(beaconRing);
  beaconBeam = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0x57f4ff, transparent: true, opacity: .20, blending: THREE.AdditiveBlending, depthWrite: false }));
  beaconBeam.position.y = 5.2; beaconBeam.scale.set(4.2, 11, 1); beacon.add(beaconBeam);
  beaconGem = new THREE.Mesh(new THREE.OctahedronGeometry(.42, 0), new THREE.MeshBasicMaterial({ color: 0x57f4ff, toneMapped: false }));
  beaconGem.position.y = 2.9; beacon.add(beaconGem);
  beaconDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0x57f4ff, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false }));
  beaconDot.position.y = 2.9; beaconDot.scale.set(4.2, 4.2, 1); beacon.add(beaconDot);
  scene.add(beacon);
}
function setBeacon(x, z, color) {
  if (!beacon) return;
  beacon.position.set(x, groundAt(x, z), z);
  beacon.visible = true;
  beaconRing.material.color.setHex(color); beaconBeam.material.color.setHex(color);
  beaconGem.material.color.setHex(color); beaconDot.material.color.setHex(color);
}
function hideBeacon() { if (beacon) beacon.visible = false; }
function clearTaxiPed() {
  if (!taxiPed) return;
  if (taxiPed.parent) taxiPed.parent.remove(taxiPed);
  taxiPed = null;
}
function spawnTaxiPed(x, z) {
  clearTaxiPed();
  taxiPed = buildPedestrian();
  taxiPed.position.set(x, groundAt(x, z), z);
  taxiPed.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(.28, .34, .14), new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: .5, metalness: .1 }));
  bag.position.set(.32, .92, .08); taxiPed.add(bag);
}
function startMission() {
  if (mission || player.dead || missionCooldown > 0) return;
  clearTaxiPed();
  const type = missionsDone % 5;
  if (type === 0) {
    const p = safeRoadPoint(110, 280);
    const d0 = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
    const limit = clamp(Math.round(45 + d0 * .16), 62, 95);
    mission = { type: 'delivery', name: '限时送达', desc: '把包裹送到标记点', timer: limit, limit, reward: 800, marker: new THREE.Vector3(p.x, .3, p.z) };
  } else if (type === 1) {
    const p = safeRoadPoint(90, 220);
    missionCar = spawnParkedCar(p.x, p.z, rand(0, TAU), 'sports', '#ffd166');
    missionCar.hp = 9999;
    mission = { type: 'repo', name: '找回被盗车', desc: '找到金色跑车，开回仓库', timer: 125, limit: 125, reward: 1200, stage: 0, marker: missionCar.pos.clone() };
  } else if (type === 2) {
    crime(3);
    mission = { type: 'evade', name: '甩掉警察', desc: '摆脱所有警车', timer: 115, limit: 115, reward: 1000, marker: null };
  } else if (type === 3) {
    const pts = [safeRoadPoint(70, 200), safeRoadPoint(100, 260), safeRoadPoint(80, 240)];
    mission = { type: 'race', name: '城市计时赛', desc: '依次通过 3 个检查点', timer: 100, limit: 100, reward: 1400, pts, pi: 0, marker: new THREE.Vector3(pts[0].x, .3, pts[0].z) };
  } else {
    const p = safeRoadPoint(80, 200), d = safeRoadPoint(100, 250);
    mission = { type: 'taxi', name: '夜班出租', desc: '开车接上乘客，再送到目的地', timer: 120, limit: 120, reward: 900, stage: 0, marker: new THREE.Vector3(p.x, .3, p.z), dest: new THREE.Vector3(d.x, .3, d.z) };
    spawnTaxiPed(p.x, p.z);
  }
  toast('任务开始 · ' + mission.name + ' · $' + mission.reward);
  $('mission').hidden = false;
  if (mission.marker) setBeacon(mission.marker.x, mission.marker.z, 0xffd166);
  else hideBeacon();
}
function completeMission() {
  if (!mission) return;
  const side = !!mission.job;
  if (!side) missionStreak++;
  const timeLeft = mission.limit ? clamp(mission.timer / mission.limit, 0, 1) : 1;
  const bonus = Math.round(mission.reward * (side ? .12 : .3) * timeLeft);
  const chain = side ? 0 : Math.round(mission.reward * Math.min(CHAIN_CAP, Math.max(0, missionStreak - 1) * CHAIN_STEP));
  const total = mission.reward + bonus + chain;
  player.cash += total; sfx('cash');
  const taxiDone = mission.type === 'taxi' && mission.stage === 1;
  const prefix = side ? '兼职完成 · ' + mission.name + ' · ' : (taxiDone ? '乘客已送达 · ' : '');
  toast(prefix + (side ? '+$' : '任务完成 +$') + total + (bonus > 0 ? ' · 时间奖励 $' + bonus : '') + (chain > 0 ? ' · 连击 x' + missionStreak + ' +$' + chain : ''));
  if (!side) missionsDone++;
  mission = null; missionCar = null; missionCooldown = side ? 5 : 7;
  clearTaxiPed();
  $('mission').hidden = true; hideBeacon();
}
function failMission() {
  if (!mission) return;
  const side = !!mission.job;
  const fee = side ? 0 : Math.min(player.cash, MISSION_FAIL_FEE);
  if (!side) { player.cash -= fee; missionStreak = 0; }
  toast(side ? '兼职中断 · ' + mission.name : '任务失败' + (fee > 0 ? ' · 损失 $' + fee : ''));
  mission = null; missionCar = null; missionCooldown = side ? 3 : 4;
  clearTaxiPed();
  $('mission').hidden = true; hideBeacon();
}
function updateMission(dt) {
  if ($('mission').hidden === false && !mission) $('mission').hidden = true;
  if (mission) {
    mission.timer -= dt;
    if (mission.timer <= 0) { failMission(); return; }
    const p = player.inCar ? player.pos : player.pos;
    if (mission.type === 'delivery') {
      if (dist2(p.x, p.z, mission.marker.x, mission.marker.z) < 5.5) completeMission();
    } else if (mission.type === 'repo') {
      if (mission.stage === 0 && missionCar) {
        mission.marker.copy(missionCar.pos);
        if (player.inCar === missionCar) {
          mission.stage = 1; const g = safeRoadPoint(80, 220); mission.marker.set(g.x, .3, g.z);
          setBeacon(g.x, g.z, 0x43f5a0); toast('把车开到绿色标记');
        } else setBeacon(missionCar.pos.x, missionCar.pos.z, 0xffd166);
      } else if (mission.stage === 1) {
        if (player.inCar === missionCar && dist2(p.x, p.z, mission.marker.x, mission.marker.z) < 6) completeMission();
      }
    } else if (mission.type === 'evade') {
      if (wanted === 0) completeMission();
    } else if (mission.type === 'race') {
      if (dist2(p.x, p.z, mission.marker.x, mission.marker.z) < 5.5) {
        mission.pi++;
        if (mission.pi >= mission.pts.length) completeMission();
        else { mission.marker.set(mission.pts[mission.pi].x, .3, mission.pts[mission.pi].z); setBeacon(mission.marker.x, mission.marker.z, 0xffd166); toast('检查点 ' + mission.pi + ' / 3'); }
      }
    } else if (mission.type === 'taxi' && player.inCar) {
      if (mission.stage === 0 && dist2(p.x, p.z, mission.marker.x, mission.marker.z) < 6) {
        mission.stage = 1; mission.desc = '把乘客送到绿色标记';
        clearTaxiPed();
        mission.marker.copy(mission.dest);
        setBeacon(mission.marker.x, mission.marker.z, 0x43f5a0);
        toast('乘客上车 · 送到绿色标记');
      } else if (mission.stage === 1 && dist2(p.x, p.z, mission.marker.x, mission.marker.z) < 6) {
        burst(mission.marker.x, mission.marker.z, 0x43f5a0, 18);
        burst(mission.marker.x, mission.marker.z, 0xffffff, 8);
        completeMission();
      }
    } else if (mission.type === 'shopStock') {
      const pt = mission.pts[mission.pi];
      if (pt && dist2(p.x, p.z, pt.x, pt.z) < 2.35) {
        burst(pt.x, pt.z, 0x57f4ff, 10);
        mission.pi++;
        if (mission.pi >= mission.pts.length) { completeMission(); return; }
        const next = mission.pts[mission.pi];
        mission.marker.set(next.x, .3, next.z);
        setBeacon(next.x, next.z, 0xffd166);
        toast('补货 ' + mission.pi + ' / ' + mission.pts.length + ' · 继续下一箱');
      }
    } else if (mission.type === 'shopDelivery') {
      if (mission.stage === 0 && dist2(p.x, p.z, mission.marker.x, mission.marker.z) < 3.4) {
        mission.stage = 1; mission.desc = '把热汤面送到绿色标记';
        mission.marker.copy(mission.dest);
        setBeacon(mission.marker.x, mission.marker.z, 0x43f5a0);
        burst(mission.marker.x, mission.marker.z, 0xffd166, 8);
        toast('取餐 · 送到绿色标记');
      } else if (mission.stage === 1 && dist2(p.x, p.z, mission.marker.x, mission.marker.z) < 5.5) {
        burst(mission.marker.x, mission.marker.z, 0x43f5a0, 18);
        burst(mission.marker.x, mission.marker.z, 0xffffff, 8);
        completeMission();
      }
    }
    if (beacon) {
      const s = 1 + Math.sin(performance.now() * .004) * .08;
      beaconRing.scale.set(s, s, 1); beaconRing.rotation.z += dt * 1.4;
      beaconGem.rotation.y += dt * 1.6; beaconGem.position.y = 2.9 + Math.sin(performance.now() * .0022) * .25;
      beaconBeam.material.opacity = .16 + Math.sin(performance.now() * .003) * .04;
    }
  } else if (missionCooldown <= 0 && !player.dead) {
    const d = dist2(player.pos.x, player.pos.z, MISSION_PO.x, MISSION_PO.z);
    setBeacon(MISSION_PO.x, MISSION_PO.z, 0x57f4ff);
    if (d < 3.4) startMission();
  } else if (missionCooldown > 0) {
    hideBeacon();
  }
  missionCooldown = Math.max(0, missionCooldown - dt);
  // HUD mission
  const el = $('mission');
  if (mission) {
    el.hidden = false;
    $('missionKicker').textContent = mission.job ? 'SIDE JOB · ' + mission.job.toUpperCase() : 'MISSION ' + String(missionsDone + 1).padStart(2, '0') + (missionStreak > 1 ? ' · 连击 x' + missionStreak : '');
    $('missionTitle').textContent = mission.name;
    const dm = mission.marker ? Math.round(Math.hypot(player.pos.x - mission.marker.x, player.pos.z - mission.marker.z)) : 0;
    $('missionSub').textContent = mission.desc + (mission.marker ? ' · ' + dm + 'm' : '');
    $('missionTimer').textContent = Math.ceil(mission.timer) + 's';
    $('missionTimer').style.color = mission.timer < 12 ? '#ff4d6d' : '';
  } else el.hidden = true;
}

/* ---------------- camera ---------------- */
const camTarget = new THREE.Vector3();
// H24: third-person camera used to sit outside a walk-in shop and stare
// through the awning/sign, covering half the phone screen on entry. Clamp the
// camera to the room the player is actually standing in.
function indoorZone() {
  const x = player.pos.x, z = player.pos.z;
  for (const sh of SHOPS) {
    const fx = sh.x + sh.w / 2, bx = sh.x - sh.w / 2;
    if (x < fx - .05 && x > bx + .25 && Math.abs(z - sh.z) < sh.d / 2 - .25) {
      return { frontX: fx, backX: bx, z0: sh.z - sh.d / 2, z1: sh.z + sh.d / 2, ceil: sh.floorY + sh.h - .28 };
    }
  }
  const fx = MARKET.x + MARKET.w / 2, bx = MARKET.x - MARKET.w / 2;
  if (x < fx - .05 && x > bx + .25 && Math.abs(z - MARKET.z) < MARKET.d / 2 - .25) {
    return { frontX: fx, backX: bx, z0: MARKET.z - MARKET.d / 2, z1: MARKET.z + MARKET.d / 2, ceil: MARKET.floorY + 5.6 };
  }
  return null;
}
function updateCamera(dt) {
  if (!gameStarted) {
    const t = performance.now() * .00006;
    camera.position.set(Math.cos(t) * 170, 95 + Math.sin(t * 2) * 8, Math.sin(t) * 170);
    camera.lookAt(0, 0, 0);
    return;
  }
  const inCar = !!player.inCar;
  const focus = inCar ? player.inCar.pos.clone().add(new THREE.Vector3(0, 1.05, 0)) : player.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
  if (inCar) {
    lookTimer += dt;
    if (lookTimer > 1.15) camYaw = angleDamp(camYaw, player.inCar.heading + Math.PI, 2.4, dt);
  }
  const dist = inCar ? 11.6 : camDist;
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const desired = new THREE.Vector3(focus.x + Math.sin(camYaw) * cp * dist, focus.y + sp * dist, focus.z + Math.cos(camYaw) * cp * dist);
  if (!inCar) { const rx = Math.cos(camYaw), rz = -Math.sin(camYaw); desired.x += rx * 1.0; desired.z += rz * 1.0; }
  // camera obstruction
  const dx = desired.x - focus.x, dy = desired.y - focus.y, dz = desired.z - focus.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  let maxT = len;
  for (const b of solids) {
    const t = rayBox(focus.x, focus.y, focus.z, dx / len, dy / len, dz / len, b, maxT);
    if (t >= 0 && t < maxT) maxT = Math.max(1.2, t - .35);
  }

  if (maxT < len) desired.copy(focus).addScaledVector(new THREE.Vector3(dx / len, dy / len, dz / len), maxT);
  const indoor = inCar ? null : indoorZone();
  if (indoor) {
    desired.x = clamp(desired.x, indoor.backX + .55, indoor.frontX - .55);
    desired.z = clamp(desired.z, indoor.z0 + .5, indoor.z1 - .5);
    desired.y = Math.min(desired.y, indoor.ceil);
  }
  desired.y = Math.max(.7, desired.y);
  const k = 1 - Math.exp(-9 * dt);
  camera.position.lerp(desired, k);
  camTarget.lerp(focus, 1 - Math.exp(-12 * dt));
  camera.lookAt(camTarget);
  if (shake > .01) {
    camera.position.x += rand(-shake, shake) * .012;
    camera.position.y += rand(-shake, shake) * .012;
    shake *= 1 - 7 * dt;
  }
}

/* ---------------- HUD ---------------- */
let hudCache = {};
function setText(id, txt) {
  const el = $(id); if (!el) return;
  if (hudCache[id] !== txt) { el.textContent = txt; hudCache[id] = txt; }
}
function setupHUD() {
  const stars = $('stars');
  for (let i = 0; i < 5; i++) { const s = document.createElement('i'); stars.appendChild(s); }
}
function districtName(x, z) {
  if (z < -150) return '北岸 · NORTHSHORE';
  if (z > 150) return '南港 · SOUTH DOCK';
  if (x < -150) return '西区 · WEST END';
  if (x > 150) return '东区 · EAST SIDE';
  return '中区 · DOWNTOWN';
}
function updateEnemyHp(dt) {
  const el = $('enemyHp');
  if (!el) return;
  if (enemyHpTimer > 0) enemyHpTimer = Math.max(0, enemyHpTimer - dt);
  const p = enemyHpTarget;
  if (!p || p.down || p.hp <= 0 || enemyHpTimer <= 0 || player.dead || garageOpen || mapOpen || settingsOpen) {
    el.hidden = true;
    return;
  }
  const v = new THREE.Vector3(p.pos.x, p.pos.y + 2.02, p.pos.z).project(camera);
  if (v.z < -1 || v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { el.hidden = true; return; }
  el.hidden = false;
  el.style.left = ((v.x * .5 + .5) * innerWidth).toFixed(1) + 'px';
  el.style.top = ((-v.y * .5 + .5) * innerHeight).toFixed(1) + 'px';
  $('enemyHpFill').style.width = (clamp(p.hp / p.maxHp, 0, 1) * 100).toFixed(1) + '%';
  $('enemyHpName').textContent = (p.kind === 'armed' ? 'ARMED' : 'BRAWLER') + ' ' + Math.ceil(p.hp) + '/' + p.maxHp;
}
function updateHUD(dt) {
  updateEnemyHp(dt);
  const hp = clamp(player.hp / 100, 0, 1), ar = clamp(player.armor / 100, 0, 1);
  $('hpFill').style.width = (hp * 100).toFixed(1) + '%';
  $('arFill').style.width = (ar * 100).toFixed(1) + '%';
  setText('hpText', String(Math.ceil(player.hp)));
  setText('arText', String(Math.ceil(player.armor)));
  setText('cashText', player.cash.toLocaleString('en-US'));
  const stars = $('stars').children;
  for (let i = 0; i < 5; i++) stars[i].classList.toggle('on', i < wanted);
  const speedEl = $('speedo'), weaponEl = $('weapon');
  const inCar = !!player.inCar;
  speedEl.hidden = !inCar;
  weaponEl.hidden = inCar;
  const kmh = inCar ? Math.round(Math.abs(player.inCar.speed) * 3.6) : 0;
  if (inCar) {
    setText('speedNum', String(kmh));
    setText('gear', player.inCar.speed < -.5 ? 'R' : 'D');
  }
  const ms = $('mspeed');
  if (ms) { ms.hidden = !(IS_MOBILE && inCar); if (inCar) setText('mspeedNum', String(kmh)); }
  const vhp = $('vhp');
  if (vhp) {
    vhp.hidden = !inCar;
    if (inCar) {
      const c = player.inCar, vs = c.stats || VEHICLE_STATS.sedan;
      setText('vname', vs.name + ' · ' + Math.ceil(c.hp));
      $('vhpFill').style.width = (clamp(c.hp / c.maxHp, 0, 1) * 100).toFixed(1) + '%';
    }
  }
  const tg = $('touchGarage');
  if (tg) tg.classList.toggle('near', !garageOpen && nearGarage());
  const mk = $('touchMarket');
  const vendorNow = nearestVendor();
  const portal = portalAt();
  const jobNow = nearJobBoard();
  const jobCool = jobNow && missionCooldown > 0 ? Math.max(1, Math.ceil(missionCooldown)) : 0;
  if (mk) {
    const canUse = (!!jobNow && !jobCool) || !!vendorNow || !!portal;
    mk.classList.toggle('near', canUse);
    const label = mk.querySelector('span');
    if (label) label.textContent = jobNow ? (jobCool ? '冷却' : '接单') : vendorNow ? '买' : '进入';
  }
  if (hornT > 0) hornT = Math.max(0, hornT - dt);
  const hornEl = $('horn');
  if (hornEl) hornEl.hidden = !(inCar && hornT > 0);
  // prompt
  const prompt = $('prompt');
  if (garageOpen) { prompt.hidden = true; }
  else if (player.dead) { prompt.hidden = true; }
  else if (inCar) { prompt.hidden = true; }
  else {
    const c = nearestCar(4.8);
    const d = dist2(player.pos.x, player.pos.z, MISSION_PO.x, MISSION_PO.z);
    if (jobNow) {
      prompt.hidden = false;
      prompt.innerHTML = jobCool
        ? (hasTouch ? '接单台冷却 · ' + jobCool + ' 秒' : '接单台冷却 · ' + jobCool + ' 秒')
        : (hasTouch ? '点「接单」· ' + jobNow.name + ' $' + jobNow.reward : '<b>E</b> 接兼职 · ' + jobNow.name + ' · $' + jobNow.reward);
    }
    else if (vendorNow) {
      prompt.hidden = false;
      prompt.innerHTML = hasTouch ? '点「买」· ' + vendorNow.name + ' $' + vendorNow.price : '<b>E</b> 买 ' + vendorNow.name + ' · ' + vendorNow.desc + ' · $' + vendorNow.price;
    }
    else if (portal) {
      prompt.hidden = false;
      const name = portal.kind === 'market' ? '夜市 · NIGHT MARKET' : portal.sign;
      prompt.innerHTML = hasTouch ? '点「进入」逛 ' + name : '<b>E</b> 进入 ' + name;
    }
    else if (nearGarage()) {
      prompt.hidden = false;
      prompt.innerHTML = hasTouch ? '点「车库」领取车库车辆' : '<b>E</b> 打开车库 · 换车';
    }
    else if (c) {
      const vs = c.stats || VEHICLE_STATS.sedan;
      prompt.hidden = false;
      prompt.innerHTML = hasTouch ? '点「上下车」抢 ' + vs.name : '<b>F</b> 抢 ' + vs.name + ' · 极速 ' + Math.round(vs.maxSpeed * 3.6) + ' km/h';
    }
    else if (!mission && missionCooldown <= 0 && d < 12) { prompt.hidden = false; prompt.innerHTML = hasTouch ? '走进蓝色光圈接任务' : '<b>E</b> 接任务'; }
    else prompt.hidden = true;
  }
  // escape meter
  const esc = $('escape');
  if (esc) {
    if (wanted > 0 && !player.dead) {
      esc.hidden = false;
      const left = Math.max(0, ESCAPE_TIME - heat);
      $('escapeBar').style.width = (heat / ESCAPE_TIME * 100).toFixed(1) + '%';
      $('escapeText').textContent = heatGrace > 0 ? '增援接近 · 准备甩警' : heat > 0 ? '甩警中 ' + Math.ceil(left) + 's' : '警力接近 · 拉开距离';
    } else esc.hidden = true;
  }
  // clock / district
  const mins = 22 * 60 + 41 + Math.floor(gameTime / 2.4);
  setText('clock', String(Math.floor(mins / 60) % 24).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0'));
  const dx = player.pos.x, dz = player.pos.z;
  setText('district', districtName(dx, dz));
  // damage flash
  const grade = $('grade');
  if (player.hurtFlash > 0) {
    player.hurtFlash -= dt;
    grade.style.background = `linear-gradient(180deg,rgba(120,0,18,${Math.min(.5, player.hurtFlash)}),rgba(20,0,10,.05))`;
  } else {
    grade.style.background = '';
  }
  // crosshair
  $('crosshair').hidden = player.dead || !!player.inCar;
  updateRadar(dt);
  if (mapOpen) {
    mapTimer -= dt;
    if (mapTimer <= 0) { mapTimer = .18; drawMap(); }
  }
}

let radarTimer = 0;
function updateRadar(dt) {
  radarTimer -= dt; if (radarTimer > 0) return; radarTimer = .06;
  const cv = $('radar'); if (!cv) return;
  const c = cv.getContext('2d');
  const W2 = 360, H2 = 360, cx = 180, cy = 180;
  c.clearRect(0, 0, W2, H2);
  c.save();
  c.beginPath(); c.arc(cx, cy, 176, 0, TAU); c.clip();
  c.fillStyle = '#060b13'; c.fillRect(0, 0, W2, H2);
  const heading = player.inCar ? player.inCar.heading : player.heading;
  c.translate(cx, cy); c.rotate(heading + Math.PI);
  const scale = .52;
  // blocks
  c.fillStyle = '#0d1522';
  for (const b of blockCenters) {
    const x = (b.x - player.pos.x) * scale, z = (b.z - player.pos.z) * scale;
    if (Math.abs(x) > 260 || Math.abs(z) > 260) continue;
    c.fillRect(x - BLOCK * scale / 2, z - BLOCK * scale / 2, BLOCK * scale, BLOCK * scale);
  }
  c.fillStyle = '#0f2a1d';
  c.fillRect((PARK.x - player.pos.x) * scale - 29 * scale, (PARK.z - player.pos.z) * scale - 29 * scale, 58 * scale, 58 * scale);
  // roads
  c.strokeStyle = '#263244'; c.lineWidth = ROAD * scale;
  for (let i = 0; i < N; i++) {
    const x = (GRID[i] - player.pos.x) * scale;
    c.beginPath(); c.moveTo(x, -300); c.lineTo(x, 300); c.stroke();
    const z = (GRID[i] - player.pos.z) * scale;
    c.beginPath(); c.moveTo(-300, z); c.lineTo(300, z); c.stroke();
  }
  // cars
  c.fillStyle = '#7f93aa';
  for (const car of traffic) { if (!car.isTraffic) continue; const x = (car.pos.x - player.pos.x) * scale, z = (car.pos.z - player.pos.z) * scale; if (Math.abs(x) < 190 && Math.abs(z) < 190) { c.beginPath(); c.arc(x, z, 2.2, 0, TAU); c.fill(); } }
  // pickups
  c.fillStyle = '#43f5a0';
  for (const p of pickupData) { if (!p.active) continue; const x = (p.x - player.pos.x) * scale, z = (p.z - player.pos.z) * scale; if (Math.abs(x) < 190 && Math.abs(z) < 190) c.fillRect(x - 1.5, z - 1.5, 3, 3); }
  // cops
  c.fillStyle = '#ff4d6d';
  for (const car of cops) { const x = (car.pos.x - player.pos.x) * scale, z = (car.pos.z - player.pos.z) * scale; if (Math.abs(x) < 190 && Math.abs(z) < 190) { c.beginPath(); c.arc(x, z, 4, 0, TAU); c.fill(); } }
  // mission
  if (mission && mission.marker) {
    c.fillStyle = '#ffd166'; const x = (mission.marker.x - player.pos.x) * scale, z = (mission.marker.z - player.pos.z) * scale;
    c.beginPath(); c.arc(x, z, 5, 0, TAU); c.fill();
  } else if (!mission && missionCooldown <= 0) {
    c.fillStyle = '#57f4ff'; const x = (MISSION_PO.x - player.pos.x) * scale, z = (MISSION_PO.z - player.pos.z) * scale;
    c.beginPath(); c.arc(x, z, 5, 0, TAU); c.fill();
  }
  c.restore();
  // player arrow
  c.save(); c.translate(cx, cy); c.fillStyle = '#e8fdff'; c.shadowColor = '#57f4ff'; c.shadowBlur = 8;
  c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(0, 4); c.lineTo(-6, 7); c.closePath(); c.fill(); c.restore();
}
/* ---------------- full-screen city map ---------------- */
const MAP_MIN = -300, MAP_MAX = 400, MAP_SIZE = 900, MAP_PAD = 48;
const MAP_SPAN = MAP_MAX - MAP_MIN;
function mapPoint(x, z) {
  return [
    MAP_PAD + (x - MAP_MIN) / MAP_SPAN * (MAP_SIZE - MAP_PAD * 2),
    MAP_PAD + (z - MAP_MIN) / MAP_SPAN * (MAP_SIZE - MAP_PAD * 2)
  ];
}
function mapLabel(g, px, py, text, color, ox = 9, oy = -20, align = 'left') {
  g.save();
  g.font = '700 15px ui-monospace, monospace';
  const tw = g.measureText(text).width;
  let bx = align === 'right' ? px + ox - tw - 12 : px + ox;
  bx = clamp(bx, 8, MAP_SIZE - tw - 20);
  const by = clamp(py + oy - 10, 7, MAP_SIZE - 25);
  g.fillStyle = 'rgba(3,9,15,.88)';
  g.fillRect(bx, by, tw + 12, 20);
  g.strokeStyle = color; g.lineWidth = 1; g.globalAlpha = .55;
  g.strokeRect(bx + .5, by + .5, tw + 11, 19);
  g.globalAlpha = 1;
  g.fillStyle = color;
  g.fillText(text, bx + 6, by + 14);
  g.restore();
}
function mapPin(g, x, z, text, color, ox = 9, oy = -20, align = 'left') {
  const [px, py] = mapPoint(x, z);
  g.save();
  g.shadowColor = color; g.shadowBlur = 10;
  g.fillStyle = color;
  g.translate(px, py); g.rotate(Math.PI / 4); g.fillRect(-4, -4, 8, 8);
  g.restore();
  mapLabel(g, px, py, text, color, ox, oy, align);
}
function drawMap() {
  const cv = $('mapCanvas'); if (!cv) return;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  const s = (W - MAP_PAD * 2) / MAP_SPAN;
  g.clearRect(0, 0, W, H);
  // ocean / backdrop
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#06111c'); bg.addColorStop(.62, '#071520'); bg.addColorStop(1, '#020b13');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // faint world grid
  g.strokeStyle = 'rgba(54,112,136,.11)'; g.lineWidth = 1;
  for (let x = MAP_MIN; x <= MAP_MAX; x += 50) {
    const [px] = mapPoint(x, 0); g.beginPath(); g.moveTo(px, MAP_PAD); g.lineTo(px, H - MAP_PAD); g.stroke();
  }
  for (let z = MAP_MIN; z <= MAP_MAX; z += 50) {
    const [, py] = mapPoint(0, z); g.beginPath(); g.moveTo(MAP_PAD, py); g.lineTo(W - MAP_PAD, py); g.stroke();
  }
  // city land + south quay
  const [lx, ly] = mapPoint(-HALF, -HALF), [lx2, ly2] = mapPoint(HALF, 380);
  g.fillStyle = '#0b1a24'; g.fillRect(lx, ly, lx2 - lx, ly2 - ly);
  g.strokeStyle = 'rgba(87,244,255,.25)'; g.lineWidth = 2; g.strokeRect(lx, ly, lx2 - lx, ly2 - ly);
  // roads
  g.strokeStyle = '#172a38'; g.lineWidth = ROAD * s;
  for (let i = 0; i < N; i++) {
    const [px, py] = mapPoint(GRID[i], -262), [, py2] = mapPoint(GRID[i], 262);
    g.beginPath(); g.moveTo(px, py); g.lineTo(px, py2); g.stroke();
    const [qx, qy] = mapPoint(-262, GRID[i]), [qx2] = mapPoint(262, GRID[i]);
    g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx2, qy); g.stroke();
  }
  // lane dashes
  g.strokeStyle = 'rgba(157,196,214,.28)'; g.lineWidth = 1; g.setLineDash([6, 11]);
  for (let i = 0; i < N; i++) {
    const [px, py] = mapPoint(GRID[i], -262), [, py2] = mapPoint(GRID[i], 262);
    g.beginPath(); g.moveTo(px, py); g.lineTo(px, py2); g.stroke();
    const [qx, qy] = mapPoint(-262, GRID[i]), [qx2] = mapPoint(262, GRID[i]);
    g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx2, qy); g.stroke();
  }
  g.setLineDash([]);
  // actual building footprints
  for (const b of buildings) {
    const [bx, by] = mapPoint(b.x - b.w / 2, b.z - b.d / 2);
    const bw = b.w * s, bd = b.d * s;
    g.fillStyle = b.h > 55 ? '#1a3848' : '#122633';
    g.fillRect(bx, by, bw, bd);
    g.strokeStyle = 'rgba(87,244,255,.10)'; g.lineWidth = 1; g.strokeRect(bx, by, bw, bd);
  }
  // walk-in shops are landmarks, not generic building footprints
  for (const sh of SHOPS) {
    const [sx, sy] = mapPoint(sh.x - sh.w / 2, sh.z - sh.d / 2);
    g.fillStyle = '#18323c'; g.fillRect(sx, sy, sh.w * s, sh.d * s);
    g.strokeStyle = sh.accent; g.lineWidth = 1.2; g.globalAlpha = .55;
    g.strokeRect(sx, sy, sh.w * s, sh.d * s); g.globalAlpha = 1;
  }
  // park and paths
  const [px0, py0] = mapPoint(PARK.x - 29, PARK.z - 29);
  g.fillStyle = '#0b2b1f'; g.fillRect(px0, py0, 58 * s, 58 * s);
  g.strokeStyle = 'rgba(67,245,160,.25)'; g.lineWidth = 1; g.strokeRect(px0, py0, 58 * s, 58 * s);
  g.strokeStyle = 'rgba(140,180,190,.3)'; g.lineWidth = 5;
  const [pcx, pcy] = mapPoint(PARK.x, PARK.z);
  g.beginPath(); g.moveTo(pcx, py0); g.lineTo(pcx, py0 + 58 * s); g.stroke();
  g.beginPath(); g.moveTo(px0, pcy); g.lineTo(px0 + 58 * s, pcy); g.stroke();
  // south dock containers
  const cols = ['#6e2430', '#1d5540', '#1d456e', '#6e5420', '#3a2a58', '#244a5c'];
  g.globalAlpha = .72;
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
    const x = -225 + i * 32, z = 312 + r * 13;
    if (Math.abs(x) < 42) continue;
    const [cx, cy] = mapPoint(x - 10, z - 5);
    g.fillStyle = cols[(i + r) % cols.length]; g.fillRect(cx, cy, 20 * s, 9 * s);
  }
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(87,244,255,.35)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(lx, mapPoint(0, 252)[1]); g.lineTo(lx2, mapPoint(0, 252)[1]); g.stroke();
  // district annotations
  g.save(); g.font = '700 11px ui-monospace,monospace'; g.fillStyle = 'rgba(126,164,184,.55)';
  const districts = [['NORTHSHORE', 0, -218], ['WEST END', -214, 12], ['EAST SIDE', 214, 12], ['SOUTH DOCK', 0, 302]];
  for (const [t, x, z] of districts) { const [tx, ty] = mapPoint(x, z); g.textAlign = 'center'; g.fillText(t, tx, ty); }
  g.restore();
  // wanted escape ring
  if (wanted > 0) {
    const [wx, wy] = mapPoint(player.pos.x, player.pos.z);
    g.save(); g.strokeStyle = 'rgba(255,77,109,.42)'; g.lineWidth = 2; g.setLineDash([5, 8]);
    g.beginPath(); g.arc(wx, wy, ESCAPE_RANGE * s, 0, TAU); g.stroke(); g.restore();
  }
  // traffic / pickups / police
  for (const car of traffic) {
    if (!car.isTraffic) continue;
    const [cx, cy] = mapPoint(car.pos.x, car.pos.z);
    g.fillStyle = 'rgba(143,166,186,.7)'; g.beginPath(); g.arc(cx, cy, 2.2, 0, TAU); g.fill();
  }
  for (const p of pickupData) {
    if (!p.active) continue;
    const [cx, cy] = mapPoint(p.x, p.z);
    g.fillStyle = p.type === 'cash' ? '#43f5a0' : p.type === 'health' ? '#ff4d6d' : '#57b6ff';
    g.fillRect(cx - 2, cy - 2, 4, 4);
  }
  for (const c of cops) {
    const [cx, cy] = mapPoint(c.pos.x, c.pos.z);
    g.save(); g.shadowColor = '#ff4d6d'; g.shadowBlur = 9; g.fillStyle = '#ff4d6d';
    g.beginPath(); g.arc(cx, cy, 4.2, 0, TAU); g.fill(); g.restore();
  }
  // mission marker
  if (mission && mission.marker) {
    const [mx, my] = mapPoint(mission.marker.x, mission.marker.z);
    g.save(); g.strokeStyle = 'rgba(255,209,102,.55)'; g.lineWidth = 2;
    g.beginPath(); g.arc(mx, my, 15, 0, TAU); g.stroke();
    g.translate(mx, my); g.rotate(Math.PI / 4); g.fillStyle = '#ffd166'; g.shadowColor = '#ffd166'; g.shadowBlur = 12;
    g.fillRect(-5, -5, 10, 10); g.restore();
    mapLabel(g, mx, my, 'MISSION', '#ffd166', 13, -21);
  } else if (!mission && missionCooldown <= 0) {
    mapPin(g, MISSION_PO.x, MISSION_PO.z, '任务点', '#ffd166', 10, -20);
  }
  // landmarks
  mapPin(g, -109.5, -25.5, 'NOVA', '#ff3f9a', -11, -22, 'right');
  mapPin(g, 0, 231, 'GATE', '#57f4ff', 11, -22);
  mapPin(g, GARAGE.x, GARAGE.z, 'GARAGE', '#43f5a0', -13, 27, 'right');
  mapPin(g, MARKET.x, MARKET.z, '夜市', '#ffb35c', -13, 23, 'right');
  mapPin(g, SHOPS[0].x, SHOPS[0].z, 'MART', SHOPS[0].accent, 11, -22);
  mapPin(g, SHOPS[1].x, SHOPS[1].z, 'NOODLE', SHOPS[1].accent, -12, 22, 'right');
  mapPin(g, SHOPS[2].x, SHOPS[2].z, '药局', SHOPS[2].accent, 20, 24);
  mapPin(g, SHOPS[3].x, SHOPS[3].z, '当铺', SHOPS[3].accent, 20, -24);
  mapPin(g, SHOPS[4].x, SHOPS[4].z, '理发', SHOPS[4].accent, -30, -12, 'right');
  mapPin(g, SHOPS[5].x, SHOPS[5].z, '五金', SHOPS[5].accent, -30, 12, 'right');
  // player arrow
  const [plx, ply] = mapPoint(player.pos.x, player.pos.z);
  const heading = player.inCar ? player.inCar.heading : player.heading;
  const fx = Math.sin(heading), fy = Math.cos(heading);
  const rx = -fy, ry = fx;
  g.save(); g.translate(plx, ply); g.shadowColor = '#57f4ff'; g.shadowBlur = 16;
  g.fillStyle = '#effeff'; g.beginPath();
  g.moveTo(fx * 13, fy * 13);
  g.lineTo(-fx * 5 - rx * 7, -fy * 5 - ry * 7);
  g.lineTo(-fx * 5 + rx * 7, -fy * 5 + ry * 7);
  g.closePath(); g.fill(); g.restore();
  g.strokeStyle = 'rgba(87,244,255,.5)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(plx, ply, 18, 0, TAU); g.stroke();
  // header readout
  setText('mapDistrict', districtName(player.pos.x, player.pos.z));
  setText('mapCoords', 'X ' + Math.round(player.pos.x) + ' · Z ' + Math.round(player.pos.z));
}
function openMap() {
  if (mapOpen) return true;
  if (!gameStarted || garageOpen || settingsOpen || paused || player.dead) return false;
  mapOpen = true; $('mapPanel').hidden = false;
  document.body.classList.add('map-open');
  clearDriveInput();
  mapTimer = 0;
  if (document.pointerLockElement) document.exitPointerLock && document.exitPointerLock();
  if (audio && audio.ctx.state === 'running') { try { audio.ctx.suspend(); } catch (e) { } }
  drawMap();
  return true;
}
function closeMap() {
  if (!mapOpen) return false;
  mapOpen = false; $('mapPanel').hidden = true;
  document.body.classList.remove('map-open');
  clearDriveInput();
  if (audio) { try { audio.ctx.resume(); } catch (e) { } }
  return true;
}
function toggleMap() { return mapOpen ? closeMap() : openMap(); }

let toastTimer = null;
function toast(msg) {
  const el = $('toast'); if (!el) return;
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2400);
}

/* ---------------- audio ---------------- */
function clampVolume(v) { return clamp(Math.round(Number(v) || 0), 0, 100); }
function loadAudioSettings() {
  try {
    const raw = localStorage.getItem(AUDIO_KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        audioSettings.volume = clampVolume(o.volume ?? 78);
        audioSettings.engine = clampVolume(o.engine ?? 100);
        audioSettings.sfx = clampVolume(o.sfx ?? 100);
        audioSettings.muted = !!o.muted;
      }
    }
  } catch (e) { }
  syncAudioUI();
}
function saveAudioSettings() {
  try { localStorage.setItem(AUDIO_KEY, JSON.stringify(audioSettings)); } catch (e) { }
}
function syncAudioUI() {
  const pairs = [['volMaster', 'volume'], ['volEngine', 'engine'], ['volSfx', 'sfx']];
  for (const [id, key] of pairs) {
    const input = $(id), out = $(id + 'Val');
    if (input) input.value = String(audioSettings[key]);
    if (out) out.textContent = String(audioSettings[key]);
  }
  const label = $('soundLabel');
  if (label) label.textContent = audioSettings.muted ? 'OFF' : String(audioSettings.volume);
  const chip = $('soundChip');
  if (chip) { chip.classList.toggle('muted', audioSettings.muted); chip.title = audioSettings.muted ? '已静音，点击打开声音设置' : '声音设置（O）'; }
  const mt = $('muteToggle');
  if (mt) mt.textContent = audioSettings.muted ? '取消静音' : '静音';
}
function applyAudioSettings() {
  if (audio) {
    audio.master.gain.value = audioSettings.muted ? 0 : audioSettings.volume / 100 * .36;
    if (audio.engineBus) audio.engineBus.gain.value = audioSettings.engine / 100;
    if (audio.sfxBus) audio.sfxBus.gain.value = audioSettings.sfx / 100;
  }
  syncAudioUI();
}
function setAudioSetting(key, value) {
  if (key !== 'volume' && key !== 'engine' && key !== 'sfx') return false;
  audioSettings[key] = clampVolume(value);
  applyAudioSettings(); saveAudioSettings();
  return true;
}
function toggleMute(force) {
  audioSettings.muted = typeof force === 'boolean' ? force : !audioSettings.muted;
  applyAudioSettings(); saveAudioSettings();
  toast(audioSettings.muted ? '已静音 · M 恢复' : '声音开启 · M 静音');
  return audioSettings.muted;
}
function openSettings() {
  if (settingsOpen) return true;
  if (!gameStarted || garageOpen || mapOpen || paused || player.dead) return false;
  settingsOpen = true; $('settings').hidden = false;
  const hp = $('helpPanel'); if (hp) hp.hidden = true;
  document.body.classList.add('settings-open');
  clearDriveInput(); syncAudioUI();
  if (document.pointerLockElement) document.exitPointerLock && document.exitPointerLock();
  return true;
}
function closeSettings() {
  if (!settingsOpen) return false;
  settingsOpen = false; $('settings').hidden = true;
  document.body.classList.remove('settings-open'); clearDriveInput();
  return true;
}
function toggleSettings() { return settingsOpen ? closeSettings() : openSettings(); }

function initAudio() {
  if (audio) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain(); master.gain.value = .28; master.connect(ctx.destination);
    const engineBus = ctx.createGain(); engineBus.gain.value = 1; engineBus.connect(master);
    const sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    const engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 48;
    const engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(engineGain); engineGain.connect(engineBus); engine.start();
    const skidGain = ctx.createGain(); skidGain.gain.value = 0;
    const noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .6), ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const skidSrc = ctx.createBufferSource(); skidSrc.buffer = noiseBuf; skidSrc.loop = true;
    const skidFilter = ctx.createBiquadFilter(); skidFilter.type = 'bandpass'; skidFilter.frequency.value = 1800;
    skidSrc.connect(skidFilter); skidFilter.connect(skidGain); skidGain.connect(engineBus); skidSrc.start();
    const siren = ctx.createOscillator(); siren.type = 'square'; siren.frequency.value = 740;
    const sirenGain = ctx.createGain(); sirenGain.gain.value = 0; siren.connect(sirenGain); sirenGain.connect(sfxBus); siren.start();
    audio = { ctx, master, engineBus, sfxBus, engine, engineGain, skidGain, siren, sirenGain, noiseBuf, muted: false };
    applyAudioSettings();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { audio = null; }
}
function sfx(name) {
  if (!audio) return;
  const { ctx, master, noiseBuf } = audio;
  const out = audio.sfxBus || master;
  const t0 = ctx.currentTime;
  try {
    if (name === 'gun') {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .7;
      const g = ctx.createGain(); g.gain.setValueAtTime(.55, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .13);
      s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + .14);
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle';
      o.frequency.setValueAtTime(110, t0); o.frequency.exponentialRampToValueAtTime(46, t0 + .12);
      og.gain.setValueAtTime(.22, t0); og.gain.exponentialRampToValueAtTime(.001, t0 + .16);
      o.connect(og); og.connect(out); o.start(t0); o.stop(t0 + .17);
    } else if (name === 'crash') {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320;
      const g = ctx.createGain(); g.gain.setValueAtTime(.5, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .35);
      s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + .36);
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle';
      o.frequency.setValueAtTime(260, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + .22);
      og.gain.setValueAtTime(.12, t0); og.gain.exponentialRampToValueAtTime(.001, t0 + .24);
      o.connect(og); og.connect(out); o.start(t0); o.stop(t0 + .25);
    } else if (name === 'cash') {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(880, t0); o.frequency.linearRampToValueAtTime(1320, t0 + .12);
      g.gain.setValueAtTime(.14, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .2);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + .21);
      const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = 'sine'; o2.frequency.value = 1760;
      g2.gain.setValueAtTime(.0001, t0 + .04); g2.gain.linearRampToValueAtTime(.05, t0 + .07); g2.gain.exponentialRampToValueAtTime(.001, t0 + .2);
      o2.connect(g2); g2.connect(out); o2.start(t0 + .04); o2.stop(t0 + .21);
    } else if (name === 'health') {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(520, t0); o.frequency.linearRampToValueAtTime(780, t0 + .16);
      g.gain.setValueAtTime(.12, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .24);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + .25);
    } else if (name === 'armor') {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle';
      o.frequency.setValueAtTime(330, t0); o.frequency.linearRampToValueAtTime(495, t0 + .1);
      g.gain.setValueAtTime(.11, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .2);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + .21);
    } else if (name === 'horn') {
      for (const [freq, vol] of [[392, .07], [494, .055]]) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + .012);
        g.gain.setValueAtTime(vol, t0 + .20);
        g.gain.exponentialRampToValueAtTime(.0001, t0 + .30);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + .31);
      }
    } else if (name === 'door') {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle';
      o.frequency.setValueAtTime(180, t0); o.frequency.linearRampToValueAtTime(90, t0 + .09);
      g.gain.setValueAtTime(.12, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .12);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + .13);
    } else if (name === 'step') {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      const g = ctx.createGain(); g.gain.setValueAtTime(.05, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .06);
      s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + .07);
    }
  } catch (e) { }
}
function nearestCopDistance() {
  let d = Infinity;
  for (const c of cops) {
    if (c.destroyed) continue;
    d = Math.min(d, Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z));
  }
  return d;
}
function updateAudio(dt) {
  if (!audio) return;
  const car = player.inCar, sp = car ? Math.abs(car.speed) : 0;
  const engineTarget = car ? .03 + Math.min(.06, sp * .00145) : 0;
  audio.engineGain.gain.value = damp(audio.engineGain.gain.value, engineTarget, 4.5, dt);
  if (car) audio.engine.frequency.value = damp(audio.engine.frequency.value, 40 + sp * 4.6, 6, dt);
  const handbrake = car && (keys.ShiftLeft || keys.ShiftRight || keys.Space) && sp > 7;
  audio.skidGain.gain.value = damp(audio.skidGain.gain.value, handbrake ? .032 : 0, 7, dt);
  const d = nearestCopDistance();
  const prox = wanted > 0 ? clamp(1 - (d - 18) / 120, .06, 1) : 0;
  const sirenTarget = wanted > 0 ? .052 * prox : 0;
  audio.sirenGain.gain.value = damp(audio.sirenGain.gain.value, sirenTarget, 5.5, dt);
  if (wanted > 0) audio.siren.frequency.value = Math.sin(performance.now() / 210) > 0 ? 880 : 620;
}

/* ---------------- input ---------------- */
function togglePause() {
  if (garageOpen || mapOpen || settingsOpen || !gameStarted || player.dead) return;
  paused = !paused;
  $('pause').hidden = !paused;
  if (paused) document.exitPointerLock && document.exitPointerLock();
  if (audio) { if (paused) audio.ctx.suspend(); else audio.ctx.resume(); }
}
function toggleHelp() {
  if (mapOpen || settingsOpen) return;
  const h = $('helpPanel'); h.hidden = !h.hidden;
  if (!h.hidden) document.exitPointerLock && document.exitPointerLock();
}
document.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (garageOpen) {
    if (e.code === 'Escape' || e.code === 'KeyG') closeGarage();
    else if (e.code === 'Digit1') chooseGarageCar('sedan');
    else if (e.code === 'Digit2') chooseGarageCar('sports');
    else if (e.code === 'Digit3') chooseGarageCar('van');
    else if (e.code === 'Digit4') chooseGarageCar('taxi');
    return;
  }
  if (mapOpen) {
    if (e.code === 'Escape' || e.code === 'Tab') closeMap();
    return;
  }
  if (settingsOpen) {
    if (e.code === 'Escape' || e.code === 'KeyO') closeSettings();
    else if (e.code === 'KeyM') toggleMute();
    return;
  }
  if (e.code === 'Tab') { toggleMap(); return; }
  if (e.code === 'KeyF') { if (player.inCar) exitCar(); else enterCar(nearestCar(4.8)); }
  if (e.code === 'KeyE') {
    if (nearJobBoard()) startShopJob();
    else if (nearestVendor()) buyVendor();
    else if (portalAt()) enterPortal();
    else if (nearGarage()) openGarage();
    else if (!mission && missionCooldown <= 0 && dist2(player.pos.x, player.pos.z, MISSION_PO.x, MISSION_PO.z) < 7) startMission();
  }
  if (e.code === 'KeyG' && player.inCar) honk();
  if (e.code === 'Escape') { if (!$('helpPanel').hidden) $('helpPanel').hidden = true; else togglePause(); }
  if (e.code === 'KeyH') toggleHelp();
  if (e.code === 'KeyO') { toggleSettings(); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (e.code === 'KeyR' && player.inCar) {
    player.inCar.speed = 0; player.inCar.pos.y = groundAt(player.inCar.pos.x, player.inCar.pos.z) + .02;
    toast('车辆已复位');
  }
});
document.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
  if (!pointerLocked && gameStarted && !paused && !IS_MOBILE) $('prompt').hidden = true;
});
document.addEventListener('mousemove', (e) => {
  if (pointerLocked) {
    camYaw -= e.movementX * .0024;
    camPitch = clamp(camPitch + e.movementY * .0021, .08, .95);
    lookTimer = 0;
  } else if (dragging && !IS_MOBILE) {
    camYaw -= e.movementX * .004;
    camPitch = clamp(camPitch + e.movementY * .003, .08, .95);
    lookTimer = 0;
  }
});
canvas.addEventListener('mousedown', (e) => {
  if (!gameStarted || paused || mapOpen || settingsOpen) return;
  if (IS_MOBILE) return;
  if (e.button === 0) {
    if (!pointerLocked) { canvas.requestPointerLock && canvas.requestPointerLock(); }
    else shoot();
  } else if (e.button === 2) { dragging = true; }
});
document.addEventListener('mouseup', () => { dragging = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { camDist = clamp(camDist + e.deltaY * .004, 4.2, 13); }, { passive: true });

if (hasTouch) {
  const touch = $('touch');
  window.addEventListener('load', () => { });
  const stick = $('stick'), knob = $('stickKnob');
  let stickId = null;
  function stickMove(e) {
    const r = stick.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; }
    mobile.x = dx; mobile.y = dy; mobile.active = true;
    knob.style.transform = `translate(${dx * 34}px,${dy * 34}px)`;
  }
  stick.addEventListener('pointerdown', (e) => { e.preventDefault(); stickId = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (err) { } stickMove(e); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) stickMove(e); });
  const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; mobile.x = mobile.y = 0; mobile.active = false; knob.style.transform = 'translate(0,0)'; };
  stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
  document.querySelectorAll('[data-touch]').forEach(btn => {
    const kind = btn.dataset.touch;
    if (kind === 'enter') btn.addEventListener('click', () => { if (player.inCar) exitCar(); else enterCar(nearestCar(5.2)); });
    const press = (key) => (e) => {
      e.preventDefault(); mobile[key] = true;
      try { btn.setPointerCapture(e.pointerId); } catch (err) { }
    };
    const release = (key) => () => { mobile[key] = false; };
    if (kind === 'shoot') {
      btn.addEventListener('pointerdown', press('shooting'));
      btn.addEventListener('pointerup', release('shooting'));
      btn.addEventListener('pointercancel', release('shooting'));
      btn.addEventListener('lostpointercapture', release('shooting'));
    }
    if (kind === 'gas') {
      btn.addEventListener('pointerdown', press('gas'));
      btn.addEventListener('pointerup', release('gas'));
      btn.addEventListener('pointercancel', release('gas'));
      btn.addEventListener('lostpointercapture', release('gas'));
    }
    if (kind === 'brake') {
      btn.addEventListener('pointerdown', press('brake'));
      btn.addEventListener('pointerup', release('brake'));
      btn.addEventListener('pointercancel', release('brake'));
      btn.addEventListener('lostpointercapture', release('brake'));
    }
  });
  // look drag anywhere on the canvas (right side preferred)
  let lookId = null, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!gameStarted || paused || mapOpen || e.pointerType !== 'touch') return;
    if (e.clientX < innerWidth * .33) return;
    e.preventDefault();
    lookId = e.pointerId; mobile.lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
    camYaw -= dx * .005; camPitch = clamp(camPitch + dy * .0035, .08, .95); lookTimer = 0;
  });
  const endLook = (e) => {
    if (e.pointerId !== lookId) return;
    lookId = null; mobile.lookId = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) { }
  };
  canvas.addEventListener('pointerup', endLook); canvas.addEventListener('pointercancel', endLook);
}
document.querySelectorAll('[data-touch="enter"] span').forEach(el => el.textContent = '上车');

/* ---------------- resize ---------------- */
function onResize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight); }
}
window.addEventListener('resize', onResize);

/* ---------------- mission hub + city assembly ---------------- */
function buildGarage() {
  const y = groundAt(GARAGE.x, GARAGE.z);
  // painted motor-pool bay on the west sidewalk
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 7.2), new THREE.MeshBasicMaterial({ color: 0x071820, transparent: true, opacity: .88, toneMapped: false }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(GARAGE.x, y + .025, GARAGE.z); pad.name = 'garage-pad'; cityGroup.add(pad);
  const trimParts = [];
  for (const sx of [-1, 1]) trimParts.push(box(.06, .035, 7.2, GARAGE.x + sx * 2.6, y + .05, GARAGE.z, '#43f5a0'));
  for (const sz of [-1, 1]) trimParts.push(box(5.2, .035, .06, GARAGE.x, y + .05, GARAGE.z + sz * 3.6, '#43f5a0'));
  trimParts.push(box(2.6, .03, .12, GARAGE.x, y + .06, GARAGE.z - 2.15, '#57f4ff'));
  trimParts.push(box(2.6, .03, .12, GARAGE.x, y + .06, GARAGE.z + 2.15, '#57f4ff'));
  const trim = new THREE.Mesh(mergeGeometries(trimParts, false), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  trim.name = 'garage-trim'; cityGroup.add(trim);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.72, 28), new THREE.MeshBasicMaterial({ color: 0x43f5a0, transparent: true, opacity: .62, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(GARAGE.x, y + .04, GARAGE.z); ring.name = 'garage-ring'; cityGroup.add(ring);
  // sign gantry facing the road
  const posts = [];
  for (const sz of [-1, 1]) posts.push(box(.14, 3.3, .14, -13.28, y + 1.65, GARAGE.z + sz * 2.15, '#1c3442'));
  posts.push(box(.18, .14, 4.7, -13.28, y + 3.28, GARAGE.z, '#1c3442'));
  const postMesh = new THREE.Mesh(mergeGeometries(posts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .45 }));
  postMesh.name = 'garage-posts'; cityGroup.add(postMesh);
  const tex = signTexture('GARAGE', '#43f5a0', false);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.24), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  sign.position.set(-13.19, y + 3.28, GARAGE.z); sign.rotation.y = Math.PI / 2; sign.name = 'garage-sign'; cityGroup.add(sign);
  const subTex = signTexture('换车点', '#57f4ff', false);
  const sub = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .6), new THREE.MeshBasicMaterial({ map: subTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.FrontSide }));
  sub.position.set(-13.18, y + 2.42, GARAGE.z); sub.rotation.y = Math.PI / 2; sub.name = 'garage-sub-sign'; cityGroup.add(sub);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0x43f5a0, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(-12.9, y + 3.3, GARAGE.z); glow.scale.set(7, 4, 1); cityGroup.add(glow);
  landmarks.garage = { x: GARAGE.x, z: GARAGE.z, sign: 'GARAGE', spawnX: GARAGE.spawnX, spawnZ: GARAGE.spawnZ };
}

function buildCars() {
  buildGarage();
  // parked near spawn
  spawnParkedCar(4, 38, 0, 'sports', '#57f4ff');
  spawnParkedCar(-4, 52, Math.PI, 'sedan', '#d8a23a');
  spawnParkedCar(4, -42, 0, 'van', '#9fb3c8');
  spawnParkedCar(-4, 42, 0, 'sedan', '#7a1f2b');
  spawnParkedCar(88, -42, Math.PI / 2, 'sports', '#ff3f9a');
  spawnParkedCar(-88, -42, 0, 'taxi', '#e8b93a');
  // H22 mobile LOD: 9 moving cars instead of 11. Mobile draw calls were
  // brushing the 120 cap and each sedan costs several calls; nine still keeps
  // the avenue alive while leaving room for the six awnings.
  for (let i = 0; i < (IS_MOBILE ? 9 : 26); i++) spawnTrafficCar();
}
function buildPeds() {
  // H21 mobile LOD: 20 walkers instead of 22. The two far sidewalk spawns pay
  // for the new storefront props/atlas while keeping the street populated.
  for (let i = 0; i < (IS_MOBILE ? 12 : 36); i++) spawnPed();
  const walkZs = IS_MOBILE ? [18, 42, 66] : [18, 30, 42, 54, 66];
  for (const z of walkZs) {
    spawnPedAt(rand(12, 26), z + rand(-3, 3));
    spawnPedAt(-rand(10.5, 13), z + rand(-3, 3));
  }
  const crossZs = IS_MOBILE ? [28, 48] : [8, 28, 48, 68];
  for (const z of crossZs) spawnPedAt(rand(-7.5, 7.5), z);
}

/* ---------------- boot ---------------- */
let gameTime = 0;
let startedTime = 0;
function setLoad(p, text) {
  $('loadFill').style.width = p + '%';
  if (text) $('loadStatus').textContent = text;
}
async function nextFrame() { return new Promise(r => requestAnimationFrame(r)); }
async function boot() {
  setLoad(6, '正在铺设电路…'); await nextFrame();
  buildGround();
  setLoad(24, '正在生成街区…'); await nextFrame();
  buildBuildings();
  setLoad(48, '正在点亮霓虹…'); await nextFrame();
  buildStreetlights(); buildPark(); buildCityLights(); buildStreetProps(); buildHarborEdge(); buildLandmarks(); buildMarket(); buildShops();
  setLoad(62, '正在准备车辆…'); await nextFrame();
  buildPlayerModel(); buildCars(); buildPeds(); initPickups(); createBeacon();
  setLoad(82, '正在校准镜头…'); await nextFrame();
  setupHUD(); setEnterLabel(false);
  player.pos.set(0, .28, 24); player.heading = 0; player.group.position.copy(player.pos); player.group.rotation.y = player.heading;
  camera.position.set(0, 8, 16); camera.lookAt(0, 1, 30);
  setLoad(100, '城市已就绪'); $('startBtn').hidden = false;
  startedTime = performance.now();
  requestAnimationFrame(loop);
}
function startGame() {
  if (gameStarted) return;
  gameStarted = true;
  $('loading').hidden = true;
  $('hud').hidden = false;
  if (hasTouch) $('touch').hidden = false;
  initAudio();
  document.body.classList.add('started');
  if (!IS_MOBILE) { try { canvas.requestPointerLock && canvas.requestPointerLock(); } catch (e) { } }
  toast('欢迎来到霓虹港 · 蓝圈接任务 · 西侧夜市和两家小店可进入');
  if (rain) rain.visible = true;
  camYaw = player.heading + Math.PI; camPitch = .30; camDist = 6.6;
  camTarget.copy(player.pos).add(new THREE.Vector3(0, 1.45, 0));
  camera.position.set(0, 8, 16);
}
$('startBtn').addEventListener('click', startGame);
$('resumeBtn').addEventListener('click', togglePause);
$('pauseHelp').addEventListener('click', () => { $('pause').hidden = true; paused = false; if (audio) audio.ctx.resume(); toggleHelp(); });
$('helpClose').addEventListener('click', () => { $('helpPanel').hidden = true; if (gameStarted && !IS_MOBILE) { try { canvas.requestPointerLock && canvas.requestPointerLock(); } catch (e) { } } });
$('respawnBtn').addEventListener('click', respawn);
document.querySelectorAll('[data-car]').forEach(btn => btn.addEventListener('click', () => chooseGarageCar(btn.dataset.car)));
$('garageClose').addEventListener('click', closeGarage);
$('touchGarage').addEventListener('click', () => openGarage());
$('touchHorn').addEventListener('click', () => honk());
$('touchMarket').addEventListener('click', () => { if (nearJobBoard()) startShopJob(); else if (nearestVendor()) buyVendor(); else enterPortal(); });
$('mapClose').addEventListener('click', closeMap);
$('radarWrap').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggleMap(); });
$('mapPanel').addEventListener('click', (e) => { if (e.target === $('mapPanel')) closeMap(); });
$('soundChip').addEventListener('click', () => toggleSettings());
$('settingsClose').addEventListener('click', closeSettings);
$('muteToggle').addEventListener('click', () => toggleMute());
$('settings').addEventListener('click', (e) => { if (e.target === $('settings')) closeSettings(); });
for (const [id, key] of [['volMaster', 'volume'], ['volEngine', 'engine'], ['volSfx', 'sfx']]) {
  $(id).addEventListener('input', () => setAudioSetting(key, $(id).value));
  $(id).addEventListener('change', () => saveAudioSettings());
}
loadAudioSettings();

/* main loop */
let last = 0;
let fps = 60, fpsAvg = 60, perfAccum = 0, perfFrames = 0;
function setPixelRatio(pr) {
  pixelRatio = clamp(pr, .9, MAX_PR);
  renderer.setPixelRatio(pixelRatio);
  if (composer) composer.setPixelRatio(pixelRatio);
}
function updatePerformance(rawDt) {
  if (!gameStarted || paused || garageOpen || mapOpen || settingsOpen || player.dead || manualMode) return;
  perfAccum += Math.min(.5, Math.max(.001, rawDt)); perfFrames++;
  if (perfAccum < 2) return;
  fps = perfFrames / perfAccum; fpsAvg = fpsAvg * .65 + fps * .35;
  perfAccum = 0; perfFrames = 0;
  if (fpsAvg < 26 && pixelRatio > .9) setPixelRatio(pixelRatio - .15);
  else if (fpsAvg > 52 && pixelRatio < Math.min(devicePixelRatio || 1, MAX_PR)) setPixelRatio(pixelRatio + .1);
}
function loop(ts) {
  if (!last) last = ts;
  const rawDt = (ts - last) / 1000; last = ts;
  let dt = Math.min(.05, rawDt);
  if (gameStarted) {
    if (!manualMode) {
      gameTime += dt;
      if (!paused && !garageOpen && !mapOpen && !settingsOpen && !player.dead) {
      if (player.inCar) { playerCar = player.inCar; updatePlayerCar(dt); }
      else { playerCar = null; updatePlayerOnFoot(dt); }
      if (mobile.shooting) shoot();
      updateSignals(dt); updateTraffic(dt); updatePolice(dt); updatePeds(dt); updateBulletsAndPickups(dt); updateMission(dt);
      updateAudio(dt);
      }
    }
    updateCamera(dt);
    updateHUD(dt);
    updateEffects(dt);
    updateTracers(dt);
    if (player.hurtFlash > 0) player.hurtFlash -= dt;
  } else {
    updateCamera(dt);
  }
  updateRain(dt);
  updatePerformance(rawDt);
  if (composer) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
function updateTracers(dt) {
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i]; t.life -= dt; t.line.material.opacity = clamp(t.life / t.max, 0, 1);
    if (t.life <= 0) { scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); tracers.splice(i, 1); }
  }
}
function updateBulletsAndPickups(dt) {
  updatePickups(dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
  if (player.shootCool > 0) player.shootCool -= dt;
  if (player.dead) return;
  // health regen very slow
  if (player.hp < 100 && !player.inCar) player.hp = Math.min(100, player.hp + dt * .35);
}

window.__NH = {
  player, camera, scene, renderer,
  get playerCar() { return playerCar; },
  get wanted() { return wanted; },
  get heat() { return heat; },
  get fps() { return +fpsAvg.toFixed(1); },
  get pixelRatio() { return pixelRatio; },
  get mission() { return mission; },
  get missionCar() { return missionCar; },
  get cops() { return cops; },
  get traffic() { return traffic; },
  get parked() { return parked; },
  get peds() { return peds; },
  get started() { return gameStarted; },
  get paused() { return paused; },
  get pickups() { return pickupData; },
  get solids() { return solids; },
  get buildings() { return buildings; },
  get keys() { return keys; },
  get mobile() { return mobile; },
  get camYaw() { return camYaw; },
  get camPitch() { return camPitch; },
  get shotCount() { return shotCount; },
  get hitReact() { return { stunMin: .25, stunMax: .45, ...hitReactStats }; },
  get missionStreak() { return missionStreak; },
  get taxiPed() { return taxiPed; },
  get landmarks() { return landmarks; },
  get market() { return { ...MARKET, vendors: marketVendors.map(v => ({ x: v.x, z: v.z, name: v.name, price: v.price })) }; },
  get marketVendors() { return marketVendors; },
  get shops() { return { list: SHOPS.map(sh => ({ id: sh.id, sign: sh.sign, x: sh.x, z: sh.z, w: sh.w, d: sh.d, entrance: { ...sh.entrance } })), vendors: shopVendors.map(v => ({ x: v.x, z: v.z, name: v.name, price: v.price, shop: v.shop, venue: v.venue })) }; },
  get shopJobs() { return { list: SHOP_JOBS.map(j => ({ id: j.id, name: j.name, reward: j.reward, limit: j.limit, board: { ...j.board } })), boards: shopJobBoards.map(b => ({ id: b.id, name: b.name, x: b.x, z: b.z })) }; },
  get garage() { return { ...GARAGE, open: garageOpen, loaner: garageLoaner }; },
  get garageOpen() { return garageOpen; },
  get mapOpen() { return mapOpen; },
  get settingsOpen() { return settingsOpen; },
  get audioSettings() { return { ...audioSettings }; },
  get audioState() {
    const d = nearestCopDistance();
    return {
      ready: !!audio,
      state: audio ? audio.ctx.state : 'none',
      volume: audioSettings.volume,
      muted: audioSettings.muted,
      engineMix: audioSettings.engine,
      sfxMix: audioSettings.sfx,
      masterGain: audio ? +audio.master.gain.value.toFixed(4) : 0,
      engineBusGain: audio && audio.engineBus ? +audio.engineBus.gain.value.toFixed(3) : 0,
      sfxBusGain: audio && audio.sfxBus ? +audio.sfxBus.gain.value.toFixed(3) : 0,
      engineGain: audio ? +audio.engineGain.gain.value.toFixed(4) : 0,
      engineFreq: audio ? +audio.engine.frequency.value.toFixed(1) : 0,
      sirenGain: audio ? +audio.sirenGain.gain.value.toFixed(5) : 0,
      nearestCop: Number.isFinite(d) ? +d.toFixed(1) : null
    };
  },
  get hornCount() { return hornCount; },
  get brakeLightColor() { return '#' + brakeGlowMat.color.getHexString(); },
  get brakeLightOpacity() { return brakeGlowMat.opacity; },
  get vehicleStats() { return VEHICLE_STATS; }
};
globalThis.__H17 = { stunMin: .25, stunMax: .45, stats: hitReactStats };
globalThis.__H25 = {
  cycle: SIGNAL_CYCLE, green: SIGNAL_GREEN, amber: SIGNAL_AMBER, offset: SIGNAL_OFFSET,
  get heads() { return signalHeads.length; },
  get lenses() { return signalLensMesh ? signalLensMesh.count : 0; },
  mobile: IS_MOBILE
};
__NH.signals = {
  get clock() { return +signalClock.toFixed(3); },
  get heads() { return signalHeads.length; },
  get lenses() { return signalLensMesh ? signalLensMesh.count : 0; },
  stateAt: (i, j) => signalStateAt(i, j),
  setClock: (v) => { signalClock = ((v % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE; updateSignals(0); },
  setTraffic: (i, j, dir) => spawnTrafficCar(i, j, dir),
  clearTraffic: () => { for (const c of traffic) removeCar(c); traffic.length = 0; }
};
__NH.completeMission = () => completeMission();
__NH.failMission = () => failMission();
__NH.step = (seconds) => {
  manualMode = true; gameStarted = true;
  let t = Math.min(30, Math.max(0, seconds));
  while (t > 0.0001) {
    const dt = Math.min(.033, t); t -= dt;
    gameTime += dt;
    if (!paused && !garageOpen && !mapOpen && !settingsOpen && !player.dead) {
      if (player.inCar) { playerCar = player.inCar; updatePlayerCar(dt); } else { playerCar = null; updatePlayerOnFoot(dt); }
      if (mobile.shooting) shoot();
      updateSignals(dt); updateTraffic(dt); updatePolice(dt); updatePeds(dt); updateBulletsAndPickups(dt); updateMission(dt); updateAudio(dt);
    }
    updateCamera(dt); updateHUD(dt); updateEffects(dt); updateTracers(dt);
  }
  if (composer) composer.render(); else renderer.render(scene, camera);
};
__NH.autoStep = (v) => { manualMode = !!v; };
__NH.look = (yaw, pitch = .32, dist = 11.6) => { camYaw = yaw; camPitch = pitch; camDist = dist; lookTimer = 0; };
__NH.crime = (n) => crime(n);
__NH.shoot = () => shoot();
__NH.startMission = () => startMission();
__NH.hurt = (n) => hurtPlayer(n);
__NH.respawn = () => respawn();
__NH.spawnCop = () => spawnCopCar();
__NH.setMissionsDone = (n) => { missionsDone = Math.max(0, n | 0); missionCooldown = 0; };
__NH.enterMissionCar = () => { if (missionCar) { enterCar(missionCar); camYaw = missionCar.heading + Math.PI; } };
__NH.spawnVehicle = (type, x = 10, z = 10, heading = 0) => spawnParkedCar(x, z, heading, type);
__NH.enterNearest = () => enterCar(nearestCar(6));
__NH.exitCar = () => exitCar(true);
__NH.smashCar = (n = 999) => { if (playerCar) damageCar(playerCar, n); };
__NH.honk = () => honk();
__NH.spawnPedAt = (x, z, kind) => spawnPedAt(x, z, kind);
__NH.damagePed = (p, n) => damagePed(p, n);
__NH.provokePeds = (x, z, r) => provokePeds(x, z, r);
__NH.nearVendor = () => nearestVendor();
__NH.nearJobBoard = () => nearJobBoard();
__NH.startShopJob = (j) => startShopJob(j || nearJobBoard());
__NH.nearMarket = () => nearMarketEntrance();
__NH.enterMarket = () => enterMarket();
__NH.portal = () => portalAt();
__NH.nearShop = (id) => !!nearShopEntrance(id);
__NH.enterShop = (id) => enterShop(id);
__NH.buyVendor = (v) => buyVendor(v || nearestVendor());
__NH.openGarage = (force = true) => openGarage(force);
__NH.closeGarage = () => closeGarage();
__NH.chooseGarageCar = (type) => chooseGarageCar(type);
__NH.openMap = () => openMap();
__NH.closeMap = () => closeMap();
__NH.toggleMap = () => toggleMap();
__NH.drawMap = () => drawMap();
__NH.openSettings = () => openSettings();
__NH.closeSettings = () => closeSettings();
__NH.toggleSettings = () => toggleSettings();
__NH.setAudioSetting = (k, v) => setAudioSetting(k, v);
__NH.toggleMute = (force) => toggleMute(force);
__NH.setWanted = (n) => { wanted = clamp(n | 0, 0, 5); heat = 0; heatGrace = n ? ESCAPE_GRACE : 0; };
__NH.teleport = (x, z, inCar = false) => {
  if (inCar) {
    if (!player.inCar) enterCar(nearestCar(50));
    if (player.inCar) { player.inCar.pos.set(x, groundAt(x, z) + .02, z); player.pos.copy(player.inCar.pos); syncVehicle(player.inCar); }
  } else {
    player.pos.set(x, groundAt(x, z), z); player.group.position.copy(player.pos); player.group.visible = true;
    playerRim.visible = true; playerRim.position.set(x, player.pos.y + 1.55, z);
  }
  camTarget.copy(player.pos).add(new THREE.Vector3(0, 1.45, 0));
};
__NH.setKeys = (obj) => { for (const k in keys) keys[k] = false; Object.assign(keys, obj); };
boot();
