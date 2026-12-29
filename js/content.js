// 內容入口：結構資料（鏡頭、顏色、答案）在這裡，文字在 i18n/zh.js 與 i18n/en.js。
// setLang() 會重建下列匯出，其他模組透過 ES Module 的即時綁定直接讀到新語言。
import zh from './i18n/zh.js';
import en from './i18n/en.js';
import { QUIZ as BANK, LEVEL_CM } from './quiz.js';
export { LEVEL_CM };

const DICT = { zh, en };
const PHASE_COLOR = { know: '#a8462a', believe: '#7a4a90', act: '#2f7a4b' };

// shots: [相機位置, 注視點]，x 向東、z 向南、y 向上（公尺）。多個鏡頭會依旁白進度自動切換。
const S = [
  { id: 'overview', phase: 'know', pin: null, shots: [[[-230, 92, 150], [60, 10, -10]], [[-150, 60, 160], [70, 4, 10]]] },
  { id: 'place', phase: 'know', pin: [20, 17, 176], gis: true, shots: [[[62, 15, 214], [20, 8, 172]], [[20, 250, 260], [40, 0, 30]]] },
  { id: 'mountain', phase: 'know', pin: [225, 6, -110], fan: true, shots: [[[-60, 84, 10], [420, 48, -120]], [[190, 40, -30], [700, 74, -160]]] },
  { id: 'soil', phase: 'know', pin: [30, 3, -19], panel: 'soil', underground: true, shots: [[[30, 3.6, -5], [30, -1.15, -19]], [[22, -0.35, -13.2], [22, -0.9, -19]], [[29.8, -0.5, -13.4], [29.8, -0.95, -19]]] },
  { id: 'water', phase: 'know', pin: [51, 6, -14.5], panel: 'soil', underground: true, water: true, shots: [[[40, 5.5, 2], [46, 0.6, -16]], [[33, -0.7, -12.9], [37.5, -2.1, -19]], [[74, 11, 2], [76, 0, -48]]] },
  { id: 'variety', phase: 'know', pin: [30, 4, -44], panel: 'growth', shots: [[[4, 7, -14], [28, 0.4, -40]], [[22, 2.1, -20.5], [27, 0.5, -31]]] },
  { id: 'growth', phase: 'know', pin: null, panel: 'growth', underground: true, shots: [[[23.5, 1.4, -11.6], [23.5, -0.55, -19]], [[30.6, 0.5, -12.6], [30.6, -0.7, -19]]] },
  { id: 'tillage', phase: 'know', pin: [108, 5, 32], panel: 'growth', shots: [[[72, 13, 56], [106, 0, 30]], 'seeder'] },
  { id: 'harvest', phase: 'know', pin: [40, 5, 32], shots: [[[8, 12, 58], [38, 0, 30]], 'harvester'] },
  { id: 'rotation', phase: 'believe', pin: [76, 4, -46], panel: 'rotation', shots: [[[76, 44, 22], [76, 0, -46]], [[96, 9, -8], [78, 0, -44]]] },
  { id: 'tunnel', phase: 'believe', pin: [-80, 6.5, -19], shots: [[[-80, 17, 6], [-80, 1, -20]], [[-80, 2.1, -14.6], [-80, 2, -28]], [[-76.6, 2.1, -20.4], [-88, 2, -17]]] },
  { id: 'organic', phase: 'believe', pin: [174, 8, -46], shots: [[[142, 17, 4], [174, 1, -44]], [[156.4, 2.5, -26.4], [168, 0.7, -29.4]]] },
  { id: 'elder', phase: 'believe', pin: [34, 5, 74], shots: [[[14, 10, 100], [36, 0, 73]], [[57.6, 2.8, 76], [62.6, 1.1, 66.5]], [[28, 2.6, 88.5], [31, 0.5, 80]]] },
  { id: 'temple', phase: 'believe', pin: [-62, 15, 62], shots: [[[-118, 17, 84], [-66, 5, 62]], [[-106, 5, 74], [-74, 4.2, 66]]] },
  { id: 'factory', phase: 'believe', pin: [-52, 9, -46], shots: [[[-62, 15, -4], [-52, 1.5, -45]], [[-50.6, 3.4, -36.6], [-46.4, 1, -44.5]]] },
  { id: 'saccharify', phase: 'believe', pin: [-37, 7, -41], panel: 'sugar', shots: [[[-37, 4.6, -24], [-37, 1.7, -41]], [[-40.6, 2.5, -32.6], [-36.6, 1.7, -41]], [[-43.6, 2.2, -26.4], [-45.6, 1.6, -32]]] },
  { id: 'community', phase: 'believe', pin: [-112, 7, -44], panel: 'cook', shots: [[[-128, 10, -14], [-112, 1, -44]], [[-112.3, 2.8, -36.6], [-112.6, 1.2, -44.5]]] },
  { id: 'action', phase: 'act', pin: [-14, 6, 24], panel: 'trace', shots: [[[-32, 8, 46], [-14, 1.4, 24]], [[-21, 3, 34], [-14, 1.5, 24]]] },
  { id: 'school', phase: 'act', pin: [112, 11, 70], shots: [[[84, 13, 112], [112, 2, 74]], [[106, 2.8, 91], [106, 1.7, 78]], [[122, 2.8, 90], [121, 1.7, 78]]] },
  { id: 'pledge', phase: 'act', pin: [166, 6, 78], panel: 'quiz', shots: [[[166, 3.6, 91], [166, 2, 78]], [[-215, 98, 165], [50, 10, 0]]] },
];
const PCOL = { youth: '#2f7a4b', mother: '#b0562e', elder: '#a8462a', lan: '#b8562f', cakemom: '#7a4a90', worker: '#2d6f8f', reporter: '#2d6f8f', teacher: '#2f7a4b', student: '#b06a12', parent: '#2d6f8f' };
const OBJ = { tractor: { toggle: 'tractor' }, seeder: { toggle: 'seeder' }, harvester: { toggle: 'harvester' }, sprinkler: { panel: 'soil' }, conveyor: { toggle: 'conveyor' }, sugarroom: { toggle: 'sugarroom', panel: 'sugar' }, bottle: { panel: 'sugar' }, coldroom: { toggle: 'coldroom' }, sensor: { panel: 'soil' }, well: { panel: 'soil' }, stage: { panel: 'quiz' }, shelf: { panel: 'trace' }, market: { panel: 'trace' }, puncher: { panel: 'growth' } };
// 生長階段起始日（第 0 天 = 播種日，以 11 月 1 日為例）
const GDAY = [-155, -140, -92, -45, 0, 5, 7, 14, 26, 60, 82, 103, 120, 150];
const SOIL = [{ water: 26, iron: 45, loose: 90, organic: 80 }, { water: 24, iron: 88, loose: 82, organic: 35 }, { water: 30, iron: 95, loose: 62, organic: 12 }, { water: 95, iron: 30, loose: 40, organic: 3 }];
export const GOOD_PACK = 0;

