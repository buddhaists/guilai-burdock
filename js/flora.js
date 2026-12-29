// 作物與樹木
import { THREE, Batch, MAT, LOW, rng, noise, leaf, canvasTex, plantMaterial, instanced, mat4, mergeGeometries, tint } from './kit.js';

const place = (g, m) => tint(g, null).applyMatrix4(m);
const T = (x, y, z, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
const stick = (len, r1, r2, c, seg = 4) => tint(new THREE.CylinderGeometry(r2, r1, len, seg, 1, true).translate(0, len / 2, 0), c);

/* 牛蒡地上部：寬大心形葉、長葉柄，成熟約 1 公尺高 */
export function burdockTop(seed = 1, detail = 1) {
  const r = rng(seed), out = [], n = detail > 1 ? 10 : 8;
  for (let i = 0; i < n; i++) {
    const inner = i / n, a = i * 2.4 + r() * 0.4, pet = 0.3 + inner * 0.36, el = 0.62 + inner * 0.72;
    const px = Math.cos(el) * pet, py = Math.sin(el) * pet;
    out.push(place(stick(pet, 0.016, 0.009, '#8d9a5a', detail > 1 ? 7 : 3), T(0, 0, 0, a, el - Math.PI / 2)));
    const g = leaf({ len: 0.55 - inner * 0.13, wid: 0.275 - inner * 0.06, rise: el * 0.75, droop: 1.35 - inner * 0.3, fold: -0.16, wave: 0.014, c1: '#35632a', c2: '#86a862', sl: detail > 1 ? 8 : 4, sw: detail > 1 ? 3 : detail < 1 ? 1 : 2, shape: (t) => t < 0.12 ? 0.55 + t * 3.4 : Math.pow(1 - (t - 0.12) / 0.88, 0.62) });
    out.push(place(g, T(px * Math.cos(a), py, -px * Math.sin(a), a)));
  }
  return mergeGeometries(out);
}
/* 青蔥 */
export function scallion(seed = 2) {
  const r = rng(seed), out = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, l = 0.12 + r() * 0.12, h = 0.38 + r() * 0.2, m = T(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05, a, -l);
    out.push(place(stick(0.14, 0.011, 0.011, '#e9efd9', 3), m), place(stick(h, 0.011, 0.002, i % 2 ? '#4f8f4a' : '#3f7d45', 3).translate(0, 0.13, 0), m));
  }
  return mergeGeometries(out);
}
/* 豆薯：三出複葉匍匐藤蔓，開藍紫色蝶形花 */
export function jicama(seed = 3) {
  const r = rng(seed), out = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, d = 0.1 + r() * 0.34, h = 0.14 + r() * 0.3;
    for (let k = -1; k <= 1; k++) {
      const g = leaf({ len: 0.2, wid: 0.09, rise: 0.4, droop: 1.1, fold: 0.1, c1: '#4c7f2e', c2: '#9dbb5c', sl: 2, sw: 1, shape: (t) => t < 0.4 ? 0.2 + t * 2 : (1 - t) / 0.6 });
      out.push(place(g, T(Math.cos(a) * d, h, -Math.sin(a) * d, a + k * 1.25)));
    }
    out.push(place(stick(Math.hypot(d, h), 0.006, 0.004, '#7d8b45', 3), T(0, 0, 0, a, Math.atan2(h, d) - Math.PI / 2)));
  }
  for (let i = 0; i < 3; i++) { const a = r() * 6.28; out.push(tint(new THREE.IcosahedronGeometry(0.028, 0).translate(Math.cos(a) * 0.2, 0.46 + i * 0.03, Math.sin(a) * 0.2), '#7f6cc0')); }
  return mergeGeometries(out);
}
/* 綠肥：直立莖、羽狀小葉、黃花（太陽麻意象） */
export function greenManure(seed = 5) {
  const r = rng(seed), out = [stick(1.15, 0.012, 0.006, '#6f8a3c')];
  for (let i = 0; i < 15; i++) {
    const g = leaf({ len: 0.24, wid: 0.03, rise: 0.7, droop: 0.9, fold: 0.1, c1: '#4d8a35', c2: '#98bf57', sl: 2, sw: 1, shape: (t) => Math.sin(t * 3.1) * 0.9 + 0.1 });
    out.push(place(g, T(0, 0.2 + i * 0.062, 0, i * 2.4)));
  }
  for (let i = 0; i < 6; i++) out.push(tint(new THREE.IcosahedronGeometry(0.032, 0).translate(Math.cos(i * 2.4) * 0.05, 0.98 + i * 0.045, Math.sin(i * 2.4) * 0.05), '#f0c62e'));
  void r; return mergeGeometries(out);
}
/* 牛蒡根：從 y=0 往下 1 公尺；fork 表示分岔 */
export function burdockRoot({ seed = 1, len = 1, r = 0.018, color = '#5a3a26', hairs = 14, fork = false, wob = 0.015 } = {}) {
  const R = rng(seed), pts = [], P = [R() * 9, R() * 9];
  for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3((noise(P[0], t * 4) - 0.5) * wob * 2 * t * 2, -len * t, (noise(P[1], t * 4) - 0.5) * wob * t)); }
  const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 40, 1, 10), p = g.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3();
  const col = new Float32Array(p.count * 3), C = new THREE.Color(), base = new THREE.Color(color);
  for (let i = 0; i <= 40; i++) {
    const t = i / 40; c.getPointAt(t, o);
    const rad = r * (t < 0.03 ? 1.25 : 1.12 - t * 0.35) * (t > 0.9 ? Math.sqrt(Math.max(0, (1 - t) / 0.1)) * 0.9 + 0.06 : 1) * (1 + 0.05 * Math.sin(t * 160));
    for (let j = 0; j <= 10; j++) { const k = i * 11 + j; v.fromBufferAttribute(p, k).sub(o).setLength(rad).add(o); p.setXYZ(k, v.x, v.y, v.z); C.copy(base).multiplyScalar(0.8 + 0.4 * noise(t * 70, j) - (Math.sin(t * 160) > 0.8 ? 0.12 : 0)); col.set([C.r, C.g, C.b], k * 3); }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const out = [tint(g, null)];
  for (let i = 0; i < hairs; i++) {
    const t = 0.12 + 0.82 * R(), a = R() * 6.28, l = 0.04 + R() * 0.09; c.getPointAt(t, o);
    out.push(tint(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(o.clone(), o.clone().add(new THREE.Vector3(Math.cos(a) * l * 0.6, -l * 0.15, Math.sin(a) * l * 0.4)), o.clone().add(new THREE.Vector3(Math.cos(a) * l, -l * 0.6, Math.sin(a) * l * 0.5))), 4, 0.0016, 3), '#c9a988'));
  }
  if (fork) for (const s of [-1, 1]) out.push(tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -len * 0.55, 0], [s * 0.05, -len * 0.7, 0.01], [s * 0.06, -len * 0.95, 0]].map((q) => new THREE.Vector3(...q))), 10, r * 0.6, 7), color));
  return mergeGeometries(out);
}
export function jicamaRoot() {
  const g = new THREE.SphereGeometry(0.085, 18, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.07 * Math.cos(a * 5); p.setXYZ(i, x * k * 1.15, p.getY(i) * 0.85, z * k * 1.15); }
  g.computeVertexNormals();
  return mergeGeometries([tint(g.translate(0, -0.2, 0), '#d2ae78'), tint(new THREE.CylinderGeometry(0.012, 0.022, 0.14, 6).translate(0, -0.07, 0), '#b08c58'), tint(new THREE.ConeGeometry(0.018, 0.18, 6).rotateX(Math.PI).translate(0, -0.35, 0), '#c39f6c')]);
}
export function scallionRoot() {
  const r = rng(8), out = [];
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, l = 0.1 + r() * 0.17; out.push(tint(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(Math.cos(a) * l * 0.5, -l * 0.4, Math.sin(a) * l * 0.2), new THREE.Vector3(Math.cos(a) * l * 0.7, -l, Math.sin(a) * l * 0.25)), 5, 0.0025, 3), '#efe4cc')); }
  return mergeGeometries(out);
}

