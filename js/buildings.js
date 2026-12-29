// 建築：慈天宮、初級加工場（冷藏庫＋醣化室）、社區廚房、直售攤位、村舍
import { THREE, Batch, MAT, LOW, rng, sign, canvasTex, FONT, clamp, lerp } from './kit.js';
import { frangipani } from './flora.js';
import { dot } from './machines.js';

// 燕尾脊廟頂：中央下凹、兩端起翹。w 沿 x、d 沿 z
function swallowRoof(b, { w, d, y, h, c = '#c8641e', lift = 0.9, ridge = '#7f3a1c' }) {
  const n = 22, m = 6, pos = [], uv = [], idx = [];
  const curve = (u) => lift * Math.pow(Math.abs(u), 3.2);
  for (const s of [-1, 1]) {
    const o = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n * 2 - 1, v = j / m; pos.push(u * w / 2, y + h * Math.pow(1 - v, 1.35) + curve(u) * (1 - v * 0.55), s * v * d / 2); uv.push(i / n * w * 0.9, v * d * 0.5 * 0.9); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, q = a + m + 1; if (s > 0) idx.push(a, a + 1, q, a + 1, q + 1, q); else idx.push(a, q, a + 1, a + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  b.add(g, c, undefined, undefined, 'tile');
  const g2 = g.clone(); g2.setIndex([...idx].reverse()); g2.computeVertexNormals(); b.add(g2, '#7a2f1c', [0, -0.12, 0]);
  const P = []; for (let i = 0; i <= 16; i++) { const u = i / 16 * 2 - 1; P.push([u * w / 2 * 1.05, y + h + 0.16 + curve(u) * 1.15, 0]); }
  b.tube(P, 0.2, ridge, 'matte', 30, 8).tube(P.map(([x, yy, z]) => [x, yy + 0.24, z]), 0.09, '#2f7f78', 'paint', 30, 6);
  // 剪黏意象：脊上彩色花草與中央寶珠、兩側龍身
  const cs = ['#d8412f', '#f0b429', '#2f8f6b', '#3b78b5', '#e98aa0']; for (let i = 1; i < 26; i++) { const u = i / 26 * 1.8 - 0.9; if (Math.abs(u) < 0.08) continue; b.add(new THREE.IcosahedronGeometry(0.11 + (i % 3) * 0.03, 0), cs[i % 5], [u * w / 2, y + h + 0.52 + curve(u) * 1.15, (i % 2 - 0.5) * 0.1], [i, i, 0], 'paint'); }
  b.add(new THREE.SphereGeometry(0.24, 14, 10), '#e8b02c', [0, y + h + 0.85, 0], undefined, 'paint').cyl(0.1, 0.2, 0.4, '#d8412f', [0, y + h + 0.5, 0], undefined, 'paint');
  for (const s of [-1, 1]) { const D = []; for (let i = 0; i <= 14; i++) { const t = i / 14, u = 0.12 + t * 0.42; D.push([s * u * w / 2, y + h + 0.75 + Math.sin(t * 9) * 0.2 + (1 - t) * 0.25, 0]); } b.tube(D, 0.1, '#2f9a6b', 'paint', 40, 7).add(new THREE.ConeGeometry(0.14, 0.36, 7), '#e8b02c', [s * 0.1 * w / 2, y + h + 1.02, 0], [0, 0, s * 1.2], 'paint'); }
}

function temple(scene, clickable) {
  const g = new THREE.Group(); g.position.set(-62, 0, 62); g.rotation.y = -Math.PI / 2; scene.add(g); // 正面朝西（本地 +z）
  const b = new Batch(), red = '#a83223', stone = '#b9b3a6';
  b.panel(44, 0.12, 30, '#c4b9a7', [0, 0.06, 12], undefined, 'brick').box(24, 0.7, 15, stone, [0, 0.35, 0]).box(8, 0.23, 1.2, '#cfc9bc', [0, 0.58, 7.9]).box(9, 0.46, 1.2, '#c5beb0', [0, 0.35, 8.4]).box(10, 0.23, 1.2, stone, [0, 0.23, 9]);
  b.box(20, 5.2, 9, '#c9a98a', [0, 3.3, -2]).box(20.06, 1.2, 9.06, '#8f8a80', [0, 1.3, -2]);
  for (const x of [-7, 0, 7]) { b.box(x ? 2.4 : 3.6, 3.5, 0.2, red, [x, 2.45, 2.56], undefined, 'paint'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) b.add(new THREE.SphereGeometry(0.05, 6, 5), '#e8b02c', [x + s * (0.25 + i * (x ? 0.24 : 0.38)), 1.3 + j * 0.55, 2.68], undefined, 'paint'); b.box(0.04, 3.5, 0.24, '#5a1710', [x, 2.45, 2.56]); }
  for (const x of [-3.6, 3.6]) { b.add(new THREE.TorusGeometry(0.62, 0.12, 8, 24), '#6d8f7d', [x, 3, 2.55]).box(1.24, 0.06, 0.06, '#6d8f7d', [x, 3, 2.55]).box(0.06, 1.24, 0.06, '#6d8f7d', [x, 3, 2.55]); }
  // 石柱與蟠龍
  for (const x of [-9.6, -4.9, 4.9, 9.6]) { b.cyl(0.34, 0.36, 5, '#a9a598', [x, 3.2, 6.2], undefined, 'matte', 16).cyl(0.52, 0.58, 0.4, '#8f8a7e', [x, 0.9, 6.2]); if (Math.abs(x) < 6) { const D = []; for (let i = 0; i <= 40; i++) { const t = i / 40; D.push([x + Math.cos(t * 16) * 0.44, 1.2 + t * 4.2, 6.2 + Math.sin(t * 16) * 0.44]); } b.tube(D, 0.13, '#8b897d', 'matte', 90, 6); } else b.box(0.5, 3.6, 0.06, red, [x, 3.2, 6.56], undefined, 'paint'); }
  b.box(21, 0.5, 0.45, red, [0, 5.75, 6.2], undefined, 'paint').box(21, 0.22, 0.5, '#2f7f78', [0, 6.1, 6.2], undefined, 'paint'); for (let i = 0; i < 21; i++) b.box(0.3, 0.3, 0.7, ['#e8b02c', '#2f7f78', '#d8412f'][i % 3], [-10 + i, 6.35, 6.2], undefined, 'paint');
  swallowRoof(b, { w: 25, d: 11, y: 6.1, h: 2.2, lift: 1.5 }); // 主殿
  b.at(0, 0, 4.4); swallowRoof(b, { w: 15, d: 7.4, y: 6.6, h: 1.7, lift: 1.1, c: '#d2701f' }); b.at();
  for (const s of [-1, 1]) { b.at(s * 15, 0, 1); b.box(4.6, 0.7, 4.6, stone, [0, 0.35, 0]).box(3.6, 3.4, 3.6, '#c9a98a', [0, 2.4, 0]).box(2, 2, 0.1, red, [0, 2.3, 1.83], undefined, 'paint'); for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) b.cyl(0.13, 0.13, 2.2, red, [x, 6, z], undefined, 'paint'); swallowRoof(b, { w: 6, d: 5, y: 4.1, h: 0.8, lift: 0.6 }); if (s < 0) b.cyl(0.75, 0.75, 1, '#a83223', [0, 6.1, 0], [Math.PI / 2, 0, 0], 'paint', 20); else b.cyl(0.4, 0.75, 1.1, '#8a7434', [0, 6.1, 0], undefined, 'metal', 20); swallowRoof(b, { w: 6, d: 5.4, y: 7.1, h: 1.3, lift: 0.7 }); b.at(); }
  // 香爐、石獅、燈籠
  b.cyl(0.8, 0.55, 0.7, '#8a7434', [0, 1.25, 11], undefined, 'metal', 24).add(new THREE.TorusGeometry(0.8, 0.07, 8, 28), '#a98e45', [0, 1.6, 11], [Math.PI / 2, 0, 0], 'metal'); for (let i = 0; i < 3; i++) b.cyl(0.08, 0.13, 0.85, '#8a7434', [Math.cos(i * 2.1) * 0.45, 0.5, 11 + Math.sin(i * 2.1) * 0.45], undefined, 'metal'); for (let i = 0; i < 9; i++) b.cyl(0.012, 0.012, 0.6, '#c43a2a', [Math.cos(i) * 0.35, 1.85, 11 + Math.sin(i * 1.7) * 0.35], undefined, 'matte', 4);
  for (const s of [-1, 1]) { b.box(1, 0.9, 1.5, stone, [s * 6, 0.55, 9.6]).add(new THREE.SphereGeometry(0.42, 12, 9), '#aaa597', [s * 6, 1.45, 9.5], undefined, 'matte', [0.9, 1.1, 1.2]).add(new THREE.SphereGeometry(0.4, 12, 9), '#aaa597', [s * 6, 2.05, 9.85]); for (let i = 0; i < 9; i++) b.add(new THREE.SphereGeometry(0.13, 7, 5), '#98937f', [s * 6 + Math.cos(i * 0.7) * 0.38, 2.05 + Math.sin(i * 0.7) * 0.38, 9.7]); for (const x of [-0.25, 0.25]) b.cyl(0.11, 0.13, 0.6, '#aaa597', [s * 6 + x, 1.25, 10.05]); }
  for (let i = -4; i <= 4; i++) if (i) b.add(new THREE.SphereGeometry(0.33, 14, 10), '#d8301f', [i * 2.2, 5.15, 6.6], undefined, 'paint', [1, 0.85, 1]).cyl(0.13, 0.13, 0.07, '#e8b02c', [i * 2.2, 5.43, 6.6], undefined, 'paint').cyl(0.03, 0.05, 0.3, '#e8b02c', [i * 2.2, 4.72, 6.6]);
  b.build(g);
  const s1 = sign('歸來慈天宮', { w: 4.6, h: 1.1, bg: '#1f2a44', fg: '#f3cf63', sub: 'Citian Temple' }); s1.position.set(0, 5.3, 6.62); g.add(s1);
  // 不虛構對聯文字：以三寶圖示代表，現地文字留給學生查找
  const deco = canvasTex(128, 768, (c) => { c.fillStyle = '#8f2417'; c.fillRect(0, 0, 128, 768); c.strokeStyle = '#e8b02c'; c.lineWidth = 6; c.strokeRect(10, 10, 108, 748); c.lineCap = 'round';
    c.strokeStyle = '#7fc07a'; c.lineWidth = 9; for (const d of [-16, 0, 16]) { c.beginPath(); c.moveTo(64 + d * 0.3, 220); c.quadraticCurveTo(64 + d, 130, 64 + d * 1.9, 60); c.stroke(); } c.strokeStyle = '#f5f0dc'; c.beginPath(); c.moveTo(64, 215); c.lineTo(64, 250); c.stroke();
    c.fillStyle = '#e7c892'; c.beginPath(); c.ellipse(64, 400, 38, 30, 0, 0, 7); c.fill(); c.strokeStyle = '#7fc07a'; c.lineWidth = 6; c.beginPath(); c.moveTo(64, 370); c.quadraticCurveTo(78, 340, 60, 318); c.stroke();
    c.strokeStyle = '#d9a878'; c.lineWidth = 17; c.beginPath(); c.moveTo(64, 540); c.quadraticCurveTo(56, 640, 66, 720); c.stroke(); c.fillStyle = '#7fc07a'; for (const x of [40, 64, 88]) { c.beginPath(); c.ellipse(x, 512, 13, 26, (x - 64) / 50, 0, 7); c.fill(); } });
  for (const x of [-9.6, 9.6]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.4), new THREE.MeshStandardMaterial({ map: deco, roughness: 0.5 })); m.position.set(x, 3.2, 6.6); g.add(m); }
  clickable(g, 'object', 'temple', [24, 10, 12], [0, 5, 0]);
  const tree = frangipani(); tree.position.set(-84, 0, 81); tree.scale.setScalar(0.95); scene.add(tree); clickable(tree, 'object', 'tree', [9, 8, 9], [0, 4, 0]);
  const pb = new Batch(); pb.at(-84, 0, 81).add(new THREE.CylinderGeometry(3.1, 3.2, 0.55, 28, 1, true), '#b9b3a6', [0, 0.27, 0], undefined, 'matte').cyl(3, 3, 0.05, '#6d3f28', [0, 0.45, 0], undefined, 'matte', 28).add(new THREE.TorusGeometry(3.15, 0.16, 6, 32), '#cfc9bc', [0, 0.56, 0], [Math.PI / 2, 0, 0]); pb.build(scene);
}

