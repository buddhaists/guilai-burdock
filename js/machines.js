// 會動的機具：曳引機、採收機、噴灌、種子帶播種機、加工輸送帶
import { THREE, Batch, MAT, LOW, rng, noise, clamp, lerp, smooth, canvasTex, plantMaterial, mat4, grain, tint, mergeGeometries, weld, sign } from './kit.js';
import { burdockTop, burdockRoot } from './flora.js';
import { makePerson, animatePerson } from './people.js';

const SOIL_DRY = new THREE.Color('#a4603f'), SOIL_WET = new THREE.Color('#6d3320'), SOIL_HARD = new THREE.Color('#b0805a');

/* ---------- 可被機具改變的田面（高度場） ---------- */
class WorkField {
  constructor(scene, { x0, x1, z0, z1, mode, startLane }) {
    Object.assign(this, { x0, x1, z0, z1, mode, lane: startLane, X: x0, P: mode === 'till' ? 3 : 1.5 });
    this.lanes = Math.floor((z1 - z0) / this.P); this.dx = LOW ? 0.75 : 0.5; this.dz = 0.25;
    this.nx = Math.round((x1 - x0) / this.dx) + 1; this.nz = Math.round((z1 - z0) / this.dz) + 1;
    const n = this.nx * this.nz, g = this.geo = new THREE.BufferGeometry(), idx = [];
    this.h = new Float32Array(n); this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); this.col = new Float32Array(n * 3);
    for (let j = 0; j < this.nz - 1; j++) for (let i = 0; i < this.nx - 1; i++) { const a = j * this.nx + i, b = a + 1, c = a + this.nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); g.setIndex(idx);
    this.refresh(0, this.nz - 1);
    this.mesh = new THREE.Mesh(g, grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 5, 0.42)); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    // 四周裙邊，避免從溝裡看穿地面
    const b = new Batch(), w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    b.box(w + 0.6, 0.35, 0.5, '#8b6a44', [cx, -0.06, z0 - 0.05]).box(w + 0.6, 0.35, 0.5, '#8b6a44', [cx, -0.06, z1 + 0.05]).box(0.5, 0.35, d, '#8b6a44', [x0 - 0.05, -0.06, cz]).box(0.5, 0.35, d, '#8b6a44', [x1 + 0.05, -0.06, cz]).box(w, 0.1, d, '#4a2416', [cx, -1.7, cz]);
    b.build(scene, { cast: false });
  }
  laneZ(k) { return this.z0 + (k + 0.5) * this.P; }
  H(x, z) {
    const k = clamp(Math.floor((z - this.z0) / this.P), 0, this.lanes - 1), dz = z - this.laneZ(k), s = this.X - x, done = k < this.lane || (k === this.lane && s > 0);
    let y, wet = 0;
    if (this.mode === 'till') {
      y = done ? 0.02 + 0.3 * smooth(0.46, 0.2, Math.abs(((dz + 1.5) % 1) - 0.5)) + (noise(x * 2.3, z * 2.3) - 0.5) * 0.12 : 0.02 + noise(x * 0.8, z) * 0.05; wet = done ? 0.75 : -1;
    } else { y = done ? 0.02 + noise(x * 1.7, z * 1.9) * 0.14 : 0.24 * smooth(0.72, 0.3, Math.abs(dz)) + noise(x * 3, z * 3) * 0.03; wet = done ? 0.55 : 0; }
    const L = this.mode === 'till' ? 3.4 : 8.5;
    if (this.mode === 'till' && k === this.lane && s > 0 && s < L + 3) { const u = Math.abs(((dz + 1.5) % 1) - 0.5), d = smooth(0, 0.7, s) * (1 - smooth(L, L + 3, s)); y = lerp(y, -1.02, d * smooth(0.42, 0.12, u)) + d * smooth(0.3, 0.5, u) * 0.2; wet = Math.max(wet, d); }
    else if (k === this.lane && s > 0 && s < L + 3) { const d = smooth(0, 0.7, s) * (1 - smooth(L, L + 3, s)), c = smooth(0.52, 0.27, Math.abs(dz)); y = lerp(y, -1.08, d * c) + d * smooth(0.3, 0.6, Math.abs(dz)) * smooth(1.05, 0.7, Math.abs(dz)) * 0.26; wet = Math.max(wet, d); }
    this.wet = wet; return y;
  }
  refresh(j0, j1) {
    const { nx, nz, dx, dz, h, pos, nor, col } = this, C = new THREE.Color();
    for (let j = j0; j <= j1; j++) for (let i = 0; i < nx; i++) {
      const a = j * nx + i, x = this.x0 + i * dx, z = this.z0 + j * dz; h[a] = this.H(x, z);
      pos[a * 3] = x; pos[a * 3 + 1] = h[a]; pos[a * 3 + 2] = z;
      if (this.wet < 0) C.copy(SOIL_HARD); else C.copy(SOIL_DRY).lerp(SOIL_WET, this.wet); col[a * 3] = C.r; col[a * 3 + 1] = C.g; col[a * 3 + 2] = C.b;
    }
    for (let j = j0; j <= j1; j++) for (let i = 0; i < nx; i++) {
      const a = j * nx + i, l = h[i ? a - 1 : a], r = h[i < nx - 1 ? a + 1 : a], u = h[j ? a - nx : a], d = h[j < nz - 1 ? a + nx : a];
      const X = (l - r) / (2 * dx), Z = (u - d) / (2 * dz), q = 1 / Math.hypot(X, 1, Z); nor[a * 3] = X * q; nor[a * 3 + 1] = q; nor[a * 3 + 2] = Z * q;
    }
    for (const k of ['position', 'normal', 'color']) this.geo.attributes[k].needsUpdate = true;
  }
  refreshLane() { const j = Math.round((this.laneZ(this.lane) - this.z0) / this.dz), w = Math.ceil(this.P / this.dz); this.refresh(Math.max(0, j - w), Math.min(this.nz - 1, j + w)); }
}