/* ---------- 樹 ---------- */
const leafTex = canvasTex(256, 256, (g) => {
  const r = rng(11); g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 104, v = 150 + r() * 105 | 0; g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(r() * 6.28);
    g.fillStyle = `rgb(${v},${v},${v * 0.92 | 0})`; g.beginPath(); g.ellipse(0, 0, 15, 6, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(70,80,50,.35)'; g.beginPath(); g.moveTo(-13, 0); g.lineTo(13, 0); g.stroke(); g.restore();
  }
});
export const canopyMat = plantMaterial({ map: leafTex, alphaTest: 0.5, roughness: 0.85 }, { value: 1 }, 0.012);
export function canopyGeo(seed, { n = 46, blobs = [[0, 0, 0, 1]], card = 0.95, c1 = '#2f5422', c2 = '#7a9c45' } = {}) {
  const r = rng(seed), out = [], A = new THREE.Color(c1), B = new THREE.Color(c2), C = new THREE.Color(), nrm = new THREE.Vector3();
  for (const [bx, by, bz, br] of blobs) for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, th = r() * 6.28, q = Math.sqrt(1 - u * u); nrm.set(q * Math.cos(th), u * 0.8 + 0.1, q * Math.sin(th));
    const s = card * br * (0.8 + r() * 0.5), g = new THREE.PlaneGeometry(s, s), k = br * (0.68 + r() * 0.3);
    g.applyMatrix4(new THREE.Matrix4().compose(nrm.clone().multiplyScalar(k).add(new THREE.Vector3(bx, by, bz)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm.clone().normalize()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r() - 0.5, r() - 0.5, r() * 6))), new THREE.Vector3(1, 1, 1)));
    C.copy(A).lerp(B, Math.max(0, nrm.y * 0.5 + 0.35) * (0.6 + r() * 0.5));
    const t = tint(g, '#' + C.getHexString()), N = t.attributes.normal; for (let j = 0; j < N.count; j++) N.setXYZ(j, nrm.x, nrm.y + 0.25, nrm.z);
    out.push(t);
  }
  return mergeGeometries(out);
}
function trunkGeo(h, r1, r2, c, bend = 0.3) { return tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.2, 0], [bend * 0.3, h * 0.5, bend * 0.2], [bend, h, 0]].map((p) => new THREE.Vector3(...p))), 6, (r1 + r2) / 2, 7), c); }
export function broadTrees(parent, list) { // list: [x,z,s]
  const variants = [0, 1, 2].map((v) => {
    const blobs = v === 0 ? [[0.3, 4.6, 0, 2.1], [-1.4, 3.9, 0.6, 1.5], [1.5, 3.7, -0.7, 1.5], [0.2, 3.9, 1.5, 1.3]] : v === 1 ? [[0.3, 5.4, 0, 1.7], [0.2, 4, 0.5, 1.9], [-0.9, 3.4, -0.7, 1.4]] : [[0.3, 3.4, 0, 1.8], [1.6, 3.1, 0.4, 1.3], [-1.3, 3, -0.4, 1.4]];
    return [canopyGeo(20 + v, { blobs, n: LOW ? 22 : 40, c1: ['#2c5021', '#35591f', '#284a26'][v], c2: ['#7d9f44', '#93a94a', '#6c9647'][v] }), trunkGeo(3.6, 0.3, 0.16, '#6f5b45')];
  });
  variants.forEach(([can, tr], v) => {
    const ms = list.filter((_, i) => i % 3 === v).map(([x, z, s], i) => mat4(x, 0, z, i * 1.7, s)); if (!ms.length) return;
    parent.add(instanced(can, canopyMat, ms), instanced(tr, MAT.matte, ms));
  });
}
export function palms(parent, list, kind = 'betel') {
  const h = kind === 'betel' ? 9 : 7.5, out = [], R = kind === 'betel' ? 0.1 : 0.17;
  const tr = tint(new THREE.CylinderGeometry(R * 0.8, R * 1.3, h, 8, 10).translate(0, h / 2, 0), kind === 'betel' ? '#9da58c' : '#8a7a64'), tc = tr.attributes.color, tp = tr.attributes.position;
  for (let i = 0; i < tc.count; i++) if (Math.floor(tp.getY(i) * 1.1) % 2) tc.setXYZ(i, tc.getX(i) * 0.75, tc.getY(i) * 0.75, tc.getZ(i) * 0.72);
  if (kind === 'betel') out.push(tint(new THREE.CylinderGeometry(0.1, 0.11, 0.9, 8).translate(0, h + 0.4, 0), '#6f9a4a'));
  const n = kind === 'betel' ? 8 : 13, L = kind === 'betel' ? 1.9 : 3;
  for (let i = 0; i < n; i++) {
    const rise = kind === 'betel' ? 1 : 1.1 - (i / n) * 1.1;
    for (const s of [-1, 1]) {
      const g = leaf({ len: L, wid: L * 0.2, rise, droop: kind === 'betel' ? 1.7 : 1.8, fold: -0.5, c1: '#3f6f2b', c2: '#86a94c', sl: 9, sw: 1, shape: (t) => (0.35 + Math.sin(t * 3.0) * 0.75) * (Math.floor(t * 9) % 2 ? 1 : 0.62) });
      const p = g.attributes.position; for (let k = 0; k < p.count; k++) if (Math.sign(p.getZ(k)) === -s) p.setZ(k, 0);
      out.push(place(g, T(0, h + (kind === 'betel' ? 0.8 : 0), 0, i * 6.283 / n * (kind === 'betel' ? 1 : 2.4 * n / 6.283))));
    }
  }
  const ms = list.map(([x, z, s], i) => mat4(x, 0, z, i * 2.1, s));
  parent.add(instanced(mergeGeometries(out), plantMaterial({}, { value: 1 }, 0.008), ms), instanced(tr, MAT.matte, ms));
}
/* 百年雞蛋花樹：粗壯叉狀枝、枝端叢生長葉與白黃花 */
export function frangipani() {
  const r = rng(77), wood = [], tips = [], up = new THREE.Vector3(0, 1, 0);
  (function grow(p, d, len, rad, lv) {
    const e = p.clone().addScaledVector(d, len), mid = p.clone().lerp(e, 0.5).add(new THREE.Vector3(r() - 0.5, r() * 0.3, r() - 0.5).multiplyScalar(len * 0.22));
    wood.push(tint(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p, mid, e), 5, rad, 8), lv > 2 ? '#a49c8a' : '#8f8778'), tint(new THREE.SphereGeometry(rad * 1.12, 8, 6).translate(e.x, e.y, e.z), '#978f7f'));
    if (lv >= 5) { tips.push([e, d]); return; }
    const n = lv < 1 ? 3 : 2 + (r() > 0.55 ? 1 : 0), a0 = r() * 6.28;
    for (let i = 0; i < n; i++) { const a = a0 + i * 6.283 / n, s = 0.75; grow(e, d.clone().multiplyScalar(0.75).add(new THREE.Vector3(Math.cos(a) * s, 0.22, Math.sin(a) * s)).normalize(), len * 0.8, rad * 0.68, lv + 1); }
  })(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.12, 1, 0.05).normalize(), 1.9, 0.42, 0);
  const lf = [], petal = leaf({ len: 0.085, wid: 0.036, rise: 0.55, droop: 0.9, fold: 0.2, c1: '#fffdf4', c2: '#fbe9a0', sl: 3, sw: 1, shape: (t) => Math.sin(t * 2.6) + 0.1 });
  tips.forEach(([e, d], k) => {
    const q = new THREE.Quaternion().setFromUnitVectors(up, d), M = new THREE.Matrix4().compose(e, q, new THREE.Vector3(1, 1, 1));
    for (let i = 0; i < 9; i++) lf.push(place(leaf({ len: 0.5, wid: 0.085, rise: 0.75 - (i % 3) * 0.3, droop: 0.9, fold: 0.15, c1: '#3a6b2c', c2: '#8db45a', sl: 4, sw: 1, shape: (t) => Math.sin(t * 2.9) * 0.95 + 0.06 }), M.clone().multiply(T(0, 0, 0, i * 2.4))));
    if (k % 2 === 0) for (let f = 0; f < 5; f++) { const b = f * 1.256, F = M.clone().multiply(T(Math.cos(b) * 0.1, 0.16 + (f % 2) * 0.04, Math.sin(b) * 0.1, f)); for (let i = 0; i < 5; i++) lf.push(place(petal, F.clone().multiply(T(0, 0, 0, i * 1.2566)))); }
  });
  const g = new THREE.Group(), a = new THREE.Mesh(mergeGeometries(wood), MAT.matte), mt = plantMaterial({}, { value: 1 }, 0.006), b = new THREE.Mesh(mergeGeometries(lf), mt);
  b.customDepthMaterial = mt.userData.depth; for (const m of [a, b]) m.castShadow = m.receiveShadow = true;
  g.add(a, b); return g;
}
export { Batch };
