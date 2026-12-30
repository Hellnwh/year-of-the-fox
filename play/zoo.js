/* The animals of the open plains, each built by hand from its real proportions (metres, z forward, y up): a skeleton, the muscle
   masses laid over it, ears, eyes and nose as separate parts, and a coat drawn per pixel so stripes stay sharp at any distance.
   TRAITS says how each kind lives: how fast, how bold, what it hunts and how. */
import * as THREE from 'three';
import { addKind, frame, kindSpec } from './beasts.js';
import { sculptCritters } from './critters.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), INK = rgb(0x14100e);
/* a part that exists on both sides of a bone on the midline */
const pair = (bone, x, y, z, x2, y2, z2, ra, rb, c, f) => [[bone, x, y, z, x2, y2, z2, ra, rb, c, f], [bone, -x, y, z, -x2, y2, z2, ra, rb, c, f]];
function colored(p, ix, c, f) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aFur', new THREE.Float32BufferAttribute(f, 1)); return g; }
/* an ear: a cupped leaf with hair inside and a patterned back. w half-width, h height, round 1 = rounded tip, 2 = pointed */
function ear(s, { w, h, at, rot, round = 1.9, cup = 0.5, inner, back, fur = 0.25 }) {
  const nu = 8, nv = 9, p = [], c = [], f = [], ix = [], rim = nu + 1; for (const bk of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, v = j / nv, wd = w * Math.pow(Math.max(0, 1 - Math.pow(v, round)), 0.6) * (0.75 + 0.5 * Math.sin(Math.min(1, v * 1.6) * 1.57)) + w * 0.03, q = V(u * wd, v * h, cup * w * u * u * (1 - v * 0.6) - w * 0.25 - bk * w * 0.14 * (1 - u * u)).applyEuler(new THREE.Euler(rot[0], s * rot[1], s * rot[2], 'YXZ')); p.push(q.x + s * at[0], q.y + at[1], q.z + at[2]); c.push(...(bk ? back(v, Math.abs(u)) : inner(v, Math.abs(u)))); f.push(bk ? fur : fur * 1.4 * ss(1, 0.4, Math.abs(u) * 0.5 + v * 0.5) + 0.05); }
  const N = (nv + 1) * rim; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * rim + i, b = a + 1, d = a + rim, e = d + 1; ix.push(a, b, d, b, e, d, a + N, d + N, b + N, b + N, d + N, e + N); } for (let j = 0; j < nv; j++) for (const i of [0, nu]) { const a = j * rim + i, d = a + rim; i ? ix.push(a, a + N, d, d, a + N, d + N) : ix.push(a, d, a + N, d, d + N, a + N); } return colored(p, ix, c, f);
}
/* an eye: a wet dark ball with a coloured iris, a pupil (round for a cat, a level bar for a grazer) and one bright point of light */
function eye(add, bone, s, e, r, look, iris, rim, bar) {
  const g = new THREE.SphereGeometry(r, 18, 12), P = g.attributes.position, L = V(s * look[0], look[1], look[2]).normalize(), right = V(L.z, 0, -L.x).normalize(), up = L.clone().cross(right).negate(), c = [], f = [], v = V(0, 0, 0);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).divideScalar(r); const a = v.dot(right), b = v.dot(up), d = v.dot(L), ring = Math.hypot(a, b), pupil = bar ? Math.abs(b) < 0.2 && Math.abs(a) < 0.5 : ring < 0.34; c.push(...(d < 0.25 || ring > 0.82 ? INK : pupil ? [0.004, 0.003, 0.003] : blend(rgb(iris), rgb(rim), ss(0.3, 0.82, ring)))); f.push(d > 0.25 ? -1 : 0); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aFur', new THREE.Float32BufferAttribute(f, 1)); g.translate(s * e[0], e[1], e[2]); add(g, bone); add(new THREE.SphereGeometry(r * 0.2, 6, 5).translate(s * e[0] + L.x * r * 0.9, e[1] + r * 0.42, e[2] + L.z * r * 0.9 + r * 0.25), bone, 0xffffff);
}
/* noise shared by the coats */
const NOISE = `float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = hash3(i).x, b = hash3(i + vec3(1, 0, 0)).x, c = hash3(i + vec3(0, 1, 0)).x, d = hash3(i + vec3(1, 1, 0)).x, e = hash3(i + vec3(0, 0, 1)).x, g = hash3(i + vec3(1, 0, 1)).x, h = hash3(i + vec3(0, 1, 1)).x, k = hash3(i + vec3(1, 1, 1)).x; return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, g, f.x), mix(h, k, f.x), f.y), f.z); }`;

