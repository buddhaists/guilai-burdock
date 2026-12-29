// 進入點：渲染迴圈、鏡頭、導覽流程、點擊互動與介面
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { STATIONS, PEOPLE, OBJECTS, PHASES, UI, lang, setLang, tr } from './content.js';
import { LOW, clamp } from './kit.js';
import { createWorld, PIT } from './world.js';
import { Ambience } from './audio.js';
import { Narrator } from './narration.js';
import { createPanels, progress } from './panels.js';

const $ = (s) => document.querySelector(s), gsap = window.gsap, icon = (n) => `<svg><use href="#i-${n}"/></svg>`;
const wait = () => new Promise((r) => setTimeout(r, 30));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// 把目前語言寫進所有帶 data-t（文字）與 data-l（無障礙標籤）的元素
function paint() {
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant-TW'; document.title = UI.docTitle;
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = UI[e.dataset.t]; }); document.querySelectorAll('[data-l]').forEach((e) => e.setAttribute('aria-label', UI[e.dataset.l]));
}
let relang = () => {}; // 場景就緒後，補上需要重建的介面
paint(); document.querySelectorAll('.langb').forEach((b) => b.addEventListener('click', () => { setLang(lang === 'zh' ? 'en' : 'zh'); paint(); relang(); }));
const say = (id, key) => { const e = $(id); if (e) { e.dataset.t = key; e.textContent = UI[key]; } };