function factory(scene, on, clickable, live) {
  const g = new THREE.Group(); scene.add(g); const b = new Batch(), W = '#eef0ec', F = '#8a949a';
  const x0 = -72, x1 = -30, z0 = -54, z1 = -38, cx = -51, cz = -46;
  b.box(46, 0.2, 26, '#b7b4ac', [cx, 0.03, -42]).box(42, 0.1, 16, '#9fb0a8', [cx, 0.13, cz], undefined, 'paint');
  b.panel(42, 5.4, 0.25, W, [cx, 2.8, z0], undefined, 'corr').panel(0.25, 5.4, 16, W, [x0, 2.8, cz], undefined, 'corr').panel(0.25, 5.4, 16, W, [x1, 2.8, cz], undefined, 'corr');
  for (let x = x0; x <= x1; x += 7) for (const z of x === -37 ? [z0 + 0.3] : [z1, z0 + 0.3]) b.box(0.3, 5.5, 0.3, '#33594a', [x, 2.75, z], undefined, 'paint');
  // 屋頂：北側雙斜，前緣留採光，可從空中看見內部
  b.panel(43.5, 0.12, 10, '#3f7a63', [cx, 6.55, -50.2], [-0.16, 0, 0], 'corr').panel(43.5, 0.12, 3.4, '#3f7a63', [cx, 5.85, -36.9], [0.1, 0, 0], 'corr').box(43.5, 0.3, 0.3, '#33594a', [cx, 5.7, z1], undefined, 'paint'); for (let x = x0; x <= x1; x += 7) b.box(0.14, 0.2, 9.4, '#33594a', [x, 6.4, -42.6], [0.1, 0, 0], 'paint');
  b.box(43, 0.04, 7.4, '#fff', [cx, 6.45, -42.4], [0.1, 0, 0], 'glass');
  // 冷藏庫 x -72..-65
  b.box(6.6, 3.4, 0.2, '#dfe8ec', [-68.6, 1.85, -49.4], undefined, 'paint').box(0.2, 3.4, 8, '#dfe8ec', [-65.2, 1.85, -45.4], undefined, 'paint').box(6.8, 0.2, 8.2, '#dfe8ec', [-68.6, 3.6, -45.4], undefined, 'paint').box(2.1, 3.4, 0.2, '#dfe8ec', [-70.9, 1.85, -41.4], undefined, 'paint').box(1.7, 3.4, 0.2, '#dfe8ec', [-66, 1.85, -41.4], undefined, 'paint').box(3, 0.7, 0.2, '#dfe8ec', [-68.4, 3.2, -41.4], undefined, 'paint').box(3, 0.7, 0.7, '#a9b9c2', [-68.6, 3.1, -48.8], undefined, 'metal').box(6.2, 0.05, 0.1, '#bfe6ff', [-68.6, 3.4, -44], undefined, 'glow');
  for (let k = 0; k < 3; k++) for (const x of [-71, -66.4]) { b.box(0.9, 0.05, 6, F, [x, 0.7 + k * 0.9, -45.6], undefined, 'metal'); for (let i = 0; i < 6; i++) { b.box(0.75, 0.32, 0.8, i % 2 ? '#2f7a8f' : '#3a9068', [x, 0.9 + k * 0.9, -48 + i], undefined, 'paint'); for (let r = 0; r < 4; r++) b.cyl(0.03, 0.03, 0.78, '#b98f66', [x - 0.24 + r * 0.16, 1.08 + k * 0.9, -48 + i], [Math.PI / 2, 0, 0], 'matte', 6); } }
  // 醣化室 x -42.5..-31.5, z -46..-37.2
  const S = '#d9dedf'; b.box(11, 0.15, 7.6, '#e9ecea', [-37, 0.2, -42], undefined, 'paint').box(11, 3.6, 0.15, S, [-37, 2, -45.8], undefined, 'paint').box(0.15, 3.6, 7.6, S, [-42.5, 2, -42], undefined, 'paint').box(0.15, 3.6, 7.6, S, [-31.5, 2, -42], undefined, 'paint').box(11, 0.5, 0.15, '#7a4a90', [-37, 3.6, -38.2], undefined, 'paint').box(11, 0.5, 0.15, S, [-37, 0.4, -38.2], undefined, 'paint').box(10.9, 2.8, 0.03, '#fff', [-37, 2.02, -38.2], undefined, 'glass'); for (const x of [-42.4, -39.3, -36.1, -33, -31.6]) b.box(0.12, 3.2, 0.16, '#7a4a90', [x, 2, -38.2], undefined, 'paint');
  for (const x of [-41, -38.9, -36.8, -34.7]) for (let k = 0; k < 4; k++) { b.box(1.5, 0.03, 2.6, '#c8ced1', [x, 0.75 + k * 0.62, -42], undefined, 'metal'); for (const s of [-1, 1]) for (const q of [-1, 1]) if (!k) b.box(0.05, 2.5, 0.05, F, [x + 0.75 * s, 1.5, -42 + 1.3 * q], undefined, 'metal'); }
  b.box(1.5, 2.2, 1.1, '#c5cacd', [-32.7, 1.3, -44.7], undefined, 'metal').cyl(0.16, 0.16, 9, '#c5cacd', [-37, 3.35, -44.6], [0, 0, Math.PI / 2], 'metal'); for (let i = 0; i < 6; i++) b.box(0.8, 0.12, 0.05, '#fff2d0', [-41 + i * 1.6, 3.62, -41], undefined, 'glow');
  for (const x of [-58, -52]) b.box(3, 0.06, 0.25, '#fffbe8', [x, 5.2, -44], undefined, 'glow');
  b.box(1.4, 0.9, 0.8, '#d6dadb', [-49.6, 0.6, -50.5], undefined, 'metal').box(5, 0.9, 1.2, '#d6dadb', [-55, 0.6, -51], undefined, 'metal'); for (let i = 0; i < 10; i++) b.box(0.3, 0.42, 0.18, i % 2 ? '#8a5a36' : '#2f7a4b', [-57 + i * 0.44, 1.27, -51]);
  b.build(g);
  const s1 = sign('屏東首座農產品初級加工場', { w: 13, h: 1.5, bg: '#2f5f4d', px: 90, sub: 'Primary Processing Plant for Farm Products' }); s1.position.set(-55, 6.1, -35.1); g.add(s1);
  for (const [t, x, z, w] of [['低溫冷藏庫', -68.4, -41.25, 2.6], ['牛蒡專用醣化室', -37, -38.08, 4]]) { const s = sign(t, { w, h: 0.5, px: 200, sub: t[0] === '低' ? 'Cold Storage' : 'Saccharification Room', bg: t[0] === '低' ? '#2d6f8f' : '#7a4a90' }); s.position.set(x, t[0] === '低' ? 3.2 : 3.6, z + 0.02); g.add(s); }
  // 冷藏庫滑門
  const door = new THREE.Mesh(new THREE.BoxGeometry(3, 2.75, 0.14), new THREE.MeshStandardMaterial({ color: '#b9cbd4', metalness: 0.4, roughness: 0.4 })); door.position.set(-68.4, 1.55, -41.2); door.castShadow = true; g.add(door); clickable(door, 'object', 'coldroom', [6.6, 3.4, 1.4], [0, 0.2, 0]);
  // 托盤上的牛蒡片：顏色隨醣化程度加深
  const chips = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 9), new THREE.MeshStandardMaterial({ color: '#e5cf9f', roughness: 0.8 }), LOW ? 500 : 1300), m = new THREE.Matrix4(), r = rng(14);
  for (let i = 0; i < chips.count; i++) { m.makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6)).setPosition([-41, -38.9, -36.8, -34.7][i % 4] + (r() - 0.5) * 1.35, 0.785 + (i >> 2) % 4 * 0.62 + r() * 0.02, -42 + (r() - 0.5) * 2.45); chips.setMatrixAt(i, m); } g.add(chips);
  const fans = [-39.8, -36, -33.8].map((x) => { const f = new THREE.Group(), fb = new Batch(); for (let i = 0; i < 5; i++) fb.box(0.42, 0.02, 0.16, '#566', [Math.cos(i * 1.2566) * 0.26, Math.sin(i * 1.2566) * 0.26, 0], [0.5, 0, i * 1.2566], 'paint'); fb.cyl(0.08, 0.08, 0.1, '#333', undefined, [Math.PI / 2, 0, 0]).add(new THREE.TorusGeometry(0.52, 0.03, 6, 24), '#8a949a', undefined, undefined, 'metal'); fb.build(f); f.position.set(x, 2.95, -45.5); g.add(f); return f; });
  // 蒸氣
  const n = LOW ? 24 : 60, sp = new Float32Array(n * 3), sa = new THREE.BufferAttribute(sp, 3), sg = new THREE.BufferGeometry(); sg.setAttribute('position', sa);
  const steam = new THREE.Points(sg, new THREE.PointsMaterial({ map: dot, color: '#ffffff', size: 0.9, transparent: true, opacity: 0.09, depthWrite: false })); steam.frustumCulled = false; g.add(steam);
  // 即時螢幕（內容由儀表板程式繪製）
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 288; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; live.sugar = { cv, tex };
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.07), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(-32.55, 2.1, -38.06); g.add(scr);
  const hit = new THREE.Object3D(); hit.position.set(-37, 0, -42); g.add(hit); clickable(hit, 'object', 'sugarroom', [11, 3.8, 7.6], [0, 2, 0]);
  if (!LOW) { const l = new THREE.PointLight('#fff1d8', 42, 22, 1.5); l.position.set(-53, 4.6, -41.5); g.add(l); }
  const l2 = new THREE.PointLight('#ffe6c4', 38, 12, 1.6); l2.position.set(-37, 3.1, -40); g.add(l2);
  const raw = new THREE.Color('#ead7ab'), aged = new THREE.Color('#7a4320');
  return (dt, t) => {
    door.position.x += ((on.coldroom ? -65.6 : -68.4) - door.position.x) * Math.min(1, dt * 2);
    if (on.sugarroom) fans.forEach((f) => { f.rotation.z += dt * 9; });
    steam.visible = on.sugarroom; for (let i = 0; i < n; i++) { const u = (t * 0.09 + i / n) % 1; sp[i * 3] = -41.5 + (i * 0.618 % 1) * 8 + Math.sin(t * 0.5 + i) * 0.4; sp[i * 3 + 1] = 0.5 + u * 2.8; sp[i * 3 + 2] = -42 + Math.sin(i * 7) * 2.4; } sa.needsUpdate = true;
    chips.material.color.copy(raw).lerp(aged, live.sugarColor ?? 0.3);
  };
}

