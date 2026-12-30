/* The land: one baked height grid drives the terrain mesh, the grass, the shoreline and every object placed on it,
   so what you see and what you touch are the same surface. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

/* ---------- noise ---------- */
export function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) | 0;
  n = Math.imul(n ^ n >>> 13, 1274126177); n ^= n >>> 16;
  return (n >>> 0) / 4294967295;
}
export function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), u), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v);
}
function fbm(x, z, oct = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); n += a; a *= 0.5; f *= 2.03; } return s / n; }

/* ---------- seasons ---------- */
export const SEASONS = [
  { name: 'Spring', place: 'Meadow', sand: 0x9c8a68, grassA: 0x687a3a, grassB: 0x465c2c, dirt: 0x54452f, rock: 0x6c6a64, bed: 0x4a5a4c, waterN: 0x0f2a44, waterD: 0x1f6f86, tree: 'mixed', leaves: [0x6e8a3c, 0x557536, 0xe2c0c8], needles: 0x3b5636, tip: 0xa3a862, petals: [0xe8d56a, 0xe9e6de, 0xb884b4], bloom: 1, grass: 1, nightTop: 0x070d22, nightBot: 0x24345c, nightFog: 0x1d2a48, dayTop: 0x2b63ad, dayBot: 0x9dbdd8, dayFog: 0xa9bfd0, rabbits: 1, wolves: 1, drain: 1, fur: 0x9b8468, weather: 'petals', density: 1 },
  { name: 'Summer', place: 'Coast', sand: 0xbca57c, grassA: 0x948a52, grassB: 0x5f7038, dirt: 0x6e583a, rock: 0x7c7264, bed: 0x5a7466, waterN: 0x0d3044, waterD: 0x1b8a94, tree: 'broad', leaves: [0x5a7a36, 0x4a6a30, 0x6c833e], needles: 0x3f5a32, tip: 0xc2ae74, petals: [0xc44a38, 0x5a70b8, 0xdcc25a], bloom: 0.8, grass: 1.15, nightTop: 0x0a1026, nightBot: 0x33375e, nightFog: 0x262c4c, dayTop: 0x2766b0, dayBot: 0xa9c6da, dayFog: 0xb6c6cd, rabbits: 0.9, wolves: 1, drain: 1.1, fur: 0xa88a5e, weather: 'pollen', density: 0.75 },
  { name: 'Autumn', place: 'Wood', sand: 0x8f7d5c, grassA: 0x877a4c, grassB: 0x5d5a34, dirt: 0x553c26, rock: 0x66605a, bed: 0x4c5548, waterN: 0x10283c, waterD: 0x2a6478, tree: 'broad', leaves: [0xa8602a, 0xb8873a, 0x8a4028], needles: 0x3a5230, tip: 0xb39a66, petals: [0xb5602a, 0xd9a040, 0x8a5ab0], bloom: 0.25, grass: 0.95, nightTop: 0x080c20, nightBot: 0x352f52, nightFog: 0x282a42, dayTop: 0x3b6ca4, dayBot: 0xc2c2ba, dayFog: 0xbdb8aa, rabbits: 0.9, wolves: 1.5, drain: 1.15, fur: 0x8a7052, weather: 'leaves', density: 1.2 },
  { name: 'Winter', place: 'Reach', sand: 0xcdd6e0, grassA: 0xdce3ec, grassB: 0xc4d0de, dirt: 0xdbe4ef, rock: 0x5c626c, bed: 0x4a6078, waterN: 0x0a2038, waterD: 0x2a5f86, tree: 'pine', leaves: [0xdfe8f2, 0xc8d6e6, 0xf2f6fb], needles: 0x3a5448, tip: 0xa8976e, petals: [0xffffff, 0xffffff, 0xffffff], bloom: 0, grass: 0.32, nightTop: 0x04091c, nightBot: 0x16294c, nightFog: 0x15243f, dayTop: 0x2f669f, dayBot: 0xa6c0d6, dayFog: 0xaebfce, rabbits: 0.65, wolves: 2, drain: 1.3, fur: 0xf2f3f7, weather: 'snow', density: 1 }
];
/* the big animals of each season in the northern woods: kind, how many, how many of them young */
const FAUNA = [[['boar', 6, 3], ['boar', 5, 2], ['bison', 6, 1]], [['bear', 3, 2], ['bear', 1], ['bear', 1], ['boar', 5, 3]], [['bison', 9, 2], ['bison', 7, 2], ['boar', 6, 3], ['bear', 1]], [['mammoth', 6, 2], ['mammoth', 3, 1], ['bison', 5, 1]]];
/* another land, with the animals that really live there and the fox that belongs to it */
export const BIOMES = [
  { ...SEASONS[1], name: 'Serengeti', where: 'East Africa', about: 'Open grass to the horizon and flat-topped trees. Zebra herds, elephant families, the lions that live on the zebra, and the jackals that live on what the lions leave.', season: 1, tree: 'open', density: 0.2, grass: 1.25, bloom: 0.15, sand: 0xc2a070, grassA: 0xb49c58, grassB: 0x8f8848, dirt: 0x8a5a3a, rock: 0x7a6858, leaves: [0x6e7c3a, 0x7a8240, 0x5f7034], tip: 0xd8c27c, dayTop: 0x2f6cb4, dayBot: 0xc2cfd2, dayFog: 0xc8c8b4, rabbits: 0.55, wolves: 0, deer: 0, drain: 1.15, fur: 0xa8946c, weather: 'pollen',
    fauna: [['zebra', 9, 2], ['lion', 5, 1], ['elephant', 5, 2], ['zebra', 8, 1], ['lion', 4], ['elephant', 4, 1], ['jackal', 2], ['jackal', 2]], fox: { name: 'bat-eared fox', coat: 0x9a8870 } },
  { ...SEASONS[3], name: 'Arctic Tundra', where: 'the far north', about: 'Snow to the horizon, frozen lakes and a low sun. Mammoth and bison that the rest of the world has lost, wolves on the ice, and hares under the snow.', season: 3, density: 0.4, fauna: [['mammoth', 6, 2], ['bison', 7, 2], ['mammoth', 4, 1], ['bison', 5, 1]], fox: { name: 'arctic fox', white: 1 } }];
export const BIOME0 = 1000;
const COLOR_KEYS = ['sand', 'grassA', 'grassB', 'dirt', 'rock', 'bed', 'waterN', 'waterD', 'nightTop', 'nightBot', 'nightFog', 'dayTop', 'dayBot', 'dayFog', 'tip', 'needles'];
export function worldSpec(i) {
  const far = i >= BIOME0, season = far ? BIOMES[(i - BIOME0) % BIOMES.length].season : i % 4, year = far ? Math.floor((i - BIOME0) / BIOMES.length) : Math.floor(i / 4), base = far ? BIOMES[(i - BIOME0) % BIOMES.length] : SEASONS[season], rnd = mulberry32(9001 + i * 7919), col = {};
  COLOR_KEYS.forEach(k => { col[k] = new THREE.Color(base[k]); });
  return {
    index: i, season, year, base, col, far, name: far ? base.name : `${base.name} ${base.place}`, R: far ? 1500 : Math.min(1000 + year * 60, 1240), fauna: far ? base.fauna : FAUNA[season], fox: far ? base.fox : null,
    need: far ? 8 : Math.min(6 + i * 2, 16), rabbits: Math.round((92 + (far ? 3 : year) * 5) * base.rabbits * (far ? 1.4 : 1)), wolves: Math.min(9, Math.round((3 + (far ? 0 : year)) * base.wolves)),
    ox: (rnd() - 0.5) * 4000, oz: (rnd() - 0.5) * 4000, seed: 20261224 + i * 104729
  };
}

