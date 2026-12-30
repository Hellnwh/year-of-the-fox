/* The small animals and the birds that sit still: every one modelled here from spheres, cones and tubes and a few measurements, with no outside model files.
   Each faces +z, stands with its feet (or its waterline) at y = 0, and is sized in metres. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* a colour is either one value or a rule of position (x, y, z), which is how feathers get their bars, scallops and spots */
const paint = (geo, hex) => { const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(), n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position, rule = typeof hex === 'function'; if (!rule) c.set(hex); for (let i = 0; i < n; i++) { if (rule) c.set(hex(p.getX(i), p.getY(i), p.getZ(i))); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const put = (geo, hex, [x, y, z], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0]) => paint(geo.scale(sx, sy, sz).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))).translate(x, y, z), hex);
/* an egg-shaped lump: radii along x, y, z, then tipped forward (rx) */
const lump = (hex, at, r, rot, w = 18, h = 13) => put(new THREE.SphereGeometry(1, w, h), hex, at, r, rot);
/* a cone that points along +z: a beak, a tail, a crest when turned */
const spike = (hex, at, r, len, rot = [0, 0, 0], sides = 7) => put(new THREE.ConeGeometry(1, 1, sides).rotateX(Math.PI / 2).translate(0, 0, 0.5), hex, at, [r, r, len], rot);
/* a rod between two points: legs, toes, twigs of neck */
const rod = (hex, a, b, r, sides = 5) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), sides).translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(A.x, A.y, A.z); return paint(g, hex); };
/* a tube that follows a curve and changes width along it: a neck, a snake */
const tube = (hue, pts, radius, seg = 18, sides = 7) => { const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(curve, seg, 1, sides), p = g.attributes.position, c = new THREE.Vector3(); for (let i = 0; i <= seg; i++) { const f = i / seg, r = radius(f); curve.getPointAt(f, c); for (let j = 0; j <= sides; j++) { const o = i * (sides + 1) + j; p.setXYZ(o, c.x + (p.getX(o) - c.x) * r, c.y + (p.getY(o) - c.y) * r, c.z + (p.getZ(o) - c.z) * r); } } g.computeVertexNormals(); const out = g.toNonIndexed(), n = out.attributes.position.count, a = new Float32Array(n * 3), col = new THREE.Color(), q = out.attributes.position; out.deleteAttribute('uv'); for (let i = 0; i < n; i++) { curve.getPointAt(0, c); col.set(typeof hue === 'function' ? hue(q.getX(i), q.getY(i), q.getZ(i)) : hue); a.set([col.r, col.g, col.b], i * 3); } out.setAttribute('color', new THREE.BufferAttribute(a, 3)); return out; };
const both = fn => [fn(1), fn(-1)];
const done = parts => { const g = mergeGeometries(parts.flat(Infinity)); g.computeBoundingSphere(); return g; };
/* an eye is never just a black bead: a coloured iris, the pupil set into it, and the point of light that makes it look alive */
const eyes = (x, y, z, r, iris = 0x2a1a0c, out = 0.5) => both(s => { const dx = s * out, dz = Math.sqrt(1 - out * out); return [lump(iris, [s * x, y, z], [r, r, r], undefined, 10, 8), lump(0x050403, [s * x + dx * r * 0.42, y, z + dz * r * 0.42], [r * 0.66, r * 0.66, r * 0.66], undefined, 8, 6), lump(0xffffff, [s * x + dx * r * 0.95 - s * r * 0.2, y + r * 0.42, z + dz * r * 0.95], [r * 0.24, r * 0.24, r * 0.24], undefined, 6, 5)]; });
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t))).getHex(), wave = (v, f) => 0.5 + 0.5 * Math.sin(v * f);
const legs = (hex, x, top, z, r, toe) => both(s => [rod(hex, [s * x, top, z], [s * x, 0.004, z], r), rod(hex, [s * x, 0.006, z - toe * 0.3], [s * x, 0.006, z + toe], r * 0.9)]);