function kitchen(scene, clickable) {
  const b = new Batch(), wood = '#8b5e3c'; b.at(-112, 0, -44); b.box(22, 0.25, 15, '#c9b79b', [0, 0.1, 0], undefined, 'matte').panel(20, 0.05, 13, '#d8a47a', [0, 0.25, 0], undefined, 'brick');
  for (const x of [-9.5, -3.2, 3.2, 9.5]) for (const z of [-6, 6]) b.cyl(0.17, 0.19, 4.2, wood, [x, 2.3, z], undefined, 'matte', 10);
  b.box(20.6, 0.25, 0.25, wood, [0, 4.4, -6]).box(20.6, 0.25, 0.25, wood, [0, 4.4, 6]); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.box(0.13, 0.2, 7.8, wood, [-9.6 + i * 2.4, 5.35, s * 3.5], [s * 0.29, 0, 0]);
  for (const s of [-1, 1]) b.panel(22, 0.14, 8.1, '#a4533a', [0, 5.55, s * 3.7], [s * 0.29, 0, 0], 'tile'); b.cyl(0.2, 0.2, 22, '#7f3a28', [0, 6.72, 0], [0, 0, Math.PI / 2]);
  b.panel(20, 3.6, 0.25, '#b56a4c', [0, 2, -6.4], undefined, 'brick').panel(0.25, 1.1, 9, '#b56a4c', [-9.8, 0.8, -2], undefined, 'brick');
  // 流理台、爐灶蒸籠
  b.box(12, 0.9, 1.1, '#d9d4c8', [2, 0.7, -5.4]).box(12.2, 0.07, 1.2, '#5c6468', [2, 1.18, -5.4], undefined, 'metal'); for (const x of [0, 2.4]) { b.cyl(0.36, 0.3, 0.3, '#444', [x, 1.36, -5.4], undefined, 'metal', 18); for (let k = 0; k < 3; k++) b.cyl(0.38, 0.38, 0.19, '#d6ae6e', [x, 1.6 + k * 0.21, -5.4], undefined, 'matte', 20).cyl(0.395, 0.395, 0.03, '#a97e42', [x, 1.68 + k * 0.21, -5.4], undefined, 'matte', 20); b.add(new THREE.SphereGeometry(0.38, 18, 8, 0, 6.29, 0, 1.57), '#c99f60', [x, 2.12, -5.4], undefined, 'matte', [1, 0.35, 1]); }
  for (let i = 0; i < 6; i++) b.cyl(0.07, 0.07, 0.24, ['#8a5a36', '#c7a24e', '#5d7d3c'][i % 3], [4.6 + i * 0.34, 1.34, -5.6], undefined, 'paint');
  // 料理桌
  for (const [x, z] of [[-4, 0.5], [3, 0.5]]) {
    b.box(4.4, 0.09, 1.5, '#caa06a', [x, 1.02, z]).box(4.5, 0.02, 0.9, '#f1ece0', [x, 1.075, z]); for (const a of [-1, 1]) for (const c of [-1, 1]) b.box(0.1, 0.8, 0.1, wood, [x + 2 * a, 0.6, z + 0.6 * c]);
    for (const c of [1.35]) b.box(3.8, 0.07, 0.35, wood, [x, 0.7, z + c]).box(0.08, 0.5, 0.3, wood, [x - 1.6, 0.45, z + c]).box(0.08, 0.5, 0.3, wood, [x + 1.6, 0.45, z + c]);
    const roll = x < 0; for (let p = 0; p < 3; p++) { const X = x - 1.4 + p * 1.4; b.cyl(0.3, 0.24, 0.04, '#fff', [X, 1.1, z], undefined, 'paint', 22); if (roll) { for (let i = 0; i < 4 + p; i++) b.cyl(0.17, 0.17, 0.035, i % 2 ? '#d9a04e' : '#c98938', [X + (i % 2) * 0.02, 1.14 + i * 0.037, z], undefined, 'matte', 20); b.box(0.07, 0.03, 0.07, '#ffe9a0', [X, 1.16 + (4 + p) * 0.037, z], [0, 0.4, 0]); } else if (p === 0) for (let i = 0; i < 6; i++) b.add(new THREE.CapsuleGeometry(0.037, 0.2, 3, 8), i % 2 ? '#d99a45' : '#c98534', [X - 0.13 + (i % 3) * 0.12, 1.15 + (i > 2 ? 0.06 : 0), z], [Math.PI / 2, 0, 0.1]); else for (let i = 0; i < 7; i++) b.cyl(0.075, 0.085, 0.06, i % 2 ? '#c9b189' : '#d8c5a0', [X + Math.cos(i * 1.05) * (i ? 0.16 : 0), 1.15, z + Math.sin(i * 1.05) * (i ? 0.16 : 0)], undefined, 'matte', 12); }
    for (let i = 0; i < 5; i++) b.cyl(0.024, 0.014, 0.9, '#6a432c', [x + 1.7, 1.12, z - 0.3 + i * 0.06], [0, 0.1 * i, Math.PI / 2], 'matte', 7); b.cyl(0.16, 0.11, 0.1, '#3f7d8c', [x - 0.7, 1.13, z + 0.32], undefined, 'paint', 16);
  }
  // 電煎盤與麵糊
  b.box(0.8, 0.1, 0.5, '#2c3033', [-4.7, 1.13, 0.28], undefined, 'paint'); for (const x of [-4.88, -4.52]) b.cyl(0.13, 0.13, 0.025, '#e0b566', [x, 1.195, 0.28], undefined, 'matte', 18); b.cyl(0.19, 0.12, 0.16, '#e9eef0', [-2.45, 1.16, 0.3], undefined, 'paint', 18).cyl(0.17, 0.17, 0.02, '#ecd9a8', [-2.45, 1.235, 0.3], undefined, 'matte', 18);
  // 有機貨架（面向東）
  b.box(0.06, 2.1, 3.4, '#6f5335', [-9.45, 1.3, -2.2]); for (let k = 0; k < 4; k++) { b.box(0.55, 0.05, 3.4, '#a97c4c', [-9.15, 0.45 + k * 0.52, -2.2]); for (let i = 0; i < 9; i++) { const z = -3.7 + i * 0.375, c = ['#7a4a90', '#2f7a4b', '#b8562f', '#c79a35'][k]; if (k === 3) b.cyl(0.05, 0.06, 0.3, '#5b3016', [-9.1, 0.63 + k * 0.52, z], undefined, 'paint', 10).cyl(0.025, 0.025, 0.08, c, [-9.1, 0.82 + k * 0.52, z], undefined, 'paint', 8); else if (k === 1) b.cyl(0.09, 0.09, 0.22, '#e8d8b0', [-9.1, 0.59 + k * 0.52, z], undefined, 'paint', 14).cyl(0.095, 0.095, 0.04, c, [-9.1, 0.72 + k * 0.52, z], undefined, 'paint', 14); else b.box(0.12, 0.3, 0.24, c, [-9.1, 0.63 + k * 0.52, z], undefined, 'paint').box(0.005, 0.11, 0.17, '#fbf7ea', [-9.035, 0.66 + k * 0.52, z]); } }
  const sh = sign('里仁有機專區', { w: 3.2, h: 0.55, bg: '#2f7a4b', px: 170, sub: 'Leezen Organic Shelf' }); sh.position.set(-121.05, 2.75, -46.2); sh.rotation.y = Math.PI / 2; scene.add(sh);
  const so = new THREE.Object3D(); so.position.set(-121.2, 0, -46.2); scene.add(so); clickable(so, 'object', 'shelf', [0.9, 2.6, 3.6], [0, 1.4, 0]);
  b.build(scene); const s = sign('歸來社區食農料理體驗空間', { w: 9, h: 1.1, bg: '#7a4a2a', px: 110, sub: 'Community Food & Farming Kitchen' }); s.position.set(-112, 4.15, -37.75); scene.add(s);
  const s2 = sign('共識・共事・一家人', { w: 7, h: 1, bg: '#a8462a', px: 96 }); s2.position.set(-115, 3, -50.24); scene.add(s2);
}

