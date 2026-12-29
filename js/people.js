// 人物：單一 SkinnedMesh（剛性權重），以骨架旋轉做動作
import { THREE, MAT, tint, mergeGeometries, clamp } from './kit.js';

const J = ['root', 'spine', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR'];
const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];
// 各關節世界座標（站姿，身高約 1.68）
const POS = [[0, 0.9, 0], [0, 0.98, 0], [0, 1.42, 0], [0.19, 1.36, 0], [0.21, 1.08, 0], [-0.19, 1.36, 0], [-0.21, 1.08, 0], [0.09, 0.9, 0], [0.095, 0.48, 0], [-0.09, 0.9, 0], [-0.095, 0.48, 0]];

export function makePerson(o = {}) {
  const { shirt = '#3b6ea5', sleeve = shirt, pants = '#3a3f4a', skin = '#d9a27c', hair = '#1d1715', hat, apron, long = false, scale = 1, boots = '#2b2320', bun = false, glasses = false, scarf, bag, mask = false, prop } = o;
  const parts = [];
  const add = (j, geo, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => {
    const g = tint(geo, c).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), b = J.indexOf(j);
    for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); parts.push(g);
  };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), cyl = (a, b, h, s = 14, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
  // 軀幹
  add('spine', new THREE.LatheGeometry([[0.001, 0.9], [0.145, 0.9], [0.15, 1.0], [0.145, 1.12], [0.165, 1.27], [0.15, 1.37], [0.07, 1.42], [0.001, 1.43]].map((p) => new THREE.Vector2(...p)), 16), shirt, undefined, undefined, [1.12, 1, 0.72]);
  add('root', cap(0.13, 0.06), pants, [0, 0.9, 0], undefined, [1.12, 1, 0.85]);
  add('spine', cyl(0.05, 0.055, 0.1), skin, [0, 1.44, 0]);
  if (apron) { add('spine', cyl(0.158, 0.17, 0.42, 14, true), apron, [0, 1.1, 0.012], undefined, [1.14, 1, 0.8]); add('root', cyl(0.17, 0.2, 0.34, 14, true), apron, [0, 0.75, 0.01], undefined, [1.1, 1, 0.85]); }
  // 頭與五官
  add('head', sph(0.105, 18, 14), skin, [0, 1.57, 0], undefined, [0.92, 1.14, 0.98]);
  add('head', sph(0.017, 8, 6), skin, [0, 1.555, 0.105]);
  for (const s of [1, -1]) {
    add('head', sph(0.0155, 8, 6), '#fbfbf8', [0.036 * s, 1.583, 0.09], undefined, [1.15, 0.8, 0.6]);
    add('head', sph(0.009, 8, 6), '#1b1210', [0.036 * s, 1.583, 0.0985]);
    add('head', new THREE.BoxGeometry(0.034, 0.006, 0.008), hair, [0.037 * s, 1.609, 0.096], [0, 0, -0.1 * s]);
    add('head', sph(0.022, 8, 6), skin, [0.098 * s, 1.57, 0], undefined, [0.5, 1, 0.8]);
    if (glasses) add('head', new THREE.TorusGeometry(0.024, 0.0025, 5, 16), '#222', [0.037 * s, 1.583, 0.107]);
  }
  if (mask) add('head', sph(0.075, 12, 8), '#e8f1f4', [0, 1.53, 0.038], undefined, [0.95, 0.65, 0.9]);
  else add('head', new THREE.TorusGeometry(0.02, 0.0042, 5, 10, Math.PI), '#a4483c', [0, 1.525, 0.094], [0.2, 0, Math.PI]);
  add('head', new THREE.SphereGeometry(0.113, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), hair, [0, 1.585, -0.008], [-0.3, 0, 0], [0.95, 1.12, 1.02]);
  if (long) add('head', cap(0.075, 0.16), hair, [0, 1.48, -0.065], undefined, [1.15, 1, 0.55]);
  if (bun) add('head', sph(0.05), hair, [0, 1.64, -0.1]);
  if (hat === 'cone') { add('head', new THREE.ConeGeometry(0.27, 0.16, 24, 1, true), '#d8bd84', [0, 1.72, 0]); add('head', new THREE.ConeGeometry(0.265, 0.15, 24, 1, true).scale(-1, 1, 1), '#8f7344', [0, 1.715, 0]); }
  if (hat === 'cap') { add('head', new THREE.SphereGeometry(0.119, 16, 8, 0, 6.29, 0, 1.45), o.hatColor ?? '#2f7a4b', [0, 1.6, -0.004], undefined, [0.95, 1, 1.03]); add('head', cyl(0.085, 0.085, 0.01), o.hatColor ?? '#2f7a4b', [0, 1.622, 0.1], [0.15, 0, 0], [0.95, 1, 0.95]); }
  if (hat === 'work') { add('head', cyl(0.118, 0.113, 0.09), '#f3f6f7', [0, 1.66, -0.005]); add('head', sph(0.118, 14, 8), '#f3f6f7', [0, 1.7, -0.005], undefined, [1, 0.4, 1]); }
  if (hat === 'scarf') add('head', new THREE.SphereGeometry(0.121, 16, 10, 0, 6.29, 0, 1.75), o.hatColor ?? '#b5482a', [0, 1.59, -0.014], [-0.3, 0, 0], [0.95, 1.1, 1]);
  if (scarf) add('spine', new THREE.TorusGeometry(0.075, 0.022, 7, 16), scarf, [0, 1.42, 0], [1.57, 0, 0]);
  if (bag) { add('spine', new THREE.BoxGeometry(0.24, 0.3, 0.13), bag, [0, 1.2, -0.17]); for (const s of [1, -1]) add('spine', new THREE.TorusGeometry(0.11, 0.012, 5, 10, 3.2), bag, [0.095 * s, 1.27, 0.01], [0, 1.57, 1.57], [1.2, 1, 1]); }
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    add('ua' + k, cap(0.047, 0.2), sleeve, [0.2 * s, 1.23, 0]); add('ua' + k, sph(0.058), sleeve, [0.185 * s, 1.345, 0]);
    add('fa' + k, cap(0.036, 0.19), o.sleeveLong ? sleeve : skin, [0.21 * s, 0.97, 0]); add('fa' + k, sph(0.042, 10, 8), skin, [0.21 * s, 0.82, 0.005], undefined, [0.75, 1.25, 1]);
    add('th' + k, cap(0.072, 0.3), pants, [0.092 * s, 0.7, 0]); add('sh' + k, cap(0.054, 0.32), o.bootsHigh ? boots : pants, [0.095 * s, 0.28, 0]);
    add('sh' + k, new THREE.BoxGeometry(0.09, 0.07, 0.23, 1, 1, 1), boots, [0.095 * s, 0.035, 0.04]); add('sh' + k, sph(0.047), boots, [0.095 * s, 0.045, 0.15], undefined, [1, 0.75, 1]);
  }
  const H = [-0.21, 0.79, 0.03];
  if (prop === 'hoe') { add('faR', cyl(0.014, 0.014, 1.3, 7), '#a07a4a', [H[0], H[1] - 0.1, 0.32], [1.15, 0, 0]); add('faR', new THREE.BoxGeometry(0.16, 0.2, 0.015), '#6c7074', [H[0], H[1] - 0.44, 0.88], [0.4, 0, 0]); }
  if (prop === 'tablet') add('faR', new THREE.BoxGeometry(0.16, 0.22, 0.012), '#20262b', [H[0] + 0.06, H[1] - 0.02, 0.06], [0.5, 0, 0]);
  if (prop === 'flag') { add('faR', cyl(0.008, 0.008, 0.9, 6), '#eee', [H[0], H[1] - 0.05, 0.35], [1.57, 0, 0]); add('faR', new THREE.BoxGeometry(0.008, 0.24, 0.34), '#f0b429', [H[0], H[1] - 0.16, 0.66]); }
  if (prop === 'burdock') add('faR', cyl(0.018, 0.012, 1, 8), '#5a3a26', [H[0], H[1], 0.25], [1.5, 0, 0]);
  if (prop === 'mic') { add('faR', cyl(0.016, 0.013, 0.17, 8), '#23272b', [H[0], H[1] - 0.02, 0.09], [1.3, 0, 0]); add('faR', sph(0.032, 10, 8), '#4a5056', [H[0], H[1] + 0.01, 0.19]); add('faR', new THREE.BoxGeometry(0.06, 0.05, 0.06), '#c8371f', [H[0], H[1] - 0.01, 0.12]); }
  if (prop === 'camera') { add('faR', new THREE.BoxGeometry(0.1, 0.11, 0.2), '#22262a', [H[0] + 0.05, H[1] + 0.03, 0.1]); add('faR', cyl(0.035, 0.04, 0.09, 12), '#3b4248', [H[0] + 0.05, H[1] + 0.03, 0.24], [1.57, 0, 0]); }
  if (prop === 'spatula') { add('faR', cyl(0.009, 0.009, 0.24, 6), '#7a4a2a', [H[0], H[1], 0.13], [1.4, 0, 0]); add('faR', new THREE.BoxGeometry(0.09, 0.008, 0.12), '#c5cacd', [H[0], H[1] - 0.02, 0.29]); }
  if (prop === 'note') add('faL', new THREE.BoxGeometry(0.17, 0.012, 0.22), '#fdf7e0', [0.21, 0.8, 0.09], [0.2, 0, 0]);

  const bones = J.map((n) => { const b = new THREE.Bone(); b.name = n; return b; });
  PARENT.forEach((p, i) => { const q = p < 0 ? [0, 0, 0] : POS[p]; bones[i].position.set(POS[i][0] - q[0], POS[i][1] - q[1], POS[i][2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
  const mesh = new THREE.SkinnedMesh(mergeGeometries(parts), MAT.cloth);
  mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const g = new THREE.Group(); g.add(mesh); g.scale.setScalar(scale);
  g.userData = { b: Object.fromEntries(J.map((n, i) => [n, bones[i]])), anim: o.anim ?? 'idle', act: null, actT: 0, seed: Math.random() * 9, mesh };
  return g;
}

// 每個動作回傳關節角度；未列出的關節回到 0
const S = Math.sin;
const ANIM = {
  idle: (t) => ({ spine: [0.02 * S(t * 1.3), 0.05 * S(t * 0.5), 0], head: [0.04 * S(t * 0.7), 0.25 * S(t * 0.43), 0], uaL: [0.05 * S(t), 0, 0.09], uaR: [-0.05 * S(t), 0, -0.09], faL: [-0.2, 0, 0], faR: [-0.2, 0, 0] }),
  walk: (t) => { const w = S(t * 6); return { thL: [-0.5 * w, 0, 0], thR: [0.5 * w, 0, 0], shL: [0.35 + 0.35 * S(t * 6 + 1.2), 0, 0], shR: [0.35 - 0.35 * S(t * 6 + 1.2), 0, 0], uaL: [0.4 * w, 0, 0.08], uaR: [-0.4 * w, 0, -0.08], faL: [-0.3, 0, 0], faR: [-0.3, 0, 0], y: 0.02 * Math.abs(w) }; },
  push: (t) => { const w = S(t * 4); return { thL: [-0.35 * w, 0, 0], thR: [0.35 * w, 0, 0], shL: [0.3 + 0.25 * S(t * 4 + 1.2), 0, 0], shR: [0.3 - 0.25 * S(t * 4 + 1.2), 0, 0], spine: [0.18, 0, 0], uaL: [-0.7, 0, 0], uaR: [-0.7, 0, 0], faL: [-0.55, 0, 0], faR: [-0.55, 0, 0] }; },
  hoe: (t) => { const k = S(t * 2.4), a = k > 0 ? k : k * 0.6; return { spine: [0.42 - 0.22 * a, 0, 0], head: [-0.1, 0, 0], uaL: [-1.1 - 0.55 * a, 0, -0.35], uaR: [-1.1 - 0.55 * a, 0, 0.2], faL: [-0.5, 0, 0], faR: [-0.35, 0, 0], thL: [-0.25, 0, 0.06], thR: [0.15, 0, -0.06], shL: [0.25, 0, 0] }; },
  knead: (t) => ({ spine: [0.22 + 0.06 * S(t * 3), 0, 0], head: [0.22, 0, 0], uaL: [-0.75 - 0.18 * S(t * 3), 0, -0.1], uaR: [-0.75 + 0.18 * S(t * 3), 0, 0.1], faL: [-0.75, 0, 0], faR: [-0.75, 0, 0] }),
  roll: (t) => ({ spine: [0.2, 0.06 * S(t * 1.6), 0], head: [0.28, 0, 0], uaL: [-0.68 - 0.22 * S(t * 2.2), 0, -0.22], uaR: [-0.68 - 0.22 * S(t * 2.2), 0, 0.22], faL: [-0.85 + 0.2 * S(t * 4.4), 0, 0], faR: [-0.85 - 0.2 * S(t * 4.4), 0, 0] }),
  sort: (t) => ({ spine: [0.15, 0.35 * S(t * 1.2), 0], head: [0.25, 0.1 * S(t * 1.2), 0], uaL: [-0.8 - 0.2 * S(t * 2.4), 0, 0], uaR: [-0.8 + 0.2 * S(t * 2.4), 0, 0], faL: [-0.6, 0, 0], faR: [-0.6, 0, 0] }),
  point: (t) => ({ head: [0, 0.3 * S(t * 0.6), 0], spine: [0, 0.12 * S(t * 0.6), 0], uaR: [-1.45 + 0.1 * S(t * 1.5), 0.3 * S(t * 0.6), -0.15], faR: [-0.1, 0, 0], uaL: [0, 0, 0.1], faL: [-0.9, 0, 0] }),
  write: (t) => ({ head: [0.35 - 0.35 * Math.max(0, S(t * 0.5)), 0, 0], uaL: [-0.6, 0, -0.1], faL: [-0.95, 0, 0], uaR: [-0.65, 0, 0.35], faR: [-1.05 + 0.08 * S(t * 9), 0, 0] }),
  report: (t) => ({ head: [0.05 * S(t * 2), 0.18 * S(t * 0.8), 0], uaR: [-0.55, 0, 0.32], faR: [-1.75 + 0.05 * S(t * 2), 0, 0], uaL: [-0.4 + 0.25 * S(t * 1.6), 0, 0.2], faL: [-0.7 + 0.3 * S(t * 2.1), 0, 0] }),
  film: (t) => ({ head: [0.05, 0, 0], spine: [0, 0.08 * S(t * 0.5), 0], uaR: [-0.9, 0, 0.1], faR: [-1.2, 0, 0], uaL: [-0.9, 0, -0.25], faL: [-1.2, 0, 0] }),
  look: (t) => ({ spine: [0.25 + 0.1 * S(t * 0.6), 0, 0], head: [0.2, 0.4 * S(t * 0.8), 0], uaL: [-0.35, 0, 0.05], uaR: [-0.35, 0, -0.05], faL: [-0.7, 0, 0], faR: [-0.7, 0, 0] }),
  // 點擊觸發
  wave: (t) => ({ head: [0, 0, 0.08 * S(t * 4)], uaR: [-0.3, 0, -2.5 + 0.2 * S(t * 9)], faR: [0, 0, -0.35 + 0.4 * S(t * 9)], uaL: [0, 0, 0.12], faL: [-0.3, 0, 0] }),
  talk: (t) => ({ head: [0.08 * S(t * 3), 0.1 * S(t * 1.4), 0], uaL: [-0.5 + 0.2 * S(t * 2.3), 0, 0.15], faL: [-0.9 + 0.25 * S(t * 3.1), 0, 0], uaR: [-0.5 + 0.2 * S(t * 2.7 + 1), 0, -0.15], faR: [-0.9 + 0.25 * S(t * 3.3 + 2), 0, 0] }),
  cheer: (t) => { const h = Math.abs(S(t * 6)); return { y: 0.16 * h, uaL: [0, 0, 2.6], uaR: [0, 0, -2.6], faL: [0, 0, 0.3 * S(t * 9)], faR: [0, 0, -0.3 * S(t * 9)], shL: [0.4 * h, 0, 0], shR: [0.4 * h, 0, 0] }; },
};
export function animatePerson(g, t, dt) {
  const u = g.userData; let name = u.anim;
  if (u.act) { u.actT -= dt; name = u.actT > 5.2 ? 'wave' : u.act; if (u.actT <= 0) u.act = null; }
  const p = ANIM[name](t + u.seed), k = clamp(dt * 9, 0, 1);
  for (const n in u.b) { const r = u.b[n].rotation, q = p[n]; r.x += ((q?.[0] ?? 0) - r.x) * k; r.y += ((q?.[1] ?? 0) - r.y) * k; r.z += ((q?.[2] ?? 0) - r.z) * k; }
  u.b.root.position.y = 0.9 + (p.y ?? 0);
}