/* a small perching bird: round body tipped up, a head, a short beak, a tail held out behind, wings folded dark along the sides */
function songbird({ len, body, belly, wing, head, cheek, cap, crest, beak, tail, mask, bar, edge }) {
  const L = len, parts = [
    lump(body, [0, L * 0.5, 0], [L * 0.24, L * 0.26, L * 0.36], [-0.5, 0, 0]), lump(belly, [0, L * 0.44, L * 0.07], [L * 0.2, L * 0.2, L * 0.27], [-0.5, 0, 0]),
    lump(head, [0, L * 0.76, L * 0.2], [L * 0.18, L * 0.17, L * 0.19]), spike(beak, [0, L * 0.75, L * 0.35], L * 0.05, L * 0.14, [0.1, 0, 0]),
    put(new THREE.BoxGeometry(1, 1, 1), tail, [0, L * 0.38, -L * 0.42], [L * 0.16, L * 0.03, L * 0.5], [0.5, 0, 0]),
    /* the folded wing: flight feathers lying along the body, each with a paler edge, and the bars some of these birds carry across them */
    ...both(s => lump((x, y, z) => { const along = (z + y * 0.6) / L, feather = wave(along, 46) > 0.78 ? 0.3 : 0; let c = mix(wing, edge || 0xffffff, feather * (edge ? 1 : 0.35)); if (bar && Math.abs(along - 0.22) < 0.035) c = bar[0]; if (bar && bar[1] && wave(along, 34) > 0.6 && along < 0.14) c = bar[1]; return c; }, [s * L * 0.2, L * 0.52, -L * 0.06], [L * 0.07, L * 0.18, L * 0.34], [-0.55, 0, 0], 12, 10)),
    spike(mix(beak, 0x000000, 0.25), [0, L * 0.735, L * 0.345], L * 0.04, L * 0.11, [0.16, 0, 0]), ...eyes(L * 0.135, L * 0.8, L * 0.3, L * 0.032, 0x1c120a, 0.75)];
  if (cheek) parts.push(...both(s => lump(cheek, [s * L * 0.13, L * 0.73, L * 0.24], [L * 0.07, L * 0.08, L * 0.1], undefined, 7, 5)));
  if (cap) parts.push(lump(cap, [0, L * 0.85, L * 0.2], [L * 0.16, L * 0.09, L * 0.18], undefined, 8, 5));
  if (mask) parts.push(lump(mask, [0, L * 0.73, L * 0.31], [L * 0.13, L * 0.08, L * 0.08], undefined, 8, 5));
  if (crest) parts.push(spike(crest, [0, L * 0.86, L * 0.16], L * 0.09, L * 0.3, [-2.0, 0, 0]));
  /* short legs: the body is set down onto them */
  return done([parts.flat(Infinity).map(g => g.translate(0, -L * 0.14, 0)), legs(0x3a302a, L * 0.09, L * 0.18, L * 0.02, L * 0.012, L * 0.09)]);
}

