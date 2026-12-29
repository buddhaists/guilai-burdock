// Tone.js 音訊：風聲、鳥鳴、蜜蜂、噴灌水聲、農機運轉聲與背景音樂（全部即時合成，無音檔）
import { clamp } from './kit.js';

// 「歸來番花」配樂：本站原創的五聲音階旋律，並非傳唱的《歸來番花歌》。
// 取得授權錄音後，把檔案放進 audio/ 資料夾並填入路徑（例如 'audio/fanhua.mp3'），就會改播錄音。
export const SONG_URL = '';
const BPM = 82, MELODY = [ // [音名, 拍數]，- 為休止
  ['E4', 1], ['G4', 1], ['A4', 1.5], ['G4', 0.5], ['E4', 1], ['D4', 1], ['C4', 2], ['D4', 1], ['E4', 1], ['G4', 1], ['E4', 1], ['D4', 3], ['-', 1],
  ['E4', 1], ['G4', 1], ['A4', 1], ['C5', 1], ['A4', 1.5], ['G4', 0.5], ['E4', 2], ['D4', 1], ['E4', 0.5], ['G4', 0.5], ['E4', 1], ['D4', 1], ['C4', 3], ['-', 1],
  ['A4', 1.5], ['C5', 0.5], ['D5', 1], ['C5', 1], ['A4', 1], ['G4', 1], ['E4', 2], ['G4', 1], ['A4', 1], ['C5', 1], ['A4', 1], ['G4', 3], ['-', 1],
  ['E4', 1], ['G4', 1], ['A4', 1.5], ['G4', 0.5], ['E4', 1], ['D4', 1], ['C4', 2], ['D4', 1], ['G4', 0.5], ['E4', 0.5], ['D4', 1], ['D4', 1], ['C4', 3], ['-', 1]];
const CHORDS = ['C3 G3 E4', 'A2 E3 C4', 'G2 D3 G3', 'G2 D3 B3', 'C3 G3 E4', 'A2 E3 C4', 'G2 D3 G3', 'C3 G3 C4', 'A2 E3 C4', 'E3 G3 C4', 'F2 C3 A3', 'G2 D3 B3', 'C3 G3 E4', 'A2 E3 C4', 'G2 D3 B3', 'C3 G3 C4'];