/* ---------- 塵土粒子 ---------- */
class Dust {
  constructor(scene, n, color, size = 0.16) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-50); this.v = new Float32Array(n * 3); this.life = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', this.a = new THREE.BufferAttribute(this.p, 3));
    this.m = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.85, sizeAttenuation: true, map: dot, alphaTest: 0.05, depthWrite: false })); this.m.frustumCulled = false; scene.add(this.m);
  }
  emit(x, y, z, vx, vy, vz, spread = 1) { const i = this.i = (this.i + 1) % this.n, r = Math.random; this.p.set([x + (r() - 0.5) * 0.4, y, z + (r() - 0.5) * 0.4], i * 3); this.v.set([vx + (r() - 0.5) * spread, vy + r() * spread, vz + (r() - 0.5) * spread], i * 3); this.life[i] = 1.4; }
  update(dt) { for (let i = 0; i < this.n; i++) if (this.life[i] > 0) { this.life[i] -= dt; const k = i * 3; this.v[k + 1] -= 6 * dt; for (let q = 0; q < 3; q++) this.p[k + q] += this.v[k + q] * dt; if (this.life[i] <= 0 || this.p[k + 1] < -1.1) { this.life[i] = 0; this.p[k + 1] = -50; } } this.a.needsUpdate = true; }
}
export const dot = canvasTex(32, 32, (g) => { const k = g.createRadialGradient(16, 16, 0, 16, 16, 16); k.addColorStop(0, '#fff'); k.addColorStop(0.6, 'rgba(255,255,255,.7)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 32, 32); });

function wheel(r, w, hub = '#e9c23a', lugs = 18) {
  const b = new Batch(); b.cyl(r * 0.93, r * 0.93, w, '#201d1c', undefined, [Math.PI / 2, 0, 0], 'rubber', 28);
  for (let i = 0; i < lugs; i++) { const a = i / lugs * 6.283; for (const s of [-1, 1]) b.box(r * 0.1, r * 0.13, w * 0.55, '#2a2624', [Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, s * w * 0.24], [0, s * 0.45, a - Math.PI / 2], 'rubber'); }
  b.cyl(r * 0.56, r * 0.56, w * 1.02, hub, undefined, [Math.PI / 2, 0, 0], 'paint', 20).cyl(r * 0.2, r * 0.2, w * 1.12, '#77706a', undefined, [Math.PI / 2, 0, 0], 'metal');
  for (let i = 0; i < 6; i++) b.cyl(0.02, 0.02, w * 1.12, '#555', [Math.cos(i * 1.047) * r * 0.34, Math.sin(i * 1.047) * r * 0.34, 0], [Math.PI / 2, 0, 0], 'metal', 6);
  return b.build();
}
// 鏈條挖掘臂：齒沿長橢圓軌道移動；原點在上端，往 -y 延伸
function digBoom(len = 1.7) {
  const g = new THREE.Group(), b = new Batch(); b.box(0.14, len, 0.12, '#8a8f93', [0, -len / 2, 0], undefined, 'metal').cyl(0.17, 0.17, 0.2, '#555', [0, 0, 0], [Math.PI / 2, 0, 0], 'metal').cyl(0.14, 0.14, 0.2, '#555', [0, -len, 0], [Math.PI / 2, 0, 0], 'metal'); b.build(g);
  const n = 26, im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.05, 0.4), new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 0.8, roughness: 0.4 }), n); im.castShadow = true; im.frustumCulled = false; g.add(im);
  const m = new THREE.Matrix4(); let ph = 0;
  g.userData.spin = (d) => { ph += d; const P = 2 * len + 0.34 * Math.PI; for (let i = 0; i < n; i++) { const s = (((i / n) * P + ph) % P + P) % P; let x, y; if (s < len) { x = 0.17; y = -s; } else if (s < len + 0.17 * Math.PI) { const a = (s - len) / 0.17; x = 0.17 * Math.cos(a); y = -len - 0.17 * Math.sin(a); } else if (s < 2 * len + 0.17 * Math.PI) { x = -0.17; y = -len + (s - len - 0.17 * Math.PI); } else { const a = (s - 2 * len - 0.17 * Math.PI) / 0.17; x = -0.17 * Math.cos(a); y = 0.17 * Math.sin(a); } im.setMatrixAt(i, m.makeTranslation(x, y, 0)); } im.instanceMatrix.needsUpdate = true; };
  g.userData.spin(0); return g;
}

