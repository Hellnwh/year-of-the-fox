/* Animated animals (Quaternius, CC0) with strand fur.
   Each model is merged into one skinned mesh. A second, instanced copy draws the fur: every instance is a thin shell a little
   further out from the skin, and the shader keeps only the pixels that lie on a strand. One extra draw call per animal. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export const furTime = { value: 0 }, furWind = { value: 0.25 }, furShine = { value: 0 }, furSun = { value: 1 };
const kits = {};

/* what each species should measure in the world (metres from paw to top of head) and how its coat looks */
const SPECIES = {
  fox: { tall: 0.86, fur: 0.066, cell: 0.0078, paint: foxCoat, brush: 0.85, iris: 0x8a4a12 },
  wolf: { tall: 1.62, fur: 0.095, cell: 0.0125, brush: 0.45, iris: 0xb08a2a, paint: (c, m) => (m === 'Main' ? c.set(0x5c5f68) : m === 'Main_Light' ? c.set(0xa9a8a6) : c) },
  deer: { tall: 2.1, fur: 0.026, cell: 0.012, paint: (c, m) => (m === 'Main' ? c.set(0x9a6238) : m === 'Main_Light' ? c.set(0xe2cba6) : c) },
  stag: { tall: 2.9, fur: 0.034, cell: 0.014, paint: c => c }
};
function foxCoat(c, m) { return m === 'Main' ? c.set(0xc8662a) : m === 'Main_Light' ? c.set(0xefe3d0) : m === 'Grey' ? c.set(0x2a2120) : c; }
const BARE = /black|eye|nose|hoo/i;

export async function loadAnimals(told = () => {}) {
  const res = await fetch('animals.json'), size = 1.6e6; let text = ''; if (res.body?.getReader) { const rd = res.body.getReader(), de = new TextDecoder(); let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; text += de.decode(value, { stream: true }); told(Math.min(1, got / size)); } } else text = await res.text();
  const list = JSON.parse(text), loader = new GLTFLoader();
  await Promise.all(list.map(async ({ name, glb }) => {
    const bytes = Uint8Array.from(atob(glb), ch => ch.charCodeAt(0));
    kits[name] = buildKit(name, await loader.parseAsync(bytes.buffer, ''));
  }));
  return kits;
}

const part = (attr, i, k) => (k === 0 ? attr.getX(i) : k === 1 ? attr.getY(i) : k === 2 ? attr.getZ(i) : attr.getW(i));
function buildKit(name, gltf) {
  const spec = SPECIES[name], parts = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (o.isSkinnedMesh) parts.push(o); });
  const first = parts[0];
  const skinned = (o, i, v) => { v.fromBufferAttribute(o.geometry.attributes.position, i); return o.applyBoneTransform(i, v).applyMatrix4(o.matrixWorld); };
  /* measure the standing animal */
  const box = new THREE.Box3(), v = new THREE.Vector3();
  parts.forEach(o => { for (let i = 0; i < o.geometry.attributes.position.count; i++) box.expandByPoint(skinned(o, i, v)); });
  const scale = spec.tall / (box.max.y - box.min.y), rawHeight = box.max.y - box.min.y;
  /* bind-space metres: how long one world metre is in the geometry's own units */
  const a = new THREE.Vector3(), b = new THREE.Vector3(), probe = first.geometry.attributes.position;
  let bind = 0, world = 0;
  for (let i = 0; i + 40 < probe.count; i += 7) { a.fromBufferAttribute(probe, i); b.fromBufferAttribute(probe, i + 40); bind += a.distanceTo(b); world += skinned(first, i, a.clone()).distanceTo(skinned(first, i + 40, b.clone())); }
  const unit = bind / (world * scale);
  const geo = refine(parts, spec, skinned, scale, box.min.y), lite = refine(parts, spec, skinned, scale, box.min.y, false);
  /* the direction hair lies: from the head toward the hips, in bind space */
  const mean = re => { const m = new THREE.Vector3(); let n = 0; for (let i = 0; i < geo.attributes.position.count; i++) if (re.test(first.skeleton.bones[geo.attributes.skinIndex.getX(i)].name)) { m.add(v.fromBufferAttribute(geo.attributes.position, i)); n++; } return m.divideScalar(n || 1); };
  const comb = mean(/body|back$/i).sub(mean(/head/i)).normalize();
  const shells = new THREE.InstancedBufferGeometry();
  shells.index = geo.index; Object.assign(shells.attributes, geo.attributes);
  /* eyes, for the glint they give back at night */
  const eyes = [];
  parts.forEach(o => { if (/eye|black/i.test(o.material.name) && !/white|light/i.test(o.material.name)) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) eyes.push(skinned(o, i, new THREE.Vector3())); } });
  return { name, spec, gltf, geo, lite, shells, comb, unit, scale, rawHeight, floor: box.min.y, bind: first.bindMatrix, eyes };
}