/* ---------- renderer, scene, post-processing ---------- */
export const canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.debug.checkShaderErrors = false; /* asking for errors makes the browser wait for every shader in turn */
export const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x2a2548, 0.0045);
export const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 4000);
/* the way a camera sees: bright colours fade toward white, shadows stay deep, nothing glows on its own */
{ const k = 'tonemapping_pars_fragment'; THREE.ShaderChunk[k] = THREE.ShaderChunk[k].replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
    color = max(color * toneMappingExposure, 0.0); float peak = max(color.r, max(color.g, color.b)), l = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(vec3(l), color, 0.92); color = mix(color, vec3(max(l, peak * 0.75)), smoothstep(0.7, 5.0, peak) * 0.7);
    vec3 x = color * 0.92; x = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
    return clamp(x + vec3(0.002, 0.004, 0.009) * (1.0 - x), 0.0, 1.0); }`); }
/* haze belongs to the scene, so it is mixed in before the colours are finished; three does it after, which made it darker on Low */
for (const s of Object.values(THREE.ShaderLib)) if (s.fragmentShader.includes('#include <fog_fragment>') && s.fragmentShader.includes('#include <tonemapping_fragment>')) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#include <fog_fragment>\n#include <tonemapping_fragment>');
renderer.toneMapping = THREE.CustomToneMapping;
renderer.toneMappingExposure = 1.14;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
{ const k = 'shadowmap_pars_fragment', t = THREE.ShaderChunk[k], a = t.indexOf('float getShadow('), b = t.indexOf('// cubeToUV()'); if (a > 0 && b > a) THREE.ShaderChunk[k] = t.slice(0, a) + `float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias; if (shadowCoord.x < 0.0 || shadowCoord.x > 1.0 || shadowCoord.y < 0.0 || shadowCoord.y > 1.0 || shadowCoord.z > 1.0) return 1.0;
    vec2 t = shadowCoord.xy * shadowMapSize - 0.5, f = smoothstep(0.0, 1.0, fract(t)), o = (floor(t) + 0.5) / shadowMapSize, e = vec2(1.0, 0.0) / shadowMapSize.x; float z = shadowCoord.z;
    return mix(mix(texture2DCompare(shadowMap, o, z), texture2DCompare(shadowMap, o + e, z), f.x), mix(texture2DCompare(shadowMap, o + e.yx, z), texture2DCompare(shadowMap, o + e.xx, z), f.x), f.y);
  }
  ` + t.slice(b); }
renderer.shadowMap.autoUpdate = false;
export const hemi = new THREE.HemisphereLight(0x8fa8ff, 0x1c2238, 1.5);
export const sun = new THREE.DirectionalLight(0x9fb4ff, 0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 260 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35;
scene.add(hemi, sun, sun.target); hemi.layers.enable(1); sun.layers.enable(1);

/* uniforms shared by the terrain, grass, water, trees and weather */
export const U = {
  uTime: { value: 0 }, uWind: { value: 1 }, uGround: { value: null }, uGrid: { value: new THREE.Vector3(1, 1, 1) }, uNoise: { value: null },
  uTrail: { value: null }, uFocus: { value: new THREE.Vector2() }, uSnow: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() }, uAurora: { value: 0 }, uCamDist: { value: 7 }, uFine: { value: 1 }
};
export const TRAIL_SPAN = 96;
/* insert code into one of three's built-in materials */
export function patch(mat, key, { uniforms = {}, vHead = '', vBegin = '', vNormal = null, fHead = '', fColor = '', fLight = '', flatNormal = false }) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, uniforms);
    sh.vertexShader = vHead + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vBegin);
    if (vNormal) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', vNormal);
    sh.fragmentShader = fHead + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + fColor).replace('#include <opaque_fragment>', fLight + '\n#include <opaque_fragment>');
    if (flatNormal) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/* how much sun a passing cloud leaves here, the same sum the ground and the leaves use */
export function cloudShade(x, z) { const t = U.uTime.value, u = x * 0.0011 + t * 0.0016, v = z * 0.0011 + t * 0.0009, i = Math.floor((u - Math.floor(u)) * 256), j = Math.floor((v - Math.floor(v)) * 256), n = U.noise[(j * 256 + i) * 4] / 255; return lerp(1, smooth(0.62, 0.42, n), 0.62 * (1 - U.uSnow.value * 0.5)); }

/* a tiling noise picture used for clouds, wind gusts, ground detail and grass density */
U.uNoise.value = (() => {
  const N = 256, data = new Uint8Array(N * N * 4), tile = (x, y, f, s) => { const X = x / N * f, Y = y / N * f, ix = Math.floor(X), iy = Math.floor(Y), u = smooth(0, 1, X - ix), v = smooth(0, 1, Y - iy), h = (a, b) => hash2((a % f) + s, (b % f) + s * 3); return lerp(lerp(h(ix, iy), h(ix + 1, iy), u), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), u), v); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    data[o] = 255 * (tile(x, y, 8, 11) * 0.5 + tile(x, y, 16, 12) * 0.25 + tile(x, y, 32, 13) * 0.15 + tile(x, y, 64, 14) * 0.1);
    data[o + 1] = 255 * (tile(x, y, 32, 21) * 0.4 + tile(x, y, 64, 22) * 0.35 + tile(x, y, 128, 23) * 0.25);
    data[o + 2] = 255 * tile(x, y, 8, 31); data[o + 3] = 255 * hash2(x + 7, y + 91);
  }
  U.noise = data; const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
})();

/* ---------- the height grid ---------- */
export const WATER_Y = 0, SWIM_Y = -0.45, CELL = 2.5;
let grid = null, colors = null, N = 0, HALF = 0;
export const land = { W: null, R: 0, den: null };
export function height(x, z) {
  const gx = (x + HALF) / CELL, gz = (z + HALF) / CELL;
  if (!(gx >= 0 && gz >= 0 && gx < N - 1 && gz < N - 1)) return -8;
  const i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * N + i;
  /* the same two triangles the mesh draws */
  return u + v < 1 ? grid[k] * (1 - u - v) + grid[k + 1] * u + grid[k + N] * v : grid[k + N + 1] * (u + v - 1) + grid[k + N] * (1 - u) + grid[k + 1] * (1 - v);
}
/* in winter the lakes and the sea freeze, and everything can walk on them */
export const ICE_Y = 0.35;
export const surface = (x, z) => { const h = height(x, z); return land.frozen && h < ICE_Y ? ICE_Y : h; };
export function slope(x, z, out) { const e = 0.9; out.set((height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)); return out; }
function rawHeight(W, x, z) {
  const d = Math.hypot(x, z) / W.R, coast = 1 + (fbm(x * 0.006 + W.oz, z * 0.006 + W.ox, 3) - 0.5) * 0.55, fall = smooth(1.0, 0.82, d * coast);
  const wx = x + (fbm(x * 0.008 + 91, z * 0.008 + W.ox, 2) - 0.5) * 70, wz = z + (fbm(x * 0.008 + W.oz, z * 0.008 + 17, 2) - 0.5) * 70;
  const region = fbm(wx * 0.0032 + W.ox, wz * 0.0032 + W.oz, 3), hills = fbm(wx * 0.0125 + W.oz, wz * 0.0125 - W.ox, 4) - 0.42;
  const ridge = 1 - Math.abs(2 * fbm(wx * 0.0065 + 33 + W.ox, wz * 0.0065 - 12 + W.oz, 4) - 1), peak = Math.pow(smooth(0.52, 0.78, region), 1.4) * Math.pow(ridge, 3) * 78;
  const h = 3.2 + hills * 30 * (0.35 + region) + (region - 0.5) * 34 + peak + (fbm(x * 0.06, z * 0.06, 2) - 0.5) * 1.2;
  return h * fall - (1 - fall) * 9;
}
const occupied = new Map();
const OC = 6;
/* claim a round footprint on the ground; false if anything already stands there */
export function claim(x, z, r) {
  const i0 = Math.floor((x - r - 9) / OC), i1 = Math.floor((x + r + 9) / OC), j0 = Math.floor((z - r - 9) / OC), j1 = Math.floor((z + r + 9) / OC);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = occupied.get(i * 4096 + j); if (l) for (const o of l) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false; }
  const k = Math.floor(x / OC) * 4096 + Math.floor(z / OC); if (!occupied.has(k)) occupied.set(k, []); occupied.get(k).push({ x, z, r }); return true;
}
const reserve = (x, z, r) => { const k = Math.floor(x / OC) * 4096 + Math.floor(z / OC); if (!occupied.has(k)) occupied.set(k, []); occupied.get(k).push({ x, z, r }); };
const solids = new Map();
/* something you bump into; if top is given you can also jump onto it */
export function addSolid(x, z, r, top = Infinity, kind = '') { const k = Math.floor(x / 4) * 4096 + Math.floor(z / 4); if (!solids.has(k)) solids.set(k, []); const s = { x, z, r, top, kind }; solids.get(k).push(s); return s; }
export function eachSolid(x, z, fn) { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = solids.get((i + a) * 4096 + j + b); if (l) for (const s of l) if (fn(s) === true) return true; } return false; }

let tiles = [], group = null, cells = [], groundTex = null;
export const world = { group: null, bushes: [], mapCanvas: null };
/* the shape of a land takes a moment to work out, so it is done a few rows at a time and can be started early */
function* shapeLand(index) {
  const W = worldSpec(index);
  const chunks = Math.ceil((W.R * 2 + 120) / CELL / 60); N = chunks * 60 + 1, HALF = (N - 1) * CELL / 2;
  /* the den goes on gentle ground near the middle, and that ground is levelled before anything is built */
  const rng = mulberry32(W.seed);
  let den = { x: 0, z: 0, y: 4 }, best = Infinity;
  for (let k = 0; k < 500; k++) {
    const a = rng() * TAU, r = rng() * W.R * 0.3, x = Math.sin(a) * r, z = Math.cos(a) * r, h = rawHeight(W, x, z); if (h < 3 || h > 12) continue;
    const s = Math.abs(rawHeight(W, x + 9, z) - h) + Math.abs(rawHeight(W, x - 9, z) - h) + Math.abs(rawHeight(W, x, z + 9) - h) + Math.abs(rawHeight(W, x, z - 9) - h) + r * 0.004; if (s < best) { best = s; den = { x, z, y: h }; }
  }
  const face = rng() * TAU; den.face = face; den.door = { x: den.x + Math.sin(face) * 4.4, z: den.z + Math.cos(face) * 4.4 };
  const grid = new Float32Array(N * N), tex = new Float32Array(N * N * 4), norm = new Float32Array(N * N * 3), colors = new Float32Array(N * N * 3);
  for (let j = 0; j < N; j++) { yield; for (let i = 0; i < N; i++) { const x = i * CELL - HALF, z = j * CELL - HALF, d = Math.hypot(x - den.x, z - den.z), h = rawHeight(W, x, z); grid[j * N + i] = d < 26 ? lerp(den.y, h, smooth(9, 26, d)) : h; } }
  const c = new THREE.Color(), k = W.col, at = (i, j) => grid[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)], snowy = W.season === 3;
  for (let j = 0; j < N; j++) { yield; for (let i = 0; i < N; i++) {
    const o = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, h = grid[o], sx = (at(i + 1, j) - at(i - 1, j)) / (2 * CELL), sz = (at(i, j + 1) - at(i, j - 1)) / (2 * CELL), l = Math.hypot(sx, sz, 1), steep = Math.hypot(sx, sz), n = vnoise(x * 0.035 + 9, z * 0.035), m = vnoise(x * 0.21, z * 0.21);
    norm[o * 3] = -sx / l; norm[o * 3 + 1] = 1 / l; norm[o * 3 + 2] = -sz / l;
    c.copy(k.grassA).lerp(k.grassB, smooth(0.25, 0.75, n * 0.75 + m * 0.25)).lerp(k.dirt, smooth(0.72, 0.9, vnoise(x * 0.018 - 40, z * 0.018 + 7) * 0.7 + m * 0.3) * 0.7);
    c.lerp(k.sand, 1 - smooth(0.9, 2.1, h + (m - 0.5) * 1.1)); if (h < 0) c.lerp(k.bed, smooth(0, -2.6, h));
    c.lerp(k.rock, smooth(snowy ? 0.8 : 0.62, snowy ? 1.2 : 0.95, steep + (m - 0.5) * 0.25)); if (!snowy) c.lerp(k.rock, smooth(26, 36, h) * 0.8);
    if (!snowy && !W.base.nocap) c.lerp(new THREE.Color(0xe8eef4), smooth(40, 48, h + (m - 0.5) * 8) * smooth(1.2, 0.7, steep));
    c.multiplyScalar(0.88 + m * 0.24);
    const dd = Math.hypot(x - den.x, z - den.z); if (dd < 12 && !snowy) c.lerp(k.dirt, smooth(9, 3, dd) * 0.75);
    colors[o * 3] = c.r; colors[o * 3 + 1] = c.g; colors[o * 3 + 2] = c.b; tex.set([c.r, c.g, c.b, h], o * 4);
  } }
  return { W, rng, chunks, N, HALF, grid, tex, norm, colors, den, snowy };
}
let early = null;
export function prepLand(index, ms) { if (early?.index !== index) early = { index, it: shapeLand(index), out: null }; const t = performance.now(); while (!early.out && performance.now() - t < ms) { const r = early.it.next(); if (r.done) early.out = r.value; } return !!early.out; }
export function bakeLand(index) {
  if (group) { group.traverse(o => { if (o.userData.shared) { if (o.isInstancedMesh) o.dispose(); return; } o.geometry?.dispose(); if (o.userData.ownMaterial) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); scene.remove(group); }
  occupied.clear(); solids.clear(); cells = []; world.bushes = [];
  const W = worldSpec(index); land.W = W; land.R = W.R; land.frozen = W.season === 3;
  group = world.group = new THREE.Group(); scene.add(group);
  prepLand(index, Infinity); const { rng, chunks, tex, norm, den, snowy } = early.out; ({ N, HALF, grid, colors } = early.out); early = null;
  stoneMat.color.set(W.base.rock); land.den = den; const c = new THREE.Color(), k = W.col;
  groundTex?.dispose(); groundTex = new THREE.DataTexture(tex, N, N, THREE.RGBAFormat, THREE.FloatType); groundTex.minFilter = groundTex.magFilter = THREE.NearestFilter; groundTex.needsUpdate = true;
  U.uGround.value = groundTex; U.uGrid.value.set(HALF, 1 / CELL, N); U.uSnow.value = snowy ? 1 : 0; water.position.y = snowy ? ICE_Y - 0.02 : WATER_Y; waterMat.transparent = !snowy; waterMat.needsUpdate = true;
  /* terrain in chunks so land behind you is never drawn */
  const idx = []; for (let j = 0; j < 60; j++) for (let i = 0; i < 60; i++) { const a = j * 61 + i, b = a + 61, d = a + 1, e = b + 1; idx.push(a, b, d, b, e, d); }
  /* far away, big blocks are enough; their outer edge keeps every point, so no gap opens beside a detailed neighbour */
  const wideIdx = [], q4 = 6; for (let j = 0; j < 60; j += q4) for (let i = 0; i < 60; i += q4) { const id = (a, b) => (j + b) * 61 + i + a, mid = id(q4 / 2, q4 / 2), ring = []; const edge = (on, f) => { if (on) for (let k = 0; k < q4; k++) ring.push(f(k)); else ring.push(f(0)); }; edge(i === 0, k => id(0, k)); edge(j === 60 - q4, k => id(k, q4)); edge(i === 60 - q4, k => id(q4, q4 - k)); edge(j === 0, k => id(q4 - k, 0)); for (let k = 0; k < ring.length; k++) wideIdx.push(mid, ring[k], ring[(k + 1) % ring.length]); }
  tiles = [];
  for (let cj = 0; cj < chunks; cj++) for (let ci = 0; ci < chunks; ci++) {
    const p = new Float32Array(61 * 61 * 3), nn = new Float32Array(61 * 61 * 3), cc = new Float32Array(61 * 61 * 3); let top = -99;
    for (let j = 0; j <= 60; j++) for (let i = 0; i <= 60; i++) { const g = (cj * 60 + j) * N + ci * 60 + i, o = (j * 61 + i) * 3; p[o] = (ci * 60 + i) * CELL - HALF; p[o + 1] = grid[g]; p[o + 2] = (cj * 60 + j) * CELL - HALF; top = Math.max(top, grid[g]); for (let q = 0; q < 3; q++) { nn[o + q] = norm[g * 3 + q]; cc[o + q] = colors[g * 3 + q]; } }
    if (top < -6) continue;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cc, 3)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, terrainMat); mesh.receiveShadow = true; mesh.layers.enable(1); group.add(mesh); mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; const wide = new THREE.BufferGeometry(); Object.assign(wide.attributes, geo.attributes); wide.setIndex(wideIdx); geo.computeBoundingSphere(); wide.boundingSphere = geo.boundingSphere; tiles.push({ mesh, geo, wide, x: geo.boundingSphere.center.x, z: geo.boundingSphere.center.z });
  }
  /* map picture, one pixel per grid cell */
  const cv = world.mapCanvas = document.createElement('canvas'); cv.width = cv.height = N; const g2 = cv.getContext('2d'), img = g2.createImageData(N, N);
  for (let o = 0; o < N * N; o++) { const h = grid[o]; if (h < 0) c.copy(k.waterD).lerp(k.bed, smooth(-2.5, 0, h) * 0.6); else c.setRGB(colors[o * 3], colors[o * 3 + 1], colors[o * 3 + 2]).multiplyScalar(clamp(0.95 + (grid[o] - grid[Math.max(0, o - 1)]) * 0.12, 0.62, 1.25)); c.convertLinearToSRGB(); img.data[o * 4] = c.r * 255; img.data[o * 4 + 1] = c.g * 255; img.data[o * 4 + 2] = c.b * 255; img.data[o * 4 + 3] = 255; }
  g2.putImageData(img, 0, 0);
  return { W, rng };
}
export const mapPixel = (x, z) => [(x + HALF) / CELL, (z + HALF) / CELL];

const terrainMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'terrain', {
  vHead: 'varying vec3 vAt;\n', vBegin: 'vAt = (modelMatrix * vec4(position, 1.0)).xyz;',
  fHead: 'varying vec3 vAt; uniform sampler2D uNoise, uTrail; uniform vec2 uFocus; uniform float uSnow, uTime, uAurora, uFine; uniform vec3 uSunDir;\nfloat cloudShade(vec2 p) { return mix(1.0, smoothstep(0.62, 0.42, textureLod(uNoise, p * 0.0011 + uTime * vec2(0.0016, 0.0009), 0.0).r), 0.62 * (1.0 - uSnow * 0.5)); }\n',
  fColor: `
    vec4 n1 = texture2D(uNoise, vAt.xz * 0.045), n2 = texture2D(uNoise, vAt.xz * 0.31), n3 = n1; if (uFine > 0.5) n3 = texture2D(uNoise, vAt.zx * 0.011);
    diffuseColor.rgb *= mix(0.72 + n2.g * 0.36 + n1.g * 0.24, 0.93 + n2.g * 0.07 + n1.g * 0.08, uSnow) * (0.9 + n3.r * 0.2);
    /* earth, roots and dead stalks between the blades; far off, the grass closes over them */
    float far = smoothstep(14.0, 70.0, distance(cameraPosition.xz, vAt.xz)), sod = (1.0 - uSnow) * smoothstep(1.5, 2.8, vAt.y); vec2 fineAt = vAt.xz * 1.7; float crumb = texture2D(uNoise, fineAt).g;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.52, 0.5) * (0.45 + crumb * 0.95), sod * (1.0 - far)); diffuseColor.rgb *= 1.0 - sod * far * 0.22 * (0.4 + n2.g);
    diffuseColor.rgb *= mix(1.0, 0.78 + crumb * 0.44, (1.0 - sod) * (1.0 - uSnow) * (1.0 - far)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.02, 0.8), sod * smoothstep(0.45, 0.65, n3.g));
    /* bare rock: beds and cracks, darker in the gullies */
    float stone = smoothstep(17.0, 34.0, vAt.y + (n1.r - 0.5) * 16.0); if (stone > 0.0) { vec2 q1 = vec2(vAt.x + vAt.z * 0.7, vAt.y * 2.4) * 0.0075, q2 = vec2(vAt.z - vAt.x * 0.6, vAt.y * 1.5) * 0.024; float bed = texture2D(uNoise, q1).r * 0.55 + texture2D(uNoise, q2).g * 0.45, crack = smoothstep(0.06, 0.0, abs(texture2D(uNoise, q2 * 0.7 + bed * 0.12).r - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.12 + smoothstep(0.32, 0.68, bed) * 1.15) * (1.0 - crack * 0.5), stone * (1.0 - uSnow * 0.55)); }
    float wet = smoothstep(0.75, 0.05, vAt.y); diffuseColor.rgb *= 1.0 - 0.42 * wet * (1.0 - uSnow * 0.6);
    if (uSnow < 0.5 && vAt.y < 0.02) { float dp = -vAt.y; vec2 cq = vAt.xz * 0.16; float k1 = texture2D(uNoise, cq + uTime * vec2(0.012, 0.009)).g, k2 = texture2D(uNoise, cq * 1.31 - uTime * vec2(0.01, -0.013)).g; float web = pow(1.0 - abs(k1 - k2) * 3.2 , 6.0) * step(abs(k1 - k2), 0.31); diffuseColor.rgb *= (1.0 + 1.1 * web * smoothstep(0.02, 0.35, dp) * smoothstep(4.0, 0.8, dp)) * exp(-dp * vec3(0.42, 0.16, 0.12)); }
    /* tracks pressed into the ground by every animal */
    vec2 away = abs(vAt.xz - uFocus); float seen = 1.0 - smoothstep(40.0, 46.0, max(away.x, away.y));
    if (seen > 0.0 && uFine < 0.5) { float t0 = texture2D(uTrail, vAt.xz / ${TRAIL_SPAN}.0).r; diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.84, 0.82, 0.78), vec3(0.6, 0.7, 0.87), uSnow), t0 * seen); }
    else if (seen > 0.0) {
      vec2 tuv = vAt.xz / ${TRAIL_SPAN}.0; float e = 0.6 / 512.0;
      float t0 = texture2D(uTrail, tuv).r, tx = texture2D(uTrail, tuv + vec2(e, 0.0)).r - texture2D(uTrail, tuv - vec2(e, 0.0)).r, tz = texture2D(uTrail, tuv + vec2(0.0, e)).r - texture2D(uTrail, tuv - vec2(0.0, e)).r;
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.84, 0.82, 0.78), vec3(0.62, 0.72, 0.88), uSnow), t0 * seen);
      diffuseColor.rgb *= 1.0 + clamp(dot(vec2(tx, tz), normalize(uSunDir.xz + 0.001)), -0.5, 0.5) * seen * mix(0.35, 1.3, uSnow);
    }`,
  fLight: `
    outgoingLight *= mix(0.62, 1.0, cloudShade(vAt.xz));
    if (uSnow > 0.5) { /* loose snow glitters as the view moves over it */
      vec3 toEye = normalize(cameraPosition - vAt); vec2 g = floor(vAt.xz * 26.0); float spark = fract(sin(dot(g, vec2(12.98, 78.23))) * 43758.5);
      float turn = fract(spark * 7.0 + dot(toEye.xz, vec2(3.1, 2.3)) * 2.0); float near = 1.0 - smoothstep(6.0, 26.0, distance(cameraPosition, vAt));
      outgoingLight += outgoingLight * step(0.985, spark) * smoothstep(0.8, 1.0, turn) * 3.5 * near * smoothstep(0.9, 1.5, vAt.y);
    }`
});

/* ---------- tracks: a picture of the 96 m around you that animals press into and that slowly recovers ---------- */
const trailRT = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: false }); trailRT.texture.wrapS = trailRT.texture.wrapT = THREE.RepeatWrapping; U.uTrail.value = trailRT.texture;
const trailScene = new THREE.Scene(), trailCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
const fadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.006, 0.006, 0.006), blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false, transparent: true }));
const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.55, '#ccc'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const STAMPS = 160, stamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false, transparent: true }), STAMPS);
const wipes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0, depthTest: false, depthWrite: false, transparent: true }), 40);
[fadeQuad, stamps, wipes].forEach((m, i) => { m.frustumCulled = false; m.renderOrder = i; trailScene.add(m); });
let stampCount = 0, fadeWait = 0, trailFresh = true; const mt = new THREE.Matrix4(), frac = v => v - Math.floor(v);
function stampAt(mesh, n, max, x, z, w, h) { const u = frac(x / TRAIL_SPAN), v = frac(z / TRAIL_SPAN); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const U0 = u + a, V0 = v + b; if (n >= max || U0 + w < 0 || U0 - w > 1 || V0 + h < 0 || V0 - h > 1) continue; mt.makeScale(w * 2, h * 2, 1).setPosition(U0, V0, 0); mesh.setMatrixAt(n++, mt); } return n; }
export function press(x, z, r) { if (Math.abs(x - U.uFocus.value.x) < 44 && Math.abs(z - U.uFocus.value.y) < 44) stampCount = stampAt(stamps, stampCount, STAMPS, x, z, r / TRAIL_SPAN, r / TRAIL_SPAN); }
export function updateTrail(dt, x, z) {
  U.uFocus.value.set(x, z); fadeWait += dt; fadeQuad.visible = fadeWait > 0.11; if (fadeQuad.visible) fadeWait = 0;
  let n = 0; const e = 47.2, t = 0.8 / TRAIL_SPAN, L = 0.5;            /* wipe the border so old tracks never reappear on the far side */
  n = stampAt(wipes, n, 40, x + e, z, t, L); n = stampAt(wipes, n, 40, x - e, z, t, L); n = stampAt(wipes, n, 40, x, z + e, L, t); n = stampAt(wipes, n, 40, x, z - e, L, t);
  wipes.count = n; wipes.instanceMatrix.needsUpdate = true; stamps.count = stampCount; stamps.instanceMatrix.needsUpdate = true;
  const auto = renderer.autoClear, tone = renderer.toneMapping; renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(trailRT); if (trailFresh) { renderer.setClearColor(0, 1); renderer.clear(); trailFresh = false; }
  renderer.render(trailScene, trailCam); renderer.setRenderTarget(null); renderer.autoClear = auto; renderer.toneMapping = tone; stampCount = 0;
}
export const clearTrail = () => { trailFresh = true; };

/* ---------- grass and flowers: grown in small squares of ground around the fox, so only grass in view costs anything ---------- */
Object.assign(U, { uLit: { value: new THREE.Color() }, uLitSun: { value: new THREE.Color() }, uShadow: { value: null }, uShadowAt: { value: sun.shadow.matrix }, uShadowOn: { value: 0 } });
export const turf = new THREE.Group(); scene.add(turf); turf.userData.own = true;
const turfMat = (kind) => patch(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 'turf' + kind, {
  vHead: `#include <packing>
    attribute vec4 aAt; attribute vec4 aHue; attribute vec3 aCol; varying vec3 vCol; uniform float uTime, uWind, uShadowOn; uniform vec2 uFocus; uniform sampler2D uNoise, uTrail, uShadow; uniform mat4 uShadowAt; uniform vec3 uLit, uLitSun, uSunDir; uniform float uSnow;