function market(scene, clickable) {
  const b = new Batch(); b.at(-14, 0, 24); b.box(12, 0.08, 9, '#c0b39c', [0, 0.05, 0]); for (const x of [-4, 4]) for (const z of [-1.8, 1.8]) b.cyl(0.05, 0.05, 2.9, '#ddd', [x, 1.5, z], undefined, 'metal'); for (let i = 0; i < 8; i++) b.box(1.08, 0.05, 4.6, i % 2 ? '#f4f1e8' : '#2f7a4b', [-3.78 + i * 1.08, 3, 0], [0.12, 0, 0], 'cloth').box(1.08, 0.4, 0.04, i % 2 ? '#f4f1e8' : '#2f7a4b', [-3.78 + i * 1.08, 2.55, 2.3], undefined, 'cloth');
  b.box(7.4, 0.9, 1.3, '#a87848', [0, 0.5, 0.9]).box(7.6, 0.07, 1.5, '#caa06a', [0, 0.98, 0.9]); for (let q = 0; q < 3; q++) { const x = -2.5 + q * 1.25; b.box(1.1, 0.16, 0.9, '#8b5e3c', [x, 1.1, 0.9], [0.18, 0, 0]); for (let i = 0; i < 8; i++) b.cyl(0.026, 0.018, 0.85, q === 1 ? '#c9a070' : '#5f3f2a', [x - 0.42 + i * 0.12, 1.23, 0.9], [Math.PI / 2 + 0.18, 0, 0], 'matte', 7); }
  for (let i = 0; i < 12; i++) b.box(0.24, 0.36, 0.14, i % 2 ? '#7a4a90' : '#b5482a', [1.5 + (i % 6) * 0.36, 1.2 + (i > 5 ? 0.1 : 0), i > 5 ? 0.55 : 1.05]); for (let i = 0; i < 9; i++) b.cyl(0.07, 0.07, 0.03, '#4f8f4a', [-0.2, 1.1, 0.5 + i * 0.09]);
  b.build(scene); const s = sign('產地直售・三章一Q', { w: 5.4, h: 0.8, bg: '#a8462a', px: 130, sub: 'Farm Stand: Three Labels, One Q' }); s.position.set(-14, 3.5, 26.2); scene.add(s);
  // 三章一Q 立牌：示意色塊，不複製官方標章
  const bd = canvasTex(768, 512, (c) => { c.fillStyle = '#f7faf5'; c.fillRect(0, 0, 768, 512); c.fillStyle = '#2f5f4d'; c.fillRect(0, 0, 768, 92); c.fillStyle = '#fff'; c.font = `700 50px ${FONT}`; c.textAlign = 'center'; c.fillText('認識三章一Q', 384, 64); [['有機農產品', '#2f7a4b', '有機'], ['產銷履歷', '#3d8f3a', 'TAP'], ['優良農產品', '#2d6f8f', 'CAS'], ['生產追溯', '#333', 'QR']].forEach(([n, k, m], i) => { const x = 104 + i * 187; c.fillStyle = k; c.beginPath(); if (i < 3) c.arc(x, 235, 72, 0, 7); else c.rect(x - 66, 169, 132, 132); c.fill(); c.fillStyle = '#fff'; c.font = `700 48px ${FONT}`; c.fillText(m, x, 252); c.fillStyle = '#23302a'; c.font = `600 32px ${FONT}`; c.fillText(n, x, 358); }); c.font = `500 28px ${FONT}`; c.fillText('看標章、掃一掃、查來源（圖示為教學示意）', 384, 450); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 0.1), [0, 0, 0, 0, 1, 0].map((f) => f ? new THREE.MeshStandardMaterial({ map: bd, roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: '#5d6b62' }))); m.position.set(-20.6, 1.85, 24.6); m.rotation.y = 0.35; m.castShadow = true; scene.add(m);
  const o = new THREE.Object3D(); o.position.set(-14, 0, 24.5); scene.add(o); clickable(o, 'object', 'market', [8.4, 3.4, 3], [0, 1.6, 0]);
}

