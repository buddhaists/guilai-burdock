// Tone.js 環境音：風聲、鳥鳴、灌溉水聲、農機運轉聲（全部即時合成，無音檔）
import { clamp } from './kit.js';

export class Ambience {
  constructor() { this.ready = false; this.vol = { master: 0.7, wind: 0.6, birds: 0.6, water: 0.6, machine: 0.45 }; this.near = { wind: 1, birds: 1, water: 0, machine: 0 }; this.duck = 1; this.muted = false; }
  async start() {
    if (this.ready || !window.Tone) return; const T = window.Tone;
    try { await T.start(); } catch { return; }
    this.out = new T.Gain(0).toDestination(); const bus = (k) => (this[k] = new T.Gain(0).connect(this.out));
    const wind = bus('wind'), birds = bus('birds'), water = bus('water'), mach = bus('machine');
    // 風：粉紅噪音＋緩慢掃動的低通
    const wf = new T.Filter(420, 'lowpass').connect(wind); new T.Noise('pink').connect(wf).start(); new T.LFO({ frequency: 0.07, min: 220, max: 900 }).connect(wf.frequency).start();
    // 水：高頻霧化＋低頻流動
    const hf = new T.Filter(2600, 'bandpass').connect(water); hf.Q.value = 0.6; new T.Noise('white').connect(new T.Gain(0.22).connect(hf)).start(); const lf = new T.Filter(500, 'bandpass').connect(water); lf.Q.value = 1.6; new T.Noise('brown').connect(new T.Gain(0.8).connect(lf)).start(); new T.LFO({ frequency: 0.6, min: 380, max: 760 }).connect(lf.frequency).start();
    // 引擎：低頻鋸齒＋節奏震顫
    const ml = new T.Filter(260, 'lowpass').connect(mach), tr = new T.Tremolo(13, 0.75).connect(ml).start(); new T.FatOscillator(46, 'sawtooth', 24).connect(new T.Gain(0.5).connect(tr)).start(); new T.Noise('brown').connect(new T.Gain(0.35).connect(tr)).start();
    // 鳥：短促滑音
    const rv = new T.Reverb({ decay: 2.4, wet: 0.35 }).connect(birds), pan = new T.Panner(0).connect(rv); this.chirp = new T.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.008, decay: 0.09, sustain: 0.05, release: 0.05 }, volume: -14 }).connect(pan);
    const sing = () => { if (!this.muted && document.visibilityState === 'visible') { const n = 2 + (Math.random() * 5 | 0), b = 2100 + Math.random() * 1900, t0 = T.now() + 0.05; pan.pan.value = Math.random() * 1.6 - 0.8; for (let i = 0; i < n; i++) { const t = t0 + i * (0.11 + Math.random() * 0.02); this.chirp.triggerAttackRelease(b * (1 + (i % 2) * 0.16), 0.07, t, 0.5 + Math.random() * 0.4); this.chirp.frequency.exponentialRampToValueAtTime(b * (0.8 + Math.random() * 0.6), t + 0.08); } } setTimeout(sing, 1600 + Math.random() * 4800); }; sing();
    this.ready = true; this.apply();
  }
  apply() { if (!this.ready) return; const v = this.vol, n = this.near; this.out.gain.rampTo(this.muted ? 0 : v.master * this.duck, 0.4); this.wind.gain.rampTo(v.wind * n.wind * 0.5, 0.5); this.birds.gain.rampTo(v.birds * n.birds * 0.9, 0.5); this.water.gain.rampTo(v.water * n.water * 0.5, 0.5); this.machine.gain.rampTo(v.machine * n.machine * 0.6, 0.5); }
  // 依鏡頭與音源距離調整
  listen(cam, W) {
    if (!this.ready) return; const M = W.machines, d = (p, r) => { const q = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); return clamp(1 - q / r, 0, 1) ** 1.6; };
    this.near.wind = clamp(0.35 + cam.y / 110, 0, 1); this.near.birds = clamp(1.05 - cam.y / 170, 0.12, 1);
    this.near.machine = Math.max(M.on.tractor ? d(M.tractor.position, 85) : 0, M.on.harvester ? d(M.harvester.position, 80) : 0, M.on.conveyor ? d({ x: -54, y: 1, z: -43 }, 40) * 0.6 : 0, M.on.weeder ? d({ x: 174, y: 1, z: -41 }, 55) * 0.6 : 0);
    let w = d({ x: cam.x, y: 0.5, z: -82 }, 40) * 0.8; if (M.on.sprinkler) for (const [x, z] of M.heads) w = Math.max(w, d({ x, y: 1, z }, 42)); if (W.underOn) w = Math.max(w, d({ x: 30, y: -2, z: -19 }, 24) * 0.7); if (M.on.conveyor) w = Math.max(w, d({ x: -57, y: 1.5, z: -43 }, 26)); this.near.water = w; this.apply();
  }
}