/* The source models are low-poly. Weld them, round them with one step of Loop subdivision (bone weights included), fill out the
   brush, and paint a natural coat: darker along the back, paler low on the flanks, with soft edges between the colours. */
function refine(parts, spec, skinned, scale, floor, round = true) {
  const ids = new Map(), P = [], W = [], F = [], mats = [], v = new THREE.Vector3(), c = new THREE.Color(), bones = parts[0].skeleton.bones;
  parts.forEach(o => {
    const src = o.geometry, n = src.attributes.position.count, map = new Int32Array(n), bare = BARE.test(o.material.name); c.copy(o.material.color); spec.paint(c, o.material.name); const mat = mats.push({ c: [c.r, c.g, c.b], bare }) - 1;
    for (let i = 0; i < n; i++) { const p = [0, 1, 2].map(k => part(src.attributes.position, i, k)), key = p.map(q => q.toFixed(4)).join(); if (!ids.has(key)) { ids.set(key, P.length); P.push(p); const w = {}; for (let k = 0; k < 4; k++) { const q = part(src.attributes.skinWeight, i, k); if (q > 0) { const b = part(src.attributes.skinIndex, i, k); w[b] = (w[b] || 0) + q; } } W.push(w); } map[i] = ids.get(key); }
    const ix = src.index ? src.index.array : [...Array(n).keys()]; for (let i = 0; i < ix.length; i += 3) { const f = [map[ix[i]], map[ix[i + 1]], map[ix[i + 2]]]; if (f[0] !== f[1] && f[1] !== f[2] && f[0] !== f[2]) F.push([...f, mat]); }
  });
  const share = (w, re) => { let s = 0; for (const b in w) if (re.test(bones[b].name)) s += w[b]; return s; };
  /* a fuller brush: push the tail out from its own axis, most in the middle */
  if (spec.brush) { const T = P.map((p, i) => share(W[i], /tail/i)), on = P.map((p, i) => i).filter(i => T[i] > 0.6), far = P.reduce((m, p, i) => (T[i] < 0.05 && share(W[i], /body|back$/i) > 0.5 ? [m[0] + p[0], m[1] + p[1], m[2] + p[2], m[3] + 1] : m), [0, 0, 0, 0]), hip = far.slice(0, 3).map(q => q / (far[3] || 1)), mid = [0, 1, 2].map(k => on.reduce((s, i) => s + P[i][k], 0) / on.length), ax = new THREE.Vector3(...mid).sub(new THREE.Vector3(...hip)).normalize(), at = i => v.set(...P[i]).sub(new THREE.Vector3(...mid)).dot(ax); let lo = 1e9, hi = -1e9; on.forEach(i => { lo = Math.min(lo, at(i)); hi = Math.max(hi, at(i)); });
    const rings = Array.from({ length: 9 }, () => [0, 0, 0, 0]), ringOf = i => Math.min(8, Math.max(0, (at(i) - lo) / (hi - lo) * 8)); on.forEach(i => { const q = rings[Math.round(ringOf(i))]; P[i].forEach((x, k) => { q[k] += x; }); q[3]++; }); const centre = i => { const u = ringOf(i), a = Math.floor(u), get = k => { for (let d = 0; d < 9; d++) for (const s of [k - d, k + d]) if (rings[s]?.[3]) return rings[s]; }, A = get(a), B = get(Math.min(8, a + 1)); return [0, 1, 2].map(k => A[k] / A[3] * (1 - (u - a)) + B[k] / B[3] * (u - a)); };
    const moved = on.map(i => { const q = centre(i), u = ringOf(i) / 8, g = 1 + spec.brush * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.86)) * T[i]; return [i, P[i].map((x, k) => q[k] + (x - q[k]) * g)]; }); moved.forEach(([i, p]) => { P[i] = p; }); }
  const mix = (list) => { const w = {}; for (const [q, k] of list) for (const b in q) w[b] = (w[b] || 0) + q[b] * k; const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, b) => a + b[1], 0) || 1; return Object.fromEntries(top.map(([b, x]) => [b, x / s])); };
  /* Loop subdivision */
  let NP = P, NW = W, NF = F; if (round) {
  const E = new Map(), near = P.map(() => new Set()), rim = P.map(() => new Set()), ek = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a); F.forEach(f => { for (let k = 0; k < 3; k++) { const a = f[k], b = f[(k + 1) % 3], o = f[(k + 2) % 3], q = ek(a, b); if (!E.has(q)) E.set(q, { a, b, o: [] }); E.get(q).o.push(o); near[a].add(b); near[b].add(a); } }); E.forEach(e => { if (e.o.length !== 2) { rim[e.a].add(e.b); rim[e.b].add(e.a); } });
  NP = P.map((p, i) => { if (rim[i].size) { if (rim[i].size !== 2) return p; const [a, b] = rim[i]; return p.map((x, k) => x * 0.75 + (P[a][k] + P[b][k]) * 0.125); } const n = near[i].size, be = n === 3 ? 3 / 16 : 3 / (8 * n); return p.map((x, k) => { let s = 0; near[i].forEach(j => { s += P[j][k]; }); return x * (1 - n * be) + s * be; }); }); NW = W.slice();
  E.forEach(e => { e.id = NP.length; NP.push(e.o.length === 2 ? P[e.a].map((x, k) => (x + P[e.b][k]) * 0.375 + (P[e.o[0]][k] + P[e.o[1]][k]) * 0.125) : P[e.a].map((x, k) => (x + P[e.b][k]) / 2)); NW.push(mix([[W[e.a], 0.5], [W[e.b], 0.5]])); });
  NF = []; F.forEach(([a, b, d, m]) => { const x = E.get(ek(a, b)).id, y = E.get(ek(b, d)).id, z = E.get(ek(d, a)).id; NF.push([a, x, z, m], [x, b, y, m], [z, y, d, m], [x, y, z, m]); });
  }
  /* normals and blended colours on the welded surface */
  const n = NP.length, nor = new Float32Array(n * 3), col = new Float32Array(n * 4), A = new THREE.Vector3(), B = new THREE.Vector3(); NF.forEach(f => { A.set(...NP[f[1]]).sub(v.set(...NP[f[0]])); B.set(...NP[f[2]]).sub(v); A.cross(B); for (let k = 0; k < 3; k++) { nor[f[k] * 3] += A.x; nor[f[k] * 3 + 1] += A.y; nor[f[k] * 3 + 2] += A.z; if (!mats[f[3]].bare) { const q = mats[f[3]].c; for (let j = 0; j < 3; j++) col[f[k] * 4 + j] += q[j]; col[f[k] * 4 + 3]++; } } });
  for (let i = 0; i < n; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); if (l > 1e-12) for (let k = 0; k < 3; k++) nor[i * 3 + k] /= l; else nor[i * 3 + 1] = 1; if (col[i * 4 + 3]) for (let k = 0; k < 3; k++) col[i * 4 + k] /= col[i * 4 + 3]; }
  const eyes = []; { const link = new Map(), root = i => { while (link.get(i) !== i) i = link.get(i); return i; }; NF.forEach(f => { if (mats[f[3]].bare && share(NW[f[0]], /head/i) > 0.6) { for (let k = 0; k < 3; k++) if (!link.has(f[k])) link.set(f[k], f[k]); link.set(root(f[1]), root(f[0])); link.set(root(f[2]), root(f[0])); } }); const G = new Map(); link.forEach((q, i) => { const k = root(i); if (!G.has(k)) G.set(k, []); G.get(k).push(i); });
    const blobs = [...G.values()].map(l => { const c0 = [0, 1, 2].map(k => l.reduce((s, i) => s + NP[i][k], 0) / l.length), nn0 = [0, 1, 2].map(k => l.reduce((s, i) => s + nor[i * 3 + k], 0)); return { l, c: c0, n: new THREE.Vector3(...nn0).normalize(), r: Math.max(...l.map(i => Math.hypot(...NP[i].map((x, k) => x - c0[k])))) }; }); let pair = null; for (const a of blobs) for (const b of blobs) if (a !== b && a.n.dot(b.n) < 0.75 && Math.abs(a.r - b.r) < a.r * 0.15 && a.l.length === b.l.length && (!pair || a.r < pair[0].r)) pair = [a, b]; if (pair) eyes.push(...pair); }
  /* output: soft vertices are shared; eyes, nose and hooves keep their own hard colour */
  const out = new Map(), idx = [], list = []; NF.forEach(f => { for (let k = 0; k < 3; k++) { const m = mats[f[3]].bare ? f[3] : -1, key = f[k] * 64 + m + 1; if (!out.has(key)) { out.set(key, list.length); list.push([f[k], m]); } idx.push(out.get(key)); } });
  const N = list.length, pos = new Float32Array(N * 3), nn = new Float32Array(N * 3), cc = new Float32Array(N * 3), fur = new Float32Array(N), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), headAt = new THREE.Vector3(), bodyAt = new THREE.Vector3(); let hn = 0, bn = 0; NP.forEach((p, i) => { if (share(NW[i], /head/i) > 0.6) { headAt.add(v.set(...p)); hn++; } if (share(NW[i], /body|back$/i) > 0.6) { bodyAt.add(v.set(...p)); bn++; } }); headAt.divideScalar(hn || 1); bodyAt.divideScalar(bn || 1); const back = bodyAt.clone().sub(headAt), span = back.length(); back.normalize();
  const probe = parts[0].geometry, fake = { p: new THREE.Vector3() };
  list.forEach(([i, m], o) => {
    pos.set(NP[i], o * 3); nn.set(nor.subarray(i * 3, i * 3 + 3), o * 3); const w = Object.entries(NW[i]).sort((a, b) => b[1] - a[1]); w.slice(0, 4).forEach(([b, x], k) => { si[o * 4 + k] = +b; sw[o * 4 + k] = x; });
    const f = q => share(NW[i], q); let len = f(/tail/i) * 1.75 + f(/neck/i) * 1.25 + f(/torso|back$|body/i) + f(/upper|shoulder|BackLeg/i) * 0.62 + f(/head/i) * 0.36 + f(/ear/i) * 0.3; len += Math.max(0, 1 - f(/tail|neck|torso|back$|body|upper|shoulder|BackLeg|head|ear/i)) * 0.24;
    if (spec.brush) { const cheek = v.set(...NP[i]).sub(headAt).dot(back) / span; len += f(/head/i) * smoothStep(-0.02, 0.2, cheek) * 0.75; } for (const e of eyes) len *= 0.12 + 0.88 * smoothStep(e.r * 0.9, e.r * 2.6, Math.hypot(...NP[i].map((x, k) => x - e.c[k]))); fur[o] = m >= 0 ? 0 : len;
    /* where this point sits on the standing animal */
    let y = 0; fake.p.set(0, 0, 0); w.slice(0, 4).forEach(([b, x]) => { const q = A.set(...NP[i]).applyMatrix4(parts[0].bindMatrix).applyMatrix4(parts[0].skeleton.boneInverses[b]).applyMatrix4(bones[b].matrixWorld); y += q.y * x; }); const tall = (y - floor) * scale / spec.tall, q = m >= 0 ? mats[m].c : [col[i * 4], col[i * 4 + 1], col[i * 4 + 2]]; let k = 1; const speck = Math.sin(NP[i][0] * 91.7 + NP[i][1] * 57.1 + NP[i][2] * 73.3) * 0.5; if (m < 0) { k = 1 + speck * 0.1; const orange = Math.max(0, Math.min(1, (q[0] - q[2]) * 2.4)); k *= 1 - orange * (0.34 * smoothStep(0.55, 0.78, tall) * f(/body|torso|back$|neck|tail/i)) + orange * 0.18 * smoothStep(0.55, 0.36, tall) * f(/body|torso|back$/i); }
    cc[o * 3] = q[0] * k; cc[o * 3 + 1] = q[1] * k * (k < 1 ? 0.5 + k * 0.5 : 1); cc[o * 3 + 2] = q[2] * k;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.setAttribute('aFur', new THREE.BufferAttribute(fur, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(idx); return withEyes(g, eyes, NW, spec);
}
function withEyes(g, eyes, NW, spec) {
  if (!eyes.length) return g; const A = g.attributes, L = { position: [...A.position.array], normal: [...A.normal.array], color: [...A.color.array], aFur: [...A.aFur.array], skinIndex: [...A.skinIndex.array], skinWeight: [...A.skinWeight.array] }, ix = [...g.index.array], iris = new THREE.Color(spec.iris ?? 0x1a0f08);
  eyes.forEach(e => { const w = Object.entries(NW[e.l[0]]), put = (at, r, hex, squash) => { const s = new THREE.SphereGeometry(r, 14, 10), o = L.position.length / 3, p = s.attributes.position, q = new THREE.Vector3(), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const face = q.clone().normalize().dot(e.n); q.addScaledVector(e.n, -q.dot(e.n) * squash).add(at); L.position.push(q.x, q.y, q.z); q.fromBufferAttribute(p, i).normalize(); L.normal.push(q.x, q.y, q.z); c.set(hex); if (hex === 0) c.copy(face > 0.86 ? c.set(0x020101) : iris); L.color.push(c.r, c.g, c.b); L.aFur.push(0); for (let k = 0; k < 4; k++) { L.skinIndex.push(w[k] ? +w[k][0] : 0); L.skinWeight.push(w[k] ? w[k][1] : 0); } } for (const i of s.index.array) ix.push(o + i); }; const c = new THREE.Vector3(...e.c), r = e.r * 0.92; put(c.clone().addScaledVector(e.n, r * 0.05), r, 0, 0.35); put(c.clone().addScaledVector(e.n, r * 0.62).add(new THREE.Vector3(r * 0.2, r * 0.25, r * 0.2)), r * 0.2, 0xffffff, 0); });
  const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) o.setAttribute(k, new THREE.Float32BufferAttribute(L[k], 3)); o.setAttribute('aFur', new THREE.Float32BufferAttribute(L.aFur, 1)); o.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(L.skinIndex, 4)); o.setAttribute('skinWeight', new THREE.Float32BufferAttribute(L.skinWeight, 4)); o.setIndex(ix); return o;
}
const smoothStep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const FUR_VERT_HEAD = `
attribute float aFur; uniform float uShells, uLen, uTime, uWind, uWet; uniform vec3 uComb; varying float vShell; varying vec3 vRoot; varying float vFur, vTop;
`;
export function furMaterial(kit, uniforms, isShell) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const coat = kit?.K?.coat;      /* a kind may bring its own markings, drawn per pixel over the bind pose */
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms, { uSunHere: furSun });
    sh.vertexShader = FUR_VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vRoot = position; vFur = aFur; vTop = normal.y; vShell = ${isShell ? '(float(gl_InstanceID) + 1.0) / uShells' : '0.0'};
      float reach = vShell * uLen * aFur * (1.0 - 0.62 * uWet);
      reach *= 0.82 + 0.36 * sin(position.x * 0.31 / uLen + sin(position.y * 0.23 / uLen) * 2.0) * sin(position.z * 0.27 / uLen + 1.7);
      transformed += normalize(normal + uComb * vShell * vShell * 1.7) * reach;
      transformed += vec3(sin(uTime * 2.3 + position.y * 9.0 / uLen * 0.02), cos(uTime * 1.9 + position.x * 0.2 / uLen), 0.0) * reach * vShell * uWind;`);
    sh.fragmentShader = `uniform float uCell, uWhite, uWet, uCoatOn, uShells, uShine, uFine, uSunHere; uniform vec3 uComb, uWhiteCoat, uCoat; varying float vShell; varying vec3 vRoot; varying float vFur, vTop; uniform float uFrost;
      vec3 hash3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      ${coat || ''}
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      ${coat ? 'if (vFur > 0.02) diffuseColor.rgb = coatOf(vRoot, diffuseColor.rgb, vFur);' : ''}
      float shortHair = uFine * (1.0 - smoothstep(0.3, 0.75, vFur)); vec3 cellAt = (vRoot - uComb * dot(vRoot, uComb) * 0.62 * uFine) / (uCell * (uFine > 0.5 && vFur < 0.6 ? 0.55 : 1.0)), base = floor(cellAt); float nearest = 9.0; vec3 seed = vec3(0.5);
      ${isShell ? `
      if (vFur < 0.05) discard;
      vec3 q = fract(cellAt); vec3 side = step(0.5, q) * 2.0 - 1.0;
      for (int i = 0; i < 4; i++) { vec3 o = i == 0 ? vec3(0.0) : i == 1 ? vec3(side.x, 0.0, 0.0) : i == 2 ? vec3(0.0, side.y, 0.0) : vec3(0.0, 0.0, side.z);
        vec3 h = hash3(base + o); float d = length(q - o - (0.2 + 0.6 * h)); if (d < nearest) { nearest = d; seed = h; } }
      if (nearest > 0.84 * (1.0 - pow(vShell, 1.6)) * (0.62 + 0.38 * seed.x) || vShell > 0.5 + 0.5 * seed.y) discard;` : ''}
      float coat = smoothstep(0.02, 0.12, vFur);
      float ginger = smoothstep(0.08, 0.3, diffuseColor.r - diffuseColor.b) * uCoatOn * coat; diffuseColor.rgb = mix(diffuseColor.rgb, uCoat * (0.35 + 1.5 * diffuseColor.r), ginger);
      diffuseColor.rgb = mix(diffuseColor.rgb, uWhiteCoat * (0.55 + 0.45 * smoothstep(0.02, 0.3, dot(diffuseColor.rgb, vec3(0.333)))), uWhite * coat);
      ${isShell ? 'float tip = vShell * (0.75 + 0.5 * seed.y); diffuseColor.rgb *= mix(mix(0.36, 1.18, smoothstep(0.0, 0.85, tip)) * (0.76 + 0.42 * seed.z), 0.84 + 0.18 * seed.z + 0.1 * tip, shortHair * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.25, step(0.93, seed.x) * smoothstep(0.35, 0.8, vShell) * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.34))) * vec3(1.35, 1.2, 1.0), 0.14 * vShell);' : 'diffuseColor.rgb *= mix(1.0, mix(mix(uShells < 6.5 ? 0.72 : 0.46, 0.8, shortHair), 0.86, uWhite), coat);'}
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.96), uFrost * coat * smoothstep(0.35, 0.95, vTop + seed.x * 0.35 - 0.12) * smoothstep(0.25, 0.8, vShell));
      diffuseColor.rgb *= 1.0 - 0.5 * uWet * coat;`)
      .replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normalize(vNormal + 1e-4))), 0.0, 1.0), 3.0);
      outgoingLight += outgoingLight * rim * 0.9 * smoothstep(0.0, 0.1, vFur);
      outgoingLight *= mix(0.62, 1.0, uSunHere);
      if (vFur >= 0.0) outgoingLight.g = min(outgoingLight.g, max(outgoingLight.r, outgoingLight.b) * 0.97 + 0.004); /* grass throws green light upward; a coat should not turn green */
      if (vFur < -0.5) outgoingLight += uShine * vec3(0.55, 1.0, 0.32) * pow(max(dot(normalize(vViewPosition), normalize(vNormal)), 0.0), 3.0);
      if (!(dot(outgoingLight, vec3(1.0)) < 1e4)) outgoingLight = diffuseColor.rgb * 0.3;
      #include <opaque_fragment>`);
    if (!/varying vec3 vNormal/.test(sh.fragmentShader) && !/normal_pars_fragment/.test(sh.fragmentShader)) console.error('fur: no normal in fragment');
  };
  mat.customProgramCacheKey = () => 'fur' + isShell + (coat ? kit.K.name : '');
  return mat;
}