/* 村舍：三合院、透天厝、鐵皮農舍 */
function village(scene) {
  const b = new Batch(), r = rng(31), pick = (a) => a[r() * a.length | 0];
  const win = (x, y, z, w = 1.1, h = 1) => b.box(w, h, 0.08, '#2f4650', [x, y, z], undefined, 'paint').box(w + 0.16, 0.08, 0.14, '#ddd', [x, y - h / 2, z]);
  const gable = (w, d, y, h, c, m) => { const a = Math.atan2(h, d / 2), l = Math.hypot(h, d / 2) + 0.4; for (const s of [-1, 1]) b.panel(w + 0.8, 0.12, l, c, [0, y + h / 2, s * d / 4 * 1.05], [s * a, 0, 0], m); const sh = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]); for (const s of [-1, 1]) b.add(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }), '#c9b8a2', [s * (w / 2 - 0.05), y, 0], [0, Math.PI / 2, 0]); };
  const kinds = [
    () => { const c = pick(['#b86a4b', '#c27a58']); b.panel(12, 3, 5, c, [0, 1.5, -5], undefined, 'brick'); b.add(new THREE.BoxGeometry(1.4, 2.2, 0.1), '#6b2a1c', [0, 1.1, -2.46]); win(-3.6, 1.7, -2.46); win(3.6, 1.7, -2.46); const B = b.base.clone(); const sub = (x, z, ry, w) => { b.base.copy(B).multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z)); if (w < 12) b.panel(w, 2.7, 4, c, [0, 1.35, 0], undefined, 'brick'); gable(w, w < 12 ? 4 : 5, w < 12 ? 2.7 : 3, 1.3, '#a4533a', 'tile'); }; sub(0, -5, 0, 12); sub(-7.6, 1, Math.PI / 2, 9); sub(7.6, 1, -Math.PI / 2, 9); b.base.copy(B); b.panel(11, 0.08, 8, '#cdbda6', [0, 0.04, 2], undefined, 'brick'); },
    () => { const fl = 2 + (r() * 2 | 0), c = pick(['#e6ddcd', '#d5dcd8', '#e8d2bd', '#cfd6dc', '#ecE4d0']); b.box(6, fl * 3.1, 9, c, [0, fl * 1.55, 0]); for (let i = 0; i < fl; i++) { if (i) { win(-1.4, i * 3.1 + 1.7, 4.52, 1.5, 1.3); win(1.4, i * 3.1 + 1.7, 4.52, 1.5, 1.3); b.box(6.2, 0.14, 1.2, c, [0, i * 3.1, 5]).box(6.2, 0.8, 0.06, '#b9c2c4', [0, i * 3.1 + 0.45, 5.55], undefined, 'metal'); } else b.box(4.4, 2.5, 0.1, '#8a9296', [0, 1.3, 4.52], undefined, 'metal'); } for (const s of [-1, 1]) for (let i = 0; i < fl; i++) for (const z of [-2.6, 1.6]) b.box(0.08, 1.1, 1.2, '#2f4650', [3.02 * s, i * 3.1 + 1.8, z], undefined, 'paint').box(0.16, 0.08, 1.4, '#ddd', [3.04 * s, i * 3.1 + 1.2, z]); b.panel(6.5, 0.1, 7, pick(['#4a7a94', '#3f7a63', '#a4533a']), [0, fl * 3.1 + 1.9, -0.6], [0.1, 0, 0], 'corr').cyl(0.7, 0.7, 1.4, '#cfd4d6', [1.7, fl * 3.1 + 2.9, -2.6], undefined, 'metal', 14); for (const x of [-2.9, 2.9]) for (const z of [-3.8, 2.6]) b.box(0.1, 2, 0.1, '#999', [x, fl * 3.1 + 0.95, z]); },
    () => { b.panel(9, 3.4, 7, pick(['#d5d9d2', '#bfcfc9', '#d9cbb4']), [0, 1.7, 0], undefined, 'corr'); b.box(3, 2.7, 0.1, '#6b7478', [-1.6, 1.4, 3.53], undefined, 'metal'); win(2.6, 1.9, 3.53); gable(9, 7, 3.4, 1.4, pick(['#4a7a94', '#3f7a63', '#97432f', '#8b9296']), 'corr'); },
  ];
  const spots = []; const row = (x0, x1, z, step, ry) => { for (let x = x0; x <= x1; x += step) spots.push([x + (r() - 0.5) * 3, z + (r() - 0.5) * 2, ry]); };
  row(-250, -110, 17, 17, Math.PI); row(-250, -140, 42, 18, 0); row(-250, -140, 66, 18, 0); row(-250, -150, 92, 19, Math.PI); row(-250, -150, -18, 17, 0); row(-46, -20, 118, 16, 0); row(-110, -60, 118, 17, Math.PI); row(-240, -170, -52, 18, 0); row(150, 250, 20, 24, Math.PI);
  spots.forEach(([x, z, ry], i) => { b.at(x, 0, z, ry + (r() - 0.5) * 0.08); kinds[i % 7 === 0 ? 0 : i % 3 ? 1 : 2](); }); b.build(scene);
  return spots;
}

export function createBuildings(scene, on, clickable, live) { temple(scene, clickable); kitchen(scene, clickable); market(scene, clickable); const spots = village(scene); return { spots, update: factory(scene, on, clickable, live) }; }
