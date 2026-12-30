/* Small wonders: things nobody needs and everybody remembers. Fireflies on warm evenings, a shooting star now and then,
   a rainbow when the sun comes out behind the rain, leaves coming down in autumn. Nothing here changes how the game plays. */
import * as THREE from 'three';
import * as L from './world.js';
const { TAU, clamp, height, land, scene, U, eachSolid, camera, dust } = L;
let G = null;
export const setup = g => { G = g; };

/* ---------- fireflies: a loose cloud that keeps the fox company, each light blinking to its own time ---------- */
const N = 64, fp = new Float32Array(N * 3), fph = new Float32Array(N), fgeo = new THREE.BufferGeometry(), fT = { value: 0 }, fOn = { value: 0 };
for (let i = 0; i < N; i++) { fph[i] = Math.random(); fp[i * 3 + 1] = -999; }
fgeo.setAttribute('position', new THREE.BufferAttribute(fp, 3).setUsage(THREE.DynamicDrawUsage)); fgeo.setAttribute('aPh', new THREE.BufferAttribute(fph, 1));
const flies = new THREE.Points(fgeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: fT, uOn: fOn },
  vertexShader: 'attribute float aPh; uniform float uTime, uOn; varying float vA; void main(){ float b = sin(uTime * (1.1 + fract(aPh * 7.3) * 1.3) + aPh * 40.0); vA = smoothstep(0.2, 0.9, b) * uOn; vec3 p = position + vec3(sin(uTime * 0.6 + aPh * 20.0), sin(uTime * 0.9 + aPh * 33.0) * 0.35, cos(uTime * 0.5 + aPh * 27.0)) * 0.55; vec4 m = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(240.0 / -m.z, 1.5, 13.0); gl_Position = projectionMatrix * m; }',
  fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float d = dot(q, q) * 4.0; if (d > 1.0) discard; float g = pow(1.0 - d, 2.5); gl_FragColor = vec4(vec3(0.72, 1.0, 0.28) * g * vA * 1.7, g * vA); }' }));
flies.frustumCulled = false; flies.renderOrder = 3; flies.visible = false; scene.add(flies);
let fi = 0;
function fireflies(dt, now, day, p) { const warm = land.W.season < 2 && !land.frozen, want = warm && day < 0.2 && (G.run.rainK || 0) < 0.2 ? 1 : 0; fOn.value += (want - fOn.value) * Math.min(1, dt * 0.4); fT.value = now; flies.visible = fOn.value > 0.01; if (!flies.visible) return;
  let near = false; for (let k = 0; k < 4; k++) { const i = fi = (fi + 1) % N, o = i * 3, dx = fp[o] - p.x, dz = fp[o + 2] - p.z, d = Math.hypot(dx, dz);
    if (fp[o + 1] < -99 || d > 34) { const a = Math.random() * TAU, r = 5 + Math.random() * 25, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, h = height(x, z); if (h > 0.2) { fp[o] = x; fp[o + 1] = h + 0.3 + Math.random() * 1.5; fp[o + 2] = z; } else fp[o + 1] = -999; }
    /* a fox that runs at one sends it up and away */
    else if (d < 1.5) { fp[o] += dx / (d || 1) * 2.5; fp[o + 2] += dz / (d || 1) * 2.5; fp[o + 1] += 0.9; } if (d < 14 && fp[o + 1] > -99) near = true; }
  fgeo.attributes.position.needsUpdate = true; if (near && want && fOn.value > 0.8) G.once('fireflies', 'Fireflies. They come out on warm evenings and drift over the grass. Run at one and it lifts away.', 7); }

/* ---------- a shooting star: one thin stroke of light, a few times a night ---------- */
const sgeo = new THREE.BufferGeometry(), sp = new Float32Array(12); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage)); sgeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0]), 3)); sgeo.setIndex([0, 1, 2, 1, 3, 2]);
const star = new THREE.Mesh(sgeo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })); star.frustumCulled = false; star.visible = false; scene.add(star);
const ss = { wait: 25 + Math.random() * 40, t: 0, from: new THREE.Vector3(), dir: new THREE.Vector3() }, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
export function shoot() { /* in the half of the sky the camera faces, so it is there to be seen */ camera.getWorldDirection(A); const az = Math.atan2(A.x, A.z) + (Math.random() - 0.5) * 1.5, el = 0.45 + Math.random() * 0.55, R = 1500; ss.from.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(R); const t = az + (Math.random() < 0.5 ? 1 : -1) * (1.1 + Math.random() * 0.8); ss.dir.set(Math.sin(t), -0.35 - Math.random() * 0.3, Math.cos(t)).normalize(); ss.t = 0.001; }
function shooting(dt, day) { if (ss.t <= 0) { star.visible = false; if (day < 0.07 && (G.run.rainK || 0) < 0.1) { ss.wait -= dt; if (ss.wait <= 0) { ss.wait = 35 + Math.random() * 70; shoot(); } } return; }
  ss.t += dt; const life = 0.9, f = ss.t / life; if (f >= 1) { ss.t = 0; star.visible = false; G.once('star', 'A shooting star. Gone before you could have pointed at it.', 6); return; }
  const head = 520 * f, tail = Math.max(0, head - 170); A.copy(camera.position).add(ss.from).addScaledVector(ss.dir, head); B.copy(camera.position).add(ss.from).addScaledVector(ss.dir, tail); C.copy(A).sub(camera.position).cross(ss.dir).normalize().multiplyScalar(2.2);
  sp[0] = A.x + C.x; sp[1] = A.y + C.y; sp[2] = A.z + C.z; sp[3] = A.x - C.x; sp[4] = A.y - C.y; sp[5] = A.z - C.z; sp[6] = B.x; sp[7] = B.y; sp[8] = B.z; sp[9] = B.x; sp[10] = B.y; sp[11] = B.z; sgeo.attributes.position.needsUpdate = true; star.material.opacity = Math.sin(f * Math.PI); star.visible = true; }

