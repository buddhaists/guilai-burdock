// 共用工具：亂數、噪聲、材質、貼圖、幾何合併
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from '../vendor/BufferGeometryUtils.js';

// 手機與內建顯示晶片自動用輕量場景；也可在網址加 ?quality=high 或 ?quality=low 指定
const Q = new URLSearchParams(location.search).get('quality');
function weakGPU() {
  try { const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'), n = g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); g.getExtension('WEBGL_lose_context')?.loseContext(); return /Intel(?!.*Arc)|Radeon(\(TM\))? (Vega|Graphics)|SwiftShader|Basic Render|Mali|Adreno|PowerVR/i.test(n); } catch { return false; }
}
export const LOW = Q ? Q === 'low' : weakGPU() || matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;

export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi;
  const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
}
export function fbm(x, y, o = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); a *= 0.5; f *= 2.03; } return s; }
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function canvasTex(w, h, draw, { repeat, srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';

/* ---------- 材質 ---------- */
export const GLSL_NOISE = `
float kh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float kn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kh(i),kh(i+vec2(1,0)),f.x),mix(kh(i+vec2(0,1)),kh(i+vec2(1,1)),f.x),f.y);}
float kf(vec2 p){return kn(p)*.5+kn(p*2.1)*.25+kn(p*4.3)*.15+kn(p*9.1)*.1;}`;

// 以世界座標加入細微髒污與顆粒，避免大面積單色
export function grain(mat, scale = 1, amount = 0.3) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;' + GLSL_NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {vec2 q=vWp.xz*${scale.toFixed(2)}+vWp.y*vec2(.7,1.1)*${scale.toFixed(2)};
      float g=kf(q*.35)*.5+kf(q*2.7)*.5; diffuseColor.rgb*=1.+(g-.5)*${(amount * 2).toFixed(2)};}`);
  };
  mat.customProgramCacheKey = () => `grain${scale}_${amount}`;
  return mat;
}
const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
const stripe = (draw, r = [1, 1]) => canvasTex(128, 128, draw, { repeat: r });
export const MAT = {
  matte: grain(std({ roughness: 0.9 }), 1, 0.16),
  paint: std({ roughness: 0.38, metalness: 0.12 }),
  metal: std({ roughness: 0.34, metalness: 0.85 }),
  rubber: std({ roughness: 0.95 }),
  cloth: std({ roughness: 1 }),
  corr: std({ roughness: 0.5, metalness: 0.35, map: stripe((g, w, h) => {
    const l = g.createLinearGradient(0, 0, w / 4, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { const x = i * w / 4, k = g.createLinearGradient(x, 0, x + w / 4, 0); k.addColorStop(0, '#9a9a9a'); k.addColorStop(0.35, '#fff'); k.addColorStop(0.7, '#e8e8e8'); k.addColorStop(1, '#8a8a8a'); g.fillStyle = k; g.fillRect(x, 0, w / 4 + 1, h); }
  }) }),
  tile: std({ roughness: 0.42, map: stripe((g, w, h) => {
    for (let i = 0; i < 3; i++) { const x = i * w / 3, k = g.createLinearGradient(x, 0, x + w / 3, 0); k.addColorStop(0, '#6b6b6b'); k.addColorStop(0.25, '#fff'); k.addColorStop(0.5, '#ddd'); k.addColorStop(0.62, '#777'); k.addColorStop(1, '#8f8f8f'); g.fillStyle = k; g.fillRect(x, 0, w / 3 + 1, h); }
    g.fillStyle = 'rgba(40,20,10,.35)'; for (let y = 0; y < h; y += h / 3) g.fillRect(0, y, w, 4);
  }) }),
  brick: std({ roughness: 0.95, map: stripe((g, w, h) => {
    g.fillStyle = '#c9beb4'; g.fillRect(0, 0, w, h); const r = rng(4);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { const v = 215 + r() * 40 | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 12})`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 13); }
  }) }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#cfe6ea', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};