/* ---------- 曳引機 ---------- */
function makeTractor() {
  const g = new THREE.Group(), b = new Batch(), R = '#c8371f', D = '#2b2a2a';
  b.box(3.4, 0.42, 0.62, D, [0.45, 0.82, 0]).box(1.75, 0.72, 0.86, R, [1.35, 1.36, 0], undefined, 'paint').box(0.12, 0.6, 0.78, '#181818', [2.25, 1.32, 0]).box(1.6, 0.1, 0.9, R, [1.35, 1.75, 0], [0, 0, -0.04], 'paint');
  for (const s of [-1, 1]) {
    b.box(1.1, 0.03, 0.02, '#f3d34a', [1.4, 1.5, 0.44 * s], undefined, 'paint').cyl(0.09, 0.09, 0.05, '#fff6cf', [2.3, 1.5, 0.27 * s], [0, 0, Math.PI / 2], 'glow');
    b.add(new THREE.CylinderGeometry(1.08, 1.08, 0.5, 20, 1, true, -0.4, 2.2), R, [-0.9, 0.98, 0.93 * s], [Math.PI / 2, 0, 0], 'paint');
    for (const x of [0.5, -1.25]) b.box(0.07, 1.45, 0.07, D, [x, 2.05, 0.62 * s], [0, 0, x > 0 ? 0.1 : 0]);
    b.box(1.6, 1.25, 0.02, '#fff', [-0.4, 2.1, 0.63 * s], undefined, 'glass'); b.box(0.3, 0.06, 0.4, '#444', [0.35, 0.62, 0.78 * s]);
  }
  b.box(2.05, 0.12, 1.5, R, [-0.38, 2.82, 0], undefined, 'paint').box(0.02, 1.3, 1.2, '#fff', [0.5, 2.1, 0], [0, 0, 0.1], 'glass');
  b.cyl(0.05, 0.05, 1.1, '#8c8c8c', [1.75, 2.25, 0.34], undefined, 'metal').cyl(0.08, 0.08, 0.5, '#555', [1.75, 2.05, 0.34], undefined, 'metal');
  b.box(0.5, 0.14, 0.5, '#333', [-0.75, 1.35, 0]).box(0.12, 0.6, 0.5, '#333', [-1.02, 1.65, 0]).add(new THREE.TorusGeometry(0.2, 0.02, 6, 18), '#222', [0.12, 1.75, 0], [0, Math.PI / 2 - 0.0, 0.0]);
  b.box(1.3, 0.12, 0.12, '#555', [-2, 0.75, 0.35], [0, 0, -0.08]).box(1.3, 0.12, 0.12, '#555', [-2, 0.75, -0.35], [0, 0, -0.08]).box(0.5, 0.5, 1.5, '#e0a321', [-2.7, 0.95, 0], undefined, 'paint').box(0.9, 0.28, 0.06, '#d9a52b', [-3.1, 0.28, 0.62], undefined, 'paint').box(0.9, 0.28, 0.06, '#d9a52b', [-3.1, 0.28, -0.62], undefined, 'paint');
  b.build(g);
  const ws = [[-0.9, 0.98, 0.92, 0.98, 0.46], [-0.9, 0.98, -0.92, 0.98, 0.46], [1.65, 0.64, 0.74, 0.64, 0.32], [1.65, 0.64, -0.74, 0.64, 0.32]].map(([x, y, z, r, w]) => { const m = wheel(r, w); m.position.set(x, y, z); m.userData.r = r; g.add(m); return m; });
  // 三組深耕犁與後方作畦器，隨升降臂一起起落
  const boom = new THREE.Group(), arms = [-1, 0, 1].map((z) => { const a = digBoom(1.9); a.position.z = z; a.rotation.z = -0.12; boom.add(a); return a; }), rb = new Batch();
  rb.box(0.22, 0.22, 2.7, '#e0a321', [0, 0.05, 0], undefined, 'paint').box(1.5, 0.1, 0.1, '#e0a321', [-0.85, 0.02, 0.5], undefined, 'paint').box(1.5, 0.1, 0.1, '#e0a321', [-0.85, 0.02, -0.5], undefined, 'paint').box(0.14, 0.14, 2.9, '#e0a321', [-1.55, 0, 0], undefined, 'paint');
  for (const z of [-1, 0, 1]) for (const q of [-1, 1]) rb.box(0.75, 0.5, 0.04, '#b9bec2', [-1.75, -0.6, z + 0.36 * q], [0.45 * q, 0.28 * q, 0], 'metal').box(0.06, 0.65, 0.06, '#c8371f', [-1.55, -0.28, z + 0.36 * q], undefined, 'paint'); rb.build(boom);
  boom.userData.spin = (d) => arms.forEach((a) => a.userData.spin(d)); boom.position.set(-2.95, 0.95, 0); g.add(boom);
  const p = makePerson({ shirt: '#4a6d8c', hat: 'cap', hatColor: '#c8371f', scale: 0.95 }); p.position.set(-0.72, 0.52, 0); p.rotation.y = Math.PI / 2; p.userData.anim = 'sit'; g.add(p); seat(p);
  return { g, ws, boom };
}
function seat(p) { const b = p.userData.b; b.thL.rotation.x = b.thR.rotation.x = -1.45; b.shL.rotation.x = b.shR.rotation.x = 1.4; b.uaL.rotation.x = b.uaR.rotation.x = -0.75; b.faL.rotation.x = b.faR.rotation.x = -0.6; }