export function sculptCritters() {
  const P = {};
  /* northern cardinal, male and female; blue jay; black-capped chickadee */
  P.cardm = songbird({ len: 0.2, body: 0xc02a22, belly: 0xc9342a, wing: 0x8f2420, head: 0xc8281f, crest: 0xc8281f, mask: 0x161210, beak: 0xe07b2c, tail: 0x8f2420, edge: 0x6f2a26 });
  P.cardf = songbird({ len: 0.2, body: 0xa48862, belly: 0xbfa377, wing: 0x8c5a48, head: 0xa98b64, crest: 0xb4513c, mask: 0x3a2f28, beak: 0xe07b2c, tail: 0x93503f, edge: 0xb98a6a });
  P.jay = songbird({ len: 0.24, body: 0x3f6fb5, belly: 0xe4e6e8, wing: 0x2f5aa0, head: 0x4a78bd, cheek: 0xe9ebee, crest: 0x3f6fb5, beak: 0x1b1b1f, tail: 0x2c549a, bar: [0xf0f1f3, 0x10121a], edge: 0x6f9bd8 });
  P.chick = songbird({ len: 0.13, body: 0x8a8f94, belly: 0xe7dfcf, wing: 0x5f6469, head: 0xeeeeee, cap: 0x15151a, mask: 0x15151a, beak: 0x1b1b1f, tail: 0x5c6166, edge: 0xdfe2e5 });

  /* an owl on its perch: upright, big round head set straight on the body, a pale face, ear tufts, feathered feet */
  P.owl = done([
    lump((x, y, z) => mix(0x6b5238, 0x3f2f20, wave(y + x * 0.4, 150) * wave(x - z, 120)), [0, 0.19, 0], [0.105, 0.17, 0.095]),
    /* the breast: pale, with dark bars across it and a streak down each feather */
    lump((x, y) => (wave(y, 230) > 0.72 || wave(x, 260) > 0.93 ? 0x4f3b28 : mix(0xc9b48e, 0xa8926c, wave(y, 60))), [0, 0.17, 0.045], [0.08, 0.13, 0.06]),
    lump((x, y, z) => mix(0x6f563b, 0x45331f, wave(x + z, 170) * wave(y, 140)), [0, 0.36, 0.01], [0.1, 0.09, 0.09]),
    /* the facial discs: pale, ringed dark, with fine rays out from the eye */
    ...both(s => lump((x, y) => { const d = Math.hypot(x - s * 0.04, y - 0.365) / 0.05; return d > 0.8 ? 0x33261a : mix(0xd8c8a6, 0xb09a74, wave(Math.atan2(y - 0.365, x - s * 0.04), 26) * 0.6); }, [s * 0.04, 0.365, 0.075], [0.05, 0.052, 0.03], undefined, 20, 12)),
    ...eyes(0.04, 0.37, 0.098, 0.02, 0xe3a51c, 0.12),
    spike(0x2a241c, [0, 0.345, 0.095], 0.014, 0.035, [0.9, 0, 0]), ...both(s => spike(0x5a4530, [s * 0.065, 0.42, 0], 0.022, 0.07, [-1.35, 0, s * 0.25])),
    ...both(s => lump((x, y) => (wave(y, 120) > 0.75 ? 0xb9a27c : mix(0x56412c, 0x3b2c1d, wave(y, 60))), [s * 0.1, 0.19, -0.015], [0.03, 0.15, 0.08], undefined, 10, 12)), put(new THREE.BoxGeometry(1, 1, 1), 0x5a4530, [0, 0.05, -0.07], [0.1, 0.1, 0.03], [0.35, 0, 0]),
    ...both(s => lump(0xb9a27c, [s * 0.04, 0.02, 0.02], [0.028, 0.02, 0.04], undefined, 7, 5))]);

  /* a bald eagle standing on its nest: dark body leaning forward, white head and tail, heavy yellow beak and feet */
  P.eaglesit = done([
    /* every body feather has a paler edge, so the dark plumage reads as overlapping rows */
    lump((x, y, z) => mix(0x33241a, 0x5a4330, wave(y - Math.abs(x) * 0.5, 95) > 0.8 ? 1 : 0), [0, 0.46, -0.02], [0.17, 0.3, 0.19], [-0.35, 0, 0]), lump((x, y) => mix(0x2b1f16, 0x4d3827, wave(y - Math.abs(x) * 0.6, 110) > 0.8 ? 1 : 0), [0, 0.42, 0.08], [0.13, 0.22, 0.12], [-0.3, 0, 0]),
    lump(0xf0eee8, [0, 0.82, 0.1], [0.085, 0.1, 0.095]), lump(0xefece5, [0, 0.72, 0.07], [0.1, 0.09, 0.1]),
    spike(0xe2b21e, [0, 0.815, 0.17], 0.036, 0.1, [0.25, 0, 0]), spike(0xd9a81a, [0, 0.8, 0.255], 0.02, 0.04, [1.3, 0, 0]), ...eyes(0.058, 0.84, 0.15, 0.016, 0xe6d27a, 0.7), ...both(s => lump(0xe4e1d9, [s * 0.055, 0.862, 0.145], [0.03, 0.012, 0.04], [0.25, 0, -s * 0.25], 8, 6)),
    ...both(s => lump((x, y, z) => mix(0x261a12, 0x4a3626, wave(y * 0.8 + z, 80) > 0.8 ? 1 : 0), [s * 0.16, 0.45, -0.06], [0.05, 0.3, 0.16], [-0.38, 0, 0], 12, 14)), put(new THREE.BoxGeometry(1, 1, 1), 0xeeebe4, [0, 0.14, -0.2], [0.15, 0.04, 0.26], [0.75, 0, 0]),
    ...both(s => lump(0x35261b, [s * 0.07, 0.2, 0.02], [0.055, 0.12, 0.06], undefined, 8, 6)), ...both(s => [rod(0xe2b21e, [s * 0.07, 0.1, 0.03], [s * 0.07, 0.01, 0.04], 0.016), rod(0xe2b21e, [s * 0.07, 0.012, 0.0], [s * 0.07, 0.012, 0.12], 0.014), rod(0xe2b21e, [s * 0.07, 0.012, 0.04], [s * 0.12, 0.012, 0.1], 0.012)])]);

  /* a crane in the shallows: long dark legs, a level white body with a dark bustle, an S of neck, a red crown and a spear of a bill */
  const neck = [[0, 0.74, 0.2], [0, 0.86, 0.3], [0, 0.98, 0.27], [0, 1.08, 0.3], [0, 1.12, 0.36]];
  P.crane = done([
    lump(0xf1f0ec, [0, 0.66, 0], [0.12, 0.13, 0.27], [-0.1, 0, 0]), lump((x, y, z) => mix(0xf3f2ee, 0xcfcfca, wave(z + y * 0.5, 75) > 0.82 ? 1 : 0), [0, 0.69, -0.06], [0.105, 0.1, 0.24], [0.05, 0, 0]), lump(0x2a2a2e, [0, 0.64, -0.27], [0.09, 0.09, 0.15], [0.5, 0, 0]),
    tube(0xf1f0ec, neck, f => 0.05 - 0.022 * f), lump(0xf1f0ec, [0, 1.12, 0.39], [0.04, 0.038, 0.055]), lump(0xb5261e, [0, 1.15, 0.385], [0.03, 0.016, 0.04], undefined, 8, 5),
    spike(0x9c8a52, [0, 1.115, 0.43], 0.016, 0.16), spike(0x6f6238, [0, 1.108, 0.43], 0.012, 0.13), ...eyes(0.031, 1.125, 0.405, 0.009, 0xd9b23a, 0.85),
    ...both(s => [rod(0x26262a, [s * 0.05, 0.58, -0.02], [s * 0.05, 0.3, 0.02], 0.014), rod(0x26262a, [s * 0.05, 0.3, 0.02], [s * 0.05, 0.004, -0.01], 0.011), rod(0x26262a, [s * 0.05, 0.006, -0.03], [s * 0.05, 0.006, 0.09], 0.009), rod(0x26262a, [s * 0.05, 0.006, -0.01], [s * 0.1, 0.006, 0.06], 0.008)])]);

  /* a mute swan on the water: the hull of the body, wings arched a little over the back, the long curved neck, an orange bill with its black knob */
  const sneck = [[0, 0.16, 0.27], [0, 0.34, 0.4], [0, 0.55, 0.38], [0, 0.66, 0.3], [0, 0.7, 0.36], [0, 0.66, 0.43]];
  P.swan = done([
    lump(0xf4f3ef, [0, 0.1, 0], [0.2, 0.17, 0.42]), ...both(s => lump((x, y, z) => mix(0xfbfaf7, 0xd6d6d1, wave(z + y * 0.7, 60) > 0.84 ? 1 : 0), [s * 0.11, 0.21, -0.08], [0.11, 0.12, 0.3], [0.12, 0, s * 0.25], 14, 12)), spike(0xf4f3ef, [0, 0.16, -0.36], 0.1, 0.2, [-0.45, Math.PI, 0]),
    tube(0xf4f3ef, sneck, f => 0.058 - 0.022 * f, 22), lump(0xf4f3ef, [0, 0.655, 0.45], [0.045, 0.045, 0.06]), spike(0xe2731c, [0, 0.64, 0.49], 0.026, 0.11, [0.35, 0, 0]),
    lump(0x18181a, [0, 0.668, 0.492], [0.02, 0.018, 0.022], undefined, 7, 5), ...eyes(0.036, 0.67, 0.468, 0.009, 0x24160c, 0.85)]);

  /* a common frog: squat, wide-mouthed, eyes on top of the head, long hind legs folded at its sides */
  P.frog = done([
    lump((x, y, z) => (Math.abs(Math.abs(x) - 0.014) < 0.003 ? 0x9aa860 : wave(x * 1.3 + z, 420) * wave(z - x, 380) > 0.55 ? 0x33471f : 0x5d7a34), [0, 0.028, -0.005], [0.03, 0.022, 0.042], [-0.18, 0, 0]), lump((x, y, z) => (wave(x + z, 500) * wave(z, 420) > 0.6 ? 0x3b5223 : 0x66853a), [0, 0.034, 0.035], [0.026, 0.017, 0.024]), lump(0xcfd2a4, [0, 0.02, 0.012], [0.025, 0.014, 0.04]),
    ...both(s => lump(0x66853a, [s * 0.017, 0.049, 0.036], [0.009, 0.009, 0.009], undefined, 9, 7)), ...both(s => [lump(0xc9a233, [s * 0.021, 0.051, 0.039], [0.0062, 0.0062, 0.0062], undefined, 9, 7), lump(0x070605, [s * 0.0245, 0.051, 0.0405], [0.0036, 0.0022, 0.0045], undefined, 7, 5), lump(0xffffff, [s * 0.0245, 0.0545, 0.043], [0.0013, 0.0013, 0.0013], undefined, 5, 4)]),
    ...both(s => [lump((x, y, z) => (wave(z, 330) > 0.7 ? 0x33471f : 0x526d2e), [s * 0.034, 0.018, -0.022], [0.013, 0.013, 0.032], [0, s * 0.5, 0], 10, 8), lump(0x526d2e, [s * 0.046, 0.01, -0.012], [0.009, 0.008, 0.03], [0, -s * 0.9, 0], 7, 5), lump(0x4a6229, [s * 0.05, 0.005, 0.02], [0.012, 0.004, 0.016], undefined, 6, 4),
      lump(0x526d2e, [s * 0.026, 0.014, 0.03], [0.007, 0.012, 0.009], [0, 0, s * 0.5], 6, 4), lump(0x4a6229, [s * 0.034, 0.004, 0.044], [0.009, 0.003, 0.011], undefined, 6, 4)])]);

  /* a grass snake basking: a loose S on the ground, olive with dark bars, the yellow collar behind the head */
  const body = [[0.2, 0.012, -0.2], [0.1, 0.014, -0.12], [-0.08, 0.016, -0.14], [-0.17, 0.017, -0.03], [-0.06, 0.018, 0.07], [0.1, 0.018, 0.04], [0.18, 0.018, 0.14], [0.1, 0.022, 0.24], [0.02, 0.026, 0.27]].map(p => [p[0], p[1] + 0.014, p[2]]);
  P.snake = done([tube((x, y, z) => (Math.sin((x * 1.7 + z) * 70) > 0.72 ? 0x2c3220 : 0x66713c), body, f => 0.004 + 0.012 * Math.sin(Math.min(1, f * 1.15 + 0.06) * Math.PI) ** 0.6, 40, 7),
    lump(0x5c6736, [0.0, 0.041, 0.285], [0.014, 0.01, 0.022], [0, -0.5, 0]), lump(0xd9c545, [0.02, 0.041, 0.268], [0.013, 0.011, 0.008], [0, -0.5, 0], 7, 5), ...[1, -1].map(s => lump(0x0c0906, [-0.006 + s * 0.008, 0.046, 0.292 + s * 0.005], [0.003, 0.003, 0.003], undefined, 5, 4))]);

  /* a shore crab left by the tide: a broad flat shell, two claws held in front, eight legs spread to the sides, eyes on short stalks */
  P.crabs = done([
    lump((x, y, z) => (wave(x, 410) * wave(z, 370) > 0.62 ? 0x7c2f1f : mix(0xa6452c, 0xc4623a, wave(x + z, 60))), [0, 0.03, 0], [0.065, 0.02, 0.045]), lump(0xd8b790, [0, 0.022, 0], [0.055, 0.012, 0.038]),
    ...both(s => [rod(0xa6452c, [s * 0.05, 0.03, 0.03], [s * 0.075, 0.03, 0.07], 0.01), lump(0xb8502f, [s * 0.07, 0.03, 0.09], [0.018, 0.013, 0.026], [0, -s * 0.5, 0], 8, 6), spike(0xe8d6b8, [s * 0.062, 0.03, 0.108], 0.007, 0.024, [0, -s * 0.5, 0], 5),
      ...[0, 1, 2, 3].map(i => [rod(0x9a3f28, [s * 0.055, 0.03, 0.018 - i * 0.02], [s * (0.1 + i * 0.004), 0.04, 0.012 - i * 0.03], 0.006), rod(0x9a3f28, [s * (0.1 + i * 0.004), 0.04, 0.012 - i * 0.03], [s * (0.125 + i * 0.004), 0.003, 0.008 - i * 0.036], 0.0045)]).flat(),
      rod(0xa6452c, [s * 0.018, 0.038, 0.04], [s * 0.02, 0.052, 0.046], 0.003), lump(0x0c0906, [s * 0.02, 0.054, 0.047], [0.005, 0.005, 0.005], undefined, 6, 4)])]);
  return P;
}