/* ---------- 靜態幾何批次：同材質合併成單一 draw call ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
export function tint(geo, color) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const n = g.attributes.position.count;
  if (color !== null || !g.attributes.color) {
    _c.set(color ?? '#fff'); const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([_c.r, _c.g, _c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {};
  return g;
}
export class Batch {
  constructor() { this.b = {}; this.base = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.base.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)); return this; }
  add(geo, c, p = [0, 0, 0], r = [0, 0, 0], m = 'matte', s = [1, 1, 1]) {
    const g = tint(geo, c);
    _m.compose(new THREE.Vector3(...p), _q.setFromEuler(_e.set(...r)), new THREE.Vector3(...s));
    g.applyMatrix4(_m.premultiply(this.base));
    (this.b[m] ??= []).push(g); return this;
  }
  box(w, h, d, c, p, r, m) { return this.add(new THREE.BoxGeometry(w, h, d), c, p, r, m); }
  cyl(r1, r2, h, c, p, r, m, seg = 12) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), c, p, r, m); }
  // 貼圖以公尺為單位重複
  panel(w, h, d, c, p, r, m) {
    const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < u.count; i++) { const nx = Math.abs(n.getX(i)) > 0.5, ny = Math.abs(n.getY(i)) > 0.5; u.setXY(i, u.getX(i) * (nx ? d : w), u.getY(i) * (ny ? d : h)); }
    return this.add(g, c, p, r, m);
  }
  tube(pts, rad, c, m = 'matte', seg = 12, rs = 6) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, rad, rs), c, undefined, undefined, m); }
  build(parent, { cast = true, receive = true } = {}) {
    const out = new THREE.Group();
    for (const [k, list] of Object.entries(this.b)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), MAT[k]);
      mesh.castShadow = cast && k !== 'glass' && k !== 'glow'; mesh.receiveShadow = receive && k !== 'glow';
      if (k === 'glass') mesh.renderOrder = 3;
      out.add(mesh);
    }
    parent?.add(out); return out;
  }
  geometry() { return mergeGeometries(Object.values(this.b).flat()); }
}

export function sign(text, { w = 3, h = 0.8, bg = '#7c2f1b', fg = '#fff', px = 128, vertical = false, sub = '' } = {}) {
  const t = canvasTex(Math.round(w * px), Math.round(h * px), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (vertical) { const s = Math.min(W * 0.72, H / text.length * 0.86); g.font = `700 ${s}px ${FONT}`;[...text].forEach((ch, i) => g.fillText(ch, W / 2, H * (i + 0.5) / text.length)); }
    else {
      let s = H * (sub ? 0.42 : 0.62); g.font = `700 ${s}px ${FONT}`; const mw = g.measureText(text).width; if (mw > W * 0.9) s *= W * 0.9 / mw;
      g.font = `700 ${s}px ${FONT}`; g.fillText(text, W / 2, H * (sub ? 0.36 : 0.53));
      if (sub) { g.font = `500 ${H * 0.2}px ${FONT}`; g.fillText(sub, W / 2, H * 0.76); }
    }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}

/* ---------- 植物：風與生長的頂點動畫 ---------- */
export const windTime = { value: 0 };
export function plantMaterial(opts = {}, grow = { value: 1 }, sway = 0.06, yellow = { value: 0 }) {
  const patch = (s, color) => {
    s.uniforms.uT = windTime; s.uniforms.uG = grow; s.uniforms.uY = yellow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uG;')
      .replace('#include <begin_vertex>', `vec3 transformed=position*uG;
      #ifdef USE_INSTANCING
        vec2 ip=instanceMatrix[3].xz;
      #else
        vec2 ip=modelMatrix[3].xz;
      #endif
      {float h=max(transformed.y,0.); float w=sin(uT*1.7+ip.x*.35+ip.y*.22)+.5*sin(uT*3.9+ip.x*1.3+position.x*3.);
      transformed.xz+=vec2(.8,.45)*w*h*${sway.toFixed(3)};}`);
    if (color) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uY;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.36,.07)*(.6+diffuseColor.g),uY);');
  };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide, ...opts });
  m.onBeforeCompile = (s) => patch(s, true); m.customProgramCacheKey = () => 'plant' + sway;
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, map: opts.map ?? null, alphaTest: opts.alphaTest ?? 0 });
  d.onBeforeCompile = (s) => patch(s, false); d.customProgramCacheKey = () => 'plantd' + sway;
  m.userData.depth = d; return m;
}
export function weld(g) { if (!g.attributes.uv || !g.userData.uv) { const flat = !g.attributes.uv?.array.some((v) => v); if (flat) g.deleteAttribute('uv'); } return mergeVertices(g, 1e-4); }
export function instanced(geo, mat, matrices, { cast = true, receive = true, colors } = {}) {
  if (!geo.index) geo = weld(geo); // 共用頂點，減少頂點著色量
  const im = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((m, i) => im.setMatrixAt(i, m));
  if (colors) colors.forEach((c, i) => im.setColorAt(i, c));
  im.castShadow = cast; im.receiveShadow = receive;
  if (mat.userData.depth) im.customDepthMaterial = mat.userData.depth;
  im.computeBoundingSphere(); return im;
}
export function mat4(x, y, z, ry = 0, s = 1, sy = s) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, sy, s)); }

// 沿中軸彎曲的葉片；shape(t) 給半寬，回傳帶頂點色的幾何
export function leaf({ len, wid, shape, rise = 0.5, droop = 0.8, fold = 0.15, wave = 0, c1 = '#3f6b2a', c2 = '#7fa35a', sl = 5, sw = 2 }) {
  const pos = [], col = [], idx = [], A = new THREE.Color(c1), B = new THREE.Color(c2), T = new THREE.Color();
  let x = 0, y = 0;
  for (let i = 0; i <= sl; i++) {
    const t = i / sl, a = rise - droop * t; if (i) { x += Math.cos(a) * len / sl; y += Math.sin(a) * len / sl; }
    for (let j = -sw; j <= sw; j++) {
      const v = j / sw, w = shape(t) * wid;
      pos.push(x, y + Math.abs(v) * fold * w + wave * Math.sin(t * 14 + v * 3) * Math.abs(v), v * w);
      T.copy(A).lerp(B, (1 - Math.abs(v)) ** 2 * 0.6 + t * 0.15); col.push(T.r, T.g, T.b);
      if (i < sl && j < sw) { const p = i * (2 * sw + 1) + j + sw, q = p + 2 * sw + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
export { THREE, mergeGeometries };