/* ---------- 採收機：機身在畦的北側，挖掘與夾持機構在南側 ---------- */
function makeHarvester() {
  const g = new THREE.Group(), b = new Batch(), O = '#e2731c', D = '#2c2d2f';
  for (const z of [-0.95, -2.25]) { b.box(3, 0.5, 0.42, '#232120', [-0.4, 0.33, z], undefined, 'rubber'); for (const x of [1.1, -1.9]) b.cyl(0.25, 0.25, 0.42, '#232120', [x, 0.33, z], [Math.PI / 2, 0, 0], 'rubber', 18); for (let i = 0; i < 4; i++) b.cyl(0.14, 0.14, 0.45, '#777', [-1.5 + i * 0.75, 0.26, z], [Math.PI / 2, 0, 0], 'metal'); }
  b.box(3.6, 0.2, 1.75, D, [-0.45, 0.72, -1.6]).box(1.5, 0.8, 1.1, O, [-1.35, 1.2, -1.85], undefined, 'paint').box(1.3, 0.06, 0.9, '#a54d0c', [-1.35, 1.63, -1.85], undefined, 'paint');
  for (let i = 0; i < 5; i++) b.box(0.7, 0.03, 0.02, D, [-1.35, 1.0 + i * 0.1, -2.41]);
  b.box(0.35, 0.9, 0.7, O, [0.95, 1.25, -1.6], undefined, 'paint').box(0.3, 0.05, 0.6, '#222', [0.85, 1.74, -1.6]).box(0.45, 0.12, 0.5, '#222', [-0.15, 1.15, -1.6]);
  for (const x of [1.05, -0.6]) for (const z of [-2.3, -0.95]) b.cyl(0.03, 0.03, 1.95, '#ddd', [x, 1.75, z], undefined, 'metal', 8);
  b.box(2, 0.07, 1.65, '#f2f0ea', [0.2, 2.75, -1.62], undefined, 'paint').cyl(0.045, 0.045, 0.7, '#777', [-1.8, 1.95, -2.1], undefined, 'metal');
  // 夾持皮帶骨架
  const ang = Math.atan(0.62), bl = 4.4;
  for (const s of [-1, 1]) { b.box(bl, 0.05, 0.06, O, [-1.15, 1.72, 0.27 * s], [0, 0, -ang], 'paint'); for (const x of [0.75, -1.1, -2.9]) b.box(0.05, 0.4, 0.05, D, [x, 0.55 - (x - 0.75) * 0.62 - 0.05, 0.27 * s]); }
  b.box(0.09, 0.09, 1.3, D, [-1.3, 1.45, -0.55]).box(0.09, 0.09, 1.3, D, [0.7, 0.75, -0.55]).box(0.12, 1.3, 0.12, D, [1.7, 1.0, -0.62]).box(0.5, 0.35, 0.6, O, [1.7, 1.25, -0.25], undefined, 'paint');
  // 收集箱
  b.box(1.7, 0.06, 1.3, '#4d5b47', [-3.85, 0.85, -0.1]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(1.7, 0.16, 0.05, '#5d7354', [-3.85, 1.0 + i * 0.22, -0.1 + 0.65 * s]);
  for (const x of [-4.7, -3.0]) for (let i = 0; i < (x < -4 ? 3 : 2); i++) b.box(0.05, 0.16, 1.3, '#5d7354', [x, 1.0 + i * 0.22, -0.1]); b.box(1.6, 0.12, 0.12, D, [-2.9, 0.72, -0.9]);
  const wr = rng(6); for (let i = 0; i < 26; i++) b.cyl(0.024, 0.014, 1.15, ['#5a3a26', '#6b4630', '#7a5238'][i % 3], [-3.85 + (wr() - 0.5) * 0.35, 0.93 + i * 0.013, -0.1 + (wr() - 0.5) * 1.05], [0, (wr() - 0.5) * 0.25, Math.PI / 2], 'matte', 6);
  b.build(g);
  const btex = canvasTex(64, 16, (c) => { c.fillStyle = '#26282a'; c.fillRect(0, 0, 64, 16); c.fillStyle = '#7d8286'; c.fillRect(0, 0, 14, 16); }, { repeat: [16, 1] });
  const bm = new THREE.MeshStandardMaterial({ map: btex, roughness: 0.8 });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(bl, 0.2, 0.05), bm); m.position.set(-1.15, 1.72, 0.17 * s); m.rotation.z = -ang; m.castShadow = true; g.add(m); }
  const boom = digBoom(1.75); boom.position.set(1.75, 0.75, 0); boom.rotation.z = 0.1; g.add(boom);
  const p = makePerson({ shirt: '#d8d2c0', sleeveLong: true, hat: 'cone', scarf: '#3b7c5a', pants: '#4b5563', scale: 0.95 }); p.position.set(-0.12, 0.33, -1.6); p.rotation.y = Math.PI / 2; g.add(p); seat(p);
  return { g, boom, btex };
}