export class Ambience {
  constructor() { this.ready = false; this.vol = { master: 0.7, wind: 0.6, birds: 0.6, bees: 0.5, water: 0.6, machine: 0.45, music: 0.45 }; this.near = { wind: 1, birds: 1, bees: 0, water: 0, machine: 0 }; this.song = false; this.duck = 1; this.muted = false; }
  async start() {
    if (this.ready || !window.Tone) return; const T = window.Tone;
    try { await T.start(); } catch { return; }
    this.out = new T.Gain(0).toDestination(); const bus = (k) => (this[k] = new T.Gain(0).connect(this.out));
    const wind = bus('wind'), birds = bus('birds'), water = bus('water'), mach = bus('machine'), bees = bus('bees'); bus('music');
    // 蜜蜂：兩個微走音的振盪器，加上飄忽的顫音
    const bf = new T.Filter(900, 'lowpass').connect(bees), bt = new T.Tremolo(23, 0.5).connect(bf).start(); for (const [f, g] of [[212, 0.2], [238, 0.13]]) { const o = new T.Oscillator(f, 'sawtooth').connect(new T.Gain(g).connect(bt)).start(); new T.LFO({ frequency: 0.23 + g, min: f - 16, max: f + 22 }).connect(o.frequency).start(); }
    // 風：粉紅噪音＋緩慢掃動的低通
    const wf = new T.Filter(420, 'lowpass').connect(wind); new T.Noise('pink').connect(wf).start(); new T.LFO({ frequency: 0.07, min: 220, max: 900 }).connect(wf.frequency).start();
    // 水：高頻霧化＋低頻流動
    const hf = new T.Filter(2600, 'bandpass').connect(water); hf.Q.value = 0.6; new T.Noise('white').connect(new T.Gain(0.22).connect(hf)).start(); const lf = new T.Filter(500, 'bandpass').connect(water); lf.Q.value = 1.6; new T.Noise('brown').connect(new T.Gain(0.8).connect(lf)).start(); new T.LFO({ frequency: 0.6, min: 380, max: 760 }).connect(lf.frequency).start();
    // 引擎：低頻鋸齒＋節奏震顫
    const ml = new T.Filter(260, 'lowpass').connect(mach), tr = new T.Tremolo(13, 0.75).connect(ml).start(); new T.FatOscillator(46, 'sawtooth', 24).connect(new T.Gain(0.5).connect(tr)).start(); new T.Noise('brown').connect(new T.Gain(0.35).connect(tr)).start();
    // 鳥：短促滑音
    const rv = new T.Reverb({ decay: 2.4, wet: 0.35 }).connect(birds), pan = new T.Panner(0).connect(rv); this.chirp = new T.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.008, decay: 0.09, sustain: 0.05, release: 0.05 }, volume: -14 }).connect(pan);
    const sing = () => { if (!this.muted && document.visibilityState === 'visible') { const n = 2 + (Math.random() * 5 | 0), b = 2100 + Math.random() * 1900, t0 = T.now() + 0.05; pan.pan.value = Math.random() * 1.6 - 0.8; for (let i = 0; i < n; i++) { const t = t0 + i * (0.11 + Math.random() * 0.02); this.chirp.triggerAttackRelease(b * (1 + (i % 2) * 0.16), 0.07, t, 0.5 + Math.random() * 0.4); this.chirp.frequency.exponentialRampToValueAtTime(b * (0.8 + Math.random() * 0.6), t + 0.08); } } setTimeout(sing, 1600 + Math.random() * 4800); }; sing();
    this.ready = true; this.apply(); if (this.song) this.setSong(true);
  }
  // 背景音樂開關
  setSong(on) {
    this.song = on; if (!this.ready) return; const T = window.Tone; clearTimeout(this.songT);
    if (SONG_URL) { this.player ??= new T.Player({ url: SONG_URL, loop: true, fadeIn: 1, fadeOut: 1, onload: () => { if (this.song) this.player.start(); } }).connect(this.music); if (this.player.loaded) on ? this.player.start() : this.player.stop(); return; }
    if (!this.lead) { const rv = new T.Reverb({ decay: 3, wet: 0.3 }).connect(this.music); this.lead = new T.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.03, decay: 0.25, sustain: 0.45, release: 0.5 }, volume: -9 }).connect(rv); this.pad = new T.PolySynth(T.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 0.02, decay: 0.9, sustain: 0.12, release: 0.9 }, volume: -17 }).connect(rv); }
    this.lead.triggerRelease(); this.pad.releaseAll(); if (!on) { this.apply(); return; }
    // 逐小節排程，關閉時最多只剩一小節
    const beat = 60 / BPM, bars = [[]]; let b = 0; for (const [n, d] of MELODY) { if (b >= 4) { bars.push([]); b -= 4; } bars[bars.length - 1].push([n, b, d]); b += d; }
    let i = 0, at = T.now() + 0.15; const bar = () => { if (!this.song) return; if (at < T.now()) at = T.now() + 0.1; for (const [n, p, d] of bars[i % bars.length]) if (n !== '-') this.lead.triggerAttackRelease(n, d * beat * 0.9, at + p * beat, 0.7); CHORDS[i % CHORDS.length].split(' ').forEach((n, k) => { this.pad.triggerAttackRelease(n, beat * 1.6, at + k * beat * 0.5, 0.6); this.pad.triggerAttackRelease(n, beat * 1.2, at + (2 + k * 0.5) * beat, 0.4); }); i++; at += beat * 4; this.songT = setTimeout(bar, Math.max(50, (at - T.now() - 0.25) * 1000)); }; bar(); this.apply();
  }
  apply() { if (!this.ready) return; const v = this.vol, n = this.near; this.out.gain.rampTo(this.muted ? 0 : v.master * this.duck, 0.4); this.wind.gain.rampTo(v.wind * n.wind * 0.5, 0.5); this.birds.gain.rampTo(v.birds * n.birds * 0.9, 0.5); this.water.gain.rampTo(v.water * n.water * 0.5, 0.5); this.music.gain.rampTo(this.song ? v.music * 0.8 : 0, 0.6); this.bees.gain.rampTo(v.bees * n.bees * 0.28, 0.5); this.machine.gain.rampTo(v.machine * n.machine * 0.6, 0.5); }
  // 依鏡頭與音源距離調整
  listen(cam, W) {
    if (!this.ready) return; const M = W.machines, d = (p, r) => { const q = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); return clamp(1 - q / r, 0, 1) ** 1.6; };
    this.near.wind = clamp(0.35 + cam.y / 110, 0, 1); this.near.birds = clamp(1.05 - cam.y / 170, 0.12, 1);
    this.near.bees = Math.max(d({ x: 163, y: 1, z: -29 }, 26), d({ x: 174, y: 1, z: -17 }, 24));
    this.near.machine = Math.max(M.on.tractor ? d(M.tractor.position, 85) : 0, M.on.harvester ? d(M.harvester.position, 80) : 0, M.on.conveyor ? d({ x: -54, y: 1, z: -43 }, 40) * 0.6 : 0, M.on.sugarroom ? d({ x: -37, y: 1, z: -42 }, 20) * 0.35 : 0);
    let w = d({ x: cam.x, y: 0.5, z: -82 }, 40) * 0.8; if (M.on.sprinkler) for (const [x, z] of M.heads) w = Math.max(w, d({ x, y: 1, z }, 42)); if (W.spring) w = Math.max(w, d({ x: 51, y: 1, z: -14.6 }, 34)); if (W.underOn) w = Math.max(w, d({ x: 30, y: -2, z: -19 }, 24) * 0.7); if (M.on.conveyor) w = Math.max(w, d({ x: -57, y: 1.5, z: -43 }, 26)); this.near.water = w; this.apply();
  }
}
