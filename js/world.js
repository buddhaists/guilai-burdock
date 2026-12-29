// 地景：天空、日照、地形、大武山脈、田區、地下剖面、人物與環境動態
import { THREE, Batch, MAT, LOW, GLSL_NOISE, rng, noise, fbm, clamp, lerp, smooth, canvasTex, grain, plantMaterial, instanced, mat4, sign, windTime, tint, FONT, mergeGeometries } from './kit.js';
import { burdockTop, burdockRoot, scallion, scallionRoot, jicama, jicamaRoot, greenManure, broadTrees, palms, canopyGeo, canopyMat } from './flora.js';
import { makePerson, animatePerson } from './people.js';
import { createMachines, createLine, dot } from './machines.js';
import { createBuildings } from './buildings.js';
import { createLandmarks } from './landmarks.js';
import { topHeight, rootLength, rootGirth, sunDirection } from './model.js';

export const PIT = { x0: 18, x1: 42, z0: -19, z1: -12, d: 3 };
const PLOTS = [[10, 50], [56, 96], [102, 142]].map(([x0, x1]) => ({ x0, x1, z0: -72, z1: -20.4 }));
const fanH = (x, z) => 85 * smooth(420, 1500, x) + (x > 420 ? (noise(x * 0.004, z * 0.004) - 0.5) * 26 * smooth(420, 900, x) : 0);