float cloudShade(vec2 p) { return mix(1.0, smoothstep(0.62, 0.42, textureLod(uNoise, p * 0.0011 + uTime * vec2(0.0016, 0.0009), 0.0).r), 0.62 * (1.0 - uSnow * 0.5)); }\n`,
  vBegin: `float r = aHue.a, dist = distance(aAt.xz, cameraPosition.xz), a = r * 40.0;
    float keep = ${kind === 1 ? 'smoothstep(20.0, 27.0, dist + r * 3.0) * (1.0 - smoothstep(66.0, 80.0, dist))' : '(1.0 - smoothstep(24.0, 32.0, dist - r * 2.0)) * smoothstep(0.5, 1.7, dist)'};
    float up = position.y; vec3 b = position; b.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * b.xz; b *= vec3(1.0, aAt.w, 1.0);
    vec2 gust = textureLod(uNoise, aAt.xz * 0.012 - uTime * vec2(0.035, 0.022) * uWind, 0.0).rb - 0.45; float bend = up * up * aAt.w;
    b.xz += (gust * 1.7 + vec2(sin(uTime * 3.1 + r * 50.0), cos(uTime * 2.7 + r * 70.0)) * 0.06) * bend * uWind;
    vec2 off = aAt.xz - uFocus; if (max(abs(off.x), abs(off.y)) < 44.0) { float t0 = textureLod(uTrail, aAt.xz / ${TRAIL_SPAN}.0, 0.0).r; b.y *= 1.0 - 0.7 * t0; float d = length(off); b.xz += off / (d + 0.01) * smoothstep(1.1, 0.2, d) * up * 0.35; }
    b.y *= keep; transformed = aAt.xyz + b;
    float shade = 1.0; if (uShadowOn > 0.5) { vec4 s = uShadowAt * vec4(aAt.x, aAt.y + 0.3, aAt.z, 1.0); if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0) shade = step(s.z - 0.002, unpackRGBAToDepth(textureLod(uShadow, s.xy, 0.0))); }
    /* light falls away between the stems; blades lit from behind glow, as thin leaves do */
    float open = clamp(up * 2.3, 0.0, 1.0), cloud = cloudShade(aAt.xz); vec3 eye = normalize(aAt.xyz - cameraPosition); float back = pow(max(dot(eye, uSunDir), 0.0), 3.0), low = 1.0 - clamp(uSunDir.y, 0.0, 1.0);
    vec3 light = uLit * mix(${kind === 1 ? '0.55' : '0.26'}, 1.12, open) * mix(0.8, 1.0, cloud) + uLitSun * shade * cloud * mix(0.2, 1.3, open * open);
    vec3 hue = aHue.rgb; ${kind === 2 ? '' : `float kin = fract(r * 17.0 + position.x * 3.0), dry = step(0.8, fract(r * 91.0 + aCol.b)); hue *= mix(vec3(0.82, 0.92, 0.86), vec3(1.14, 1.06, 0.84), kin); hue = mix(hue, vec3(dot(hue, vec3(0.4, 0.5, 0.1))) * vec3(1.75, 1.42, 0.86), dry * 0.75 * (1.0 - uSnow)); hue = mix(hue, vec3(0.34, 0.26, 0.14), aCol.r);`}
    vCol = ${kind === 2 ? '(aCol.r > 0.9 ? hue : aCol.g > 0.9 ? vec3(0.62, 0.4, 0.05) : vec3(0.07, 0.12, 0.03))' : `hue * mix(0.72, ${kind === 1 ? '0.98' : '1.18'}, open)`} * light + hue * uLitSun * shade * cloud * back * open * (0.5 + low);`,
  fHead: 'varying vec3 vCol;\n', fColor: 'diffuseColor.rgb = vCol;'
});
function tuft(blades, spread, width, tall, simple = false) {
  const p = [], ix = [], col = [], rnd = mulberry32(blades * 31 + 3);
  for (let b = 0; b < blades; b++) { const a = (b + rnd() * 0.6) / blades * TAU * 1.62, d = Math.sqrt((b + 0.5) / blades) * spread, x = Math.sin(a) * d, z = Math.cos(a) * d, t = rnd() * TAU, k = 0.6 + rnd() * 0.8, wx = Math.cos(t) * width * k, wz = Math.sin(t) * width * k, h = tall * (0.42 + Math.pow(rnd(), 0.8) * 0.62), lean = 0.12 + rnd() * rnd() * 0.75, lx = Math.sin(t) * h * lean, lz = -Math.cos(t) * h * lean, o = p.length / 3, id = rnd();
    if (simple) { p.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + lx, h, z + lz); for (let i = 0; i < 3; i++) col.push(0, 0, id); ix.push(o, o + 1, o + 2); continue; }     /* distant blades are single triangles */
    p.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x - wx * 0.75 + lx * 0.28, h * 0.58, z - wz * 0.75 + lz * 0.28, x + wx * 0.75 + lx * 0.28, h * 0.58, z + wz * 0.75 + lz * 0.28, x + lx, h * (1 - lean * 0.22), z + lz); for (let i = 0; i < 5; i++) col.push(0, 0, id); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
  if (!simple) { const o = p.length / 3, h = tall * 1.22, s = 0.0022; p.push(-s, 0, 0, s, 0, 0, 0.05, h * 0.82, 0.01, 0.046, h * 0.9, 0, 0.055, h * 0.91, 0.003, 0.058, h * 1.03, 0); for (let i = 0; i < 6; i++) col.push(i < 2 ? 0.3 : 0.7, 0, 0); ix.push(o, o + 1, o + 2, o + 2, o + 4, o + 3, o + 3, o + 4, o + 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
function blossom() {
  const p = [-0.007, 0, 0, 0.007, 0, 0, 0, 0.44, 0], c = [0, 0, 0, 0, 0, 0, 0, 0, 0], ix = [0, 1, 2];
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6, o = p.length / 3; p.push(0, 0.44, 0, Math.cos(a - 0.42) * 0.036, 0.462, Math.sin(a - 0.42) * 0.036, Math.cos(a) * 0.055, 0.452, Math.sin(a) * 0.055, Math.cos(a + 0.42) * 0.036, 0.462, Math.sin(a + 0.42) * 0.036); for (let q = 0; q < 4; q++) c.push(1, 0, 0); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const o = p.length / 3; p.push(0, 0.468, 0); c.push(0, 1, 0); for (let k = 0; k < 5; k++) { const a = k * TAU / 5; p.push(Math.cos(a) * 0.016, 0.463, Math.sin(a) * 0.016); c.push(0, 1, 0); ix.push(o, o + 1 + k, o + 1 + (k + 1) % 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
const PLOTS = [
  { size: 10, gap: 0.37, reach: 33, geo: tuft(17, 0.31, 0.0072, 0.56), mat: turfMat(0), max: 784 },
  { size: 26, gap: 0.92, reach: 82, geo: tuft(15, 0.68, 0.028, 0.55, true), mat: turfMat(1), max: 841 },
  { size: 10, gap: 0.55, reach: 33, geo: blossom(), mat: turfMat(2), max: 361 }
].map(k => ({ ...k, live: new Map(), spare: [] }));
const plotSlope = new THREE.Vector2(), sphereAt = new THREE.Vector3();
function growPlot(k, kind, i, j) {
  const W = land.W, b = W.base; let m = k.spare.pop(); if (!m) { const g = new THREE.InstancedBufferGeometry(); g.index = k.geo.index; Object.assign(g.attributes, k.geo.attributes); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(k.max * 4), 4)); g.setAttribute('aHue', new THREE.InstancedBufferAttribute(new Float32Array(k.max * 4), 4)); g.boundingSphere = new THREE.Sphere(); m = new THREE.Mesh(g, k.mat); turf.add(m); }
  const at = m.geometry.attributes.aAt, hue = m.geometry.attributes.aHue, n = Math.floor(k.size / k.gap), rnd = mulberry32((i * 73856093 ^ j * 19349663 ^ kind * 83492791) >>> 0), c = new THREE.Color(); let q = 0, lo = 1e9, hi = -1e9;
  const list = []; for (let o = 0; o < n * n; o++) list.push(o); for (let o = list.length - 1; o > 0; o--) { const z = Math.floor(rnd() * (o + 1)); [list[o], list[z]] = [list[z], list[o]]; }      /* shuffled, so showing fewer still covers the ground evenly */
  for (const o of list) { if (q >= k.max) break; const x = i * k.size + ((o % n) + 0.5 + (rnd() - 0.5) * 0.75) * k.size / n, z = j * k.size + (Math.floor(o / n) + 0.5 + (rnd() - 0.5) * 0.75) * k.size / n, r = rnd(), h = height(x, z); if (h < 1.35 + r * 0.6 || h > 30 + r * 5) continue; slope(x, z, plotSlope); if (plotSlope.length() > 0.62 + r * 0.25) continue; if (land.dens?.some(d => Math.hypot(d.x - x, d.z - z) < 3.3 || Math.hypot(d.door.x - x, d.door.z - z) < 1.7)) continue;
    const edge = smooth(1.4, 2.6, h), wide = vnoise(x * 0.045 + 7, z * 0.045); if (kind === 2) { if (rnd() > b.bloom * 0.5 * smooth(0.44, 0.7, vnoise(x * 0.05 + 70, z * 0.05))) continue; c.set(b.petals[r < 0.4 ? 0 : r < 0.75 ? 1 : 2]); } else { if (W.season === 3 && rnd() > 0.24) continue; if (b.grass < 0.6 && rnd() > b.grass * 1.7) continue; groundColor(x, z, c); const patchy = vnoise(x * 0.16 + 30, z * 0.16); c.lerp(W.col.tip, 0.06 + 0.3 * patchy * rnd()); c.multiplyScalar(0.8 + patchy * 0.26 + rnd() * 0.16); }
    at.setXYZW(q, x, h - 0.02, z, (0.55 + 0.62 * wide + 0.3 * (vnoise(x * 0.3, z * 0.3 + 9) - 0.5) + (rnd() - 0.5) * 0.3) * lerp(0.55, 1, edge) * Math.min(1.12, 0.75 + b.grass * 0.28)); hue.setXYZW(q, c.r, c.g, c.b, r); lo = Math.min(lo, h); hi = Math.max(hi, h); q++; }
  at.needsUpdate = hue.needsUpdate = true; m.userData.full = q; m.geometry.instanceCount = q; m.visible = q > 0; if (q) m.geometry.boundingSphere.set(sphereAt.set((i + 0.5) * k.size, (lo + hi) / 2, (j + 0.5) * k.size), Math.hypot(k.size * 0.75, (hi - lo) / 2 + 1)); return m;
}
function groundColor(x, z, c) { const i = clamp(Math.round((x + HALF) / CELL), 0, N - 1), j = clamp(Math.round((z + HALF) / CELL), 0, N - 1), o = (j * N + i) * 3; return c.setRGB(colors[o], colors[o + 1], colors[o + 2]); }
export function dressGrass() { PLOTS.forEach(k => { k.live.forEach(m => { m.visible = false; k.spare.push(m); }); k.live.clear(); }); }
export function aimGrass(x, z, yaw, share) {
  U.uShadow.value = sun.shadow.map?.texture ?? null; U.uShadowOn.value = sun.shadow.map ? 1 : 0;
  PLOTS.forEach((k, kind) => { if (kind === 2 && !land.W.base.bloom) return; const n = Math.ceil(k.reach / k.size), ci = Math.floor(x / k.size), cj = Math.floor(z / k.size), first = k.live.size === 0, want = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const X = (ci + i + 0.5) * k.size, Z = (cj + j + 0.5) * k.size, d = Math.hypot(X - x, Z - z); if (d < k.reach + k.size * 0.6) want.push([d, ci + i, cj + j]); }
    const keep = new Set(want.map(w => w[1] + ',' + w[2])); k.live.forEach((m, key) => { if (!keep.has(key)) { m.visible = false; k.spare.push(m); k.live.delete(key); } }); want.sort((a, b) => a[0] - b[0]); let made = 0; for (const [, i, j] of want) { const key = i + ',' + j; if (k.live.has(key)) continue; k.live.set(key, growPlot(k, kind, i, j)); if (!first && ++made >= 2) break; } k.live.forEach(m => { m.geometry.instanceCount = Math.ceil(m.userData.full * share); }); });
}

/* ---------- trees, bushes, rocks, logs ---------- */
/* leaf pictures are painted here: colour is filled edge to edge and only the alpha is cut out, so there are no dark fringes */
function leafTexture(draw) {
  const S = 256, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d'); }, col = mk(), alp = mk(); col.fillStyle = '#b8b8b8'; col.fillRect(0, 0, S, S); draw(col, alp, S);
  const a = col.getImageData(0, 0, S, S), b = alp.getImageData(0, 0, S, S); for (let i = 3; i < a.data.length; i += 4) a.data[i] = b.data[i];
  for (let y = S - 6; y < S; y++) for (let x = 0; x < 6; x++) { const o = (y * S + x) * 4; a.data[o] = a.data[o + 1] = a.data[o + 2] = 235; a.data[o + 3] = 255; }     /* one solid corner, used by trunks */
  const t = new THREE.DataTexture(new Uint8Array(a.data.buffer), S, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const SOLID_UV = [2.5 / 256, 253.5 / 256];
const leafTex = leafTexture((c, a, S) => { /* a spray of twigs, each carrying many small leaves */
  const r = mulberry32(8), leaf = (x, y, t, l, v) => { for (const g of [c, a]) { g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = g === c ? `rgb(${v * 0.97 | 0},${v},${v * 0.9 | 0})` : '#fff'; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.1, -l * 0.95, l, 0); g.quadraticCurveTo(-l * 0.1, l * 0.95, -l, 0); g.fill(); g.restore(); } };
  const twigs = []; for (let i = 0; i < 26; i++) { const an = r() * TAU, d = Math.sqrt(r()) * S * 0.34; twigs.push([S / 2 + Math.cos(an) * d, S / 2 + Math.sin(an) * d, an + (r() - 0.5) * 1.6, S * (0.1 + r() * 0.09)]); }
  for (const g of [c, a]) { g.lineCap = 'round'; g.strokeStyle = g === c ? '#4a4034' : '#fff'; g.lineWidth = 1.6; for (const [x, y, t, l] of twigs) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); } }
  for (const [x, y, t, l] of twigs) for (let k = 0; k < 17; k++) { const f = r(), s = r() < 0.5 ? 1 : -1, q = 3.6 + r() * 4.4, off = 2 + r() * 8; leaf(x + Math.cos(t) * l * f - Math.sin(t) * off * s, y + Math.sin(t) * l * f + Math.cos(t) * off * s, t + s * (0.5 + r() * 0.8), q, 96 + r() * 150 | 0); } });
const needleTex = leafTexture((c, a, S) => { const r = mulberry32(9); for (const g of [c, a]) { g.lineCap = 'round'; g.strokeStyle = g === c ? '#6a5a4a' : '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, S * 0.06); g.stroke(); }
  const spray = (x, y, an, len) => { for (let k = 0; k < len; k += 3.1) for (const s of [-1, 1]) { const px = x + Math.cos(an) * k, py = y + Math.sin(an) * k, l = 15 * (1 - k / len * 0.55) * (0.8 + r() * 0.5), t = an + s * (0.75 + r() * 0.3), v = 120 + r() * 135 | 0; for (const g of [c, a]) { g.strokeStyle = g === c ? `rgb(${v},${v},${v})` : '#fff'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(t) * l, py + Math.sin(t) * l); g.stroke(); } } };
  spray(S / 2, S, -Math.PI / 2, S * 0.94); for (let i = 0; i < 11; i++) { const y = S * (0.93 - i * 0.075), l = S * 0.44 * (1 - i / 12.5); spray(S / 2, y, -Math.PI / 2 + 1.02, l); spray(S / 2, y, -Math.PI / 2 - 1.02, l); } });
/* build one tree as a single mesh: solid trunk plus leaf cards whose normals point out of the crown, for soft round shading */
function cards(list, solid) {
  const p = [], n = [], c = [], uv = [], ix = [];
  for (const q of list) { const o = p.length / 3; q.v.forEach((v, i) => { p.push(v.x, v.y, v.z); const m = q.n[i] || q.n[0]; n.push(m.x, m.y, m.z); c.push(q.c[i] ?? q.c[0], 1, v.y); }); uv.push(...q.uv); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const parts = [g]; for (const s of solid) { const m = s.index ? s.toNonIndexed() : s, k = m.attributes.position.count, l = [], u = []; for (let i = 0; i < k; i++) { l.push(0.75 + 0.5 * vnoise(m.attributes.position.getX(i) * 9, m.attributes.position.getY(i) * 2), 0, m.attributes.position.getY(i)); u.push(...SOLID_UV); } m.setAttribute('aLeaf', new THREE.Float32BufferAttribute(l, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); m.setIndex([...Array(k).keys()]); parts.push(m); }
  return mergeGeometries(parts);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), UV4 = [0, 0, 1, 0, 1, 1, 0, 1];
function limb(a, b, ra, rb, seg = 6) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(rb, ra, d.length(), seg, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; }
function pineTree(seed) {
  const r = mulberry32(seed), list = [], H = 10, L = 13, lean = (r() - 0.5) * 0.25;
  for (let l = 0; l < L; l++) { const f = l / (L - 1), y = 1.0 + Math.pow(f, 0.94) * (H - 1.3), reach = lerp(2.55, 0.32, Math.pow(f, 0.9)), k = f > 0.85 ? 4 : f > 0.55 ? 5 : 7; for (let i = 0; i < k; i++) { if (f < 0.25 && r() < 0.18) continue; const a = (i + l * 0.37) / k * TAU + r() * 0.5, dx = Math.sin(a), dz = Math.cos(a), out = reach * (0.62 + r() * 0.55), wd = out * (0.5 + r() * 0.16) + 0.16, drop = out * (0.2 + (1 - f) * 0.34 + r() * 0.16), px = dz * wd, pz = -dx * wd, tilt = (r() - 0.5) * 0.34, y0 = y + (r() - 0.5) * 0.34, lx = lean * f;
    const N1 = V(dx * 0.8, 0.62, dz * 0.8).normalize(), N0 = V(dx * 0.35, 0.9, dz * 0.35).normalize(), tip = 1.0 + r() * 0.45; list.push({ v: [V(lx - px, y0 - tilt, -pz), V(lx + px, y0 + tilt, pz), V(lx + px * 0.8 + dx * out, y0 - drop + tilt, pz * 0.8 + dz * out), V(lx - px * 0.8 + dx * out, y0 - drop - tilt, -pz * 0.8 + dz * out)], n: [N0, N0, N1, N1], c: [0.3, 0.3, tip, tip], uv: [0, 1, 1, 1, 1, 0, 0, 0] }); } }
  return cards(list, [limb(V(0, -0.4, 0), V(lean, H * 0.97, 0), 0.23, 0.03, 7)]);
}
function broadTree(seed, birch = false) {
  /* a trunk that forks, boughs that fork again, and leaves only where the twigs end, so sky shows through */
  const r = mulberry32(seed), list = [], solid = [], H = birch ? 5.2 : 4.2, clumps = [], bend = V((r() - 0.5) * 0.5, H * 0.52, (r() - 0.5) * 0.5), top = V((r() - 0.5) * 0.7, H * (birch ? 1.5 : 1.62), (r() - 0.5) * 0.7);
  solid.push(limb(V(0, -0.4, 0), bend, birch ? 0.13 : 0.25, birch ? 0.1 : 0.18, 8), limb(bend, top, birch ? 0.1 : 0.17, 0.05, 6)); clumps.push([top.clone().add(V(0, 0.35, 0)), birch ? 0.8 : 1.05], [top.clone().add(V((r() - 0.5) * 1.1, -0.5, (r() - 0.5) * 1.1)), birch ? 0.75 : 1]);
  const n = birch ? 8 : 10; for (let i = 0; i < n; i++) { const a = i / n * TAU * 1.9 + r() * 0.7, f = (i + 0.5) / n, from = bend.clone().lerp(top, f * 0.72), d = (birch ? 1.15 : 2.15) * Math.sin((0.32 + f * 0.58) * Math.PI) * 1.05 * (0.75 + r() * 0.5), e = V(from.x + Math.sin(a) * d, from.y + (birch ? 0.9 : 0.7) + r() * 0.7, from.z + Math.cos(a) * d); solid.push(limb(from, e, birch ? 0.05 : 0.095, 0.025, 4)); clumps.push([e, (birch ? 0.72 : 0.98) * (0.85 + r() * 0.35)]);
    const e2 = from.clone().lerp(e, 0.62).add(V((r() - 0.5) * 1.5, (birch ? -0.1 : 0.45) + r() * 0.5, (r() - 0.5) * 1.5)); solid.push(limb(from.clone().lerp(e, 0.5), e2, 0.04, 0.015, 3)); clumps.push([e2, (birch ? 0.6 : 0.82) * (0.85 + r() * 0.3)]); }
  const mid = V(0, H * 1.12, 0), far = birch ? 2.2 : 3.2;
  for (const [at, size] of clumps) for (let i = 0; i < 4; i++) { const o = V(r() - 0.5, (r() - 0.5) * 0.7, r() - 0.5).normalize().multiplyScalar(size * 0.72 * Math.cbrt(r())), pc = at.clone().add(o), s = size * (0.76 + r() * 0.32), q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 2.2, r() * TAU, (r() - 0.5) * 2.2)), cs = [V(-s, -s, 0), V(s, -s, 0), V(s, s, 0), V(-s, s, 0)].map(v => v.applyQuaternion(q).add(pc)); const own = 0.86 + r() * 0.28, light = c => { const h = (c.y - at.y) / size; return clamp((0.36 + c.distanceTo(mid) / far * 0.42 + h * 0.2) * own, 0.2, 1.15); }; list.push({ v: cs, n: cs.map(c => c.clone().sub(at).normalize().multiplyScalar(0.75).add(c.clone().sub(mid).normalize()).add(V(0, 0.3, 0)).normalize()), c: cs.map(light), uv: UV4 }); }
  return cards(list, solid);
}
function bushShape(seed) { const r = mulberry32(seed), list = []; for (let i = 0; i < 30; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.62, pc = V(Math.sin(a) * d, 0.32 + r() * 0.55 * (1 - d * 0.6), Math.cos(a) * d), s = 0.36 + r() * 0.16, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * TAU, r() * TAU, r() * TAU)), cs = [V(-s, -s, 0), V(s, -s, 0), V(s, s, 0), V(-s, s, 0)].map(v => v.applyQuaternion(q).add(pc)); list.push({ v: cs, n: cs.map(c => c.clone().setY(c.y + 0.1).normalize()), c: cs.map(c => clamp(0.2 + c.y * 0.72, 0.18, 1.05)), uv: UV4 }); } return cards(list, [limb(V(0, -0.1, 0), V(0, 0.5, 0), 0.05, 0.03, 5)]); }
function leafMaterial(key, map, bark) {
  const own = { uBark: { value: new THREE.Color(bark) }, uCap: { value: 0 } };
  const m = patch(new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide }), key, {
    fLight: 'float through = pow(max(dot(normalize(vEye), uSunDir), 0.0), 4.0); outgoingLight += diffuseColor.rgb * uSunColor * leafy * (0.05 + 0.75 * through * vLeaf.x); outgoingLight *= mix(0.68, 1.0, vCloud);   /* leaves between you and the sun glow */',
    uniforms: own, flatNormal: true, vHead: 'attribute vec3 aLeaf; varying vec3 vLeaf, vEye, vPos; varying float vUp, vCloud; uniform float uTime, uWind, uSnow; uniform sampler2D uNoise;\nfloat cloudShade(vec2 p) { return mix(1.0, smoothstep(0.62, 0.42, textureLod(uNoise, p * 0.0011 + uTime * vec2(0.0016, 0.0009), 0.0).r), 0.62 * (1.0 - uSnow * 0.5)); }\n',
    vBegin: `vLeaf = aLeaf; vUp = normal.y; 
      #ifdef USE_INSTANCING
      float ph = instanceMatrix[3][0] * 0.13 + instanceMatrix[3][2] * 0.17;
      #else
      float ph = 0.0;
      #endif
      float sw = position.y * position.y * 0.0022 * uWind; transformed.x += sin(uTime * 1.1 + ph) * sw * 1.4; transformed.z += cos(uTime * 0.9 + ph) * sw;
      transformed += aLeaf.y * normal * sin(uTime * 3.4 + ph * 7.0 + position.x * 3.0 + position.z * 2.0) * 0.035 * uWind; vPos = position;
      #ifdef USE_INSTANCING
      vec3 here = (instanceMatrix * vec4(position, 1.0)).xyz;
      #else
      vec3 here = (modelMatrix * vec4(position, 1.0)).xyz;
      #endif
      vEye = here - cameraPosition; vCloud = cloudShade(here.xz);`,
    fHead: 'varying vec3 vLeaf, vEye, vPos; varying float vUp, vCloud; uniform sampler2D uNoise; uniform vec3 uBark; uniform float uCap, uCamDist; uniform vec3 uSunDir, uSunColor;\n',
    /* instance colour tints leaves only; bark keeps its own colour; snow settles where the crown faces up */
    fColor: `float leafy = step(0.5, vLeaf.y); if (leafy < 0.5) diffuseColor.a = 1.0;
      /* leaves right at the lens, or between the lens and the fox, open up so the view stays clear */
      float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.98, 78.23))) * 43758.5);
      if (vViewPosition.z < 1.3 + grain * 0.7 || (vViewPosition.z < uCamDist - 0.7 && length(vViewPosition.xy) < 0.9 + grain * 0.8)) discard;
      vec3 texel = texture2D(map, vMapUv).rgb;
      vec2 barkAt = vec2(atan(vPos.x, vPos.z) * 0.55, vPos.y * 0.16); float ridge = texture2D(uNoise, barkAt).g * 0.6 + texture2D(uNoise, barkAt * vec2(3.0, 1.7)).g * 0.4, moss = smoothstep(1.3, 0.0, vPos.y) * 0.5;
      vec3 bark = uBark * (0.22 + ridge * 1.15); if (uBark.r > 0.45) bark = mix(uBark * 1.1, vec3(0.05), smoothstep(0.56, 0.62, texture2D(uNoise, vPos.xy * vec2(0.1, 0.9) + vPos.z * 0.1).g)); bark = mix(bark, vec3(0.07, 0.1, 0.03), moss);
      diffuseColor.rgb = mix(bark, diffuseColor.rgb * vLeaf.x * 1.35 * mix(vec3(0.8, 0.9, 0.95), vec3(1.1, 1.04, 0.85), clamp(vLeaf.x, 0.0, 1.0)), leafy);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.98) * (0.55 + 0.6 * texel.r) * clamp(vLeaf.x + 0.25, 0.4, 1.0), uCap * leafy * smoothstep(0.5, 1.05, vLeaf.x + texel.r * 0.35));`
  });
  m.userData.own = own; return m;
}
export const mats = { pine: leafMaterial('pine', needleTex, 0x5a4634), broad: leafMaterial('broad', leafTex, 0x5e5040), birch: leafMaterial('birch', leafTex, 0xc9c4b8) };
/* an umbrella thorn: the same branching tree, its crown pressed flat and spread wide */
function flatTop(g) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = smooth(2.6, 4.8, y); p.setXYZ(i, p.getX(i) * (1 + f * 0.95), y > 4.5 ? 4.5 + (y - 4.5) * 0.3 : y, p.getZ(i) * (1 + f * 0.95)); } g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
export const shapes = { pine: [pineTree(1), pineTree(2)], broad: [broadTree(3), broadTree(4), flatTop(broadTree(8)), flatTop(broadTree(9))], birch: [broadTree(5, true)], bush: [bushShape(6), bushShape(7)] };
export const rockMat = patch(new THREE.MeshLambertMaterial({ color: 0xffffff }), 'rock', {
  vHead: 'varying vec3 vWas; varying float vTop;\n', vBegin: `
    #ifdef USE_INSTANCING
    vWas = (instanceMatrix * vec4(position, 1.0)).xyz; vTop = normalize(mat3(instanceMatrix) * normal).y;
    #else
    vWas = (modelMatrix * vec4(position, 1.0)).xyz; vTop = normalize(mat3(modelMatrix) * normal).y;
    #endif`,
  fHead: 'varying vec3 vWas; varying float vTop; uniform sampler2D uNoise; uniform float uSnow;\n',
  fColor: `vec3 k = texture2D(uNoise, vWas.xz * 0.23).rgb * 0.5 + texture2D(uNoise, vWas.xy * 0.31 + vWas.z * 0.1).rgb * 0.5; diffuseColor.rgb *= 0.5 + k.g * 0.95;
    float cover = smoothstep(0.45, 0.8, vTop + (k.r - 0.5) * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, uSnow > 0.5 ? vec3(0.84, 0.89, 0.96) : vec3(0.12, 0.17, 0.05) * (0.6 + k.g), cover * (uSnow > 0.5 ? 1.0 : 0.62));`
});
/* the same stone for rocks that stand alone, coloured to the season */
export const stoneMat = rockMat.clone(); patchCopy(stoneMat, rockMat, rockMat.color);
export const rockShapes = [11, 12, 13].map(s => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = vnoise(v.x * 1.6 + s * 9, v.y * 1.6 + v.z * 1.9 + 50), m = vnoise(v.z * 3.4 + s, v.x * 3.4 + v.y * 2.7 + 80); v.multiplyScalar(0.66 + n * 0.5 + m * 0.16); v.y *= 0.72; p.setXYZ(i, v.x, v.y, v.z); } const w = weld(g); w.computeVertexNormals(); return w; });
function weld(g) { const p = g.attributes.position, map = new Map(), out = [], ix = []; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; if (!map.has(k)) { map.set(k, out.length / 3); out.push(p.getX(i), p.getY(i), p.getZ(i)); } ix.push(map.get(k)); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); o.setIndex(ix); return o; }
const barkMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: U.uNoise.value }), logShape = new THREE.CylinderGeometry(0.42, 0.5, 1, 11, 4).rotateZ(Math.PI / 2);
[...Object.values(shapes).flat(), ...rockShapes, logShape].forEach(g => { g.userData.keep = true; });