export let lang = 'zh', T, UI, PHASES, STATIONS, PEOPLE, OBJECTS, GROWTH, SOIL_LAYERS, TRACE_PACKS, QUIZ, PLEDGES;
const map = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v, k)]));
export function setLang(l) {
  lang = DICT[l] ? l : 'zh'; T = DICT[lang]; UI = T.ui;
  PHASES = map(PHASE_COLOR, (color, k) => ({ color, name: T.phases[k] }));
  STATIONS = S.map((s) => ({ ...s, ...T.stations[s.id] }));
  PEOPLE = map(T.people, (p, k) => ({ ...p, color: PCOL[k] }));
  OBJECTS = map(T.objects, (o, k) => ({ ...o, ...OBJ[k] }));
  GROWTH = T.growth.map(([name, text], i) => ({ from: GDAY[i], name, text }));
  SOIL_LAYERS = T.soil.map(([name, d, text], i) => ({ name, d, text, ...SOIL[i] }));
  TRACE_PACKS = T.packs.map((p, i) => ({ ...p, ok: i === GOOD_PACK }));
  QUIZ = BANK.map((q) => ({ p: q.p, lv: q.lv, a: q.a, ...q[lang] }));
  PLEDGES = T.pledges;
  try { localStorage.setItem('gl-lang', lang); } catch {}
}
let first = new URLSearchParams(location.search).get('lang'); try { first ??= localStorage.getItem('gl-lang'); } catch {}
setLang(first ?? 'zh');
// 介面短句用：tr('中文', 'English')
export const tr = (z, e) => (lang === 'en' ? e : z);