export function createMachines(scene, clickable) {
  const on = { tractor: true, harvester: true, sprinkler: true, seeder: true, conveyor: true, sugarroom: true, coldroom: false };
  const updaters = [], api = { on, dust: null };
  const dust = new Dust(scene, LOW ? 90 : 220, '#8a4a2e', 0.15);

  /* 工作循環：往東作業 → 迴轉 → 空車返回 → 對準下一畦 */
  function worker(field, m, { speed, tool, zOff = 0, onNewLane }) {
    const st = { phase: 'work', x: field.x0 + (field.x1 - field.x0) * 0.42, t: 0, tick: 0 };
    field.X = st.x + tool; field.refresh(0, field.nz - 1);
    const boomY = m.boom.position.y;
    return (dt, active) => {
      if (!active) return 0;
      let v = 0; const z = field.laneZ(field.lane), end = field.x1 - 3, start = field.x0 - Math.max(0, tool) + 0.2;
      if (st.phase === 'work') { v = speed; st.x += v * dt; m.g.position.set(st.x, 0, z + zOff); m.g.rotation.y = 0; if (st.x + tool > field.x1 - 0.3 || st.x > end + 4) { st.phase = 'turn'; st.t = 0; } }
      else if (st.phase === 'turn') { st.t += dt / 3.5; const a = Math.min(1, st.t) * Math.PI; m.g.rotation.y = a; m.g.position.set(st.x + Math.sin(a) * 2.4, 0, z + zOff - (1 - Math.cos(a)) * 1.6); v = 1.2; if (st.t >= 1) st.phase = 'back'; }
      else if (st.phase === 'back') { v = speed * 5; st.x -= v * dt; m.g.position.x = st.x; if (st.x < start) { st.phase = 'turn2'; st.t = 0; field.lane = field.lane + 1; if (field.lane >= field.lanes - 1) field.lane = 1; field.X = field.x0 - 20; field.refresh(0, field.nz - 1); onNewLane?.(); st.z = m.g.position.z; } }
      else { st.t += dt / 3.5; const k = Math.min(1, st.t), a = Math.PI + k * Math.PI; m.g.rotation.y = a; m.g.position.set(st.x - Math.sin(k * Math.PI) * 2.4, 0, lerp(st.z, z + zOff, smooth(0, 1, k))); v = 1.2; if (st.t >= 1) st.phase = 'work'; }
      const working = st.phase === 'work'; m.boom.position.y += ((working ? boomY : boomY + 1.35) - m.boom.position.y) * Math.min(1, dt * 2.5);
      if (working) {
        field.X = st.x + tool; st.tick += dt; if (st.tick > 0.08) { st.tick = 0; field.refreshLane(); }
        m.boom.userData.spin(dt * 3.2); for (let i = 0; i < 2; i++) if (Math.random() < 0.8 && field.X > field.x0) dust.emit(field.X - 0.15, 0.15, z + (field.mode === 'till' ? (Math.random() * 3 | 0) - 1 : Math.random() < 0.5 ? -0.4 : 0.4), -0.6, 1.3, 0, 1.6);
      }
      return v;
    };
  }

  /* 曳引機 */
  const tf = new WorkField(scene, { x0: 78, x1: 138, z0: 14, z1: 50, mode: 'till', startLane: 5 }), tr = makeTractor(); scene.add(tr.g);
  const tstep = worker(tf, tr, { speed: 1.15, tool: -2.85 });
  updaters.push((dt) => { const v = tstep(dt, on.tractor); tr.ws.forEach((w) => { w.rotation.z -= v * dt / w.userData.r; }); }); clickable(tr.g, 'object', 'tractor', [6.4, 3, 2.6], [-0.4, 1.5, 0]);
  api.tractor = tr.g;

  /* 採收機 */
  const hf = new WorkField(scene, { x0: 10, x1: 70, z0: 14, z1: 50, mode: 'harvest', startLane: 11 }), hv = makeHarvester(); scene.add(hv.g);
  const TOOL = 1.75, gap = LOW ? 1.6 : 1, per = Math.floor((hf.x1 - hf.x0 - 1) / gap), top = weld(burdockTop(9, 0)), pm = plantMaterial({}, { value: 0.95 }, 0.05, { value: 0.3 });
  const crop = new THREE.InstancedMesh(top, pm, per * hf.lanes); crop.customDepthMaterial = pm.userData.depth; crop.castShadow = !LOW; crop.receiveShadow = true; crop.boundingSphere = new THREE.Sphere(new THREE.Vector3(40, 0, 32), 37); scene.add(crop);
  api.crop = crop; const px = (i) => hf.x0 + 0.6 + i * gap, zero = new THREE.Matrix4().makeScale(0, 0, 0), jitter = rng(3), J = Array.from({ length: per * hf.lanes }, () => [jitter() * 6.28, 0.85 + jitter() * 0.35, (jitter() - 0.5) * 0.12]);
  const plantLane = (k, X) => { for (let i = 0; i < per; i++) { const q = k * per + i, [a, s, o] = J[q]; crop.setMatrixAt(q, k < hf.lane || (k === hf.lane && px(i) < X) ? zero : mat4(px(i), 0.22, hf.laneZ(k) + o, a, s)); } crop.instanceMatrix.needsUpdate = true; };
  const plantAll = () => { for (let k = 0; k < hf.lanes; k++) plantLane(k, hf.X); };
  const whole = weld(mergeGeometries([tint(burdockRoot({ seed: 4, hairs: 6, r: 0.026 }), null), tint(top, null)]));
  const PN = 12, pulled = new THREE.InstancedMesh(whole, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), PN); pulled.castShadow = true; pulled.frustumCulled = false; scene.add(pulled);
  const hstep = worker(hf, hv, { speed: 0.95, tool: TOOL, onNewLane: plantAll }); plantAll();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1); let lastIdx = -1;
  updaters.push((dt) => {
    const v = hstep(dt, on.harvester); if (v) hv.btex.offset.x -= v * dt * 3.6;
    const X = hf.X, idx = Math.floor((X - hf.x0 - 0.6) / gap); if (idx !== lastIdx) { lastIdx = idx; plantLane(hf.lane, X); }
    const z = hf.laneZ(hf.lane);
    for (let k = 0; k < PN; k++) {
      const i = idx - k, s = X - px(i); let m = zero;
      if (i >= 0 && i < per && s < 5.6) { const lift = Math.max(0, s - 0.75) * 0.62, tip = smooth(4.2, 5.4, s), w = J[(hf.lane * per + i)]; m = M.compose(V.set(px(i) - tip * 0.5, 0.2 + Math.min(lift, 2.2) - tip * 0.75, z + 0.02), Q.setFromEuler(E.set(0, 0, -0.25 * smooth(0.7, 2, s) - tip * 1.25)), ONE.setScalar(Math.min(1, w[1]))); }
      pulled.setMatrixAt(k, m);
    }
    pulled.instanceMatrix.needsUpdate = true;
  });
  clickable(hv.g, 'object', 'harvester', [7.5, 3, 3.4], [-1.2, 1.5, -0.9]); api.harvester = hv.g;
  api.harvestShot = () => { const p = hv.g.position; return [[p.x - 4.6, 4, p.z + 6], [p.x - 0.4, 0.5, p.z]]; };

  /* 噴灌：GPU 粒子拋物線 */
  const heads = []; for (const [x0, x1, zs] of [[156, 192, [-62, -48, -34]], [60, 92, [-60, -40]]]) for (const z of zs) for (let x = x0; x <= x1; x += 12) heads.push([x, z]);
  const pn = LOW ? 70 : 170, N = heads.length * pn, hp = new Float32Array(N * 3), da = new Float32Array(N * 3), rr = rng(9);
  heads.forEach(([x, z], h) => { for (let i = 0; i < pn; i++) { const k = (h * pn + i) * 3; hp.set([x, 1.35, z], k); da.set([rr(), h * 1.3 + (i % 2) * Math.PI, rr()], k); } });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); sg.setAttribute('d', new THREE.BufferAttribute(da, 3));
  const smat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, a: { value: 1 }, px: { value: innerHeight * Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute vec3 d;uniform float t,px;varying float f;void main(){float u=fract(t*.62+d.x);float life=u*1.35;float an=d.y+t*.7-life*.12;float sp=3.6+d.z*1.6;vec3 p=position+vec3(cos(an)*sp*life+.4*life,3.6*life-4.*life*life*.88,sin(an)*sp*life);p+=(vec3(fract(d.z*17.),fract(d.z*31.),fract(d.z*47.))-.5)*life*.8;p.y=max(p.y,.1);f=(1.-u)*smoothstep(0.,.06,u);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(px*(.04+u*.06)/-m.z,1.,26.);}`,
    fragmentShader: `uniform float a;varying float f;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.88,.95,1.,smoothstep(.5,.1,r)*f*a*.62);}` });
  const spray = new THREE.Points(sg, smat); spray.frustumCulled = false; spray.renderOrder = 4; scene.add(spray);
  const pb = new Batch(); heads.forEach(([x, z]) => { pb.cyl(0.03, 0.03, 1.3, '#c5c9cc', [x, 0.65, z], undefined, 'metal', 6).cyl(0.06, 0.05, 0.12, '#2a7a9a', [x, 1.33, z], undefined, 'paint', 8); });
  for (const [x0, x1, zs] of [[156, 192, [-62, -48, -34]], [60, 92, [-60, -40]]]) for (const z of zs) pb.cyl(0.035, 0.035, x1 - x0 + 8, '#3c4347', [(x0 + x1) / 2, 0.06, z], [0, 0, Math.PI / 2], 'paint', 6);
  pb.build(scene, { receive: false }); heads.forEach(([x, z], i) => { if (i % 2 === 0) { const o = new THREE.Object3D(); o.position.set(x, 0, z); scene.add(o); clickable(o, 'object', 'sprinkler', [2, 2.6, 2], [0, 1.2, 0]); } });
  updaters.push((dt) => { smat.uniforms.a.value += ((on.sprinkler ? 1 : 0) - smat.uniforms.a.value) * Math.min(1, dt * 2); spray.visible = smat.uniforms.a.value > 0.02; if (on.sprinkler) smat.uniforms.t.value += dt; });
  api.heads = heads;

  /* 種子帶播種機：沿示範畦前進，後方留下剛覆好的土痕 */
  const MZ = 47.6, sd = new THREE.Group(), sb = new Batch();
  sb.box(1.15, 0.06, 0.06, '#2f6fae', [-0.1, 0.42, 0.17], undefined, 'paint').box(1.15, 0.06, 0.06, '#2f6fae', [-0.1, 0.42, -0.17], undefined, 'paint').box(0.06, 0.06, 0.4, '#2f6fae', [0.45, 0.42, 0], undefined, 'paint').box(0.06, 0.06, 0.4, '#2f6fae', [-0.65, 0.42, 0], undefined, 'paint');
  for (const q of [-1, 1]) sb.tube([[-0.6, 0.42, 0.17 * q], [-0.95, 0.78, 0.2 * q], [-1.3, 1.02, 0.22 * q]], 0.018, '#3a3f44', 'metal', 10, 6).cyl(0.026, 0.026, 0.14, '#1c1c1c', [-1.34, 1.03, 0.22 * q], [0, 0, 1.45], 'rubber', 8).box(0.05, 0.45, 0.04, '#2f6fae', [-0.05, 0.62, 0.1 * q], undefined, 'paint');
  sb.add(new THREE.ConeGeometry(0.06, 0.2, 4), '#c9ccd0', [0.12, 0.16, 0], [Math.PI, 0.78, 0], 'metal').box(0.03, 0.24, 0.03, '#888', [0.12, 0.32, 0], undefined, 'metal').tube([[-0.05, 0.6, 0], [0.05, 0.4, 0], [0.02, 0.12, 0]], 0.012, '#f6f4ea', 'matte', 8, 4);
  for (const q of [-1, 1]) sb.tube([[-0.2, 0.4, 0.12 * q], [-0.33, 0.06, 0.09 * q], [-0.45, 0.4, 0.12 * q]], 0.012, '#9aa0a4', 'metal', 10, 5); sb.build(sd);
  const reel = new THREE.Group(), rlb = new Batch(); rlb.cyl(0.24, 0.24, 0.08, '#f6f4ea', undefined, [Math.PI / 2, 0, 0], 'matte', 26); for (const q of [-1, 1]) rlb.cyl(0.29, 0.29, 0.015, '#d8a51e', [0, 0, 0.05 * q], [Math.PI / 2, 0, 0], 'paint', 26); for (let i = 0; i < 3; i++) rlb.box(0.5, 0.03, 0.125, '#7a5a12', undefined, [0, 0, i * 1.047], 'paint'); rlb.build(reel); reel.position.set(-0.05, 0.86, 0); sd.add(reel);
  const fw = wheel(0.2, 0.1, '#2f6fae', 12), bw = wheel(0.15, 0.16, '#777', 10); fw.position.set(0.45, 0.2, 0); bw.position.set(-0.65, 0.16, 0); sd.add(fw, bw); scene.add(sd);
  const mom = makePerson({ shirt: '#b0562e', sleeveLong: true, hat: 'cone', scarf: '#f0d9a0', pants: '#46515c', bootsHigh: true, boots: '#1f3d2e', anim: 'push', bun: true, skin: '#cf9870' }); mom.position.set(-1.62, 0.01, 0); mom.rotation.y = Math.PI / 2; sd.add(mom);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, 0.2).translate(0.5, 0, 0), new THREE.MeshStandardMaterial({ color: '#5a2c1c', roughness: 1 })); strip.position.set(96, 0.375, MZ); strip.receiveShadow = true; scene.add(strip);
  let sx = 108, sph = 0; sd.position.set(sx, 0.37, MZ);
  updaters.push((dt, t) => {
    animatePerson(mom, t, dt); if (!on.seeder || mom.userData.act) return; let v = 0.55;
    if (sph === 0) { sx += v * dt; strip.scale.x = Math.max(0.01, sx - 0.4 - 96); if (sx > 133) sph = 1; sd.rotation.y = 0; } else { v = 1.7; sx -= v * dt; sd.rotation.y = Math.PI; if (sx < 97.5) { sph = 0; strip.scale.x = 0.01; } }
    sd.position.x = sx; fw.rotation.z -= v * dt / 0.2; bw.rotation.z -= v * dt / 0.15; if (!sph) reel.rotation.z -= v * dt / 0.24;
  }); clickable(sd, 'object', 'seeder', [1.5, 1.2, 0.8], [-0.1, 0.6, 0]); api.mother = mom;
  // 跟拍鏡頭：[相機, 注視點]
  api.shots = { harvester: api.harvestShot, seeder: () => [[sd.position.x + 2.6, 2.5, MZ + 4.8], [sd.position.x - 0.7, 1, MZ]] };

  updaters.push((dt) => dust.update(dt));
  api.update = (dt, t) => updaters.forEach((f) => f(dt, t));
  api.add = (f) => updaters.push(f);
  return api;
}

/* ---------- 加工場清洗分級線（座標為世界座標，沿 x 由西向東） ---------- */
export function createLine(scene, on, clickable) {
  const Y = 1.0, Z = -43.5, X0 = -63, X1 = -46, b = new Batch(), S = '#cfd5d8';
  const btex = canvasTex(64, 64, (g) => { g.fillStyle = '#2f6b5a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#24564a'; g.fillRect(0, 0, 5, 64); }, { repeat: [34, 1] });
  const belt = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 0.06, 1.1), new THREE.MeshStandardMaterial({ map: btex, roughness: 0.7 })); belt.position.set((X0 + X1) / 2, Y - 0.05, Z); belt.receiveShadow = true; scene.add(belt);
  for (const s of [-1, 1]) { b.box(X1 - X0, 0.18, 0.06, S, [(X0 + X1) / 2, Y - 0.05, Z + 0.6 * s], undefined, 'metal'); for (let x = X0 + 0.5; x <= X1; x += 2.2) b.box(0.07, Y - 0.1, 0.07, S, [x, (Y - 0.1) / 2, Z + 0.55 * s], undefined, 'metal'); }
  // 進料斗、清洗隧道
  b.box(1.6, 0.08, 1.4, S, [X0 - 0.5, 1.35, Z], [0, 0, -0.35], 'metal').box(3.6, 0.1, 1.5, S, [-57, 2.05, Z], undefined, 'metal'); for (const x of [-58.75, -55.25]) for (const s of [-1, 1]) b.box(0.08, 1.1, 0.08, S, [x, 1.5, Z + 0.7 * s], undefined, 'metal');
  b.box(3.5, 0.95, 0.02, '#fff', [-57, 1.5, Z + 0.72], undefined, 'glass').box(0.7, 1.3, 0.6, '#2d6f8f', [-57, 0.65, Z - 1.3], undefined, 'paint').cyl(0.05, 0.05, 1.4, '#2d6f8f', [-57, 1.7, Z - 1.1], undefined, 'paint'); for (let i = 0; i < 5; i++) b.cyl(0.03, 0.05, 0.12, '#667', [-58.4 + i * 0.7, 1.95, Z], undefined, 'metal', 8);
  // 分級滑道與三個籃子
  const bins = [[-44.5, Z + 2.55, '#a8462a'], [-44.5, Z + 0.85, '#2f7a4b'], [-44.5, Z - 0.85, '#2d6f8f'], [-44.5, Z - 2.55, '#c98a1a']];
  ['2L', 'L', 'M', 'S'].forEach((t, i) => { const q = sign(t, { w: 0.7, h: 0.5, bg: bins[i][2], px: 200 }); q.position.set(-45.35, 1.25, bins[i][1] + 0.1); q.rotation.y = -0.75; scene.add(q); b.box(0.04, 1.1, 0.04, '#555', [-45.36, 0.6, bins[i][1] + 0.06]); });
  bins.forEach(([x, z, c]) => { b.box(1.6, 0.05, 1.1, '#444', [x, 0.12, z]); for (const s of [-1, 1]) { b.box(1.6, 0.55, 0.05, c, [x, 0.4, z + 0.55 * s], undefined, 'paint'); b.box(0.05, 0.55, 1.1, c, [x + 0.8 * s, 0.4, z], undefined, 'paint'); } for (let i = 0; i < 12; i++) b.cyl(0.026, 0.016, 1.15, '#a9805a', [x, 0.2 + i * 0.022, z - 0.42 + (i * 0.37 % 0.84)], [0, (i % 3 - 1) * 0.06, Math.PI / 2], 'matte', 6); });
  b.build(scene);
  const n = 20, clean = new THREE.Color('#ffffff'), mud = new THREE.Color('#6b3b26'), C = new THREE.Color();
  const im = new THREE.InstancedMesh(burdockRoot({ seed: 6, hairs: 0, color: '#c79a6c', r: 0.03 }).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }), n); im.castShadow = true; im.frustumCulled = false;
  for (let i = 0; i < n; i++) im.setColorAt(i, clean); scene.add(im);
  const wn = LOW ? 60 : 160, wp = new Float32Array(wn * 3), wa = new THREE.BufferAttribute(wp, 3), wg = new THREE.BufferGeometry(); wg.setAttribute('position', wa);
  const water = new THREE.Points(wg, new THREE.PointsMaterial({ color: '#dff1fb', size: 0.05, transparent: true, opacity: 0.75, map: dot, depthWrite: false })); water.frustumCulled = false; scene.add(water);
  const lens = Array.from({ length: n }, (_, i) => [1.12, 0.92, 0.74, 0.55][(i * 7) % 4]); let s = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  clickable(belt, 'object', 'conveyor', [18, 2.4, 2], [0, 0.2, 0]);
  return (dt, t) => {
    water.visible = on.conveyor; if (!on.conveyor) return;
    s += dt * 0.55; btex.offset.x = -s * 2; const L = X1 - X0 + 2.6;
    for (let i = 0; i < n; i++) {
      const d = (s + i * L / n) % L, x = X0 + d, g = lens[i], k = (i * 7) % 4, f = smooth(X1 - 2.5, X1 + 0.4, x), drop = smooth(X1, X1 + 2.2, x);
      m.compose(new THREE.Vector3(x - 0.4 * g, Y + 0.02 - drop * 0.55, lerp(Z + ((i * 5) % 7 - 3) * 0.1, bins[k][1], f)), q.setFromEuler(e.set(d * 0.6, 0, -drop * 0.3)), new THREE.Vector3(g, 0.55 + g * 0.6, 0.55 + g * 0.6)); im.setMatrixAt(i, m);
      im.setColorAt(i, C.copy(mud).lerp(clean, smooth(-58.6, -55.4, x)));
    }
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    for (let i = 0; i < wn; i++) { const u = (t * 1.9 + i * 0.618) % 1, a = i * 2.4; wp[i * 3] = -58.4 + (i % 5) * 0.7 + Math.cos(a) * u * 0.3; wp[i * 3 + 1] = 1.9 - u * u * 0.9; wp[i * 3 + 2] = Z + Math.sin(a) * u * 0.5; } wa.needsUpdate = true;
  };
}