const CS = 80;
/* group placements by map square so whole squares can be skipped when far away or behind you */
export function scatter(items, geoOf, mat, far, shadow = true, cs = CS) {
  const tree = far > 300 && Object.keys(mats).find(k => mats[k] === mat), size = tree ? 96 : cs, split = (list, s) => { const b = new Map(); list.forEach(t => { const k = Math.floor(t.x / s) + ',' + Math.floor(t.z / s) + ',' + t.shape; if (!b.has(k)) b.set(k, []); b.get(k).push(t); }); return b; };
  const d = new THREE.Object3D(), c = new THREE.Color(), still = m => { m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.userData.shared = true; group.add(m); return m; };
  const make = (geo, mt, list) => { const m = new THREE.InstancedMesh(geo, mt, list.length); list.forEach((t, i) => { d.position.set(t.x, t.y, t.z); d.rotation.set(t.rx || 0, t.ry, t.rz || 0); d.scale.set(t.sx || t.s, t.sy || t.s, t.sz || t.s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(t.color)); }); m.computeBoundingSphere(); return still(m); };
  split(items, size).forEach(list => {
    const cell = { near: [], f: null }; if (tree) { const p = picture(tree, list[0].shape); cell.f = make(p.geo, p.mat, list); cell.f.layers.enable(1); cell.f.visible = false; split(list, 48).forEach(l => cell.near.push(make(geoOf(l[0].shape), mat, l))); } else cell.near.push(make(geoOf(list[0].shape), mat, list));
    cell.near.forEach(m => { m.castShadow = shadow; m.receiveShadow = true; if (far > 160) m.layers.enable(1); }); const s = (cell.f || cell.near[0]).boundingSphere; Object.assign(cell, { x: s.center.x, z: s.center.z, far: far + s.radius + (tree ? 90 : 0) }); cells.push(cell);
  });
}
export function cullCells(x, z, reach) { for (const t of tiles) t.mesh.geometry = Math.hypot(t.x - x, t.z - z) < 150 + 80 * reach ? t.geo : t.wide; for (const c of cells) { const d = Math.hypot(c.x - x, c.z - z), on = d < c.far * reach * (reach < 0.8 && !c.f ? 0.6 : 1), near = !c.f || d < (reach < 0.8 ? 80 : 64 + 44 * reach); for (const m of c.near) m.visible = on && near; if (c.f) c.f.visible = on && !near; else if (c.far > 160) for (const m of c.near) { if (d < 130 * reach) m.layers.enable(1); else m.layers.disable(1); } } }