/* one living animal: a root you move, a mixer that plays its clips, and fur that thins out with distance */
/* animals that move by calculation instead of by recorded clips register themselves here */
export const makers = {};
export function makeAnimal(name, size = 1) {
  if (makers[name]) return makers[name](size);
  const kit = kits[name], scene = cloneSkinned(kit.gltf.scene), root = new THREE.Group(), body = new THREE.Group();
  let skeleton = null, parent = null, bindMatrix = null;
  const old = []; scene.traverse(o => { if (o.isSkinnedMesh) old.push(o); });
  skeleton = old[0].skeleton; parent = old[0].parent; bindMatrix = old[0].bindMatrix;
  const uniforms = {
    uShells: { value: 14 }, uLen: { value: kit.spec.fur * kit.unit }, uCell: { value: kit.spec.cell * kit.unit }, uComb: { value: kit.comb },
    uTime: furTime, uWind: furWind, uWhite: { value: 0 }, uWet: { value: 0 }, uFrost: { value: 0 }, uShine: furShine, uCoatOn: { value: 0 }, uCoat: { value: new THREE.Color(0x888888) }, uWhiteCoat: { value: new THREE.Color(0xf4f6fb) }
  };
  const make = (geo, shell) => { const m = new THREE.SkinnedMesh(geo, furMaterial(kit, uniforms, shell)); m.position.copy(old[0].position); m.quaternion.copy(old[0].quaternion); m.scale.copy(old[0].scale); parent.add(m); m.updateMatrixWorld(true); m.bind(skeleton, bindMatrix); m.frustumCulled = false; m.userData.shared = true; return m; };
  const skin = make(kit.geo, false), geo = new THREE.InstancedBufferGeometry();
  geo.index = kit.shells.index; Object.assign(geo.attributes, kit.shells.attributes); geo.instanceCount = 14;
  const fur = make(geo, true), thin = new THREE.InstancedBufferGeometry(); thin.index = kit.lite.index; Object.assign(thin.attributes, kit.lite.attributes);
  old.forEach(o => o.removeFromParent());
  skin.castShadow = true; skin.receiveShadow = fur.receiveShadow = true;
  body.scale.setScalar(kit.scale); body.position.y = -kit.floor * kit.scale; body.add(scene); root.add(body); root.scale.setScalar(size);
  const mixer = new THREE.AnimationMixer(scene), actions = {};
  kit.gltf.animations.forEach(c => { actions[c.name] = mixer.clipAction(c); });
  const bone = n => skeleton.bones.find(b => b.name.replace(/[._]/g, '') === n.replace(/[._]/g, ''));
  const animal = { lod: [[kit.geo, geo], [kit.lite, thin]], name, root, body, skin, fur, mixer, actions, uniforms, now: null, once: null, size, bone, eyes: null };
  play(animal, 'Idle', 1);
  mixer.update(Math.random() * 3);
  return animal;
}
/* loop a clip; a one-off (a bite, a leap) in progress is left to finish first */
export function play(a, clip, rate = 1, fade = 0.2) {
  if (a.proc) { a.clip = clip; a.rate = rate; return; }
  const next = a.actions[clip]; if (!next) return;
  if (a.once) { a.after = [clip, rate]; return; }
  next.timeScale = rate;
  if (a.now === next) return;
  next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(fade).play(); a.now?.fadeOut(fade); a.now = next;
}
export function playOnce(a, clip, rate = 1, fade = 0.1, hold = 0) {
  if (a.proc) { a.one = { clip, t: 0, rate, dur: (a.lengths[clip] || 1) / rate + hold }; return; }
  const next = a.actions[clip]; if (!next) return;
  a.now?.fadeOut(fade); next.reset().setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; next.timeScale = rate; next.fadeIn(fade).play();
  a.now = next; a.once = next.getClip().duration / rate - 0.12 + hold;
}
export const stopOnce = a => { a.once = null; a.one = null; };
/* advance the pose; far animals update less often and drop their fur */
export function tick(a, dt, distance, detail = 1) {
  if (a.proc) { a.lag = (a.lag || 0) + dt; if (a.lag >= (distance > 60 ? 0.05 : 0)) { a.pose(a.lag); a.lag = 0; } dressFur(a, distance, detail); return; }
  a.lag = (a.lag || 0) + dt;
  const every = distance > 90 ? 0.12 : distance > 45 ? 0.05 : 0;
  if (a.lag >= every) { a.mixer.update(a.lag); a.lag = 0; }
  if (a.once) { a.once -= dt; if (a.once <= 0) { a.once = null; if (a.after) play(a, ...a.after); a.after = null; } }
  dressFur(a, distance, detail);
}
/* fewer, coarser strands further away, so distant fur neither shimmers nor costs much */
export function dressFur(a, distance, detail) {
  if (a.bare) return;
  if (a.lod) { const k = a.hero || distance < (detail < 0.6 ? 2.2 : 9) ? 0 : 1; if (a.skin.geometry !== a.lod[k][0]) { a.skin.geometry = a.lod[k][0]; a.fur.geometry = a.lod[k][1]; } }
  /* a sleek, patterned coat keeps its hair only close to: further off the strands would blur the markings */
  const shells = distance > (a.K?.sleek ? 14 : 60 * detail) ? 0 : distance > 26 ? 3 : distance > 12 ? (detail < 0.6 ? 3 : 6) : detail < 0.6 ? (a.hero ? 8 : 5) : Math.round(8 + 8 * detail); a.cell ??= a.uniforms.uCell.value; a.uniforms.uCell.value = a.cell * (distance > 26 ? 2.6 : distance > 12 ? 1.6 : detail < 0.6 ? 1.35 : 1);
  a.fur.visible = shells > 0;
  if (shells) { a.fur.geometry.instanceCount = shells; a.uniforms.uShells.value = shells; }
}

/* the same fur on a plain, unrigged shape (used for the rabbits); geo needs position, normal, color and aFur, in metres */
export function furry(geo, len, cell, comb) {
  const uniforms = { uShells: { value: 9 }, uLen: { value: len }, uCell: { value: cell }, uComb: { value: comb }, uTime: furTime, uWind: furWind, uWhite: { value: 0 }, uWet: { value: 0 }, uFrost: { value: 0 }, uShine: furShine, uCoatOn: { value: 0 }, uCoat: { value: new THREE.Color(0x888888) }, uWhiteCoat: { value: new THREE.Color(0xffffff) } };
  const skin = furMaterial(null, uniforms, false), hair = furMaterial(null, uniforms, true);
  return () => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; Object.assign(g.attributes, geo.attributes); g.instanceCount = 9; const m = new THREE.Mesh(geo, skin), h = new THREE.Mesh(g, hair); m.castShadow = true; h.frustumCulled = false; m.userData.shared = h.userData.shared = true; m.add(h); return { mesh: m, hair: h }; };
}
