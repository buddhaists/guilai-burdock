// 教學用簡化模型（趨勢正確、數值為示意，非實測資料）
import { clamp, smooth } from './kit.js';

const logi = (d, mid, k) => 1 / (1 + Math.exp(-(d - mid) / k));
// 第 0 天 = 10/1 播種。回傳公分
export const topHeight = (d) => d <= 6 ? 0 : 105 * (logi(d, 68, 17) - logi(6, 68, 17)) * (1 - 0.12 * smooth(160, 180, d));
export const rootLength = (d) => d <= 3 ? 0 : 103 * (logi(d, 78, 21) - logi(3, 78, 21)) / (1 - logi(3, 78, 21));
export const rootGirth = (d) => clamp(0.25 + 0.95 * smooth(60, 178, d), 0.2, 1.2);
export function dayToDate(d) { const t = new Date(2025, 9, 1); t.setDate(t.getDate() + Math.round(d)); return t; }
export function dayOfYear(d) { const t = dayToDate(d); return Math.floor((t - new Date(t.getFullYear(), 0, 0)) / 864e5); }

// 屏東市約北緯 22.65 度的太陽位置；x 東、z 南
export function sunDirection(day, hour, out) {
  const r = Math.PI / 180, dec = 23.45 * r * Math.sin(2 * Math.PI * (284 + dayOfYear(day)) / 365), H = (hour - 12) * 15 * r, f = 22.65 * r;
  const s = Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H), alt = Math.asin(s);
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dec) * Math.cos(f)); // 由正南起算，西為正
  out.set(-Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt)); return alt / r;
}

// 醣化：菊糖 → 寡糖 → 單醣 的連續一階反應；速率受溫度與濕度影響
export function sugarCurve(temp, hum, hours, n = 48) {
  const kT = Math.exp(-(((temp - 68) / 17) ** 2)), kH = 0.35 + 0.65 * smooth(35, 80, hum), k1 = 0.075 * kT * kH, k2 = 0.042 * kT * kH, pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n * hours, a = Math.exp(-k1 * t), b = k1 / (k2 - k1) * (Math.exp(-k1 * t) - Math.exp(-k2 * t));
    pts.push({ t, inulin: 100 * a, oligo: 100 * b, mono: 100 * (1 - a - b) });
  }
  const e = pts[n], scorch = clamp(smooth(74, 95, temp) * smooth(4, 40, hours) * 100, 0, 100);
  const cold = clamp(12 + e.oligo * 0.72 + e.mono * 0.95, 0, 100);
  return { pts, end: e, scorch, cold, taste: clamp(e.mono * 0.9 + e.oligo * 0.6 - scorch * 0.9 - Math.max(0, e.mono - 70) * 1.2, 0, 100), color: clamp(0.08 + (100 - e.inulin) / 150 + scorch / 200, 0, 1) };
}

// 輪作地力指數：連作遞減、輪作恢復
export const CROPS = { burdock: '牛蒡', scallion: '青蔥', jicama: '豆薯' };
export function soilHealth(seq) {
  let h = 82; const hist = [];
  seq.forEach((c, i) => {
    let run = 1; while (i - run >= 0 && seq[i - run] === c) run++;
    if (run > 1) h -= c === 'burdock' ? 17 + 4 * (run - 1) : 9 + 2 * (run - 1);
    else h += c === 'jicama' ? 8 : c === 'scallion' ? 3 : -3;
    h = clamp(h, 8, 98); hist.push(Math.round(h));
  });
  return hist;
}