/* a den: a mound of dug earth with stones around a dark way in. den: {x, z, y, face} */
export function denAt(x, z, face) { const y = height(x, z); return { x, z, y, face, door: { x: x + Math.sin(face) * 4.4, z: z + Math.cos(face) * 4.4 } }; }
export function buildDen(den, rng, size = 1) {
  const W = land.W, g = new THREE.Group(), moundG = new THREE.SphereGeometry(1, 40, 20), mp = moundG.attributes.position, mc = new Float32Array(mp.count * 3), gc = new THREE.Color(); let low = 0; for (let a = 0; a < 6; a++) low = Math.min(low, height(den.x + Math.sin(a) * 2.6 * size, den.z + Math.cos(a) * 2.6 * size) - den.y);
  for (let i = 0; i < mp.count; i++) { const x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i), n = vnoise(x * 3 + 5, z * 3 + y * 2); mp.setXYZ(i, x * 3.1 * (0.92 + n * 0.16), Math.max(-0.4 + low * 1.3, y * 1.75 * (0.9 + n * 0.2)), z * 2.9 * (0.92 + n * 0.16)); gc.copy(W.col.dirt).lerp(W.col.grassB, smooth(0.25, 0.8, y + n * 0.4)); mc.set([gc.r, gc.g, gc.b], i * 3); }
  moundG.setAttribute('color', new THREE.BufferAttribute(mc, 3)); moundG.computeVertexNormals(); const mound = new THREE.Mesh(moundG, terrainMat); mound.position.y = -0.1; mound.castShadow = mound.receiveShadow = true;
  const hollow = new THREE.Mesh(new THREE.SphereGeometry(0.82, 20, 14), new THREE.MeshBasicMaterial({ color: 0x050403 })); hollow.userData.ownMaterial = true; hollow.position.set(0, 0.22, 2.62); hollow.scale.set(1, 0.95, 0.55); g.add(mound, hollow);
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 3.5, s = 0.26 + rng() * 0.14, m = new THREE.Mesh(rockShapes[i % 3], stoneMat); m.userData.shared = true; m.position.set(Math.sin(a) * 1.08, 0.12 + Math.max(Math.cos(a), -0.05), 2.78); m.rotation.set(rng(), rng() * 6, 0); m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; g.add(m); }
  g.position.set(den.x, den.y, den.z); g.rotation.y = den.face; g.scale.setScalar(size); group.add(g); den.group = g; den.solid = addSolid(den.x, den.z, 2.7 * size, den.y + 1.6 * size, 'mound'); return den;
}
export function growLand(W, rng, wild = 1) {
  const b = W.base, R = W.R, den = land.den, snowy = W.season === 3, spot = (max = 0.93) => { const a = rng() * TAU, r = Math.sqrt(rng()) * R * max; return [Math.sin(a) * r, Math.cos(a) * r]; }, s2 = new THREE.Vector2();
  /* keep the way out of the den open */ for (const [d, q] of [[0, 9], [7, 6], [15, 6.5], [25, 8], [37, 9]]) reserve(den.x + Math.sin(den.face) * d, den.z + Math.cos(den.face) * d, q);
  mats.pine.userData.own.uCap.value = snowy ? 0.62 : 0; mats.broad.userData.own.uCap.value = mats.birch.userData.own.uCap.value = snowy ? 0.9 : 0;
  /* the old tree over the den, and the den itself: a mound of earth with stones around a dark way in */
  const back = { x: den.x - Math.sin(den.face) * 3.4, z: den.z - Math.cos(den.face) * 3.4 };
  const old = new THREE.Mesh(shapes.broad[b.tree === 'open' ? 2 : 0], mats.broad.clone()); patchCopy(old.material, mats.broad, new THREE.Color(b.leaves[0])); old.position.set(back.x, height(back.x, back.z) - 0.3, back.z); old.scale.setScalar(2.5); old.castShadow = true; old.userData.shared = true; group.add(old); addSolid(back.x, back.z, 0.95, Infinity, 'tree');
  const rocks = []; buildDen(den, rng);
  /* forest: dense stands with clear meadows between them, and a minimum gap between trunks */
  const kinds = { pine: [], broad: [], birch: [] }, wantTrees = Math.round(R * R * 0.0132 * b.density * wild);
  for (let i = 0, n = 0; i < wantTrees * 6 && n < wantTrees; i++) {
    const [x, z] = spot(), h = height(x, z); if (h < 1.9 || h > 30) continue; const wood = vnoise(x * 0.016 + 40, z * 0.016) * 0.75 + vnoise(x * 0.06, z * 0.06 + 9) * 0.25; if (wood < 0.47 + rng() * 0.08) continue; if (slope(x, z, s2).length() > 0.62) continue;
    const pick = rng(), kind0 = b.tree === 'open' ? 'broad' : b.tree === 'pine' ? (pick < 0.88 ? 'pine' : 'birch') : b.tree === 'broad' ? (h > 14 ? 'pine' : pick < 0.68 ? 'broad' : pick < 0.86 ? 'birch' : 'pine') : (h > 11 || pick < 0.42 ? 'pine' : pick < 0.78 ? 'broad' : 'birch'), kind = W.far && W.season !== 3 && kind0 === 'birch' ? 'broad' : kind0, s = (kind === 'pine' ? 0.8 + rng() * 0.75 : 0.95 + rng() * 0.7);
    if (!claim(x, z, kind === 'birch' ? 1.25 : 1.75)) continue; n++;
    const col = kind === 'pine' ? new THREE.Color(b.needles).offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.06) : new THREE.Color(b.leaves[rng() < 0.55 ? 0 : rng() < 0.7 ? 1 : 2]).offsetHSL((rng() - 0.5) * 0.02, 0, (rng() - 0.5) * 0.07);
    const shape = kind === 'broad' ? (b.tree === 'open' ? 2 : 0) + Math.floor(rng() * 2) : Math.floor(rng() * shapes[kind].length); kinds[kind].push({ x, y: h - 0.12, z, s, ry: rng() * TAU, rx: (rng() - 0.5) * 0.06, rz: (rng() - 0.5) * 0.06, shape, color: col }); const so = addSolid(x, z, (kind === 'broad' ? 0.36 : 0.26) * s, Infinity, 'tree'); so.color = col.getHex(); so.crown = 5 * s; so.shake = 0;
  }
  /* about one broadleaf in five is a fruit tree: blossom in spring, green fruit in summer, ripe in autumn; on the plains, marula */
  world.perches = []; for (const kn in kinds) kinds[kn].forEach((t, i) => { if (i % 4) return; const q = shapes[kn][t.shape]; if (!q) return; q.boundingBox || q.computeBoundingBox(); if (q.boundingBox.max.y * t.s > 4) world.perches.push({ x: t.x, z: t.z, top: t.y + q.boundingBox.max.y * t.s * 0.97 }); });
  world.fruitTrees = W.season === 3 ? [] : kinds.broad.filter((t, i) => i % 5 === 2).slice(0, 46);
  for (const k in kinds) scatter(kinds[k], i => shapes[k][i], mats[k], 330);
  /* rocks: small ones you brush past, big ones you can climb */
  for (let i = 0, n = 0; i < 9000 && n < R * 1.3; i++) { const [x, z] = spot(0.97), h = height(x, z); if (h < -1.4) continue; const s = rng() < 0.16 ? 1 + rng() * 1.5 : 0.18 + rng() * 0.5; if (!claim(x, z, s * 0.95)) continue; n++; rocks.push({ x, y: h + s * 0.12, z, s, sy: s * (0.75 + rng() * 0.5), ry: rng() * TAU, rx: (rng() - 0.5) * 0.4, shape: n % 3, color: b.rock }); if (s > 0.55) addSolid(x, z, s * 0.8, h + s * 0.62, 'rock'); }
  scatter(rocks, i => rockShapes[i], rockMat, 210);
  /* fallen trunks to leap over or walk along */
  const logs = []; for (let i = 0, n = 0; i < 4000 && n < R * 0.09; i++) { const [x, z] = spot(0.88), h = height(x, z); if (h < 2 || h > 18 || slope(x, z, s2).length() > 0.3) continue; const L = 3.4 + rng() * 2.6, a = rng() * TAU, dx = Math.cos(a), dz = -Math.sin(a); if (!claim(x, z, L * 0.55)) continue; n++; const ha = height(x + dx * L / 2, z + dz * L / 2), hb = height(x - dx * L / 2, z - dz * L / 2); logs.push({ x, y: (ha + hb) / 2 + 0.3, z, s: 1, sx: L, sy: 0.9, sz: 0.9, ry: a, rz: Math.atan2(ha - hb, L), shape: 0, color: snowy ? 0xd8d2cc : 0xc2a488 }); for (let k = -2; k <= 2; k++) { const px = x + dx * L * k / 5, pz = z + dz * L * k / 5; addSolid(px, pz, 0.48, lerp(hb, ha, k / 5 + 0.5) + 0.66, 'log'); } }
  scatter(logs, () => logShape, barkMat, 170);
  /* berry bushes: each its own mesh, so it can shake when you push through */
  const berry = new THREE.SphereGeometry(0.045, 8, 6), berryMat = new THREE.MeshLambertMaterial({ color: 0xc4182c, emissive: 0x3a0408 });
  for (let i = 0; i < 4000 && world.bushes.length < R * 0.055; i++) { const [x, z] = spot(0.85), h = height(x, z); if (h < 2 || h > 14 || Math.hypot(x - den.x, z - den.z) < 30 || !claim(x, z, 1.3)) continue; const g = new THREE.Group(); g.position.set(x, h - 0.05, z); g.rotation.y = rng() * TAU; g.scale.setScalar(1.35);
    const m = new THREE.Mesh(shapes.bush[i % 2], mats.broad.clone()); patchCopy(m.material, mats.broad, new THREE.Color(snowy ? 0x6f8a6a : 0x4f7030)); m.castShadow = true; m.userData.shared = true; const fruit = new THREE.InstancedMesh(berry, berryMat, 26), mm = new THREE.Matrix4(); for (let k = 0; k < 26; k++) { const a = rng() * TAU, e = 0.15 + rng() * 1.1; mm.makeTranslation(Math.sin(a) * Math.cos(e) * 0.82, 0.25 + Math.sin(e) * 0.68, Math.cos(a) * Math.cos(e) * 0.82); fruit.setMatrixAt(k, mm); } g.add(m, fruit); group.add(g); world.bushes.push({ x, z, y: h, g, fruit, ripe: true, shake: 0 }); }
}
/* pictures of each tree, taken once: red = shade, green = is it leaf, blue = faces up */
const pictures = {};
function picture(kind, i) {
  const key = kind + i; if (pictures[key]) return pictures[key]; const g = shapes[kind][i]; g.computeBoundingBox(); const b = g.boundingBox, w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), y0 = Math.max(b.min.y, -0.2), y1 = b.max.y, S = 256, rt = new THREE.WebGLRenderTarget(S, S, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam2 = new THREE.OrthographicCamera(-w, w, y1, y0, -20, 20), sc = new THREE.Scene(), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: mats[kind].map } }, vertexShader: 'attribute vec3 aLeaf; varying vec3 vL; varying vec2 vU; varying float vN; void main(){ vL = aLeaf; vU = uv; vN = normal.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec3 vL; varying vec2 vU; varying float vN; void main(){ vec4 t = texture2D(map, vU); float leafy = step(0.5, vL.y); if (leafy > 0.5 && t.a < 0.4) discard; gl_FragColor = vec4(clamp(vL.x * mix(1.0, t.r * 1.5, leafy) * 0.5, 0.0, 1.0), leafy, vN * 0.5 + 0.5, 1.0); }' })); sc.add(m);
  const old = renderer.getRenderTarget(), col = new THREE.Color(), al = renderer.getClearAlpha(); renderer.getClearColor(col); renderer.setRenderTarget(rt); renderer.setClearColor(0x808080, 0); renderer.clear(); renderer.shadowMap.enabled = false; renderer.render(sc, cam2); renderer.shadowMap.enabled = true; renderer.setRenderTarget(old); renderer.setClearColor(col, al);
  const quad = []; for (const [cx, cz] of [[1, 0], [0, 1], [0.7071, 0.7071]]) quad.push(new THREE.PlaneGeometry(w * 2, y1 - y0).translate(0, (y0 + y1) / 2, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(cz, cx)))); const geo = mergeGeometries(quad), own = mats[kind].userData.own;
  const mat = patch(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 'picture', { uniforms: { uPic: { value: rt.texture }, uBark: own.uBark, uCap: own.uCap }, vHead: 'varying vec2 vU; varying float vSide, vCloud; uniform float uTime, uWind, uSnow; uniform sampler2D uNoise; uniform vec3 uSunDir;\nfloat cloudShade(vec2 p) { return mix(1.0, smoothstep(0.62, 0.42, textureLod(uNoise, p * 0.0011 + uTime * vec2(0.0016, 0.0009), 0.0).r), 0.62 * (1.0 - uSnow * 0.5)); }\n', vBegin: 'vU = uv; { vec3 at = instanceMatrix[3].xyz, away = normalize(at - cameraPosition); vSide = clamp(0.5 - 0.62 * dot(away, uSunDir), 0.0, 1.0); vCloud = cloudShade(at.xz); } transformed.x += sin(uTime * 1.1 + instanceMatrix[3][0] * 0.13 + instanceMatrix[3][2] * 0.17) * position.y * position.y * 0.003 * uWind;', fHead: 'varying vec2 vU; varying float vSide, vCloud; uniform sampler2D uPic; uniform vec3 uBark, uLit, uLitSun; uniform float uCap;\n', fColor: 'vec4 pic = texture2D(uPic, vU); if (pic.a < 0.42) discard; pic.rgb /= pic.a; float sh = pic.r * 2.0; diffuseColor.rgb = mix(uBark * sh * 0.45, diffuseColor.rgb * sh * 0.92, pic.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.98) * clamp(sh, 0.4, 1.0), uCap * pic.g * smoothstep(0.45, 0.95, sh)); diffuseColor.rgb *= uLit * (0.4 + 0.5 * pic.b) + uLitSun * vCloud * (0.13 + mix(0.34, 0.8, vSide) * smoothstep(0.4, 0.95, pic.b + (vSide - 0.5) * 0.3));' });
  return (pictures[key] = { geo, mat });
}
function patchCopy(m, from, color) { m.onBeforeCompile = from.onBeforeCompile; m.customProgramCacheKey = from.customProgramCacheKey; m.color.copy(color); m.userData = from.userData; }
/* a dry, level place between two distances of a point */
export function findSpot(rnd, x0, z0, min, max, { low = 1.8, high = 16, flat = 0.4, r = 0.6, open = false } = {}) { const s = new THREE.Vector2(); for (let k = 0; k < 80; k++) { const a = rnd() * TAU, d = min + rnd() * (max - min), x = x0 + Math.sin(a) * d, z = z0 + Math.cos(a) * d, h = height(x, z); if (h > low && h < high && slope(x, z, s).length() < flat && (!open || vnoise(x * 0.016 + 40, z * 0.016) < 0.46) && !eachSolid(x, z, o => Math.hypot(o.x - x, o.z - z) < o.r + r)) return { x, z, h }; } return null; }