/* ---------- a rainbow. Not a painted arch: it is light, so it only ever adds to the sky behind it, and it obeys the one rule every rainbow obeys:
   it is a circle 42 degrees out from the point directly opposite the sun, centred on whoever is looking. So it is never nearer or farther,
   it cannot be walked up to, and a high sun pushes it under the horizon. Red is on the outside. The sky inside the bow is a little brighter
   than the sky outside it, and a second, fainter bow stands outside the first with its colours the other way round. ---------- */
const RB = 900, bowOn = { value: 0 }, bowHor = { value: 0 }, bow = new THREE.Mesh(new THREE.RingGeometry(RB * 0.45, RB * 1.42, 160, 24, 0, Math.PI), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: bowOn, uHor: bowHor },
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy / ' + RB.toFixed(1) + '; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uOn, uHor; varying vec2 vP;
    vec3 spectrum(float t){ /* 0 violet .. 1 red, soft, never a pure primary */ vec3 c = clamp(vec3(1.6 * t - 0.5, 1.0 - abs(t * 2.0 - 1.05) * 1.5, 1.2 - t * 2.4), 0.0, 1.0); c.r += 0.35 * smoothstep(0.22, 0.0, t); return mix(c, vec3(dot(c, vec3(0.34))), 0.18); }
    void main(){ float a = degrees(atan(length(vP)));
      float t1 = (a - 40.3) / 2.2, b1 = smoothstep(0.0, 0.25, t1) * smoothstep(1.0, 0.7, t1);
      float t2 = (a - 50.0) / 3.6, b2 = smoothstep(0.0, 0.3, t2) * smoothstep(1.0, 0.7, t2);
      vec3 c = spectrum(clamp(t1, 0.0, 1.0)) * b1 * 0.3 + spectrum(1.0 - clamp(t2, 0.0, 1.0)) * b2 * 0.075;
      c += vec3(0.05) * smoothstep(24.0, 40.3, a) * step(a, 40.4);
      /* strongest low down where the rain is thickest, thinner over the top, and gone where it meets the ground */
      float up = vP.y - uHor, k = smoothstep(0.0, 0.12, up) * mix(1.0, 0.55, smoothstep(0.1, 0.75, up));
      gl_FragColor = vec4(c * k * uOn, 1.0); }` }));
bow.frustumCulled = false; bow.renderOrder = 2; bow.visible = false; scene.add(bow);
const rb = { was: 0, t: 0 };
export function rainbow() { rb.t = 100; }
function bowTurn(dt, day, p) { const rain = G.run.rainK || 0, sun = U.uSunDir.value, hx = -sun.x, hz = -sun.z, h = Math.hypot(hx, hz) || 1, el = Math.atan2(sun.y, h);
  /* the rain has just eased, the sun is out and low enough (under 32 degrees) for the top of the bow to clear the hills */
  if (rb.was > 0.5 && rain <= 0.5 && day > 0.45 && el < 0.56) rb.t = 100; rb.was = rain; if (rb.t > 0) rb.t -= dt; const want = rb.t > 0 && day > 0.4 && el < 0.62 ? Math.min(1, (100 - rb.t) / 14, rb.t / 25) : 0; bowOn.value += (want - bowOn.value) * Math.min(1, dt * 1.2); bow.visible = bowOn.value > 0.01; if (!bow.visible) return;
  const c = camera.position, t = Math.tan(el); bowHor.value = t; bow.position.set(c.x + hx / h * RB, c.y - RB * t, c.z + hz / h * RB); bow.rotation.set(0, Math.atan2(-hx, -hz), 0); if (bowOn.value > 0.6) G.once('rainbow', 'A rainbow. The rain has moved off, and the sun is low behind you.', 6); }

/* ---------- autumn: leaves let go of the trees, a few at a time ---------- */
const LEAF = [0xc9772c, 0xd9a13a, 0xa6452a, 0xb8862f]; let leafT = 0;
function leaves(dt, p) { if (land.W.season !== 2 || land.W.far) return; leafT -= dt; if (leafT > 0) return; leafT = 0.16; const x = p.x + (Math.random() - 0.5) * 70, z = p.z + (Math.random() - 0.5) * 70; eachSolid(x, z, s => { /* only the broadleaves, which carry a crown; a pine keeps its needles */ if (s.kind !== 'tree' || !(s.crown > 0)) return; const top = Math.min(s.crown, 9), a = Math.random() * TAU, r = Math.random() * top * 0.45; dust.emit(s.x + Math.sin(a) * r, height(s.x, s.z) + top * (0.7 + Math.random() * 0.5), s.z + Math.cos(a) * r, 1, Math.random() < 0.5 && s.color ? s.color : LEAF[Math.random() * 4 | 0], { speed: 0.5, size: 0.12, life: 5.5, grav: 0.5, spread: 0.3, vx: 0.9, vz: 0.4 }); return true; }); }

export function update(dt, now, day) { if (!G) return; const p = G.player; fireflies(dt, now, day, p); shooting(dt, day); bowTurn(dt, day, p); leaves(dt, p); }
export const state = { get flies() { return fOn.value; }, get lit() { let n = 0; for (let i = 0; i < N; i++) if (fp[i * 3 + 1] > -99) n++; return n; }, get star() { return star.visible; }, get bow() { return bowOn.value; }, ss, rb };