/* ---------- plains zebra: 1.3 m at the shoulder, thick short neck, barrel body, fine hard legs ---------- */
const ZW = 0xe6e1d6, ZD = 0x1d1917, ZEYE = [0.103, 1.462, 1.135];
function zebra() {
  const B = [['root', null, 0, 1.0, 0], ['hips', 'root', 0, 1.08, -0.5], ['chest', 'root', 0, 1.05, 0.4], ['neck', 'chest', 0, 1.12, 0.6], ['head', 'neck', 0, 1.5, 1.02], ['earL', 'head', 0.07, 1.585, 1.02], ['earR', 'head', -0.07, 1.585, 1.02], ['tail1', 'hips', 0, 1.22, -0.89], ['tail2', 'tail1', 0, 0.95, -1.0]];
  for (const [s, m] of [['L', 1], ['R', -1]]) B.push(['f1' + s, 'chest', 0.155 * m, 0.95, 0.49], ['f2' + s, 'f1' + s, 0.155 * m, 0.5, 0.477], ['f3' + s, 'f2' + s, 0.155 * m, 0.19, 0.484], ['b1' + s, 'hips', 0.16 * m, 1.0, -0.56], ['b2' + s, 'b1' + s, 0.165 * m, 0.56, -0.722], ['b3' + s, 'b2' + s, 0.165 * m, 0.19, -0.693]);
  const W = ZW, D = ZD, limbs = [
    /* barrel, loins, quarters */
    ['chest', 0, 1.0, 0.12, 0, 0.99, 0.42, 0.315, 0.3, W, 0.16], ['hips', 0, 0.99, -0.28, 0, 1.0, 0.12, 0.3, 0.315, W, 0.16], ['hips', 0, 1.04, -0.62, 0, 0.99, -0.28, 0.285, 0.3, W, 0.16],
    ...pair('hips', 0.1, 1.1, -0.66, 0.13, 0.92, -0.55, 0.2, 0.17, W, 0.16), ['chest', 0, 1.25, 0.3, 0, 1.22, 0.5, 0.11, 0.12, W, 0.16], ...pair('chest', 0.15, 1.18, 0.42, 0.19, 0.92, 0.6, 0.15, 0.12, W, 0.16), ['chest', 0, 0.95, 0.56, 0, 0.98, 0.64, 0.2, 0.16, W, 0.16],
    /* neck with its heavy crest */
    ['neck', 0, 1.06, 0.6, 0, 1.3, 0.84, 0.205, 0.16, W, 0.16], ['neck', 0, 1.3, 0.84, 0, 1.5, 1.0, 0.16, 0.125, W, 0.14], ['neck', 0, 1.26, 0.62, 0, 1.56, 0.96, 0.1, 0.075, W, 0.16],
    /* head: skull, the long flat face, round jowls, soft dark muzzle */
    ['head', 0, 1.53, 1.04, 0, 1.44, 1.16, 0.105, 0.1, W, 0.1], ['head', 0, 1.44, 1.16, 0, 1.31, 1.34, 0.095, 0.075, W, 0.09], ...pair('head', 0.045, 1.4, 1.08, 0.04, 1.33, 1.17, 0.085, 0.06, W, 0.1), ...pair('head', 0.085, 1.475, 1.12, 0.08, 1.46, 1.16, 0.035, 0.03, W, 0.08),
    ['head', 0, 1.31, 1.34, 0, 1.235, 1.445, 0.074, 0.066, D, 0.05], ['head', 0, 1.25, 1.36, 0, 1.205, 1.43, 0.05, 0.045, D, 0.05],
    /* tail: a short dock, then a tassel of long dark hair */
    ['tail1', 0, 1.22, -0.87, 0, 0.95, -1.0, 0.05, 0.03, W, 0.2], ['tail2', 0, 0.95, -1.0, 0, 0.72, -1.01, 0.032, 0.05, D, 1.3], ['tail2', 0, 0.72, -1.01, 0, 0.5, -0.99, 0.05, 0.018, D, 1.5],
    /* the round of the quarters behind */
    ...pair('hips', 0.09, 1.02, -0.74, 0.11, 0.86, -0.66, 0.15, 0.12, W, 0.16),
    /* forelegs: forearm, flat knee, cannon bone, fetlock, pastern, hoof */
    ['f1_', 0.15, 1.0, 0.5, 0.155, 0.74, 0.47, 0.125, 0.085, W, 0.14], ['f1_', 0.155, 0.74, 0.47, 0.155, 0.52, 0.475, 0.075, 0.052, W, 0.1], ['f2_', 0.155, 0.52, 0.475, 0.155, 0.46, 0.478, 0.054, 0.048, W, 0.08], ['f2_', 0.155, 0.46, 0.478, 0.155, 0.21, 0.482, 0.037, 0.034, W, 0.08],
    ['f3_', 0.155, 0.21, 0.482, 0.155, 0.165, 0.487, 0.044, 0.04, W, 0.08], ['f3_', 0.155, 0.165, 0.487, 0.155, 0.085, 0.512, 0.034, 0.04, W, 0.08], ['f3_', 0.155, 0.07, 0.52, 0.155, 0.035, 0.532, 0.05, 0.056, 0x15110f, 0],
    /* hind legs: thigh, gaskin, the sharp hock, cannon, hoof */
    ['b1_', 0.13, 1.08, -0.56, 0.17, 0.8, -0.5, 0.19, 0.125, W, 0.16], ['b1_', 0.17, 0.8, -0.5, 0.165, 0.58, -0.72, 0.105, 0.058, W, 0.12], ['b2_', 0.165, 0.58, -0.72, 0.165, 0.52, -0.728, 0.06, 0.05, W, 0.08], ['b2_', 0.165, 0.52, -0.728, 0.165, 0.21, -0.695, 0.04, 0.036, W, 0.08],
    ['b3_', 0.165, 0.21, -0.695, 0.165, 0.165, -0.69, 0.045, 0.04, W, 0.08], ['b3_', 0.165, 0.165, -0.69, 0.165, 0.085, -0.665, 0.035, 0.04, W, 0.08], ['b3_', 0.165, 0.07, -0.657, 0.165, 0.035, -0.645, 0.05, 0.056, 0x15110f, 0]];
  const paint = ([x, y, z], n, c, f) => { let q = c; const ax = Math.abs(x);
    if (z > 1.0 && y > 1.15) { /* eye rims and nostrils */ const d = Math.hypot(ax - ZEYE[0], y - ZEYE[1], z - ZEYE[2]); q = blend(q, INK, ss(0.062, 0.04, d)); f *= 0.25 + 0.75 * ss(0.022, 0.05, d); q = blend(q, INK, ss(0.022, 0.01, Math.hypot(ax - 0.036, y - 1.262, z - 1.468))); }
    if (y < 0.078) { q = rgb(0x15110f); f = 0; }      /* hooves */
    return [...q, f]; };
  /* the mane: a stiff upright crest from between the ears to the withers, striped like the neck beneath it */
  const CREST = [[1.07, 1.6], [0.97, 1.632], [0.8, 1.512], [0.62, 1.372], [0.47, 1.325]], crest = t => { const u = t * (CREST.length - 1), i = Math.min(CREST.length - 2, Math.floor(u)), k = u - i; return [lerp(CREST[i][0], CREST[i + 1][0], k), lerp(CREST[i][1], CREST[i + 1][1], k)]; };
  const mane = () => { const n = 32, p = [], c = [], f = [], ix = [], w = 0.034; for (let i = 0; i <= n; i++) { const t = i / n, [z, y] = crest(t), h = 0.02 + 0.125 * Math.pow(Math.sin(Math.min(1, t * 1.15 + 0.08) * Math.PI), 0.4); for (const [dx, k] of [[-w, 0], [-w * 0.75, 0.55], [0, 1], [w * 0.75, 0.55], [w, 0]]) { p.push(dx, y - 0.02 + (h + 0.02) * k, z - h * k * 0.22); c.push(...rgb(ZW)); f.push(0.3 + 0.5 * k); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a + 1, d = a + 5, e = d + 1; ix.push(a, b, d, b, e, d); } return colored(p, ix, c, f); };
  const extra = add => { add(mane(), 'neck');
    for (const s of [1, -1]) { add(ear(s, { w: 0.052, h: 0.17, at: [0.072, 1.575, 1.02], rot: [-0.12, 0.5, -0.32], round: 2.6, inner: (v, u) => blend(rgb(0xcfc6b8), rgb(0x3a302a), 0.5 * ss(0.8, 0.2, u) * ss(1, 0.2, v) + ss(0.8, 1, u) * 0.8), back: v => (v > 0.78 || (v > 0.18 && v < 0.5) ? rgb(ZD) : rgb(ZW)), fur: 0.2 }), 'ear' + (s > 0 ? 'L' : 'R')); eye(add, 'head', s, ZEYE, 0.024, [0.95, 0.05, 0.3], 0x2a170c, 0x0c0705, true); } };
  /* stripes: upright on the neck and barrel, swinging back and broadening over the quarters, level rings down the legs, fine lines on the face */
  const coat = NOISE + `vec3 coatOf(vec3 p, vec3 c, float fur){ float ax = abs(p.x), wob = (vn(p * 4.0) - 0.5) * 0.9 + (vn(p * 11.0) - 0.5) * 0.3;
    float haunch = smoothstep(-0.12, -0.62, p.z), body = mix(p.z / 0.125, (p.y * 0.95 + p.z * 0.55) / 0.15 - 7.9, haunch);
    float legs = (p.y - 0.74) / 0.075 + (p.z > 0.0 ? 3.84 : -5.41), legW = 1.0 - smoothstep(0.6, 0.86, p.y);
    float neck = dot(p - vec3(0.0, 1.06, 0.6), normalize(vec3(0.0, 0.44, 0.4))) / 0.105 + 4.5, neckW = smoothstep(0.5, 0.66, p.z) * smoothstep(1.0, 1.12, p.y + (p.z - 0.6) * 0.3);
    float head = ax / 0.042 + (p.y - 1.4) * 4.0 + 8.2, headW = smoothstep(1.03, 1.11, p.z) * smoothstep(1.2, 1.3, p.y);
    float breast = (p.y * 0.9 - ax * 0.5) / 0.1 - 4.35, breastW = smoothstep(0.52, 0.62, p.z) * (1.0 - legW);
    float ph = mix(mix(mix(mix(body, breast, breastW), legs, legW), neck, neckW), head, headW), s = sin(ph * 6.2832 + wob * 1.5), e = fwidth(ph) * 5.0 + 0.1;
    return mix(c, vec3(0.036, 0.032, 0.03), smoothstep(-e, e, s + 0.08) * smoothstep(0.2, 0.45, dot(c, vec3(0.333)))); }`;
  return { name: 'zebra', tall: 1.62, step: 0.6, swing: 0.5, fur: 0.05, cell: 0.004, comb: [0, -0.5, -0.85], graze: 1.05, weight: 3, k: 0.09, cellSize: 0.028, far: 1.6, sleek: 1, r: 0.75, bones: B, limbs, horn: [], paint, extra, coat };
}

/* ---------- the lioness, the elephant and the bear are supplied models (pets.json): their shapes are used as given, fitted here to the walking skeleton, coloured and given hair ---------- */
const COATS = { /* a lion is not one colour: cream along the belly and inside the legs, a darker line down the spine, and short hair that lies in streaks along the body */
  /* the jackal's saddle is grizzled: black hairs tipped with white */
  jackal: `vec3 coatOf(vec3 p, vec3 c, float fur){ float dark = smoothstep(0.35, 0.12, max(c.r, c.g)), grizzle = step(0.72, vn(p * 150.0)); return mix(c * (0.88 + 0.2 * vn(p * 40.0)), vec3(0.62, 0.6, 0.56), dark * grizzle * 0.8); }`,
  lioness: `vec3 coatOf(vec3 p, vec3 c, float fur){ float y = p.y / 1.2, belly = smoothstep(0.68, 0.46, y) * smoothstep(0.26, 0.4, y) * smoothstep(0.17, 0.09, abs(p.x)), spine = smoothstep(0.86, 1.0, y) * smoothstep(0.16, 0.0, abs(p.x)), grain = vn(p * vec3(55.0, 55.0, 8.0)), cloud = vn(p * 2.6); vec3 col = c * (0.86 + 0.2 * grain) * (0.9 + 0.2 * cloud); col = mix(col, vec3(0.86, 0.78, 0.6) * (0.9 + 0.15 * grain), belly * 0.6); return col * (1.0 - 0.22 * spine); }`, bear: `vec3 coatOf(vec3 p, vec3 c, float fur){ return c * (0.85 + 0.3 * vn(p * vec3(40.0, 8.0, 40.0))); }`,
  /* an elephant's hide: fine creases running round the body and legs, mud-dulled patches */
  elephant: `vec3 coatOf(vec3 p, vec3 c, float fur){ float warp = vn(p * vec3(2.2, 1.0, 2.2)) * 1.7, a = abs(fract(p.y * 7.5 + warp) - 0.5), b = abs(fract(p.y * 23.0 + warp * 2.6 + vn(p * 9.0)) - 0.5), up = abs(fract((p.x + p.z) * 16.0 + vn(p * 6.0) * 2.0) - 0.5), deep = smoothstep(0.05, 0.0, a), fine = smoothstep(0.07, 0.0, b), cross = smoothstep(0.05, 0.0, up), mud = vn(p * 1.4); vec3 col = c * (0.9 + 0.18 * mud) * (0.94 + 0.1 * vn(p * 30.0)); col *= 1.0 - 0.34 * deep - 0.17 * fine - 0.1 * cross; return mix(col, vec3(0.5, 0.44, 0.36), smoothstep(0.62, 0.8, mud) * 0.25); }` };
/* small prey with a model of its own (props.json): the supplied frog and snake, cut down and coloured */
export const PROPS = {};
/* every animal is made here from code: the big ones by the sculptor in beasts.js, the small ones in critters.js. Nothing is downloaded */
export async function loadPets() { Object.assign(PROPS, sculptCritters()); }
addKind('zebra', zebra);


/* The legs of a running hunter, built joint by joint so that they read as legs and not as posts. k is the size of the animal against a lioness, slim thins the bones for a dog.
   Fore: the shoulder muscle, the upper arm, the point of the elbow, the forearm tapering to the wrist, the short pastern, the paw with four toes.
   Hind: the round of the haunch, the thigh, the knee carried forward, the long shin running back to the sharp hock, the cannon bone, the paw with four toes. */
function runnerLegs(k, slim, c, l, dark, xF, xB, zF, zB) { const out = [], P = (bone, x, y1, z1, y2, z2, ra, rb, col, f) => out.push([bone, x * k, y1 * k, z1 * k, x * k, y2 * k, z2 * k, ra * k * slim, rb * k * slim, col, f]);
  /* fore */
  P('f1_', xF + 0.015, 0.9, zF + 0.02, 0.7, zF - 0.02, 0.135, 0.115, c, 0.4); P('f1_', xF, 0.76, zF, 0.6, zF - 0.06, 0.115, 0.085, c, 0.4); P('f1_', xF, 0.62, zF - 0.1, 0.58, zF - 0.115, 0.05, 0.04, c, 0.35);
  P('f1_', xF, 0.6, zF - 0.05, 0.43, zF, 0.082, 0.058, c, 0.35); P('f2_', xF, 0.43, zF, 0.17, zF + 0.01, 0.058, 0.046, c, 0.28); P('f2_', xF, 0.185, zF + 0.0, 0.15, zF - 0.012, 0.052, 0.046, c, 0.25);
  P('f3_', xF, 0.15, zF + 0.01, 0.075, zF + 0.05, 0.048, 0.052, c, 0.22); P('f3_', xF, 0.052, zF + 0.07, 0.046, zF + 0.13, 0.062, 0.058, l, 0.18);
  /* hind */
  P('b1_', xB - 0.03, 0.88, zB - 0.1, 0.68, zB - 0.06, 0.135, 0.11, c, 0.4); P('b1_', xB - 0.01, 0.9, zB - 0.01, 0.54, zB + 0.13, 0.19, 0.105, c, 0.4); P('b1_', xB + 0.005, 0.56, zB + 0.165, 0.51, zB + 0.17, 0.052, 0.046, c, 0.35);
  P('b2_', xB + 0.005, 0.54, zB + 0.13, 0.27, zB - 0.08, 0.098, 0.05, c, 0.32); P('b2_', xB + 0.005, 0.27, zB - 0.095, 0.24, zB - 0.11, 0.046, 0.034, c, 0.25);
  P('b3_', xB + 0.005, 0.25, zB - 0.085, 0.085, zB - 0.03, 0.04, 0.044, c, 0.22); P('b3_', xB + 0.005, 0.052, zB - 0.02, 0.046, zB + 0.06, 0.058, 0.054, l, 0.18);
  /* the dewclaw, high on the inside of the foreleg */
  P('f3_', xF - 0.04 * slim, 0.16, zF - 0.02, 0.13, zF - 0.015, 0.02, 0.012, l, 0.14);
  /* toes: four to a paw, the middle pair longest */
  for (const [b, x, zz] of [['f3_', xF, zF + 0.13], ['b3_', xB + 0.005, zB + 0.06]]) for (const [dx, len] of [[-0.048, 0.036], [-0.017, 0.054], [0.017, 0.054], [0.048, 0.036]]) { out.push([b, (x + dx * slim) * k, 0.036 * k, zz * k, (x + dx * slim) * k, 0.03 * k, (zz + len) * k, 0.025 * k * slim, 0.021 * k * slim, l, 0.14]); out.push([b, (x + dx * slim) * k, 0.02 * k, (zz + len + 0.012) * k, (x + dx * slim) * k, 0.012 * k, (zz + len + 0.03) * k, 0.007 * k * slim, 0.003 * k * slim, dark, 0]); }
  return out; }
/* the pads under the paws and the dark between the toes */
const pawPaint = (q, ax, y, z, k, slim, xF, xB, zF, zB) => { if (y > 0.085 * k) return q; const front = z > 0, c = (front ? xF : xB + 0.005) * k, toe = (front ? zF + 0.12 : zB + 0.05) * k; if (z > toe) { const d = Math.min(Math.abs(ax - c), Math.abs(ax - c - 0.033 * k * slim), Math.abs(ax - c + 0.033 * k * slim)); q = blend(q, rgb(0x2a1d15), ss(0.007 * k, 0.002 * k, d) * 0.85); } return y < 0.022 * k ? blend(q, rgb(0x241912), 0.8) : q; };
/* ---------- lioness, jackal and elephant: sculpted here from nothing but measurements, the same way as the zebra and the bison ---------- */
/* a lioness: 0.95 m at the shoulder, long and low, deep in the chest and narrow in the loins, round skull, short broad muzzle, a long tail with a dark tuft */
function lioness() { const c = 0xb48a56, d = 0x94703f, l = 0xdcc8a0, n = 0x2a1c14; return {
  name: 'lioness', tall: 1.22, step: 0.6, swing: 0.55, fur: 0.012, cell: 0.0036, comb: [0, -0.35, -0.95], graze: 0.75, weight: 3, k: 0.075, cellSize: 0.022, far: 2.1, sleek: 1, r: 0.6, tail: [-0.62, 0.5],
  bones: [...frame({ hip: 0.92, chest: 0.9, legF: [0.8, 0.43, 0.15, 0.0, 0.0, 0.01], legB: [0.84, 0.54, 0.25, 0.0, 0.13, -0.085], xF: 0.17, xB: 0.16, zF: 0.5, zB: -0.6 }), ['neck', 'chest', 0, 1.0, 0.7], ['head', 'neck', 0, 1.1, 1.02], ['earL', 'head', 0.11, 1.25, 1.0], ['earR', 'head', -0.11, 1.25, 1.0], ['tail1', 'hips', 0, 0.96, -0.86], ['tail2', 'tail1', 0, 0.6, -1.22]],
  limbs: [
    /* loins, the deep chest, the shoulder blades standing above the spine, the pale belly tucked up behind */
    ['hips', 0, 0.9, -0.66, 0, 0.86, -0.14, 0.2, 0.215, c, 0.4], ['chest', 0, 0.84, -0.04, 0, 0.87, 0.5, 0.25, 0.275, c, 0.4], ...pair('chest', 0.1, 1.04, 0.44, 0.1, 0.96, 0.3, 0.1, 0.12, d, 0.4), ['chest', 0, 0.68, 0.3, 0, 0.74, -0.4, 0.15, 0.1, l, 0.6],
    /* a neck that is clearly narrower than the chest, the pale throat under it */
    ['neck', 0, 0.98, 0.62, 0, 1.08, 0.96, 0.15, 0.125, c, 0.45], ['neck', 0, 0.88, 0.66, 0, 0.98, 0.96, 0.1, 0.09, l, 0.6],
    /* head: broad flat skull, cheeks, a long square muzzle, the chin */
    ['head', 0, 1.12, 1.01, 0, 1.11, 1.09, 0.138, 0.13, c, 0.3], ...pair('head', 0.085, 1.06, 1.07, 0.07, 1.035, 1.15, 0.078, 0.062, c, 0.3), ...pair('head', 0.06, 1.19, 1.1, 0.082, 1.182, 1.15, 0.034, 0.024, c, 0.3), ['head', 0, 1.07, 1.14, 0, 1.045, 1.26, 0.086, 0.07, c, 0.2], ...pair('head', 0.035, 1.02, 1.2, 0.03, 1.01, 1.27, 0.05, 0.044, l, 0.25), ['head', 0, 0.975, 1.1, 0, 0.965, 1.22, 0.06, 0.048, l, 0.3],
    /* the tail: long, carried low, with its dark tuft */
    ['tail1', 0, 0.96, -0.84, 0, 0.6, -1.22, 0.052, 0.042, c, 0.2], ['tail2', 0, 0.6, -1.22, 0, 0.36, -1.56, 0.042, 0.036, c, 0.2], ['tail2', 0, 0.36, -1.56, 0, 0.3, -1.68, 0.06, 0.04, n, 1.2],
    /* what moves under the skin: the shoulder blade and its muscle, the ribs behind it, the long muscle of the back, the hollow of the flank */
    ...pair('chest', 0.19, 0.93, 0.5, 0.2, 0.72, 0.42, 0.105, 0.09, c, 0.4), ...pair('chest', 0.2, 0.84, 0.22, 0.19, 0.78, -0.05, 0.12, 0.1, c, 0.4), ...pair('hips', 0.08, 0.98, -0.1, 0.09, 0.99, -0.6, 0.085, 0.08, d, 0.4), ...pair('hips', 0.17, 0.86, -0.42, 0.185, 0.78, -0.62, 0.1, 0.11, c, 0.4),
    ...runnerLegs(1, 1, c, 0xc7a676, 0x1c1410, 0.17, 0.16, 0.5, -0.6)],
  horn: [], nose: ['head', 0, 1.055, 1.285, 0.03], coat: NOISE + COATS.lioness,
  /* the face is where a lion is recognised: amber eyes rimmed in black with pale fur above and below, the dark line that runs from the eye down beside the nose, white lips and chin, rows of whisker spots */
  paint: ([x, y, z], n, c, f) => { let q = c; const ax = Math.abs(x);
    if (z > 1.0 && y > 0.9) { const e = Math.hypot(ax - LEYE[0], y - LEYE[1], z - LEYE[2]);
      q = blend(q, rgb(0xeadcbd), ss(0.075, 0.035, e) * 0.75); q = blend(q, INK, ss(0.036, 0.024, e)); f *= 0.12 + 0.88 * ss(0.024, 0.06, e);
      q = blend(q, rgb(0x3b2a1b), ss(0.016, 0.004, Math.abs(ax - 0.05 - (1.13 - y) * 0.12)) * ss(1.13, 1.1, y) * ss(1.02, 1.05, y) * ss(1.16, 1.2, z) * 0.75);
      if (z > 1.19 && y < 1.04) { q = blend(q, rgb(0xf1e8d4), 0.85); f *= 0.6; }
      q = blend(q, rgb(0x2a1c14), ss(0.011, 0.003, Math.abs(y - 0.998)) * ss(1.2, 1.25, z));
      if (z > 1.2 && y > 1.0 && y < 1.05 && ax > 0.018) q = blend(q, rgb(0x33241a), ss(0.6, 0.85, Math.sin(z * 250) * Math.sin(y * 310)) * 0.85); }
    q = pawPaint(q, ax, y, z, 1, 1, 0.17, 0.16, 0.5, -0.6);
    return [...q, f]; },
  extra: add => { /* the nose: a broad dark pad, pinker at the nostrils */ add(new THREE.SphereGeometry(1, 12, 9).scale(0.03, 0.02, 0.017).translate(0, 1.056, 1.32), 'head', 0x2b1d18); for (const s of [1, -1]) { add(new THREE.SphereGeometry(1, 7, 5).scale(0.01, 0.007, 0.008).translate(s * 0.016, 1.05, 1.338), 'head', 0x0d0807);
    /* round ears set wide on the skull, pale inside, each with the black patch on its back that cubs follow through long grass */
    add(ear(s, { w: 0.058, h: 0.092, at: [0.118, 1.2, 0.985], rot: [-0.18, 0.62, -0.5], round: 1.5, cup: 0.7, inner: (v, u) => blend(rgb(0xe6d6b4), rgb(0x8d6a3e), ss(0.55, 1, u) * 0.8 + ss(0.75, 1, v) * 0.6), back: v => (v > 0.3 && v < 0.82 ? rgb(0x1d1612) : rgb(0xa27a4a)), fur: 0.22 }), 'ear' + (s > 0 ? 'L' : 'R'));
    eye(add, 'head', s, LEYE, 0.0165, [0.45, 0.05, 0.89], 0xc9962e, 0x5a3a12, false);
    /* whiskers: stiff white hairs out of the spots on the muzzle */
    for (let i = 0; i < 6; i++) { const w = new THREE.CylinderGeometry(0.0011, 0.0004, 0.1 + (i % 3) * 0.018, 3); w.translate(0, 0.055, 0).rotateZ(-s * (1.25 + (i % 3) * 0.16)).rotateY(s * (0.25 - i * 0.07)).translate(s * 0.045, 1.012 + (i % 2) * 0.016, 1.235 + (i % 3) * 0.012); add(w, 'head', 0xf4f1e8); } } } }; }
const JK = 0.47, LEYE = [0.075, 1.142, 1.189], JEYE = [0.034, 0.546, 0.498];
/* a black-backed jackal: 0.4 m at the shoulder, fine legs, big upright ears, a narrow muzzle, a dark saddle and a bushy black-tipped tail */
function jackal() { const c = 0xb27d48, d = 0x38322d, l = 0xdccaa8; return {
  name: 'jackal', tall: 0.66, step: 0.6, swing: 0.55, fur: 0.024, cell: 0.0032, comb: [0, -0.5, -0.85], graze: 0.8, weight: 1, k: 0.045, cellSize: 0.013, far: 2.0, sleek: 1, r: 0.3, tail: [-0.95, 0.12],
  bones: [...frame({ hip: 0.43, chest: 0.42, legF: [0.8 * JK, 0.43 * JK, 0.15 * JK, 0.0, 0.0, 0.01 * JK], legB: [0.84 * JK, 0.54 * JK, 0.25 * JK, 0.0, 0.13 * JK, -0.085 * JK], xF: 0.15 * JK, xB: 0.14 * JK, zF: 0.44 * JK, zB: -0.52 * JK }), ['neck', 'chest', 0, 0.46, 0.28], ['head', 'neck', 0, 0.53, 0.42], ['earL', 'head', 0.044, 0.6, 0.41], ['earR', 'head', -0.044, 0.6, 0.41], ['tail1', 'hips', 0, 0.42, -0.36], ['tail2', 'tail1', 0, 0.3, -0.5]],
  limbs: [['hips', 0, 0.42, -0.27, 0, 0.405, -0.05, 0.09, 0.095, c, 0.6], ['chest', 0, 0.395, -0.01, 0, 0.415, 0.2, 0.1, 0.112, c, 0.6], ['chest', 0, 0.47, 0.17, 0, 0.465, -0.22, 0.07, 0.066, d, 0.8], ['chest', 0, 0.335, 0.1, 0, 0.35, -0.16, 0.066, 0.055, l, 0.7],
    ['neck', 0, 0.45, 0.25, 0, 0.52, 0.4, 0.074, 0.06, c, 0.7], ['neck', 0, 0.4, 0.27, 0, 0.46, 0.4, 0.05, 0.042, l, 0.7],
    ['head', 0, 0.535, 0.42, 0, 0.525, 0.47, 0.062, 0.054, c, 0.5], ['head', 0, 0.505, 0.5, 0, 0.488, 0.61, 0.034, 0.022, c, 0.3], ['head', 0, 0.48, 0.47, 0, 0.47, 0.58, 0.026, 0.018, l, 0.3],
    ['tail1', 0, 0.42, -0.36, 0, 0.3, -0.5, 0.034, 0.046, c, 1.1], ['tail2', 0, 0.3, -0.5, 0, 0.2, -0.6, 0.046, 0.018, d, 1.1],
    /* lean shoulders and a tucked-up waist: a dog built to trot all night */
    ...pair('chest', 0.075, 0.44, 0.2, 0.08, 0.35, 0.17, 0.042, 0.036, c, 0.5), ...pair('hips', 0.068, 0.42, -0.2, 0.075, 0.37, -0.27, 0.042, 0.046, c, 0.5),
    ...runnerLegs(JK, 0.7, c, 0xdccaa8, 0x15100d, 0.15, 0.14, 0.44, -0.52)],
  horn: [], nose: ['head', 0, 0.493, 0.622, 0.012], coat: NOISE + COATS.jackal,
  /* a jackal's face: brown eyes with a dark rim, white lips and chin running back into the white throat, a darker line down the top of the muzzle */
  paint: ([x, y, z], n, c, f) => { let q = c; const ax = Math.abs(x);
    if (z > 0.38 && y > 0.44) { const e = Math.hypot(ax - JEYE[0], y - JEYE[1], z - JEYE[2]);
      q = blend(q, rgb(0xe8d9bd), ss(0.03, 0.014, e) * 0.5); q = blend(q, INK, ss(0.017, 0.011, e)); f *= 0.12 + 0.88 * ss(0.011, 0.028, e);
      if (z > 0.5 && y < 0.492) { q = blend(q, rgb(0xf1e9d8), 0.9); f *= 0.6; }
      q = blend(q, rgb(0x6b4a2c), ss(0.012, 0.0, ax) * ss(0.5, 0.56, z) * ss(0.5, 0.515, y) * 0.6); }
    q = pawPaint(q, ax, y, z, JK, 0.7, 0.15, 0.14, 0.44, -0.52);
    return [...q, f]; },
  extra: add => { add(new THREE.SphereGeometry(1, 10, 8).scale(0.014, 0.011, 0.011).translate(0, 0.494, 0.626), 'head', 0x100b09); for (const s of [1, -1]) {
    /* tall pointed ears, the largest thing on its head: rufous behind, pale and hairy inside */
    add(ear(s, { w: 0.03, h: 0.105, at: [0.043, 0.578, 0.405], rot: [-0.1, 0.45, -0.22], round: 3.2, cup: 0.6, inner: (v, u) => blend(rgb(0xead9bb), rgb(0x8a5d33), ss(0.6, 1, u) * 0.7), back: () => rgb(0xa9703c), fur: 0.3 }), 'ear' + (s > 0 ? 'L' : 'R'));
    eye(add, 'head', s, JEYE, 0.0086, [0.55, 0.08, 0.83], 0x9a6424, 0x2c1a0a, false);
    for (let i = 0; i < 4; i++) { const w = new THREE.CylinderGeometry(0.0005, 0.0002, 0.036 + (i % 2) * 0.008, 3); w.translate(0, 0.02, 0).rotateZ(-s * (1.3 + (i % 2) * 0.2)).rotateY(s * (0.3 - i * 0.1)).translate(s * 0.02, 0.487 + (i % 2) * 0.007, 0.575 + i * 0.006); add(w, 'head', 0x1c1612); } } } }; }
/* an African elephant: the mammoth's frame without the coat, the shoulder hump or the domed crown; grey and bare, 3.2 m tall, with fans of ears and shorter, straighter tusks */
function elephant() { const m = kindSpec('mammoth'), s = 0.865, grey = 0x6e6964, dark = 0x55504b, xyz = (a, i) => { a[i] *= s; a[i + 1] *= s; a[i + 2] *= s; };
  const bones = m.bones.map(b => { const q = [...b]; xyz(q, 2); return q; }), limbs = m.limbs.filter(l => !(l[0] === 'chest' && l[2] > 3) && !(l[0] === 'head' && l[2] > 3.5) && l[0] !== 'ear_' && !/^[fb]\d_$/.test(l[0])).map(l => { const q = [...l], trunk = q[0] === 'hips' || q[0] === 'chest'; if (trunk) { q[2] += 0.3; q[5] += 0.3; q[7] *= 0.84; q[8] *= 0.84; } xyz(q, 1); xyz(q, 4); q[7] *= s; q[8] *= s; q[9] = grey; q[10] = 0.1; return q; }), L = (bone, x, y1, z1, y2, z2, ra, rb, c = grey, x2 = x) => limbs.push([bone, x * s, y1 * s, z1 * s, x2 * s, y2 * s, z2 * s, ra * s, rb * s, c, 0.1]);
  /* the trunk of the body: the ridge of the spine, the shoulder blade, the point of the hip, the sag of the belly */
  L('hips', 0, 3.27, -1.2, 3.38, 0.3, 0.2, 0.22); L('chest', 0, 3.38, 0.3, 3.3, 1.1, 0.22, 0.24); L('chest', 0.5, 3.0, 1.0, 2.35, 0.9, 0.5, 0.42, grey, 0.6); L('hips', 0.42, 2.95, -1.2, 2.6, -1.4, 0.36, 0.38, grey, 0.5); L('hips', 0, 1.95, -0.5, 1.95, 0.5, 0.62, 0.66); L('tail2', 0, 1.34, -2.25, 1.02, -2.27, 0.075, 0.025, 0x1e1a17);
  /* pillar legs. Fore: upper arm, the point of the elbow behind it, the straight forearm, the wrist, a foot that spreads under the weight.
     Hind: a deep thigh, the knee carried forward, the shin, and the same spreading foot. */
  L('f1_', 0.62, 2.3, 1.02, 1.18, 1.0, 0.45, 0.335); L('f1_', 0.62, 1.42, 0.78, 1.3, 0.76, 0.17, 0.14); L('f2_', 0.62, 1.18, 1.0, 0.44, 1.03, 0.325, 0.265); L('f2_', 0.62, 0.52, 1.07, 0.42, 1.07, 0.262, 0.258); L('f3_', 0.62, 0.42, 1.03, 0.2, 1.05, 0.262, 0.315); L('f3_', 0.62, 0.2, 1.05, -0.05, 1.06, 0.315, 0.335, dark);
  L('b1_', 0.56, 2.3, -1.2, 1.14, -1.02, 0.47, 0.32, grey, 0.58); L('b1_', 0.58, 1.22, -0.83, 1.1, -0.83, 0.17, 0.15); L('b2_', 0.58, 1.14, -1.02, 0.44, -1.15, 0.315, 0.245); L('b2_', 0.58, 0.56, -1.3, 0.44, -1.32, 0.13, 0.12); L('b3_', 0.58, 0.44, -1.15, 0.2, -1.14, 0.245, 0.29); L('b3_', 0.58, 0.2, -1.14, -0.05, -1.13, 0.29, 0.31, dark);
  /* the ear: a wide leaf hanging from the side of the skull, moved by its own bone */
  const extra = add => { for (const g of [1, -1]) { eye(add, 'head', g, [0.5 * s, 3.0 * s, 2.42 * s], 0.052, [0.92, 0, 0.4], 0x7a5526, 0x1c130b, false);
    /* toenails: four on each front foot, three behind, set round the front edge of the sole */
    for (const [b, x, zz, r, set] of [['f3', 0.62, 1.06, 0.335, [-0.21, -0.075, 0.075, 0.21]], ['b3', 0.58, -1.13, 0.31, [-0.17, 0, 0.17]]]) for (const dx of set) { const fz = Math.sqrt(r * r - dx * dx); add(new THREE.SphereGeometry(1, 10, 7).scale(0.062 * s, 0.075 * s, 0.03 * s).rotateY(Math.atan2(dx, fz) * g).translate(g * (x + dx) * s, 0.085 * s, (zz + fz - 0.005) * s), b + (g > 0 ? 'L' : 'R'), 0xcdc2aa); }
    add(ear(g, { w: 0.8, h: 1.5, at: [0.5, 2.9, 1.5], rot: [Math.PI - 0.08, -0.55, 0.14], round: 2.4, cup: 0.3, inner: (v, u) => blend(rgb(dark), rgb(0x8a6f66), ss(0.2, 0.9, v) * 0.45), back: (v, u) => blend(rgb(grey), rgb(dark), ss(0.7, 1, u) * 0.6), fur: 0 }), 'ear' + (g > 0 ? 'L' : 'R')); } };
  return { ...m, name: 'elephant', tall: 3.2, fur: 0.012, cell: 0.03, graze: 0.12, weight: 8, k: m.k * s, cellSize: m.cellSize * s * 0.62, far: 1.7, coat: NOISE + COATS.elephant, r: 1.5, bare: true, both: true, kLeg: 0.07, flat: true, flap: 1, bones, limbs, extra,
    horn: [{ b: 'head', pts: [[0.44, 2.3, 2.3], [0.56, 1.8, 2.62], [0.62, 1.45, 3.0], [0.58, 1.38, 3.35]].map(p => p.map(v => v * s)), r: 0.095, c: 0xe9ddc2 }], eye: ['head', 0.5 * s, 3.0 * s, 2.4 * s, 0.02] }; }
addKind('lioness', lioness); addKind('jackal', jackal); addKind('elephant', elephant);


/* how each kind lives. walk/run in m/s; herd: flees together; guard: warns you, then charges; hunts: what it preys on; wide: spacing in the group */
const G1 = (near, hurt, text, warn = 1.8, sneak = near * 0.45) => ({ near, sneak, warn, hurt, text });
export const TRAITS = {
  mammoth: { name: 'Woolly mammoth', walk: 1.55, run: 5.5, float: -2.3, wide: 5.2, calm: 1, roam: 260, turn: 0.7, open: 1, extinct: 1, trumpet: 1, thump: 1 },
  bison: { name: 'Bison', walk: 1.25, run: 10.8, float: -1.25, wide: 3.4, herd: 1, open: 1, bulk: 3 },
  boar: { name: 'Wild boar', walk: 1.5, run: 9.6, float: -0.55, wide: 1.7, guard: G1(5.5, 10, 'The boar tosses you aside.', 1.6, 2.6), noSwim: 1, bulk: 1 },
  bear: { name: 'Brown bear', walk: 1.45, run: 10.4, float: -0.85, wide: 2, guard: G1(10, 20, 'The bear swats you away. Leave it be.', 2.8, 5), rear: 1, hunts: [], power: 3 },
  zebra: { name: 'Plains zebra', walk: 1.5, run: 13.5, wide: 2.8, herd: 1, flighty: 2, open: 1, bulk: 2 },
  lion: { name: 'Lion', walk: 1.3, run: 16.5, wide: 3, hunts: ['zebra'], guard: G1(7, 24, 'The lion cuffs you aside like a cub.', 1.2), power: 3, open: 1, with: 'lioness' },
};
/* how a hunter hunts. pride: some circle round while the rest wait, then one breaks cover.
   [style, how close before the rush (m), how long the rush lasts (s), chance at the catch, how easily it is seen while stalking, sprint over its usual run] */
TRAITS.jackal = { name: 'Black-backed jackal', short: 'jackal', walk: 1.45, run: 13, wide: 1.2, hunts: ['rabbit'], scav: 1, power: 0.5, open: 1 };
const WAY = { lion: ['pride', 26, 9, 0.6, 0.8, 1.25], jackal: ['course', 16, 14, 0.6, 0.9, 1.1] };
for (const k in WAY) { const [style, close, burst, odds, sight, sprint] = WAY[k]; TRAITS[k].way = { style, close, burst, odds, sight, sprint }; }
/* lions sleep through the heat; lions and bears take any carcass they find; bison turn on what hunts them; mammoths sleep standing */
/* every one of them drinks; elephants stand in the water through the heat of the day */ for (const k of ['boar', 'bison', 'bear', 'zebra', 'lion', 'jackal', 'mammoth']) TRAITS[k].drink = 1; /* who sleeps when: bears, mammoths and elephants by night; boar and jackals, which feed in the dusk and the dark, lie up through the middle of the day */ for (const k of ['bear', 'mammoth']) TRAITS[k].sleep = 1; TRAITS.boar.nap = [11, 15]; TRAITS.jackal.nap = [10.5, 15.5]; TRAITS.lion.nap = [9.5, 16.5]; TRAITS.lion.loaf = 1; TRAITS.lion.scav = 1; TRAITS.bear.scav = 1; TRAITS.bison.mob = 1; TRAITS.mammoth.noLie = 1; TRAITS.zebra.short = 'zebra'; TRAITS.boar.short = 'boar'; TRAITS.bear.short = 'bear';
TRAITS.lion.model = 'lioness'; delete TRAITS.lion.with;
TRAITS.elephant = { name: 'African elephant', short: 'elephant', walk: 1.5, run: 6.5, float: -2.0, wide: 5.5, calm: 1, roam: 240, turn: 0.7, open: 1, trumpet: 1, thump: 1, noLie: 1, drink: 1, sleep: 1, wallow: [11.8, 15] };
for (const k in TRAITS) { const t = TRAITS[k]; t.model ??= k; t.float ??= -0.6; t.turn ??= 1.9; t.drink = true; }