/* ---------- sky ---------- */
export const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { ...U, top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, disc: { value: new THREE.Color() }, sunAt: { value: new THREE.Vector3(0, 1, 0) }, moon: { value: 0 }, cloudLit: { value: new THREE.Color() }, cloudDark: { value: new THREE.Color() }, cover: { value: 0.45 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.999999; }',
  fragmentShader: `uniform vec3 top, bottom, horizon, disc, sunAt, cloudLit, cloudDark; uniform float moon, cover, uTime, uAurora, uFine; uniform sampler2D uNoise; varying vec3 vDir;
    float fall(vec2 p){ p += (texture2D(uNoise, p * 0.05).rb - 0.5) * 1.5; return texture2D(uNoise, p * 0.021).r * 0.62 + texture2D(uNoise, p * 0.064 + 0.3).r * 0.26 + texture2D(uNoise, p * 0.19).g * 0.14; }
    void main(){
      vec3 dir = normalize(vDir); float up = max(dir.y, 0.0);
      vec3 c = mix(bottom, top, pow(clamp(up * 1.05, 0.0, 1.0), 0.52)); c = mix(horizon, c, smoothstep(-0.02, 0.24, dir.y));
      float d = max(dot(dir, sunAt), 0.0), above = smoothstep(-0.012, 0.004, dir.y);
      float face = smoothstep(0.99925, 0.99945, d); vec3 body = disc * face * mix(5.0, 1.5 * (0.7 + 0.5 * texture2D(uNoise, dir.xz * 9.0).g), moon);
      vec3 glow = disc * (pow(d, 420.0) * 0.5 + pow(d, 48.0) * 0.16 + pow(d, 6.0) * 0.26 * (1.0 - moon * 0.8));
      if (dir.y > 0.02) { /* a sheet of cloud, lit toward the sun */
        vec2 p = dir.xz / (dir.y + 0.12) * 3.4 + uTime * vec2(0.012, 0.007); float f = fall(p), q = uFine > 0.5 ? fall(p + sunAt.xz * 0.5) : texture2D(uNoise, (p + sunAt.xz * 0.5) * 0.021).r * 1.02, a = smoothstep(1.0 - cover, 1.24 - cover, f) * smoothstep(0.02, 0.17, dir.y);
        vec3 lit = mix(cloudDark, cloudLit, clamp(0.55 + (f - q) * 3.4, 0.0, 1.0)) + disc * pow(d, 9.0) * 0.55 * (1.0 - a * 0.6); body *= 1.0 - a * 0.92; c = mix(c, lit, a * 0.9);
      }
      if (uAurora > 0.004 && dir.y > 0.03) { /* faint curtains filling the whole sky, brighter as the foxfire grows */
        vec3 sum = vec3(0.0); for (int i = 0; i < 7; i++) { float h = float(i) / 7.0; vec2 p = dir.xz / dir.y * (0.85 + h * 0.75); vec2 w = p + (texture2D(uNoise, p * 0.05 + uTime * 0.004).rb - 0.5) * 3.4; float line = 1.0 - abs(texture2D(uNoise, w * 0.045 + uTime * vec2(0.0022, 0.0013)).r - 0.5) * 9.0; float ray = 0.45 + 0.9 * texture2D(uNoise, w * vec2(0.55, 0.13) + uTime * 0.012).g; sum += pow(max(line, 0.0), 2.4) * ray * exp(-h * 2.3) * mix(vec3(0.12, 1.0, 0.5), vec3(0.62, 0.2, 0.95), smoothstep(0.1, 0.85, h)); }
        c += sum * 0.24 * uAurora * smoothstep(0.03, 0.3, dir.y);
      }
      gl_FragColor = vec4(c + (body + glow) * above, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
export const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 20), skyMat); sky.renderOrder = 10; sky.frustumCulled = false; sky.layers.enable(1); scene.add(sky);
export const starMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, amount: { value: 0 } }, vertexShader: 'attribute vec2 aS; uniform float uTime, amount; varying float vA; void main(){ vA = amount * aS.y * (0.65 + 0.35 * sin(uTime * (1.5 + aS.x) + aS.x * 90.0)); gl_PointSize = aS.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.86, 0.92, 1.0) * vA * smoothstep(0.5, 0.05, d), 1.0); }' });
{ const r = mulberry32(31337), p = [], a = []; for (let i = 0; i < 2600; i++) { const t = r() * TAU, band = r() < 0.5, y = band ? 0 : r(), q = Math.sqrt(1 - y * y); let v = V(Math.cos(t) * q, y, Math.sin(t) * q); if (band) v = V(Math.cos(t), Math.sin(t), (r() + r() + r() - 1.5) * 0.34).normalize().applyAxisAngle(V(1, 0, 0), 0.5); if (v.y < 0.03) continue; p.push(v.x * 850, v.y * 850, v.z * 850); const big = Math.pow(r(), 9); a.push(band && big < 0.2 ? 1.4 + r() : 1.7 + big * 4.5, 0.3 + 0.7 * r()); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(a, 2)); const m = new THREE.Points(g, starMat); m.frustumCulled = false; m.renderOrder = -9; m.layers.enable(1); sky.add(m); }

/* ---------- water: ripples you make, foam at the shore, and the sky in its surface ---------- */
export const ripples = Array.from({ length: 16 }, () => new THREE.Vector3(0, 0, -99)); let ripAt = 0;
export const ripple = (x, z) => { ripples[ripAt].set(x, z, U.uTime.value); ripAt = (ripAt + 1) % ripples.length; };
/* long, low swells; the same sum is used to float things on them */
const WAVE = (q, t) => `(sin(${q}.x * 0.55 + ${q}.y * 0.21 + ${t} * 1.15) * 0.022 + sin(${q}.x * -0.19 + ${q}.y * 0.47 + ${t} * 0.9) * 0.026 + sin(${q}.x * 0.13 - ${q}.y * 0.11 + ${t} * 0.6) * 0.03)`;
export const waveAt = (x, z, t = U.uTime.value) => (land.frozen ? 0 : Math.sin(x * 0.55 + z * 0.21 + t * 1.15) * 0.022 + Math.sin(x * -0.19 + z * 0.47 + t * 0.9) * 0.026 + Math.sin(x * 0.13 - z * 0.11 + t * 0.6) * 0.03);
export const waterMat = new THREE.ShaderMaterial({
  transparent: true, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, uDeep: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uGlit: { value: new THREE.Color() }, uRip: { value: ripples }, uFoam: { value: new THREE.Color() }, uBody: { value: new THREE.Vector3() }, uMirror: { value: null }, uMirrorAt: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 } },
  vertexShader: `#include <common>
    #include <fog_pars_vertex>
    uniform float uTime, uSnow; varying vec3 vWorld;
    void main(){ vec4 world = modelMatrix * vec4(position, 1.0); vec2 q = world.xz; float away = 1.0 - smoothstep(40.0, 110.0, length(position.xz));
      world.y += (1.0 - uSnow) * away * ${WAVE('q', 'uTime')}; vWorld = world.xyz; vec4 mvPosition = viewMatrix * world; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `#include <common>
    #include <fog_pars_fragment>
    uniform vec3 uDeep, uLow, uHigh, uSunDir, uGlit, uFoam, uGrid, uBody; uniform vec3 uRip[16]; uniform float uTime, uAurora, uSnow, uMirrorOn; uniform mat4 uMirrorAt; uniform sampler2D uTrail, uMirror; uniform vec2 uFocus; uniform sampler2D uNoise, uGround; varying vec3 vWorld;
    /* the same two triangles per cell that the land is drawn with, so the waterline sits exactly on the shore */
    float bed(vec2 w){ vec2 g = (w + uGrid.x) * uGrid.y; if (g.x < 0.0 || g.y < 0.0 || g.x > uGrid.z - 2.0 || g.y > uGrid.z - 2.0) return -9.0; ivec2 i = ivec2(floor(g)); vec2 f = fract(g); float b = texelFetch(uGround, i + ivec2(1, 0), 0).a, c = texelFetch(uGround, i + ivec2(0, 1), 0).a; return f.x + f.y < 1.0 ? texelFetch(uGround, i, 0).a * (1.0 - f.x - f.y) + b * f.x + c * f.y : texelFetch(uGround, i + ivec2(1, 1), 0).a * (f.x + f.y - 1.0) + c * (1.0 - f.x) + b * (1.0 - f.y); }
    void main(){
      vec2 q = vWorld.xz; float raw = -bed(q), depth = raw + vWorld.y * (1.0 - uSnow), dist = distance(cameraPosition, vWorld);
      /* fine ripples fade with distance before they can shimmer */
      float n1 = 1.0 / (1.0 + dist * 0.004), n2 = 1.0 / (1.0 + dist * dist * 0.00035), n3 = 1.0 / (1.0 + dist * dist * 0.004);
      vec2 s = (texture2D(uNoise, q * 0.021 + uTime * vec2(0.011, 0.007)).rg - 0.5) * 0.34 * n1 + (texture2D(uNoise, q * 0.083 - uTime * vec2(0.017, -0.013)).rg - 0.5) * 0.36 * n2 + (texture2D(uNoise, q * 0.29 + uTime * vec2(-0.03, 0.04)).gr - 0.5) * 0.24 * n3;
      s *= mix(0.3, 1.0, smoothstep(0.3, 4.0, raw)); float crest = 0.0;
      for (int i = 0; i < 16; i++) { float t = uTime - uRip[i].z; if (t < 3.0) { vec2 o = q - uRip[i].xy; float r = length(o); if (r > 6.0) continue; float wave = sin((r - t * 1.5) * 9.0) * exp(-abs(r - t * 1.5) * 3.2) * exp(-t * 1.3) * smoothstep(0.0, 0.25, t); s += o / (r + 0.05) * wave * 0.34; crest += max(wave, 0.0) * exp(-t * 2.0); } }
      vec3 n = normalize(vec3(s.x, 1.0, s.y)), v = normalize(cameraPosition - vWorld), r = reflect(-v, n); r.y = abs(r.y);
      float fres = 0.025 + 0.975 * pow(clamp(1.0 - dot(v, n), 0.0, 1.0), 4.6); vec3 mirror = mix(uLow, uHigh, pow(clamp(r.y, 0.0, 1.0), 0.55)) + vec3(0.06, 0.42, 0.24) * uAurora * (0.5 + s.x * 1.2);
      if (uMirrorOn > 0.5) { vec4 m = uMirrorAt * vec4(vWorld.x, 0.0, vWorld.z, 1.0); vec2 uv = m.xy / m.w + s * vec2(0.16, 0.3) * clamp(12.0 / dist, 0.12, 1.0); vec3 seen = texture2D(uMirror, clamp(uv, 0.002, 0.998)).rgb; if (seen.r + seen.g + seen.b < 60.0) mirror = seen; }
      vec3 body = mix(uDeep * 2.3 + 0.012, uDeep, smoothstep(0.2, 4.5, raw)); vec3 col = mix(body, mirror, clamp(fres, 0.0, 1.0)); float g = max(dot(r, uSunDir), 0.0); col += uGlit * (pow(g, 420.0) * 3.0 * n1 + pow(g, 36.0) * 0.1);
      /* foam by distance from the shore, not by depth: a thin broken edge, and a wash that slides in and fades */
      vec2 e = vec2(1.6, 0.0); float lean = length(vec2(bed(q + e) - bed(q - e), bed(q + e.yx) - bed(q - e.yx))) / 3.2, shore = depth / max(lean, 0.035); float lace = texture2D(uNoise, q * 0.21 + uTime * 0.012).g * 0.6 + texture2D(uNoise, q * 0.71 - uTime * 0.02).g * 0.4, along = texture2D(uNoise, q * 0.02).r;
      float edge = smoothstep(0.34, 0.0, shore) * 0.55, run = fract(uTime * 0.11 + along * 1.7), wash = smoothstep(0.5, 0.0, abs(shore - (1.0 - run) * 3.4)) * run * (1.0 - run) * 3.0 * smoothstep(3.0, 0.8, uGrid.y * 0.0 + lean * 3.0); float foam = clamp((edge + wash) * smoothstep(0.36, 0.62, lace) / (1.0 + dist * 0.008), 0.0, 0.7);
      float near = length((q - uBody.xy) * 1.0); foam += uBody.z * smoothstep(0.5, 0.2, near) * smoothstep(0.45, 0.72, lace) * 0.32 + crest * 0.12; col = mix(col, uFoam, clamp(foam, 0.0, 0.75));
      float alpha = clamp(mix(smoothstep(-0.01, 2.6, depth) * 0.93, 1.0, fres) + foam * 0.4, 0.0, 1.0) * smoothstep(0.0, 0.06, depth);
      if (uSnow > 0.5) { /* ice: dark and glassy where the wind has swept it, drifted with snow elsewhere, cracked throughout */
        vec2 w = q + (texture2D(uNoise, q * 0.02).rb - 0.5) * 9.0; float c1 = abs(texture2D(uNoise, w * 0.017).r - 0.5), c2 = abs(texture2D(uNoise, w.yx * 0.041 + 0.37).b - 0.5); float crack = (smoothstep(0.012, 0.0, c1) + smoothstep(0.02, 0.0, c2) * 0.6) / (1.0 + dist * 0.02);
        vec3 in1 = normalize(vec3((texture2D(uNoise, q * 0.05).rg - 0.5) * 0.09, 1.0)).xzy; vec3 ri = reflect(-v, in1); ri.y = abs(ri.y); float fi = 0.06 + 0.94 * pow(clamp(1.0 - dot(v, in1), 0.0, 1.0), 3.2);
        vec3 lights = vec3(0.10, 0.95, 0.5) * uAurora * pow(texture2D(uNoise, ri.xz / (ri.y + 0.25) * 0.09 + uTime * 0.003).r, 3.0) * 1.7; vec3 shine = mix(uLow, uHigh, pow(clamp(ri.y, 0.0, 1.0), 0.6)) + lights; float gi = max(dot(ri, uSunDir), 0.0);
        col = mix(uDeep * 1.6 + vec3(0.006, 0.016, 0.022), shine, fi) + uGlit * (pow(gi, 420.0) * 3.0 + pow(gi, 40.0) * 0.14) + (uLow * 0.55 + 0.02) * crack; float drift = smoothstep(0.5, 0.64, texture2D(uNoise, q * 0.012).r * 0.7 + texture2D(uNoise, q * vec2(0.09, 0.05)).g * 0.35 + smoothstep(1.3, 0.0, depth + 0.35) * 0.4);
        vec2 far = abs(q - uFocus); if (max(far.x, far.y) < 44.0) drift *= 1.0 - 0.75 * texture2D(uTrail, q / 96.0).r; col = mix(col, uFoam, drift * 0.92); alpha = 1.0; }
      gl_FragColor = vec4(col, alpha);
      #include <fog_fragment>
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
/* a disc that is fine near the eye and coarse far off: one huge square made the surface tremble from rounding */
const waterDisc = (() => { const p = [0, 0, 0], ix = [], S = 120, R0 = 84; for (let i = 0; i < R0; i++) { const r = 0.7 * Math.pow(1.1085, i); for (let k = 0; k < S; k++) { const a = k / S * TAU; p.push(Math.sin(a) * r, 0, Math.cos(a) * r); } } for (let k = 0; k < S; k++) ix.push(0, 1 + k, 1 + (k + 1) % S); for (let i = 1; i < R0; i++) for (let k = 0; k < S; k++) { const a = 1 + (i - 1) * S + k, b = 1 + (i - 1) * S + (k + 1) % S, c = a + S, d = b + S; ix.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
export const water = new THREE.Mesh(waterDisc, waterMat); water.position.y = WATER_Y; water.frustumCulled = false; water.renderOrder = 2; scene.add(water);

/* what stands around the water, seen upside down in it: the sky, the hills and the trees, drawn small from below the surface */
const mirrorRT = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType }), mirrorCam = new THREE.PerspectiveCamera(); mirrorCam.layers.set(1); waterMat.uniforms.uMirror.value = mirrorRT.texture;
const plane4 = new THREE.Vector4(), clipP = new THREE.Plane(), qv = new THREE.Vector4(), look3 = V(0, 0, 0);
export function mirrorWater(share) {
  const on = share > 0 && !land.frozen; waterMat.uniforms.uMirrorOn.value = on ? 1 : 0; if (!on) return; const w = Math.max(64, renderer.domElement.width * share | 0), h = Math.max(64, renderer.domElement.height * share | 0); if (mirrorRT.width !== w || mirrorRT.height !== h) mirrorRT.setSize(w, h);
  mirrorCam.position.set(camera.position.x, -camera.position.y, camera.position.z); camera.getWorldDirection(look3); mirrorCam.up.set(0, -1, 0); look3.y *= -1; look3.add(mirrorCam.position); mirrorCam.up.set(0, 1, 0); mirrorCam.lookAt(look3); mirrorCam.projectionMatrix.copy(camera.projectionMatrix); mirrorCam.updateMatrixWorld();
  waterMat.uniforms.uMirrorAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
  /* move the near plane to the water, so nothing under the surface gets in the way */
  clipP.set(V(0, 1, 0), 0.05).applyMatrix4(mirrorCam.matrixWorldInverse); plane4.set(clipP.normal.x, clipP.normal.y, clipP.normal.z, clipP.constant); const p = mirrorCam.projectionMatrix.elements; qv.set((Math.sign(plane4.x) + p[8]) / p[0], (Math.sign(plane4.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); plane4.multiplyScalar(2 / plane4.dot(qv)); p[2] = plane4.x; p[6] = plane4.y; p[10] = plane4.z + 1; p[14] = plane4.w; mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
  const shadows = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(mirrorRT); renderer.clear(); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = shadows;
}
/* is there open water in view and close enough to be worth reflecting? */
export function waterAhead(yaw) { if (land.frozen) return false; for (let k = -3; k <= 3; k++) for (const d of [4, 12, 26, 48, 80, 130]) { const a = yaw + Math.PI + k * 0.24; if (height(camera.position.x + Math.sin(a) * d, camera.position.z + Math.cos(a) * d) < 0) return true; } return false; }

/* ---------- particles ---------- */
const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.65)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
export const dotTex = dot;
class Puffs {
  constructor(max, additive) { this.max = max; this.n = 0; this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.z = new Float32Array(max); this.v = new Float32Array(max * 3); this.life = new Float32Array(max); this.span = new Float32Array(max); this.g = new Float32Array(max); this.s0 = new Float32Array(max); const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aZ', new THREE.BufferAttribute(this.z, 1));
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: dot }, uH: Puffs.h, uDim: { value: 1 } }, vertexShader: 'attribute vec4 aC; attribute float aZ; uniform float uH; varying vec4 vC; void main(){ vC = aC; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(aZ * uH / -m.z, uH * 0.09); vC.a *= smoothstep(0.7, 2.6, -m.z); gl_Position = projectionMatrix * m; if (aC.a <= 0.0) gl_Position = vec4(2.0); }', fragmentShader: 'uniform sampler2D map; uniform float uDim; varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb * uDim, vC.a * texture2D(map, gl_PointCoord).a);\n#include <colorspace_fragment>\n}' })); for (const k of ['position', 'aC', 'aZ']) g.attributes[k].setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh); this.t = new THREE.Color(); }
  emit(x, y, z, n, color, { speed = 2, up = 0, size = 0.12, life = 0.9, grav = 3, spread = 0.1, vx = 0, vz = 0 } = {}) { this.t.set(color); for (let k = 0; k < n; k++) { const i = this.n; this.n = (this.n + 1) % this.max; const a = Math.random() * TAU, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e), s = speed * (0.35 + Math.random() * 0.65), o = i * 3; this.p[o] = x + (Math.random() - 0.5) * spread * 2; this.p[o + 1] = y + (Math.random() - 0.5) * spread; this.p[o + 2] = z + (Math.random() - 0.5) * spread * 2; this.v[o] = Math.cos(a) * r * s + vx; this.v[o + 1] = e * s + up; this.v[o + 2] = Math.sin(a) * r * s + vz; const m = 0.8 + Math.random() * 0.4; this.c.set([this.t.r * m, this.t.g * m, this.t.b * m, 1], i * 4); this.s0[i] = size * (0.6 + Math.random() * 0.8); this.life[i] = this.span[i] = life * (0.6 + Math.random() * 0.8); this.g[i] = grav; } }
  step(dt) { let any = false; for (let i = 0; i < this.max; i++) { if (this.life[i] <= 0) { this.c[i * 4 + 3] = 0; continue; } any = true; this.life[i] -= dt; const f = Math.max(0, this.life[i] / this.span[i]), o = i * 3; this.v[o + 1] -= this.g[i] * dt; const drag = Math.exp(-dt * 1.4); this.v[o] *= drag; this.v[o + 2] *= drag; this.p[o] += this.v[o] * dt; this.p[o + 1] += this.v[o + 1] * dt; this.p[o + 2] += this.v[o + 2] * dt; this.c[i * 4 + 3] = Math.min(1, f * 1.6); this.z[i] = this.s0[i] * (0.55 + 0.45 * f); } this.mesh.visible = any; if (any) for (const k of ['position', 'aC', 'aZ']) this.geo.attributes[k].needsUpdate = true; }
}
Puffs.h = { value: 600 };
export const sparks = new Puffs(1400, true), dust = new Puffs(700, false);
export const shadowSpan = r => { const c = sun.shadow.camera; if (c.right === r) return; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); };
export const setPointScale = h => { Puffs.h.value = h; };

/* weather drifting through a box around the camera; the graphics card moves it */
const weatherU = { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uH: Puffs.h, uFall: { value: new THREE.Vector3() }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uSize: { value: 0.1 }, uSway: { value: 1 }, uAmt: { value: 1 }, uLight: { value: 1 }, uStreak: { value: 0 }, uBox: { value: new THREE.Vector3(44, 24, 44) } };
const weather = (() => { const n = 1500, p = new Float32Array(n * 3), r = mulberry32(77); for (let i = 0; i < n * 3; i++) p[i] = r(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...weatherU, map: { value: dot } }, vertexShader: 'uniform float uTime, uH, uSize, uSway, uAmt; uniform vec3 uCam, uFall, uA, uB, uBox; varying vec3 vC; varying float vA; void main(){ vec3 s = position; vec3 box = uBox; vec3 q = s * box + uFall * uTime * (0.7 + 0.6 * s.y) + vec3(sin(uTime * 1.1 + s.x * 60.0), sin(uTime * 0.7 + s.z * 40.0) * 0.3, cos(uTime * 0.9 + s.y * 50.0)) * uSway; q = mod(q - uCam + box * 0.5, box) - box * 0.5; vec4 m = viewMatrix * vec4(q + uCam, 1.0); vC = mix(uA, uB, fract(s.x * 7.0)); vA = step(s.z, uAmt) * smoothstep(0.6, 2.5, -m.z) * (1.0 - smoothstep(16.0, 22.0, length(q))); gl_PointSize = uSize * uH * (0.6 + 0.8 * s.y) / -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform sampler2D map; uniform float uLight, uStreak; varying vec3 vC; varying float vA; void main(){ float thin = mix(1.0, (1.0 - smoothstep(0.0, 0.028, abs(gl_PointCoord.x - 0.5 - (gl_PointCoord.y - 0.5) * 0.1))) * 0.62 * (1.0 - abs(gl_PointCoord.y - 0.5) * 1.6), uStreak); gl_FragColor = vec4(vC * uLight, vA * thin * mix(smoothstep(0.1, 0.5, texture2D(map, gl_PointCoord).a), 1.0, uStreak));\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m; })();
const KIND = { petals: [[0.5, -0.55, 0.25], 0xf6d3dc, 0xffffff, 0.045, 1.1, 0.03], pollen: [[0.25, 0.06, 0.12], 0xfff1b8, 0xffe08a, 0.022, 0.8, 0.12], leaves: [[0.9, -1.15, 0.4], 0xd9772a, 0xb23a1e, 0.1, 1.5, 0.09], snow: [[0.55, -1.25, 0.3], 0xffffff, 0xe6eefc, 0.075, 0.7, 0.85], rain: [[1.6, -15, 0.8], 0xaab6c2, 0xc8d2dc, 0.34, 0.05, 1] };
export function setWeather(kind) { const [f, a, b, s, sway, amt] = KIND[kind]; weatherU.uFall.value.set(...f); weatherU.uA.value.set(a); weatherU.uB.value.set(b); weatherU.uSize.value = s; weatherU.uSway.value = sway; weatherU.uAmt.value = amt; weatherU.uStreak.value = kind === 'rain' ? 1 : 0; /* rain is drawn close in and thick; drifting petals and snow fill a wider space */ if (kind === 'rain') weatherU.uBox.value.set(19, 13, 19); else weatherU.uBox.value.set(44, 24, 44); }
export const weatherAmount = k => { weatherU.uAmt.value = k; };
export const lightWeather = (cam, light) => { weatherU.uCam.value.copy(cam); weatherU.uLight.value = light; };

/* ---------- foxfire: curtains of light hung across the sky along the line the fox draws ---------- */
const FP = 460;
export const foxfire = (() => {
  const pos = new Float32Array(FP * 6), dat = new Float32Array(FP * 8), ix = []; for (let i = 0; i < FP - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(dat, 4)); g.setIndex(ix); g.instanceCount = 3;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uNoise: U.uNoise, uPower: { value: 1 } },
    vertexShader: `attribute vec4 aD; uniform float uTime; varying vec4 vD; varying float vK; void main(){ vD = aD; vK = float(gl_InstanceID); vec3 p = position; float s = aD.x; p.xz += vec2(sin(s * 0.021 + uTime * 0.22 + vK * 2.1), cos(s * 0.017 - uTime * 0.19 + vK * 1.3)) * (13.0 + vK * 16.0) + vec2(sin(s * 0.09 + uTime * 0.7), cos(s * 0.08 - uTime * 0.6)) * 3.0; p.y += sin(s * 0.013 + vK * 1.7 + uTime * 0.13) * 16.0 + vK * 13.0; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uTime, uPower; uniform sampler2D uNoise; varying vec4 vD; varying float vK; void main(){ float s = vD.x, h = clamp(vD.y, 0.0, 1.0), age = max(uTime - vD.z, 0.0); float ray = texture2D(uNoise, vec2(s * 0.0125 + vK * 0.31, h * 0.035 + uTime * 0.011)).g, fold = texture2D(uNoise, vec2(s * 0.0021 - uTime * 0.0045 + vK * 0.17, 0.4)).r; float a = pow(ray, 1.5) * (0.35 + 1.5 * smoothstep(0.32, 0.72, fold)) * smoothstep(0.0, 0.07, h) * pow(1.0 - h, 1.6) * vD.w; a *= smoothstep(0.0, 1.4, age); float flare = exp(-age * 0.7) * 1.6; vec3 low = vec3(0.10, 1.0, 0.46), mid = vec3(0.10, 0.72, 0.86), high = vec3(0.72, 0.18, 0.92); vec3 c = mix(mix(low, mid, smoothstep(0.12, 0.45, h)), high, smoothstep(0.38, 0.9, h)); c += vec3(0.85, 0.25, 0.5) * smoothstep(0.1, 0.0, h) * 0.5; gl_FragColor = vec4(c * a * (0.95 + flare) * uPower / (1.0 + vK * 0.55), 1.0); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = -5; scene.add(mesh);
  const F = { mesh, mat, head: 0, len: 0, count: 0, last: null };
  F.clear = () => { F.head = F.count = 0; F.last = null; F.len = 0; dat.fill(0); g.attributes.aD.needsUpdate = true; };
  F.add = (x, y, z, strength) => {
    if (F.last) { const d = Math.hypot(x - F.last.x, z - F.last.z); if (d < 5) return; F.len += d; }
    if (F.count >= FP) { pos.copyWithin(0, 6); dat.copyWithin(0, 8); F.count = FP - 1; for (let i = 0; i < 24; i++) dat[i * 4 + 3] *= 0.97; }
    const i = F.count++, tall = 92; pos.set([x, y, z, x, y + tall, z], i * 6); const now = U.uTime.value; dat.set([F.len, 0, now, strength, F.len, 1, now, strength], i * 8);
    for (let k = F.count; k < FP; k++) { pos.set([x, y, z, x, y + tall, z], k * 6); dat.set([F.len, 0, now, 0, F.len, 1, now, 0], k * 8); }
    F.last = { x, z }; g.attributes.position.needsUpdate = g.attributes.aD.needsUpdate = true; };
  return F;
})();