async function boot() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' }); }
  catch { say('#go-tour', 'noGL'); say('.hint', 'noGLHint'); return; }
  let dpr = Math.min(devicePixelRatio, LOW ? 1.5 : 2); renderer.setPixelRatio(dpr); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; let shadowEvery = 2, tickN = 0;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, 0.12, 5200), hits = [];
  await wait();
  const boxMat = new THREE.MeshBasicMaterial();
  const clickable = (obj, type, key, size, off) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), boxMat); m.position.set(...off); m.visible = false; m.userData = { type, key, obj }; obj.add(m); hits.push(m); };
  const W = createWorld(scene, renderer, clickable), audio = new Ambience(), narrator = new Narrator(lang);

  /* ---------- 鏡頭 ---------- */
  const ctl = new OrbitControls(camera, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: 0.07, minDistance: 1.6, maxDistance: 420, maxPolarAngle: 1.62, rotateSpeed: 0.55, zoomSpeed: 0.8, zoomToCursor: true });
  const rig = { fly: null, drift: false, t: 0, base: new THREE.Spherical(), off: new THREE.Vector3() };
  const V = (a) => new THREE.Vector3(...a);
  function fit([p, t]) { const P = V(p), T = V(t), a = camera.aspect; if (a < 1.25) P.sub(T).multiplyScalar(1 + (1.25 - a) * 0.62).add(T); if (P.y < 0.4 && inPit(P)) { P.z = Math.min(P.z, PIT.z1 - 0.5); } return [P, T]; }
  const inPit = (p) => W.underOn && p.x > PIT.x0 + 0.3 && p.x < PIT.x1 - 0.3 && p.z > PIT.z0 && p.z < PIT.z1 + 0.6;
  function flyTo(shot, dur) {
    const [P, T] = fit(typeof shot === 'string' ? W.machines.shots[shot]() : shot), p0 = camera.position.clone(), t0 = ctl.target.clone(), d = p0.distanceTo(P), lift = Math.min(70, d * 0.22) * (d > 25 ? 1 : 0), o = { k: 0 };
    rig.fly?.kill(); rig.drift = false; rig.follow = null; const D = calm ? 0.01 : dur ?? clamp(1.6 + d / 48, 1.8, 6);
    rig.fly = gsap.to(o, { k: 1, duration: D, ease: 'power2.inOut', onUpdate() { camera.position.lerpVectors(p0, P, o.k); camera.position.y += Math.sin(o.k * Math.PI) * lift; ctl.target.lerpVectors(t0, T, Math.min(1, o.k * 1.12)); }, onComplete() { rig.fly = null; rig.off.copy(camera.position).sub(ctl.target); rig.base.setFromVector3(rig.off); rig.t = 0; rig.drift = !calm; rig.follow = typeof shot === 'string' ? shot : null; } });
  }
  ctl.addEventListener('start', () => { rig.fly?.kill(); rig.fly = null; rig.drift = false; rig.follow = null; });
  renderer.domElement.addEventListener('wheel', () => { rig.drift = false; rig.follow = null; }, { passive: true });

  /* ---------- 導覽 ---------- */
  let cur = 0, auto = false, panel = null, subs = true, shotI = 0, flight = 0;
  const setAuto = (b) => { auto = b; $('#m-auto').classList.toggle('on', b); $('#m-free').classList.toggle('on', !b); };
  const applyUnder = (b) => { W.setUnderground(b); $('#v-dn').classList.toggle('on', b); $('#v-up').classList.toggle('on', !b); };
  function setUnderground(b) { applyUnder(b); const s = STATIONS.find((x) => x.underground); if (b) { if (!inPit(camera.position) || camera.position.y > 5) flyTo(s.shots[0]); } else if (camera.position.y < 0.8 || Math.hypot(ctl.target.x - 30, ctl.target.z + 19) < 8) flyTo([[8, 9, -4], [30, 0.5, -34]]); }
  function markStops() { document.querySelectorAll('#stops button').forEach((b, k) => {b.classList.toggle('on', k === cur); b.classList.toggle('done', progress.visited.includes(STATIONS[k].id)); if (k === cur) { b.setAttribute('aria-current', 'step'); b.scrollIntoView({ block: 'nearest' }); } else b.removeAttribute('aria-current'); }); $('#root .fg').style.clipPath = `inset(0 0 ${100 - (cur + 0.5) / STATIONS.length * 100}% 0)`; }
  const DAY = { soil: 172, growth: 0 }, GROW = [0, 7, 15, 26, 82, 135, 170, 26]; // 生長站的旁白會帶著作物一起長大
  function goto(i, play = auto || narrator.playing) {
    cur = (i + STATIONS.length) % STATIONS.length; const s = STATIONS[cur]; shotI = 0; closeCard(); applyUnder(!!s.underground); W.showFan = !!s.fan; W.showGIS = !!s.gis; W.spring = !!s.water; if (W.irrig !== 'spray') W.setIrrig('spray'); { const d = DAY[s.id] ?? 150; if (W.gday !== d) W.setGrowth(d); }
    flyTo(s.shots[0]); narrator.load(s.script); flight = performance.now(); if (play) narrator.play();
    if (!progress.visited.includes(s.id)) { progress.visited.push(s.id); progress.save(); }
    heads();     markStops(); $('#dots').innerHTML = s.script.map(() => '<i></i>').join('');
    if (innerWidth > 1080 && innerHeight > 560) { if (s.panel) openPanel(s.panel); else closePanel(); } else closePanel(); document.body.classList.remove('nav'); markDock(); if (panel === 'mission') openPanel('mission');
  }
  const heads = () => { const s = STATIONS[cur]; $('#s-ph').textContent = PHASES[s.phase].name; $('#s-ph').style.background = PHASES[s.phase].color; $('#s-t').textContent = s.title; };
  narrator.onLine = (k, text) => { $('#s-l').textContent = text; document.querySelectorAll('#dots i').forEach((d, j) => { d.className = j < k ? 'done' : j === k ? 'on' : ''; }); const s = STATIONS[cur]; if (s.id === 'growth' && narrator.playing) { const d = GROW[k] ?? 150; if (W.gday !== d) panel === 'growth' ? panels.P.growth.set(d, false) : W.setGrowth(d); } const q = Math.min(s.shots.length - 1, Math.floor(k / s.script.length * s.shots.length)); if (q !== shotI && narrator.playing) { shotI = q; if (rig.drift || rig.fly) flyTo(s.shots[q], 4.5); } };
  narrator.onState = () => { const p = narrator.playing; $('#play').innerHTML = icon(p ? 'pause' : 'play'); $('#play').setAttribute('aria-label', p ? UI.pause : UI.play); audio.duck = p && narrator.voiceOn ? 0.45 : 1; audio.apply(); };
  let nextT, busyT = 0; for (const ev of ['pointerdown', 'input']) $('#panel').addEventListener(ev, () => { busyT = performance.now(); });
  // 使用者正在操作面板時，自動巡航會等 12 秒沒有動作才換站
  narrator.onEnd = () => { if (auto) { clearTimeout(nextT); nextT = setTimeout(() => { if (!auto || narrator.playing) return; if (panel && performance.now() - busyT < 12000 && busyT) { narrator.onEnd(); return; } if (cur < STATIONS.length - 1) goto(cur + 1, true); else setAuto(false); }, 1400); } };
  const home = () => { clearTimeout(nextT); closePanel(); closeCard(); applyUnder(false); W.showFan = W.showGIS = false; narrator.pause(); setAuto(false); flyTo(STATIONS[0].shots[0]); document.body.classList.remove('nav'); };

  const card = $('#card');
  /* ---------- 面板 ---------- */
  const app = { W, audio, narrator, goto: (i) => goto(i), setUnderground, meet, cheer, camera, ctl, STATIONS, hits, renderer }; const panels = createPanels({ W, app });
  const drawDock = () => { $('#dock').innerHTML = Object.entries(panels.P).map(([k, p]) => `<button data-k="${k}" aria-label="${p.title()}">${icon(p.icon)}<span>${UI.dock[k]}</span></button>`).join(''); };
  const markDock = () => document.querySelectorAll('#dock button').forEach((b) => { b.classList.toggle('on', b.dataset.k === panel); b.classList.toggle('hint', STATIONS[cur].panel === b.dataset.k && panel !== b.dataset.k); });
  function openPanel(k) { const p = panels.P[k], b = $('#p-b'); panel = k; b.innerHTML = ''; $('#panel h2').textContent = p.title(); $('#panel').hidden = false; $('#panel').dataset.k = k; b.scrollTop = 0; p.render(b); document.body.classList.add('has-panel'); markDock(); shift(); if (innerWidth <= 1080) closeCard(); }
  function closePanel() { panel = null; $('#panel').hidden = true; document.body.classList.remove('has-panel'); markDock(); shift(); }
  $('#dock').onclick = (e) => { const b = e.target.closest('button'); if (b) b.dataset.k === panel ? closePanel() : openPanel(b.dataset.k); }; $('#p-x').onclick = closePanel;
  // 面板開啟時把畫面中心移到未被遮住的區域
  const vo = { x: 0, y: 0 }; function shift() { const w = innerWidth, wide = w > 1080, L = wide ? 236 : 0, R = panel ? (wide || innerHeight < 500 ? $('#panel').offsetWidth + 80 : 0) : 60, y = (panel || !card.hidden) && !wide && innerHeight >= 500 ? innerHeight * 0.24 : innerHeight * 0.05; gsap?.to(vo, { x: (R - (wide ? L : 0)) / 2 * (wide || panel ? 1 : 0), y, duration: 0.7, ease: 'power2.out', onUpdate: view }); }
  function view() { camera.setViewOffset(innerWidth, innerHeight, vo.x, vo.y, innerWidth, innerHeight); }

  /* ---------- 人物與物件卡片 ---------- */
  function closeCard() { if (!card.hidden) { card.hidden = true; shift(); if (!narrator.playing) narrator.syn?.cancel(); cardRe = hold = null; $('#t-f').classList.remove('on'); } }
  let cardRe = null, hold = null; // hold：對話中要停下來的行進人物 ；cardRe：切換語言時重開同一張卡片
  const speakBtn = () => `<button class="tg" id="k-s">${UI.read}</button>`;
  function talk(key, obj) {
    const p = PEOPLE[key]; narrator.pause(); setAuto(false); W.act(obj, 'talk'); if (!progress.met.includes(key)) { progress.met.push(key); progress.save(); }
    cardRe = () => talk(key, obj); hold = key === 'mother' ? obj : null; $('#t-f').classList.remove('on');
    card.innerHTML = `<header style="--c:${p.color}"><i>${p.name[0]}</i><div><b>${p.name}</b><span>${p.role}</span></div><button class="ib" id="k-x" aria-label="${UI.close}">${icon('x')}</button></header><p id="k-t">${p.hello}</p><div class="tp">${p.topics.map((t, i) => `<button data-i="${i}">${t[0]}</button>`).join('')}</div>${speakBtn()}<small>${UI.disclaimer}</small>`; card.hidden = false; card.scrollTop = 0; shift();
    let text = p.hello; card.querySelectorAll('.tp button').forEach((b) => b.onclick = () => { text = p.topics[b.dataset.i][1]; card.querySelector('#k-t').textContent = text; card.querySelectorAll('.tp button').forEach((x) => x.classList.toggle('on', x === b)); W.act(obj, key === 'student' ? 'cheer' : 'talk'); obj.userData.actT = 6; narrator.say(text); });
    card.querySelector('#k-x').onclick = closeCard; card.querySelector('#k-s').onclick = () => narrator.say(text); narrator.say(text);
  }
  function thing(key) {
    const o = OBJECTS[key], on = W.machines.on; cardRe = () => thing(key); hold = null; $('#t-f').classList.remove('on'); card.innerHTML = `<header style="--c:#5b3222"><i>${o.name[0]}</i><div><b>${o.name}</b><span>${UI.observe}</span></div><button class="ib" id="k-x" aria-label="${UI.close}">${icon('x')}</button></header><p>${o.text}</p><div class="tp">${o.toggle ? '<button id="k-o"></button>' : ''}${o.panel ? `<button id="k-p">${UI.openPanel}</button>` : ''}</div>${speakBtn()}`; card.hidden = false; shift();
    const t = card.querySelector('#k-o'); if (t) { const f = () => { t.textContent = key === 'coldroom' ? (on[key] ? UI.doorClose : UI.doorOpen) : on[key] ? UI.stop : UI.run; }; f(); t.onclick = () => { on[key] = !on[key]; f(); }; } if (o.panel) card.querySelector('#k-p').onclick = () => openPanel(o.panel); card.querySelector('#k-x').onclick = closeCard; card.querySelector('#k-s').onclick = () => narrator.say(o.text);
  }
  function facts() { const s = STATIONS[cur]; cardRe = facts; card.innerHTML = `<header style="--c:${PHASES[s.phase].color}"><i>${cur + 1}</i><div><b>${s.title}</b><span>${UI.factsSub}</span></div><button class="ib" id="k-x" aria-label="${UI.close}">${icon('x')}</button></header><ul>${s.facts.map((f) => `<li>${f}</li>`).join('')}</ul>`; card.hidden = false; card.scrollTop = 0; shift(); $('#t-f').classList.add('on'); card.querySelector('#k-x').onclick = closeCard; }
  $('#t-f').onclick = () => { if (!card.hidden && cardRe === facts) closeCard(); else { if (innerWidth <= 1080) closePanel(); facts(); } };
  function meet(key) { const h = hits.find((m) => m.userData.type === 'person' && m.userData.key === key), o = h.userData.obj; approach(o); closePanel(); talk(key, o); }
  function approach(o) { applyUnder(false); const p = o.getWorldPosition(new THREE.Vector3()), d = o.getWorldDirection(new THREE.Vector3()), a = Math.atan2(d.x, d.z); flyTo([[p.x + Math.sin(a + 0.45) * 4.2, p.y + 1.9, p.z + Math.cos(a + 0.45) * 4.2], [p.x, p.y + 1.15, p.z]]); }
  function cheer() { W.people.forEach((p) => W.act(p, 'cheer')); }
  const ray = new THREE.Raycaster(), mp = new THREE.Vector2(); const pick = (e) => { mp.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(mp, camera); ray.far = 260; const l = ray.intersectObjects(hits, false); return l.find((x) => x.object.userData.type === 'person' && x.distance < (l[0]?.distance ?? 0) + 14) ?? l[0]; };
  let down = null; const el = renderer.domElement; el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, performance.now()]; }); el.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7 || performance.now() - down[2] > 600) return; const h = pick(e); if (!h) { closeCard(); return; } const u = h.object.userData; if (u.type === 'person') { if (h.distance > 9) approach(u.obj); talk(u.key, u.obj); } else thing(u.key); if (innerWidth <= 1080) closePanel(); });
  let hv = 0; el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || e.buttons || performance.now() - hv < 90) return; hv = performance.now(); el.style.cursor = pick(e) ? 'pointer' : 'grab'; });

  /* ---------- 浮動標籤 ---------- */
  const pins = [], text = []; // text：切換語言時要重寫的標籤
  const pin = (cls, color, html, act, o) => { const b = document.createElement(act ? 'button' : 'div'); b.className = 'pin ' + cls; if (act) { b.tabIndex = -1; b.onclick = act; } b.style.setProperty('--c', color); const n = { b, p: new THREE.Vector3(), ...o }, f = () => { b.innerHTML = html(); n.w = null; }; f(); text.push(f); $('#pins').append(b); pins.push(n); };
  STATIONS.forEach((s, i) => { if (s.pin) pin('', PHASES[s.phase].color, () => `<i>${i + 1}</i><span>${STATIONS[i].title}</span>`, () => goto(i), { p: V(s.pin), min: 34, max: 900 }); });
  [[[900, 150, -200], '大武山', 'Mt. Dawu', 6000], [[-560, 3, 20], '高屏溪', 'Gaoping River', 1500], [[285, 3, 30], '西片河', 'Xipian River', 700], [[20, 14, 150], '歸來車站', 'Guilai Station', 420]].forEach(([p, z, e, far]) => pin('geo', '#23495a', () => tr(z, e), null, { p: V(p), min: 40, far }));
  W.tags.forEach((t) => pin('who', PEOPLE[t.key].color, () => `<span>${PEOPLE[t.key].name}</span>`, () => { approach(t.obj); talk(t.key, t.obj); }, { t, min: 0, max: 34 }));
  const pv = new THREE.Vector3(); function label() { const used = [], w = innerWidth, H = innerHeight; for (const n of pins) { if (n.t) { n.t.obj.getWorldPosition(n.p); n.p.y += n.t.h; } const d = n.p.distanceTo(camera.position); pv.copy(n.p).project(camera); const x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * H, bw = (n.w ||= n.b.offsetWidth) || 90, ok = d > n.min && d < (n.far ?? Math.min(n.max, n.t ? 99 : 80 + camera.position.y * 9)) && pv.z < 1 && x > 20 && x < w - 20 && y > 56 && y < H - 130 && !used.some((u) => Math.abs(u[0] - x) < (u[2] + bw) / 2 + 4 && Math.abs(u[1] - y) < 30); if (ok) { used.push([x, y, bw]); n.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; } if (n.v !== ok) { n.v = ok; n.b.classList.toggle('show', ok); } } }

  /* ---------- 介面事件 ---------- */
  const drawStops = () => { $('#stops').innerHTML = STATIONS.map((s, i) => `${i === 0 || STATIONS[i - 1].phase !== s.phase ? `<li class="ph" style="--c:${PHASES[s.phase].color}">${PHASES[s.phase].name}</li>` : ''}<li><button data-i="${i}" style="--c:${PHASES[s.phase].color}"><i>${i + 1}</i><b>${s.title}</b><span>${s.sub}</span></button></li>`).join(''); }; drawStops(); drawDock(); markDock();
  $('#stops').onclick = (e) => { const b = e.target.closest('button'); if (b) { clearTimeout(nextT); goto(+b.dataset.i); } };
  $('#menu').onclick = () => { const o = document.body.classList.toggle('nav'); $('#menu').setAttribute('aria-expanded', o); }; $('#home').onclick = home; $('#v-up').onclick = () => setUnderground(false); $('#v-dn').onclick = () => setUnderground(true);
  const tour = () => { audio.start(); setAuto(true); if (!narrator.playing) { if (narrator.i >= narrator.lines.length) goto(cur + 1, true); else { goto(cur, false); narrator.play(); } } };
  $('#m-auto').onclick = tour; $('#m-free').onclick = () => { clearTimeout(nextT); setAuto(false); narrator.pause(); rig.drift = false; };
  $('#play').onclick = () => { audio.start(); clearTimeout(nextT); closeCard(); narrator.playing ? narrator.pause() : narrator.play(); }; $('#prev').onclick = () => { clearTimeout(nextT); goto(cur - 1); }; $('#next').onclick = () => { clearTimeout(nextT); goto(cur + 1); };
  $('#rate').onchange = (e) => narrator.setRate(+e.target.value); const tog = (b, v) => { b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); };
  $('#t-v').onclick = (e) => { narrator.setVoiceOn(!narrator.voiceOn); tog(e.currentTarget, narrator.voiceOn); narrator.onState(); }; $('#t-s').onclick = (e) => { subs = !subs; tog(e.target, subs); document.body.classList.toggle('nosub', !subs); };
  addEventListener('keydown', (e) => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.body.classList.contains('intro')) return; if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('#play').click(); } else if (e.key === 'ArrowRight') $('#next').click(); else if (e.key === 'ArrowLeft') $('#prev').click(); else if (e.key.toLowerCase() === 'h') home(); else if (e.key.toLowerCase() === 'u') setUnderground(!W.underOn); else if (e.key === 'Escape') { closePanel(); closeCard(); document.body.classList.remove('nav'); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) narrator.pause(); });

  relang = () => {
    const was = narrator.playing, at = narrator.i, open = panel, re = card.hidden ? null : cardRe; narrator.setLang(lang); drawStops(); markStops(); drawDock(); text.forEach((f) => f()); if (document.body.classList.contains('intro')) return;
    heads(); const s = STATIONS[cur]; narrator.load(s.script, Math.min(at, s.script.length - 1)); narrator.onState(); if (open) openPanel(open); else markDock(); if (was) narrator.play(); else re?.();
  };

  /* ---------- 迴圈 ---------- */
  function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 56 : 46; view(); camera.updateProjectionMatrix(); pins.forEach((p) => { p.w = 0; p.w = null; }); shift(); } addEventListener('resize', size); size();
  { const [p, t] = fit([[-300, 105, 175], [60, 22, -20]]); camera.position.copy(p); ctl.target.copy(t); }
  const clock = new THREE.Clock(); let T = 0, slow = 0, frames = 0, fpsT = performance.now(), lt = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.08); T += dt; if (hold) hold.userData.actT = Math.max(hold.userData.actT, 1);
    if (rig.follow && !rig.fly) { const [p, t] = W.machines.shots[rig.follow](); ctl.target.lerp(V(t), Math.min(1, dt * 1.5)); camera.position.lerp(fit([p, t])[0], Math.min(1, dt * 1.5)); }
    else if (rig.drift && !rig.fly) { rig.t += dt; const s = rig.base.clone(); s.theta += Math.sin(rig.t * 0.11) * 0.2; s.phi = clamp(s.phi - Math.sin(rig.t * 0.07) * 0.035, 0.1, 1.6); camera.position.setFromSpherical(s).add(ctl.target); if (inPit(ctl.target.clone().setZ(-18)) && camera.position.y < 0.3) camera.position.x = clamp(camera.position.x, PIT.x0 + 0.6, PIT.x1 - 0.6); }
    if (!rig.fly) { const t = ctl.target; t.x = clamp(t.x, -300, 720); t.z = clamp(t.z, -320, 300); t.y = clamp(t.y, inPit(t) || W.underOn ? -2.4 : 0, 70); ctl.update(); const c = camera.position, lo = inPit(c) ? -2.3 : 0.55; if (c.y < lo) c.y = lo; } else camera.lookAt(ctl.target);
    W.followShadow(ctl.target.x, ctl.target.z, camera.position.distanceTo(ctl.target)); W.update(dt, T, camera); panels.tick(dt, panel); if (tickN++ % shadowEvery === 0) renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); label(); if ((lt += dt) > 0.5) { lt = 0; audio.listen(camera.position, W); }
    // 效能不足時逐步降低解析度
    frames++; const now = performance.now(); if (now - fpsT > 2000) { const f = frames * 1000 / (now - fpsT); app.fps = f; frames = 0; fpsT = now; if (f < 28 && !document.hidden) { if (++slow >= 2 && dpr <= 0.8) { shadowEvery = 6; W.lite = true; } if (slow >= 2 && dpr > 0.8) { slow = 0; dpr = Math.max(0.8, dpr * 0.8); renderer.setPixelRatio(dpr); size(); } } else slow = 0; }
  }
  new ResizeObserver(() => document.documentElement.style.setProperty('--ph', $('#player').offsetHeight + 'px')).observe($('#player'));
  window.app = app; app.frame = frame; app.flyTo = flyTo; app.openPanel = openPanel; app.thing = thing; app.closePanel = closePanel; app.talk = talk;
  renderer.compile(scene, camera); frame(); renderer.setAnimationLoop(frame);

  /* ---------- 開場 ---------- */
  const enter = (t) => { document.body.classList.remove('intro'); audio.start(); shift(); const i = Math.max(0, STATIONS.findIndex((s) => s.id === new URLSearchParams(location.search).get('station'))); if (t) { setAuto(true); goto(i, true); } else goto(i, false); };
  say('#go-tour', 'start'); $('#go-tour').disabled = $('#go-free').disabled = false; $('#go-tour').onclick = () => enter(true); $('#go-free').onclick = () => enter(false); app.enter = enter;
  document.body.classList.add('ready');
}
boot().catch((e) => { console.error(e); say('#go-tour', 'loadFail'); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