export function createWorld(scene, renderer, clickable) {
  const W = { live: {}, people: [], tags: [] }, upd = [], r = rng(5);

  /* ---------- 天空與太陽 ---------- */
  const sunDir = new THREE.Vector3(), skyU = { sun: { value: sunDir }, t: { value: 0 }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sc: { value: new THREE.Color() } };
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `uniform vec3 sun,zen,hor,sc;uniform float t;varying vec3 d;${GLSL_NOISE}
    void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(hor,zen,pow(h,.55));float s=max(dot(v,sun),0.);
    c+=sc*(pow(s,900.)*6.+pow(s,60.)*.35+pow(s,6.)*.16);
    vec2 q=v.xz/(h+.12)*1.5+vec2(t*.004,0.);float n=kf(q)*.65+kf(q*3.1)*.35;float m=smoothstep(.5,.78,n)*smoothstep(.02,.2,v.y);
    float sh=smoothstep(.5,.95,kf(q*1.0+sun.xz*.12));c=mix(c,mix(vec3(1.),hor*.8,sh*.75)+sc*pow(s,8.)*.3,m*.82);
    if(v.y<0.)c=mix(hor,hor*.6,min(1.,-v.y*3.));gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  scene.fog = new THREE.FogExp2('#cfe0ea', 0.00034);
  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#cfe4f5', '#8a6a48', 0.9); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(LOW ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const pm = new THREE.PMREMGenerator(renderer), envS = new THREE.Scene(), envSky = new THREE.Mesh(sky.geometry, skyMat); envS.add(envSky); let env = null;
  W.day = 120; W.hour = 15;
  W.setSun = (day, hour) => {
    W.day = day; W.hour = hour; const alt = sunDirection(day, hour, sunDir), k = smooth(-2, 28, alt), warm = 1 - smooth(4, 34, alt);
    skyU.zen.value.set('#2f6fb8').lerp(new THREE.Color('#2a3c63'), 1 - k); skyU.hor.value.set('#c4dcea').lerp(new THREE.Color('#e8b48a'), warm * 0.75).multiplyScalar(0.55 + 0.45 * k); skyU.sc.value.set('#fff2d8').lerp(new THREE.Color('#ff9a4a'), warm);
    sun.color.set('#fff3e0').lerp(new THREE.Color('#ff9d55'), warm * 0.8); sun.intensity = 0.15 + 3.5 * k; hemi.intensity = 0.25 + 0.55 * k; scene.fog.color.copy(skyU.hor.value);
    env?.dispose(); env = pm.fromScene(envS, 0.02); scene.environment = env.texture; scene.environmentIntensity = 0.42; W.alt = alt;
  };
  W.setSun(120, 15);
  W.followShadow = (tx, tz, dist) => { const s = clamp(dist * 0.75, 16, LOW ? 90 : 150), q = s / 512, x = Math.round(tx / q) * q, z = Math.round(tz / q) * q, c = sun.shadow.camera; sun.target.position.set(x, 0, z); sun.position.copy(sunDir).multiplyScalar(260).add(sun.target.position); if (Math.abs(c.right - s) > 0.5) { c.left = c.bottom = -s; c.right = c.top = s; c.near = 20; c.far = 520; c.updateProjectionMatrix(); } };

  /* ---------- 近景地面（640 公尺見方，含挖空區） ---------- */
  const N = 320, TS = LOW ? 2048 : 4096, gtex = canvasTex(TS, TS, (g) => {
    const s = TS / (2 * N); g.scale(s, s); g.translate(N, N); g.fillStyle = '#6f8a45'; g.fillRect(-N, -N, 2 * N, 2 * N);
    const cols = ['#7f9a4a', '#658742', '#8fa351', '#a5784f', '#57793b', '#9aa862', '#b08a5c', '#6c9150', '#48703a'];
    for (let x = -N; x < N; x += 40) for (let z = -N; z < N; z += 26) { const w = 40, c = cols[r() * cols.length | 0]; g.fillStyle = c; g.fillRect(x + 0.7, z + 0.7, w - 1.4, 24.6); g.globalAlpha = 0.16; g.fillStyle = r() > 0.5 ? '#2f4a1e' : '#5b3a22'; for (let k = 0; k < 24; k += 1.6) g.fillRect(x + 0.7, z + 1 + k, w - 1.4, 0.7); g.globalAlpha = 1; }
    for (const [x, z, w, d, c] of [[-255, -30, 160, 160, '#a39a80'], [-104, 34, 78, 64, '#a69b82'], [-116, 105, 104, 30, '#a39a80'], [-76, -58, 50, 28, '#9aa07c'], [-126, -54, 30, 24, '#8d9a62'], [-22, 8, 26, 26, '#8c9a60'], [6, -76, 194, 74, '#7d8f4c'], [6, 7, 136, 50, '#83924f'], [148, 8, 110, 24, '#a39a80']]) { g.fillStyle = c; g.fillRect(x, z, w, d); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(40,60,20,.13)' : 'rgba(190,170,110,.12)'; g.beginPath(); g.arc((r() - 0.5) * 2 * N, (r() - 0.5) * 2 * N, 0.3 + r() * 1.7, 0, 7); g.fill(); }
  });
  const shape = new THREE.Shape([[-N, -N], [N, -N], [N, N], [-N, N]].map((p) => new THREE.Vector2(...p)));
  for (const [x0, x1, z0, z1] of [[PIT.x0, PIT.x1, PIT.z0, PIT.z1], [10, 70, 14, 50], [78, 138, 14, 50]]) shape.holes.push(new THREE.Path([[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => new THREE.Vector2(x, -z))));
  const sg = new THREE.ShapeGeometry(shape); sg.rotateX(-Math.PI / 2); { const p = sg.attributes.position, u = sg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + N) / (2 * N), 1 - (p.getZ(i) + N) / (2 * N)); }
  const ground = new THREE.Mesh(sg, grain(new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 }), 2.2, 0.5)); ground.receiveShadow = true; scene.add(ground);

  /* ---------- 遠景平原與沖積扇 ---------- */
  { const ax = [-3200, -2200, -1500, -1000, -700, -500, -400, -N, -N + 1, 0, N - 1, N]; for (let x = 380; x <= 2600; x += 60) ax.push(x); const az = [-3200, -2200, -1600, -1200]; for (let z = -1000; z <= 1000; z += 80) if (Math.abs(z) > N) az.push(z); az.push(-N, -N + 1, 0, N - 1, N, 1200, 1600, 2200, 3200); az.sort((a, b) => a - b);
    const pos = [], idx = [], nx = ax.length; az.forEach((z) => ax.forEach((x) => pos.push(x, Math.abs(x) < N && Math.abs(z) < N ? -9 : fanH(x, z), z))); for (let j = 0; j < az.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ roughness: 1 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;' + GLSL_NOISE).replace('#include <color_fragment>', `
      {vec2 p=vWp.xz;vec2 c=vec2(40.,26.);vec2 b=floor(p/(c*5.));float k=kh(b);vec2 cs=c*(1.+floor(k*2.)*.5);vec2 i=floor(p/cs),f=fract(p/cs);float a=kh(i);
      vec3 q=a<.2?vec3(.21,.32,.075):a<.4?vec3(.13,.24,.055):a<.55?vec3(.27,.36,.09):a<.68?vec3(.27,.17,.08):a<.85?vec3(.1,.19,.05):vec3(.32,.38,.13);
      q*=.86+.28*kn(p*.05);float e=min(min(f.x,1.-f.x)*cs.x,min(f.y,1.-f.y)*cs.y);q=mix(vec3(.26,.27,.14),q,smoothstep(.4,1.6,e));
      float vil=smoothstep(.76,.82,kn(p*.0062+3.));vec2 h=floor(p/11.);q=mix(q,mix(vec3(.26,.26,.19),kh(h)>.5?vec3(.34,.15,.1):vec3(.4,.4,.38),step(.45,kh(h+7.))),vil*.85*step(.2,kh(h*1.3)));
      float fo=smoothstep(900.,1500.,p.x+kn(p*.006)*320.);q=mix(q,vec3(.055,.12,.04)*(.7+.7*kf(p*.03)),fo);
      float gr=smoothstep(480.,640.,p.x)*(1.-fo)*smoothstep(.5,.62,kf(vec2(p.x*.0025,p.y*.011)));q=mix(q,vec3(.42,.36,.27)*(.8+.4*kn(p*.2)),gr*.8);diffuseColor.rgb=q;}`); };
    const f = new THREE.Mesh(g, m); f.receiveShadow = false; scene.add(f); }

  /* ---------- 大武山脈：三層山脊 ---------- */
  [[1350, 520, 210, 1], [1900, 700, 380, 2], [2500, 700, 500, 3]].forEach(([R, D, H, s]) => {
    const na = LOW ? 150 : 280, nd = LOW ? 26 : 44, pos = [], idx = [], col = [], c = new THREE.Color(), lo = new THREE.Color('#24401f'), hi = new THREE.Color('#3f5c4c'), rk = new THREE.Color('#8b8d84');
    for (let j = 0; j <= nd; j++) for (let i = 0; i <= na; i++) {
      const a = (i / na - 0.5) * 2.9, t = j / nd, rad = R + D * t, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      let q = 0, am = 0.55, f = 0.0021 / (1 + s * 0.12); for (let o = 0; o < 6; o++) { const v = 1 - Math.abs(2 * noise(x * f + s * 17, z * f + s * 9) - 1); q += v * v * am; am *= 0.47; f *= 2.08; }
      const peak = 1 + 0.5 * Math.exp(-(((a - 0.16) / 0.34) ** 2)) * (s > 1 ? 1 : 0.2), e = Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.8 * (1 - 0.75 * smooth(1.05, 1.45, Math.abs(a))), y = H * q * e * peak + 40 * e; pos.push(x, y, z);
      c.copy(lo).lerp(hi, clamp(y / 420, 0, 1)).lerp(rk, smooth(420, 760, y) * 0.5).multiplyScalar(0.75 + 0.5 * noise(x * 0.02, z * 0.02)); col.push(c.r, c.g, c.b);
      if (i < na && j < nd) { const p = j * (na + 1) + i, k = p + na + 1; idx.push(p, p + 1, k, p + 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), 0.05, 0.9)));
  });

  /* ---------- 帶狀物：溪流、砂礫、古河道示意 ---------- */
  const ribbon = (pts, w, y, seg = 120) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), pos = [], uv = [], idx = [], p = new THREE.Vector3(), t = new THREE.Vector3(); for (let i = 0; i <= seg; i++) { const u = i / seg; c.getPointAt(u, p); c.getTangentAt(u, t); const ww = typeof w === 'function' ? w(u) : w; for (const s of [-1, 1]) { const x = p.x - t.z * s * ww / 2, z = p.z + t.x * s * ww / 2; pos.push(x, fanH(x, z) + y + (x > 420 ? 2 : 0), z); uv.push(u * c.getLength(), s * 0.5 + 0.5); } if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const RV = [[1420, -250], [1000, -330], [640, -250], [320, -215], [60, -196], [-160, -212], [-420, -190], [-650, -235]];
  const flowU = { t: { value: 0 }, k: { value: 0 } };
  scene.add(new THREE.Mesh(ribbon(RV, (u) => 74 + Math.sin(u * 40) * 14, 0.05), grain(new THREE.MeshStandardMaterial({ color: '#a89d8a', roughness: 1, side: 2 }), 0.7, 0.6)));
  const wn = canvasTex(256, 256, (g, w, h) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const f = (a, b) => { const u = x / w, v = y / h; return lerp(lerp(fbm(a, b, 3), fbm(a - 8, b, 3), u), lerp(fbm(a, b - 8, 3), fbm(a - 8, b - 8, 3), u), v); }, a = x / 32, b = y / 32, e = 0.03; const i = (y * w + x) * 4, k = f(a, b); d.data.set([128 + (f(a + e, b) - k) * 2600, 128 + (f(a, b + e) - k) * 2600, 235, 255], i); } g.putImageData(d, 0, 0); }, { repeat: [1, 1], srgb: false });
  const waterMat = (rx, ry, c = '#3f6f78') => { const t = wn.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; upd.push((dt) => { t.offset.x -= dt * 0.12; }); return new THREE.MeshStandardMaterial({ color: c, roughness: 0.12, metalness: 0.25, normalMap: t, normalScale: new THREE.Vector2(0.6, 0.6), side: 2 }); };
  for (const [o, w] of [[-14, 9], [9, 13], [24, 5]]) scene.add(new THREE.Mesh(ribbon(RV.map(([x, z], i) => [x, z + o + Math.sin(i * 2.3 + o) * 8]), w, 0.16), waterMat(0.12, 1)));
  const fanMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: flowU, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,k;varying vec2 v;void main(){float d=fract(v.x*.012-t*.35);float e=smoothstep(0.,.3,v.y)*smoothstep(1.,.7,v.y);gl_FragColor=vec4(.35,.78,1.,k*e*(.22+.75*smoothstep(.3,1.,d)));}' });
  const fan = new THREE.Group(); for (const e of [-620, -420, -90, 120, 330, 560]) fan.add(new THREE.Mesh(ribbon([[1380, -140], [980, -140 + (e + 140) * 0.42], [560, -140 + (e + 140) * 0.8], [150, e], [-260, e * 1.12]], 15, 7, 90), fanMat)); scene.add(fan);
  upd.push((dt) => { flowU.t.value += dt; flowU.k.value += ((W.showFan ? 1 : 0) - flowU.k.value) * Math.min(1, dt * 2); fan.visible = flowU.k.value > 0.01; });

  /* ---------- 道路、圳溝 ---------- */
  { const b = new Batch(), A = '#5c5d5c'; b.box(640, 0.06, 7.4, A, [0, 0.03, 0]).box(5, 0.05, 316, A, [-25, 0.025, 162]).box(5, 0.05, 316, A, [-25, 0.025, -162]); for (let x = -316; x < 316; x += 8) b.box(3.2, 0.01, 0.14, '#f0c94a', [x, 0.068, 0]); for (const z of [-3.3, 3.3]) b.box(640, 0.01, 0.1, '#eee', [0, 0.066, z]); b.box(168, 0.05, 4, '#a08f70', [80, 0.02, 9.6]).box(4, 0.05, 66, '#a08f70', [148, 0.02, -40]).box(3.4, 0.05, 54, '#a08f70', [74, 0.02, 32]);
    for (const [x0, x1] of [[-320, -29], [-21, 320]]) { const w = x1 - x0, c = (x0 + x1) / 2; for (const s of [-1, 1]) b.box(w, 0.65, 0.22, '#b4b2a9', [c, 0.3, -82 + 1.4 * s]); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.6), waterMat(w / 5, 0.6, '#47797a')); m.rotation.x = -Math.PI / 2; m.position.set(c, 0.42, -82); m.receiveShadow = true; scene.add(m); }
    b.box(1.8, 1.3, 0.2, '#8a8f8f', [4, 0.95, -82]).cyl(0.28, 0.28, 0.06, '#c8371f', [4, 1.8, -82], undefined, 'paint', 16); // 水門
    // 電線桿
    for (let x = -300; x <= 300; x += 42) { b.cyl(0.13, 0.17, 9, '#a5a39b', [x, 4.5, 5.4], undefined, 'matte', 8).box(0.1, 0.1, 1.9, '#77756f', [x, 8.4, 5.4]); for (const s of [-0.8, 0, 0.8]) b.tube([[x, 8.5, 5.4 + s], [x + 21, 7.9, 5.4 + s], [x + 42, 8.5, 5.4 + s]], 0.012, '#333', 'matte', 6, 3); }
    b.build(scene, { cast: !LOW }); }

  /* ---------- 作物田區 ---------- */
  const ridge = ({ x0, x1, z0, z1 }, alongX = false) => { const w = x1 - x0, d = z1 - z0, n = Math.round((alongX ? d : w) / 0.25), g = new THREE.PlaneGeometry(w, d, alongX ? 1 : n, alongX ? n : 1); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = alongX ? p.getZ(i) - z0 : p.getX(i) - x0 - 1, k = Math.abs(((u + 1000) % 2) - 1); p.setY(i, 0.03 + 0.25 * smooth(0.28, 0.72, k)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, soilMat); m.receiveShadow = true; scene.add(m); };
  const soilMat = grain(new THREE.MeshStandardMaterial({ color: '#87503a', roughness: 1 }), 4, 0.5);
  const gB = burdockTop(1), gS = scallion(), gJ = jicama(), gM = greenManure(), G = W.grow = { top: { value: 1 }, manure: { value: 0 }, yellow: { value: 0 } }, one = { value: 1 };
  const mB = plantMaterial({}, G.top, 0.05, G.yellow), mS = plantMaterial({}, one, 0.08), mJ = plantMaterial({}, one, 0.04), mM = plantMaterial({}, G.manure, 0.08);
  const dens = LOW ? 1.5 : 1, near = []; upd.push(() => near.forEach(([m, x, z, n]) => { const d = Math.hypot(W.cam.x - x, W.cam.y, W.cam.z - z); m.castShadow = d < 62; m.count = n * (W.lite ? 0.6 : 1) * (d < 85 ? 1 : d < 140 ? 0.6 : 0.35) | 0; }));
  const fill = (P, geo, mat, sx, sz, s0 = 0.85) => { const ms = []; for (let x = P.x0 + 1; x < P.x1; x += 2) for (const o of sx) for (let z = P.z0 + 0.6; z < P.z1 - 0.3; z += sz * dens) ms.push(mat4(x + o + (r() - 0.5) * 0.12, 0.26, z + (r() - 0.5) * 0.15, r() * 6.28, s0 + r() * 0.32)); for (let i = ms.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [ms[i], ms[j]] = [ms[j], ms[i]]; } const im = instanced(geo, mat, ms, { cast: !LOW }); if (!LOW) near.push([im, (P.x0 + P.x1) / 2, (P.z0 + P.z1) / 2, ms.length]); return im; };
  const plots = PLOTS.map((P) => { ridge(P); const c = { burdock: fill(P, gB, mB, [0], 0.95), scallion: fill(P, gS, mS, [-0.22, 0.22], 0.62, 1), jicama: fill(P, gJ, mJ, [0], 0.85, 1), manure: fill(P, gM, mM, [-0.25, 0.25], 1, 0.85) }; Object.values(c).forEach((m) => { m.visible = false; scene.add(m); }); const s = sign('牛蒡', { w: 2.6, h: 0.9 }); s.position.set(P.x0 + 2, 1.7, -8.4); return { P, c, crop: null }; });
  // 田區告示牌（隨輪作更新）
  const boards = plots.map(({ P }) => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 224; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 0.08), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })), x = P.x1 - 4; m.position.set(x, 1.9, -8.2 - 2.6); m.castShadow = true; scene.add(m); const b = new Batch(); for (const s of [-1.3, 1.3]) b.box(0.1, 1.9, 0.1, '#7a5638', [x + s, 0.95, -10.86]); b.build(scene); return { cv, t }; });
  const BC = { burdock: ['大寶 牛蒡', '#7a4a2a', 'Burdock・10–11 月播種'], scallion: ['蔥寶 青蔥', '#2f7a4b', 'Scallion・分株移植'], jicama: ['薯寶 豆薯', '#7a4a90', 'Yam bean・9 月播種'] };
  W.setRotation = (arr) => plots.forEach((p, i) => { p.crop = arr[i]; const [n, c, s] = BC[arr[i]], g = boards[i].cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 512, 224); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 96px ${FONT}`; g.fillText(n, 256, 112); g.font = `500 40px ${FONT}`; g.fillText(s, 256, 182); boards[i].t.needsUpdate = true; W.refreshCrops(); });
  W.cropAt = (i) => plots[i].crop;
  W.refreshCrops = () => plots.forEach((p) => { for (const k in p.c) p.c[k].visible = k === p.crop && !(k === 'burdock' && W.gday < 0); p.c.manure.visible = p.crop === 'burdock' && W.gday >= -140 && W.gday < -90; });

  /* ---------- 地下剖面 ---------- */
  const pit = W.pit = new THREE.Group(); scene.add(pit); const top = 0.22, PW = PIT.x1 - PIT.x0, PH = PIT.d + top;
  const wallTex = (wpx, metres) => canvasTex(wpx, Math.round(wpx * PH / metres), (g, w, h) => {
    const s = w / metres, Y = (m) => (top + m) * s, rr = rng(metres * 7 | 0), L = [[-0.3, '#4e2a1c'], [0.35, '#a5482c'], [1.2, '#a8703a'], [2.3, '#6f7f86'], [2.47, '#7d6a55']];
    L.forEach(([y, c]) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y < 0 ? 0 : Y(y) + (noise(x / s * 0.9, y * 9) - 0.5) * s * 0.16 + (noise(x / s * 5, y * 3) - 0.5) * s * 0.04); g.lineTo(w, h); g.fill(); });
    for (let i = 0; i < w * 14; i++) { const x = rr() * w, y = rr() * h, q = rr(); g.fillStyle = q > 0.6 ? 'rgba(255,190,140,.13)' : q > 0.25 ? 'rgba(30,8,2,.16)' : 'rgba(210,90,50,.16)'; const z = s * (0.004 + rr() * 0.014); g.fillRect(x, y, z, z); }
    for (let i = 0; i < metres * 26; i++) { const x = rr() * w, y = Y(0.45 + Math.sqrt(rr()) * 1.8); g.fillStyle = rr() > 0.45 ? 'rgba(28,18,20,.6)' : 'rgba(150,48,20,.6)'; g.beginPath(); g.ellipse(x, y, s * (0.008 + rr() * 0.025), s * (0.006 + rr() * 0.014), rr() * 3, 0, 7); g.fill(); } // 鐵錳斑
    for (let i = 0; i < metres * 60; i++) { const y = 2.5 + rr() * 0.5, z = s * (0.02 + rr() * 0.07), v = 105 + rr() * 90 | 0, x = rr() * w; g.fillStyle = 'rgba(20,14,10,.4)'; g.beginPath(); g.ellipse(x + 1, Y(y) + 2, z * 1.06, z * 0.75, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${v * 0.95 | 0},${v * 0.86 | 0})`; g.beginPath(); g.ellipse(x, Y(y), z, z * 0.68, rr(), 0, 7); g.fill(); }
    { const k = g.createLinearGradient(0, 0, w, 0); k.addColorStop(0, 'rgba(25,8,2,.3)'); k.addColorStop(0.5, 'rgba(120,60,30,0)'); k.addColorStop(1, 'rgba(255,190,120,.2)'); g.fillStyle = k; g.fillRect(0, 0, w, Y(2.3)); } // 田頭色暗、田尾色亮
    for (let i = 0; i < metres * 9; i++) { g.strokeStyle = 'rgba(225,190,150,.28)'; g.lineWidth = s * 0.004; g.beginPath(); let x = rr() * w, y = Y(rr() * 0.28); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += (rr() - 0.5) * s * 0.1, y += rr() * s * 0.06); g.stroke(); }
  });
  { const tw = wallTex(LOW ? 2048 : 4096, PW), wall = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH, 160, 24), new THREE.MeshStandardMaterial({ map: tw, bumpMap: tw, bumpScale: 3, roughness: 1 })), p = wall.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (noise(p.getX(i) * 2.1 + 50, p.getY(i) * 2.6 + 9) - 0.5) * 0.09); wall.geometry.computeVertexNormals(); wall.position.set((PIT.x0 + PIT.x1) / 2, top - PH / 2, PIT.z0); wall.receiveShadow = true; pit.add(wall);
    const ts = wallTex(1024, 7), sm = new THREE.MeshStandardMaterial({ map: ts, roughness: 1 }); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7, PH), sm); m.rotation.y = -s * Math.PI / 2; m.position.set(s > 0 ? PIT.x1 : PIT.x0, top - PH / 2 - 0.22, -15.5); m.receiveShadow = true; pit.add(m); }
    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), sm); s2.rotation.y = Math.PI; s2.position.set(30, top - PH / 2 - 0.22, PIT.z1); pit.add(s2);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(PW, 7), grain(new THREE.MeshStandardMaterial({ color: '#8f8371', roughness: 1 }), 9, 0.7)); fl.rotation.x = -Math.PI / 2; fl.position.set(30, -PIT.d, -15.5); pit.add(fl);
    const wt = new THREE.Mesh(new THREE.PlaneGeometry(PW, 7), Object.assign(waterMat(6, 2, '#3f8fa8'), { transparent: true, opacity: 0.72 })); wt.rotation.x = -Math.PI / 2; wt.position.set(30, -2.78, -15.5); pit.add(wt);
    const aq = new THREE.Mesh(new THREE.PlaneGeometry(PW, 0.54), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: flowU, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float t;varying vec2 v;${GLSL_NOISE}void main(){float n=kf(vec2(v.x*22.+t*.55,v.y*5.+kn(vec2(v.x*9.,t*.2))));float s=smoothstep(.45,.8,n);gl_FragColor=vec4(mix(vec3(.05,.3,.5),vec3(.45,.85,1.),s),(.24+.5*s)*smoothstep(1.,.75,v.y));}` })); aq.position.set(30, -2.74, PIT.z0 + 0.07); aq.renderOrder = 2; pit.add(aq);
    // 刻度尺
    const rl = canvasTex(128, 1024, (g, w, h) => { g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, w, h); g.fillStyle = '#23180f'; g.font = `700 34px ${FONT}`; g.textAlign = 'right'; for (let i = 0; i <= 23; i++) { const y = i / 23 * (h - 12) + 6; g.fillRect(0, y - 2, i % 5 ? 22 : 44, 4); if (i % 5 === 0) g.fillText(i * 10 + '', 122, clamp(y + 12, 30, h - 6)); } g.fillStyle = '#b5482a'; g.fillRect(0, h / 2.3 - 2, w, 5); g.fillRect(0, h / 1.15 - 6, w, 5); });
    for (const x of [18.45, 31.9]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.3, 0.03), new THREE.MeshStandardMaterial({ map: rl, roughness: 0.7 })); m.position.set(x, top - 1.15, PIT.z0 + 0.09); pit.add(m); }
    [['耕作表土', 'Plough layer 0–35 cm', 0.06, '#4e2a1c'], ['紅土砂', 'Red sand soil 35–120 cm', -0.62, '#a5482c'], ['黃棕老沖積層・鐵錳結核', 'Fe-Mn nodules 120–230 cm', -1.6, '#8a5626'], ['不透水黏土層', 'Waterproof clay', -2.18, '#4f5d63'], ['受壓含水層 30–120 m（深度縮短）', 'Confined aquifer, depth shortened', -2.6, '#2a6484']].forEach(([a, c, y, bg]) => { for (const x of [26.95, 40.9]) { const s = sign(a, { w: 1.15, h: 0.3, bg, sub: c, px: 420 }); s.position.set(x, y - 0.12, PIT.z0 + 0.13); pit.add(s); } });
    // 圍欄
    const b = new Batch(); for (let x = PIT.x0; x <= PIT.x1; x += 3) for (const y of [0.55, 1]) b.cyl(0.03, 0.03, 0.01, '#e0a321', [x, y, PIT.z1 + 0.3]); for (const x of [PIT.x0 - 0.3, PIT.x1 + 0.3]) { for (const z of [-18.6, -15.4, -12.2]) b.cyl(0.04, 0.04, 1.05, '#8b5e3c', [x, 0.52, z], undefined, 'matte', 7); for (const y of [0.55, 0.98]) b.cyl(0.03, 0.03, 6.5, '#a5764c', [x, y, -15.4], [Math.PI / 2, 0, 0], 'matte', 6); } b.box(PW, top, 1.45, '#8a4a30', [30, top / 2 - 0.005, -19.76]).build(scene); }
  // 剖面作物
  const R = [], T = { b: [], j: [], s: [], m: [] };
  for (let i = 0; i < 8; i++) { R.push([19.3 + i * 0.98, burdockRoot({ seed: 30 + i, r: 0.019 + r() * 0.004, color: '#6e4830', hairs: 22 }), 0.93 + r() * 0.12]); T.b.push([19.3 + i * 0.98, 1]); }
  for (let i = 0; i < 3; i++) { R.push([28 + i * 0.95, burdockRoot({ seed: 60 + i, r: 0.018, color: '#dcbf96', hairs: 16 }), 0.86 + r() * 0.1]); T.b.push([28 + i * 0.95, 0.94]); }
  R.push([30.9, burdockRoot({ seed: 70, r: 0.02, color: '#6e4830', fork: true, wob: 0.09 }), 0.55, 0.5]); T.b.push([30.9, 0.72]);
  const roots = R.map(([x, g, s, max = 9]) => { const m = new THREE.Mesh(g, MAT.matte); m.position.set(x, top + 0.02, PIT.z0 + 0.075); m.userData.s = s; m.userData.max = max; m.castShadow = true; pit.add(m); return m; });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(jicamaRoot(), MAT.matte); m.position.set(33 + i * 0.8, top + 0.02, PIT.z0 + 0.1); m.rotation.y = i; m.castShadow = true; pit.add(m); T.j.push([33 + i * 0.8, 1]); }
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(scallionRoot(), MAT.matte); m.position.set(36.6 + i * 0.36, top, PIT.z0 + 0.06); pit.add(m); T.s.push([36.6 + i * 0.36, 0.95]); }
  const demo = (g, m, l) => { const im = instanced(g, m, l.map(([x, s], i) => mat4(x, top, PIT.z0 - 0.02, i * 1.3, s))); scene.add(im); };
  const rootG = { value: 1 }; demo(burdockTop(12, 2), plantMaterial({}, G.top, 0.04, G.yellow), T.b); demo(gJ, mJ, T.j); demo(gS, mS, T.s); void rootG;
  [['柳川黑牛蒡', 22.7, '#4a2d1e', 'Yanagawa', -2.12], ['美白牛蒡', 28.95, '#9c7a48', 'White type', -2.05], ['未深耕約 50 公分', 30.95, '#7a3325', 'No deep plough: 50 cm', -0.72], ['豆薯', 34.2, '#7a4a90', 'Yam bean', -0.72], ['青蔥', 38, '#2f7a4b', 'Scallion', -0.5]].forEach(([t, x, bg, e, y]) => { const w = Math.min(1.2, t.length * 0.18 + 0.25), s = sign(t, { w, h: 0.3, bg, px: 340, sub: e }); s.position.set(x, y, PIT.z0 + 0.14); s.userData.up = 1; pit.add(s); });
  // 滲流水滴
  { const n = LOW ? 60 : 150, p = new Float32Array(n * 3), a = new THREE.BufferAttribute(p, 3), g = new THREE.BufferGeometry(); g.setAttribute('position', a); const pt = new THREE.Points(g, new THREE.PointsMaterial({ color: '#8fd8ff', size: 0.045, map: dot, transparent: true, depthWrite: false, opacity: 0.85 })); pt.frustumCulled = false; pit.add(pt); upd.push((dt, t) => { if (!pit.visible) return; for (let i = 0; i < n; i++) { const u = (t * (0.07 + (i % 5) * 0.012) + i * 0.618) % 1; p[i * 3] = 18.6 + (i * 0.7548 % 1) * 22.8 + Math.sin(u * 14 + i) * 0.05; p[i * 3 + 1] = top - u * 2.2; p[i * 3 + 2] = PIT.z0 + 0.09; } a.needsUpdate = true; }); }
  const lid = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.1, 0.12, 7.1), grain(new THREE.MeshStandardMaterial({ color: '#7d8f4c', roughness: 1 }), 2.2, 0.5)); lid.position.set(30, -0.03, -15.5); lid.receiveShadow = true; scene.add(lid);
  W.under = 0; W.setUnderground = (on) => { W.underOn = on; };
  upd.push((dt) => { W.under += clamp((W.underOn ? 1 : 0) - W.under, -dt * 0.9, dt * 0.9); const k = smooth(0, 1, W.under); lid.scale.z = Math.max(0.001, 1 - k); lid.position.z = -15.5 + 3.55 * k; lid.visible = k < 0.995; pit.visible = k > 0.001; });

  W.setGrowth = (d) => { W.gday = d; G.top.value = Math.max(0.001, topHeight(d) / 100); G.manure.value = d >= -140 && d < -90 ? smooth(-142, -108, d) * (1 - 0.7 * smooth(-97, -90, d)) + 0.01 : 0.001; G.yellow.value = 0.42 * smooth(158, 180, d); const l = rootLength(d) / 100, q = rootGirth(d); roots.forEach((m) => { m.visible = l > 0.01; m.scale.set(q, clamp(l * m.userData.s, 0.01, m.userData.max), q); }); W.refreshCrops(); };
  W.gday = 150; W.setRotation(['burdock', 'scallion', 'jicama']); W.setGrowth(150);

  /* ---------- 大力蔘溫室內的有機牛蒡（棚架見 landmarks.js） ---------- */
  { const P = { x0: 152, x1: 196, z0: -73, z1: -19 }; ridge(P, true); const ms = []; for (let z = -72; z < -19.5; z += 2) for (let x = 153; x < 195.5; x += 0.95 * dens) ms.push(mat4(x, 0.26, z, r() * 6, 0.62 + r() * 0.22)); for (let i = ms.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [ms[i], ms[j]] = [ms[j], ms[i]]; } const om = instanced(burdockTop(3, 0), plantMaterial({}, one, 0.05), ms, { cast: !LOW }); scene.add(om); if (!LOW) near.push([om, 174, -46, ms.length]);
    const fl = new Batch(); fl.cyl(0.006, 0.008, 0.4, '#5d8a3c', [0, 0.2, 0], undefined, 'matte', 3); for (let i = 0; i < 6; i++) fl.add(new THREE.CircleGeometry(0.045, 5), '#fff', [Math.cos(i * 1.047) * 0.06, 0.4, Math.sin(i * 1.047) * 0.06], [-1.4, 0, 0]); fl.add(new THREE.SphereGeometry(0.028, 6, 5), '#f0b429', [0, 0.41, 0]); const fg = fl.geometry(), fm = [], fc = []; for (let i = 0; i < (LOW ? 260 : 800); i++) { const e = i % 4; fm.push(mat4(e < 2 ? 151 + r() * 46 : e === 2 ? 149.6 + r() * 1.6 : 196.8 + r() * 1.6, 0, e < 2 ? (e ? -74.4 - r() * 1.6 : -18 + r() * 1.8) : -75 + r() * 58, r() * 6, 0.8 + r() * 0.7)); fc.push(new THREE.Color(['#ffffff', '#ffd9ec', '#ffe07a', '#e6d4ff'][i % 4])); } scene.add(instanced(fg, plantMaterial({}, one, 0.1), fm, { colors: fc, cast: false }));
    const b = new Batch(); for (let i = 0; i < 12; i++) { const x = 157 + (i % 4) * 11, z = -65 + Math.floor(i / 4) * 18; b.cyl(0.02, 0.02, 1.7, '#a5764c', [x, 0.85, z], undefined, 'matte', 5).box(0.3, 0.42, 0.012, '#ffd400', [x, 1.55, z], undefined, 'paint'); const o = new THREE.Object3D(); o.position.set(x, 0, z); scene.add(o); if (i % 2) clickable(o, 'object', 'flytrap', [0.9, 2, 0.9], [0, 1.1, 0]); }
    for (const s of [-2.2, 2.2]) b.box(0.12, 2.6, 0.12, '#7a5638', [174 + s, 1.3, -16.6]); b.build(scene); const s = sign('大力蔘溫室有機牛蒡田', { w: 5.4, h: 1.2, bg: '#2f7a4b', sub: 'Delisen Organic Greenhouse', px: 120 }); s.position.set(174, 2.1, -16.5); scene.add(s); }

  /* ---------- 土壤監測站 ---------- */
  { const b = new Batch(); b.at(44.6, 0, -14.5); b.cyl(0.07, 0.07, 3.2, '#d5d9da', [0, 1.6, 0], undefined, 'metal').box(1, 0.04, 0.7, '#1d3252', [0, 3.2, 0], [0.45, 0, 0], 'paint').box(0.5, 0.6, 0.3, '#eef0ee', [0, 1.1, -0.1], undefined, 'paint').cyl(0.03, 0.03, 0.8, '#ddd', [0.4, 2.9, 0], [0, 0, 1.57], 'metal'); for (let i = 0; i < 3; i++) b.add(new THREE.SphereGeometry(0.07, 8, 6), '#333', [0.8 + Math.cos(i * 2.1) * 0.16, 2.95, Math.sin(i * 2.1) * 0.16]); b.box(2.3, 1.38, 0.08, '#20262a', [0, 2, 0.16], undefined, 'paint').build(scene);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 288; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; W.live.soil = { cv, tex }; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 1.22), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(44.6, 2, -14.28); scene.add(m); const o = new THREE.Object3D(); o.position.set(44.6, 0, -14.5); scene.add(o); clickable(o, 'object', 'sensor', [2.6, 3.4, 1.2], [0, 1.7, 0]); }

  /* ---------- 建築與機具 ---------- */
  const M = W.machines = createMachines(scene, clickable), B = createBuildings(scene, M.on, clickable, W.live), line = createLine(scene, M.on, clickable); upd.push(M.update, B.update, line); if (!LOW) upd.push(() => { M.crop.castShadow = Math.hypot(W.cam.x - 40, W.cam.y, W.cam.z - 32) < 62; });

  /* ---------- 種子帶示範畦：土壟、白色帶子、種子與捲盤 ---------- */
  { const b = new Batch(); b.at(88, 0, 47.6); b.add(new THREE.CylinderGeometry(0.58, 0.58, 56, 16, 1, false, 0, Math.PI), '#8a4a30', [21.5, 0.02, 0], [0, 0, Math.PI / 2], 'matte', [0.62, 1, 1]);
    b.box(11.4, 0.012, 0.11, '#f6f4ea', [-0.5, 0.385, 0]); for (let i = 0; i < 28; i++) b.add(new THREE.SphereGeometry(0.03, 7, 5), '#3a2415', [-6 + i * 0.41, 0.4, 0], undefined, 'matte', [1.5, 0.7, 0.8]);
    b.cyl(0.34, 0.34, 0.1, '#f6f4ea', [5.6, 0.72, 0], [Math.PI / 2, 0, 0], 'matte', 24); for (const s of [-1, 1]) b.cyl(0.42, 0.42, 0.03, '#d8a51e', [5.6, 0.72, 0.08 * s], [Math.PI / 2, 0, 0], 'paint', 24).cyl(0.025, 0.025, 1.5, '#555', [6.1, 0.85, 0.2 * s], [0, 0, -0.9], 'metal', 6).cyl(0.2, 0.2, 0.06, '#222', [5.6, 0.36, 0.24 * s], [Math.PI / 2, 0, 0], 'rubber', 16); b.build(scene);
    const s = sign('種子帶', { w: 2, h: 0.8, bg: '#a8462a', sub: 'Seed tape: evenly spaced', px: 160 }); s.position.set(83.4, 1.5, 48.8); scene.add(s); const p = new Batch(); for (const q of [-0.8, 0.8]) p.box(0.07, 1.4, 0.07, '#7a5638', [83.4 + q, 0.7, 48.75]); p.build(scene); const o = new THREE.Object3D(); o.position.set(88, 0, 47.6); scene.add(o); clickable(o, 'object', 'seeder', [13.5, 1.5, 1.6], [0, 0.6, 0]); }

  /* ---------- 樹木 ---------- */
  const blocked = (x, z) => (Math.abs(z) < 9) || (Math.abs(x + 25) < 6) || (x > 4 && x < 202 && z > -79 && z < 112) || Math.abs(z - 176) < 24 || (x > 262 && x < 312) || Math.hypot(x + 80, z + 19) < 15 || (x > -78 && x < -22 && z > -60 && z < -26) || (x > -128 && x < -96 && z > -56 && z < -24) || (x > -96 && x < -44 && z > 34 && z < 90) || (x > -34 && x < 6 && z > 8 && z < 46) || Math.abs(z + 82) < 3 || (z < -160 && z > -250) || B.spots.some(([a, b]) => Math.hypot(a - x, b - z) < 9.5);
  const trees = []; for (let i = 0; i < 700 && trees.length < (LOW ? 90 : 210); i++) { const x = (r() - 0.5) * 620, z = (r() - 0.5) * 620; if (!blocked(x, z) && fbm(x * 0.012, z * 0.012, 3) > 0.42) trees.push([x, z, 0.75 + r() * 0.7]); }
  for (const [x, z] of [[-42, 40], [-44, 88], [-100, 40], [-98, 94], [-128, -54], [-94, -52], [-4, 40], [-34, 20], [2, -30]]) trees.push([x, z, 0.8 + r() * 0.4]); for (const [x, z] of [[84, 74], [84, 84], [84, 94], [140, 72], [140, 104], [150, 68], [182, 72], [9, 192], [9, 201], [31, 203], [39, 196]]) trees.push([x, z, 0.8 + r() * 0.3]); broadTrees(scene, trees);
  const bt = []; for (let x = 8; x < 200; x += 4.5) bt.push([x, -87 - (x % 2), 0.85 + r() * 0.3]); for (let i = 0; i < (LOW ? 60 : 150); i++) bt.push([205 + (i % 15) * 3.4, -70 + Math.floor(i / 15) * 4, 0.8 + r() * 0.35]); for (let z = 60; z < 110; z += 5) bt.push([7 + (z % 3), z, 0.9]); palms(scene, bt, 'betel');
  const co = []; for (let i = 0; i < 26; i++) { const x = -300 + r() * 560, z = [-14, 12, 100, 140][i % 4] + r() * 5; if (!blocked(x, z)) co.push([x, z, 0.8 + r() * 0.35]); } co.push([-128, -30, 1], [-46, 78, 0.9], [-9, 14, 0.8]); palms(scene, co, 'coco');
  { const bush = canopyGeo(40, { n: 26, blobs: [[0, 0.45, 0, 0.62]], card: 0.9 }), ms = []; for (let i = 0; i < 240; i++) { const x = (r() - 0.5) * 600, z = (r() - 0.5) * 420; if (!blocked(x, z)) ms.push(mat4(x, 0, z, r() * 6, 0.7 + r())); } for (let x = -124; x < -100; x += 1.6) ms.push(mat4(x, 0, -52.5, x, 0.9)); scene.add(instanced(bush, canopyMat, ms)); }
  // 路邊與田埂草叢
  { const gs = []; for (let i = 0; i < 9; i++) gs.push(tint(new THREE.PlaneGeometry(0.03, 0.34, 1, 2).translate(0, 0.17, 0).rotateX(0.3 * Math.sin(i)).rotateY(i * 0.7).translate(Math.cos(i * 2) * 0.09, 0, Math.sin(i * 2) * 0.09), i % 2 ? '#6d8d3b' : '#94a95a')); const ms = [], n = LOW ? 900 : 4200; for (let i = 0; i < n; i++) { const k = i % 6, x = k < 3 ? r() * 200 : -30 - r() * 100, z = [-10.4, 5.4, 11.9, -5.2, 5.6, 53][k] + (r() - 0.5) * (k ? 1.6 : 2.6); if ((x > 16 && x < 44 && k === 0 && z < -11.6) || (k === 5 && x < -40 && x > -96)) continue; ms.push(mat4(x, 0, z, r() * 6, 0.6 + r() * 0.9)); } scene.add(instanced(mergeGeometries(gs), plantMaterial({}, one, 0.2), ms, { cast: false })); }

  /* ---------- 人物 ---------- */
  const P = (key, x, z, ry, o, y = 0) => { const g = makePerson(o); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); W.people.push(g); if (key) { const tall = 1.95 * (o.scale ?? 1); clickable(g, 'person', key, [0.9, tall, 0.9], [0, tall / 2, 0]); if (!W.tags.some((t) => t.key === key)) W.tags.push({ key, obj: g, h: 2.05 * (o.scale ?? 1) }); } return g; };
  P('youth', 14.8, -21, 0.4 - 0.9, { shirt: '#2f7a4b', hat: 'cap', hatColor: '#e0a321', pants: '#37485a', anim: 'look', prop: 'tablet', bootsHigh: true, boots: '#1f3d2e' });
  P('elder', 60.6, 69.4, -0.4, { shirt: '#e9e2cf', sleeveLong: true, hat: 'cone', pants: '#5a5146', skin: '#b97c55', hair: '#ddd', anim: 'hoe', prop: 'hoe', bootsHigh: true, boots: '#1f3d2e' });
  P('lan', -116.4, -44.62, 0, { shirt: '#6f8fc0', apron: '#f4efe2', hat: 'scarf', hatColor: '#3f6fa8', anim: 'roll', long: true, prop: 'spatula' }, 0.27); P('cakemom', -110.2, -44.62, 0, { shirt: '#c95d73', apron: '#f4efe2', hat: 'scarf', hatColor: '#b5482a', anim: 'roll', long: true }, 0.27);
  P('cakemom', -108.2, -44.62, 0, { shirt: '#4f7fae', apron: '#e9c86a', hat: 'scarf', hatColor: '#2f7a4b', anim: 'knead', bun: true, skin: '#d29a72' }, 0.27);
  P('worker', -51.6, -42.25, Math.PI, { shirt: '#eef3f5', sleeveLong: true, hat: 'work', mask: true, apron: '#2d6f8f', pants: '#dfe6ea', boots: '#f2f2f2', bootsHigh: true, anim: 'sort' }, 0.17); P('worker', -53.6, -44.8, 0, { shirt: '#eef3f5', sleeveLong: true, hat: 'work', mask: true, apron: '#2d6f8f', pants: '#dfe6ea', boots: '#f2f2f2', bootsHigh: true, anim: 'sort' }, 0.17);
  P('teacher', 15.4, -14, 1.2, { shirt: '#d8842f', pants: '#2d3b4e', long: true, glasses: true, anim: 'point' });
  [['student', 13.6, -12.2, '#f3c23c', 0.78], ['student', 12.8, -14.6, '#f3c23c', 0.74], ['student', 14.2, -10.9, '#f3c23c', 0.8], ['student', 12.1, -12.6, '#f3c23c', 0.76]].forEach(([k, x, z, c, s], i) => P(k, x, z, 1.3 + i * 0.12, { shirt: '#f7f7f2', pants: '#2f4f86', hat: 'cap', hatColor: c, bag: ['#c8371f', '#2d6f8f', '#7a4a90', '#2f7a4b'][i], long: i % 2 === 1, scale: s, anim: i % 2 ? 'write' : 'look', prop: i % 2 ? 'note' : undefined }));
  // 種子帶播種的第二代母親（模型在播種機群組內）
  { const m = W.machines.mother; clickable(m, 'person', 'mother', [0.9, 1.95, 0.9], [0, 0.98, 0]); W.tags.push({ key: 'mother', obj: m, h: 2.05 }); }
  // 小小公民記者採訪隊
  P('reporter', 110.4, 81.4, 0.25, { shirt: '#2f7fb0', pants: '#2d3b4e', hat: 'cap', hatColor: '#e0a321', scale: 0.8, anim: 'report', prop: 'mic' }); P('reporter', 110.9, 85.2, Math.PI - 0.1, { shirt: '#e0a321', pants: '#2f4f86', scale: 0.78, anim: 'film', prop: 'camera', long: true }); P('reporter', 113.4, 83.4, -2.2, { shirt: '#f7f7f2', pants: '#2f4f86', hat: 'cap', hatColor: '#f3c23c', scale: 0.74, anim: 'write', prop: 'note' });
  P('student', 160.9, 81.4, 0.9, { shirt: '#f7f7f2', pants: '#2f4f86', hat: 'cap', hatColor: '#f3c23c', bag: '#7a4a90', scale: 0.78, anim: 'look' }); P('student', 171, 81.6, -0.8, { shirt: '#f7f7f2', pants: '#2f4f86', hat: 'cap', hatColor: '#f3c23c', bag: '#c8371f', scale: 0.76, anim: 'look', long: true });
  P(null, -82.6, -15.4, -2.4, { shirt: '#8a9a5b', pants: '#40423f', anim: 'look', bag: '#5b3a26' }); P(null, -77, -23.4, -2.6, { shirt: '#d8842f', pants: '#2d3b4e', anim: 'point', long: true });
  P('parent', -15.6, 27.7, Math.PI, { shirt: '#5d7f99', pants: '#40423f', glasses: true, anim: 'idle' }); P('parent', -14.8, 27.5, Math.PI + 0.2, { shirt: '#f08aa0', pants: '#5a78a8', long: true, scale: 0.66, anim: 'look' }); P(null, -13.6, 23.4, 0, { shirt: '#a8462a', apron: '#2f7a4b', hat: 'scarf', anim: 'talk', bun: true });
  P('student', -112.6, -43.3, -2.3, { shirt: '#7fc3d8', pants: '#3a5a86', scale: 0.7, anim: 'look', long: true }, 0.27); P('parent', -112.2, -42, 2.6, { shirt: '#8a9a5b', pants: '#4a4038', long: true, anim: 'idle' }, 0.27);
  P(null, 23, 191, 0.5, { shirt: '#c8371f', pants: '#37485a', bag: '#2d6f8f', hat: 'cap', hatColor: '#f3c23c', anim: 'look' }); P(null, 24.2, 191.6, -0.6, { shirt: '#e7c65a', pants: '#5a78a8', long: true, bag: '#7a4a90', anim: 'talk' }); P(null, 17, 194, 0.2, { shirt: '#5d8fb0', pants: '#444', anim: 'film', prop: 'camera' });
  P(null, -78, 57, -1.2, { shirt: '#b9a7c9', pants: '#5d5866', hair: '#cfcfcf', bun: true, anim: 'talk' }); P(null, -79.3, 57.4, 1.9, { shirt: '#7e8f7a', pants: '#4c4a44', hair: '#bbb', anim: 'talk' }); P(null, -82, 76.6, -2, { shirt: '#6f8fb0', pants: '#555', hat: 'cap', anim: 'idle' });
  upd.push((dt, t) => { for (const p of W.people) if (p.position.distanceToSquared(W.cam) < 90 * 90) animatePerson(p, t, dt); });
  W.act = (g, a = 'talk') => { g.userData.act = a; g.userData.actT = 7; };

  /* ---------- 白鷺鷥、蝴蝶、小貨車 ---------- */
  { const wing = (s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0.16, 0, 0, -0.16, 0, 0, 0.08, 0, 0.45 * s, -0.16, 0, 0.42 * s, -0.02, 0, 0.82 * s], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); g.computeVertexNormals(); return g; }, wm = new THREE.MeshStandardMaterial({ color: '#fff', side: 2, roughness: 0.8 }), bb = new Batch(); bb.add(new THREE.SphereGeometry(0.12, 10, 8), '#fff', undefined, undefined, 'cloth', [2.1, 0.9, 0.9]).tube([[0.22, 0.02, 0], [0.34, 0.12, 0], [0.4, 0.05, 0], [0.5, 0.1, 0]], 0.03, '#fff', 'cloth').add(new THREE.ConeGeometry(0.018, 0.16, 6), '#e0a321', [0.6, 0.1, 0], [0, 0, -1.57]).tube([[-0.15, -0.03, 0], [-0.6, 0, 0]], 0.012, '#333', 'cloth', 3, 4); const bg = bb.geometry();
    const birds = Array.from({ length: LOW ? 8 : 16 }, (_, i) => { const g = new THREE.Group(), a = new THREE.Mesh(wing(1), wm), c = new THREE.Mesh(wing(-1), wm); g.add(new THREE.Mesh(bg, MAT.cloth), a, c); g.scale.setScalar(1.1); scene.add(g); return { g, a, c, i }; });
    upd.push((dt, t) => birds.forEach(({ g, a, c, i }) => { const f = i < 9 ? 0 : 1, th = t * (f ? 0.07 : 0.055) + f * 2 - (i % 9) * 0.035, R = f ? 120 : 75, cx = f ? -40 : 90, cz = f ? 20 : -30, ox = ((i % 9) % 2 ? 1 : -1) * (i % 9) * 0.9; g.position.set(cx + Math.cos(th) * (R + ox), 20 + f * 10 + Math.sin(t * 0.4 + i) * 1.2, cz + Math.sin(th) * (R + ox) * 0.7); g.rotation.y = -th - Math.PI / 2; const w = Math.sin(t * 6 + i) * 0.55 * (0.4 + 0.6 * Math.max(0, Math.sin(t * 0.7 + i * 0.3))); a.rotation.x = -w; c.rotation.x = w; }));
    // 跟著曳引機找蟲吃的白鷺鷥
    const sb = new Batch(); sb.add(new THREE.SphereGeometry(0.13, 10, 8), '#fff', [0, 0.42, 0], [0, 0, 0.35], 'cloth', [1.9, 0.95, 0.85]).tube([[0.18, 0.5, 0], [0.3, 0.68, 0], [0.22, 0.82, 0], [0.32, 0.92, 0]], 0.032, '#fff', 'cloth').add(new THREE.ConeGeometry(0.02, 0.18, 6), '#e0a321', [0.43, 0.9, 0], [0, 0, -1.75]); for (const s of [-1, 1]) sb.cyl(0.012, 0.012, 0.36, '#2b2b2b', [0, 0.17, 0.05 * s], undefined, 'cloth', 4); const im = new THREE.InstancedMesh(sb.geometry(), MAT.cloth, 9); im.castShadow = true; im.frustumCulled = false; scene.add(im); const bp = Array.from({ length: 9 }, () => ({ x: 95 + r() * 6, z: 27 + r() * 6, dx: 6 + r() * 9, dz: (r() - 0.5) * 7, a: r() * 6 }));
    upd.push((dt, t) => { const q = M.tractor.position; bp.forEach((e, i) => { const tx = clamp(q.x - e.dx, 80, 137), tz = clamp(q.z + e.dz, 15, 49), dx = tx - e.x, dz = tz - e.z, l = Math.hypot(dx, dz), v = l > 3 || e.go ? (e.go = l > 0.6, Math.min(l * 0.8, 4)) : 0; if (v) { e.x += dx / l * v * dt; e.z += dz / l * v * dt; e.a = -Math.atan2(dz, dx); } im.setMatrixAt(i, mat4(e.x, 0.12 + (v ? Math.abs(Math.sin(t * 7 + i)) * 0.12 + (v > 2 ? 0.7 : 0) : 0), e.z, e.a + Math.sin(t * 0.5 + i) * 0.4, 1)); }); im.instanceMatrix.needsUpdate = true; });
    // 蝴蝶
    const bw = new THREE.CircleGeometry(0.09, 8); bw.translate(0.08, 0, 0); bw.rotateX(-Math.PI / 2); const bf = Array.from({ length: LOW ? 6 : 14 }, (_, i) => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: ['#fff4b0', '#ffffff', '#f2a341'][i % 3], side: 2 }), a = new THREE.Mesh(bw, m), c = new THREE.Mesh(bw, m); g.add(a, c); scene.add(g); return { g, a, c, x: 155 + r() * 38, z: i % 2 ? -17 : -44 + r() * 20 }; }); upd.push((dt, t) => bf.forEach(({ g, a, c, x, z }, i) => { g.position.set(x + Math.sin(t * 0.5 + i) * 2.5, 1.2 + Math.sin(t * 1.7 + i * 2) * 0.4, z + Math.cos(t * 0.4 + i * 1.7) * 2); g.rotation.y = t * 0.3 + i; const w = Math.abs(Math.sin(t * 13 + i)) * 1.2; a.rotation.z = w; c.rotation.z = Math.PI - w; }));
    // 載運牛蒡的小貨車
    const tk = new THREE.Group(), k = new Batch(); k.box(1.5, 1.3, 1.7, '#3b78b5', [1.7, 1.15, 0], undefined, 'paint').box(0.05, 0.6, 1.5, '#1f2c33', [2.46, 1.4, 0], [0, 0, 0.12], 'paint').box(0.8, 0.5, 1.72, '#1f2c33', [1.75, 1.42, 0], undefined, 'paint').box(3.2, 0.12, 1.75, '#3b78b5', [-0.8, 0.8, 0], undefined, 'paint'); for (const s of [-1, 1]) { k.box(3.2, 0.42, 0.06, '#3b78b5', [-0.8, 1.05, 0.86 * s], undefined, 'paint').box(0.05, 0.16, 0.3, '#fff6cf', [2.47, 0.85, 0.6 * s], undefined, 'glow'); for (const x of [1.6, -1.5]) k.cyl(0.36, 0.36, 0.24, '#222', [x, 0.36, 0.76 * s], [Math.PI / 2, 0, 0], 'rubber', 18).cyl(0.18, 0.18, 0.26, '#ccc', [x, 0.36, 0.76 * s], [Math.PI / 2, 0, 0], 'metal'); } for (let i = 0; i < 40; i++) k.cyl(0.03, 0.018, 1.2, i % 2 ? '#5a3a26' : '#7a5238', [-1.4 + (i % 2) * 1.2, 0.92 + Math.floor(i / 14) * 0.09, -0.7 + (i % 14) * 0.105], [0, 0, 1.57], 'matte', 6); k.build(tk); scene.add(tk); upd.push((dt, t) => { const L = 560, p = (t * 9) % (2 * L), f = p < L; tk.position.set(-280 + (f ? p : 2 * L - p), 0.06, f ? 1.8 : -1.8); tk.rotation.y = f ? 0 : Math.PI; }); }

  createLandmarks(scene, W, clickable, upd, { ribbon, waterMat, ridge, PLOTS, near });
  // 漫灌硬化：剖面表層 10 公分與田面同步變淡
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(PW, 0.12), new THREE.MeshStandardMaterial({ color: '#d8b48c', transparent: true, roughness: 1, map: canvasTex(2048, 16, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b4226'; for (let i = 0; i < 190; i++) g.fillRect(r() * w, 0, 1 + r() * 3, h); }) })); m.position.set(30, top - 0.06, PIT.z0 + 0.068); pit.add(m); const wet = new THREE.Color('#87503a'), hard = new THREE.Color('#c39a78'); upd.push(() => { m.material.opacity = W.crust * 0.95; m.visible = W.crust > 0.02; soilMat.color.copy(wet).lerp(hard, W.crust * 0.8); }); }
  W.cam = new THREE.Vector3(); W.update = (dt, t, cam) => { W.cam.copy(cam.position); windTime.value = t; skyU.t.value = t; for (const f of upd) f(dt, t); };
  return W;
}
