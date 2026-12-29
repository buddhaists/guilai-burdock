// 教學用簡化模型（趨勢正確、數值為示意，非實測資料）
import { clamp, smooth } from './kit.js';

// 生長曲線：通過考據里程碑（第 26 天根長 56.3 公分等）的單調三次內插，單位公分
function curve(P) {
  const n = P.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  return (x) => {
    if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 0; while (x > P[i + 1][0]) i++;
    const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * P[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * P[i + 1][1] + (b - a) * h * m[i + 1];
  };
}
export const topHeight = curve([[4, 0], [7, 3], [15, 11], [26, 28], [60, 66], [82, 84], [105, 97], [135, 105], [160, 105], [180, 94]]);
export const rootLength = curve([[0, 0], [5, 7], [7, 12], [15, 30], [26, 56.3], [60, 98], [82, 115], [105, 131], [135, 155], [150, 170], [180, 200]]);
export const rootGirth = (d) => clamp(0.2 + 1.05 * smooth(30, 178, d), 0.2, 1.25);
// 第 0 天 = 11 月 1 日播種（播種季約為寒露到立冬之間）
export function dayToDate(d) { const t = new Date(2025, 10, 1); t.setDate(t.getDate() + Math.round(d)); return t; }
// 二十四節氣：以平均交節日期近似，順序同 i18n 的 terms（小寒起）
const TERM = [105, 120, 204, 219, 306, 321, 405, 420, 506, 521, 606, 621, 707, 723, 808, 823, 908, 923, 1008, 1023, 1107, 1122, 1207, 1222];
export function solarTerm(date) { const k = (date.getMonth() + 1) * 100 + date.getDate(); let i = 23; TERM.forEach((v, q) => { if (k >= v) i = q; }); return i; }
// 氣溫與根部日生長量（公分／天）：涼爽最快，平均 25°C 以上幾乎停長
export const growthRate = (t) => 2.54 * Math.exp(-(((t - 15) / (t > 15 ? 5.6 : 6.5)) ** 2));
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
  const cold = clamp(0.1 + e.oligo * 0.55 + e.mono * 0.98, 0.1, 100); // 未醣化時約 0.1%
  return { pts, end: e, scorch, cold, taste: clamp(e.mono * 0.9 + e.oligo * 0.6 - scorch * 0.9 - Math.max(0, e.mono - 70) * 1.2, 0, 100), color: clamp(0.08 + (100 - e.inulin) / 150 + scorch / 200, 0, 1) };
}

// 輪作地力指數：連作遞減、輪作恢復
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
