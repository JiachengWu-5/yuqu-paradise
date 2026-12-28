import { speciesNames } from '../birds/species';
import { signature, pinSlots } from './signals';
import { readGuide } from './birds';

export const challenges = [
  { name: '新手', tag: '林间试飞', note: '初始 5 层护盾，敌群移动慢，预警最长。', reward: 1 },
  { name: '进阶', tag: '常规巡护', note: '标准攻势。清场越快，下一段两翼的增援越密。', reward: 1.2 },
  { name: '大师', tag: '抢滩救援', note: '重甲更耐打，警戒时间缩短，侧翼连续冲锋。', reward: 1.5 },
  { name: '险境', tag: '夜渡险滩', note: '掩护车队投出第二轮捕网，冲锋手从第三道门开始夹击。', reward: 2 },
  {
    name: '极限',
    tag: '绝境迁徙',
    note: '重甲主动追击，冲锋再加一轮。网阵连发，贴边也要换位。',
    reward: 2.6,
  },
] as const;
export const costs = [24, 56, 100, 160, 260];
export const pinCosts = [28, 74];
export const slots = (level: number) => 1 + Math.floor(level / 2);
export const baseArmor = (level: number) => Math.floor(level / 2);
export const baseAttack = (level: number) => (level - 1) * 6;
export const shelterNames = ['芦苇小屋', '河湾救助所', '候鸟保护站'];
export const shelterImage = (level: number) => Math.floor((level - 1) / 2);
export const pinNames = [
  '凝露',
  '晨曲',
  '回音',
  '掠水',
  '凿木',
  '夜巡',
  '白羽',
  '强风',
  '报春',
  '长翼',
  '结伴',
  '鹰眼',
];
export function pinText(id: number, n: number) {
  if (id >= 12) {
    const pin = signature(id, n);
    return pin.when + '，' + pin.label;
  }
  return [
    '撒网预警延长 ' + Number((0.2 * n).toFixed(1)) + ' 秒',
    '初始射速 +' + 8 * n + '%',
    '每局多换 ' + n + ' 次强化',
    '初始射程 +' + n * 2 + ' 米',
    '开锁用时 −' + 14 * n + '%',
    '受伤后无敌延长 ' + Number((0.09 * n).toFixed(2)) + ' 秒',
    '开场护盾 +' + n,
    '群飞驱散半径 +' + n * 2 + ' 米',
    '开场群飞能量 +' + n * 25,
    '群飞持续时间 +' + Number((0.6 * n).toFixed(1)) + ' 秒',
    '开场队友 +' + n,
    '初始暴击率 +' + n * 7 + '%',
  ][id];
}
export type Departure = { id: string; level: number; pins: number[] };
export type Report = {
  gates: number;
  birds: number;
  convoys: number;
  kills: number;
  score: number;
  combo: number;
  won: boolean;
};
type Ledger = Report & { id: string; paid: number };
export type Best = { score: number; gates: number; wins: number };
export type Station = {
  level: number;
  supplies: number;
  pins: number[];
  active: number[];
  totals: { birds: number; convoys: number; kills: number; combo: number };
  records: Best[];
  long?: Ledger;
  quick?: Ledger;
};
export interface StationPort {
  read: () => Station;
  write: (s: Station) => boolean;
}
export const stationKey = 'yuqu.squad.station.v1';
const int = (x: number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x >= 0 && x <= max;
const validPins = (pins: number[]) =>
  Array.isArray(pins) &&
  (pins.length === speciesNames.length || pins.length === 12) &&
  pins.every((x) => int(x, 3));
export function validDeparture(d: Departure) {
  return (
    !!d &&
    typeof d.id === 'string' &&
    d.id.length > 0 &&
    d.id.length <= 64 &&
    int(d.level, 6) &&
    d.level > 0 &&
    validPins(d.pins) &&
    d.pins.filter(Boolean).length <= slots(d.level)
  );
}
export const startingStation = (): Station => ({
  level: 1,
  supplies: 0,
  pins: speciesNames.map((_, i) => Number(i < 3)),
  active: [0],
  totals: { birds: 0, convoys: 0, kills: 0, combo: 0 },
  records: Array.from({ length: challenges.length * 2 }, () => ({ score: 0, gates: 0, wins: 0 })),
});
export function validStation(s: Station) {
  const validLedger = (r: Ledger | undefined) =>
    r === undefined ||
    (!!r &&
      typeof r.id === 'string' &&
      int(r.paid) &&
      int(r.score) &&
      int(r.gates, 48) &&
      int(r.convoys, 12) &&
      int(r.birds, 72) &&
      int(r.kills) &&
      int(r.combo) &&
      typeof r.won === 'boolean');
  return (
    s &&
    int(s.level, 6) &&
    s.level > 0 &&
    int(s.supplies) &&
    validPins(s.pins) &&
    Array.isArray(s.active) &&
    s.active.length <= slots(s.level) &&
    new Set(s.active).size === s.active.length &&
    s.active.every((id) => int(id, speciesNames.length - 1) && s.pins[id] > 0) &&
    s.totals &&
    int(s.totals.birds) &&
    int(s.totals.kills) &&
    int(s.totals.convoys) &&
    int(s.totals.combo) &&
    Array.isArray(s.records) &&
    s.records.length === 10 &&
    s.records.every((r) => r && int(r.gates, 48) && int(r.score) && int(r.wins)) &&
    validLedger(s.long) &&
    validLedger(s.quick)
  );
}
export const stationPort: StationPort = {
  read() {
    let s = startingStation();
    try {
      const data = JSON.parse(localStorage.getItem(stationKey) ?? 'null');
      if (validStation(data)) s = data;
    } catch {
      /* private browser */
    }
    const log = readGuide();
    // Players with an existing rescue journal keep all of their finds.
    s.pins = pinSlots(s.pins).map((v, i) => Math.max(v, Number(i < 3 || log[i] > 0)));
    return s;
  },
  write(s) {
    if (!validStation(s)) return false;
    try {
      localStorage.setItem(stationKey, JSON.stringify(s));
      return true;
    } catch {
      return false;
    }
  },
};
export function depart(s: Station): Departure {
  return {
    id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    level: s.level,
    pins: s.pins.map((n, i) => (s.active.includes(i) ? n : 0)),
  };
}
export function renovate(s: Station): Station {
  const cost = costs[s.level - 1];
  if (!cost || s.supplies < cost) return s;
  return { ...s, level: s.level + 1, supplies: s.supplies - cost };
}
export function train(s: Station, id: number): Station {
  const cost = pinCosts[s.pins[id] - 1];
  if (!cost || s.supplies < cost) return s;
  return { ...s, supplies: s.supplies - cost, pins: s.pins.map((v, i) => (i === id ? v + 1 : v)) };
}
export function carry(s: Station, id: number, replace?: number): Station {
  if (!s.pins[id]) return s;
  if (s.active.includes(id)) return { ...s, active: s.active.filter((x) => x !== id) };
  if (s.active.length < slots(s.level)) return { ...s, active: [...s.active, id] };
  if (replace == null || !s.active.includes(replace)) return s;
  return { ...s, active: s.active.map((x) => (x === replace ? id : x)) };
}
export const bookIndex = (campaign: boolean, difficulty: number) =>
  Number(campaign) * challenges.length + difficulty;
// A checkpoint may be replayed. Credit only the new high water mark for
// this journey, keeping short trips independent of an ongoing migration.
export function deliver(s: Station, id: string, campaign: boolean, difficulty: number, r: Report) {
  const mode = campaign ? 'long' : 'quick';
  const prior = s[mode];
  const old = prior?.id === id ? prior : undefined;
  const gain = (k: 'birds' | 'kills' | 'convoys') => Math.max(0, r[k] - (old?.[k] ?? 0));
  const total = Math.floor(
    challenges[difficulty].reward *
      (r.gates + r.birds * 2 + r.convoys * 6 + (r.won ? (campaign ? 40 : 12) : 0)),
  );
  const paid = Math.max(total, old?.paid ?? 0);
  const record = bookIndex(campaign, difficulty);
  const ledger: Ledger = {
    ...r,
    id,
    paid,
    won: r.won || !!old?.won,
    birds: Math.max(r.birds, old?.birds ?? 0),
    kills: Math.max(r.kills, old?.kills ?? 0),
    convoys: Math.max(r.convoys, old?.convoys ?? 0),
  };
  return {
    ...s,
    [mode]: ledger,
    supplies: s.supplies + paid - (old?.paid ?? 0),
    totals: {
      birds: s.totals.birds + gain('birds'),
      convoys: s.totals.convoys + gain('convoys'),
      kills: s.totals.kills + gain('kills'),
      combo: Math.max(s.totals.combo, r.combo),
    },
    records: s.records.map((b, i) =>
      i !== record
        ? b
        : {
            score: Math.max(b.score, r.score),
            gates: Math.max(b.gates, r.gates),
            wins: b.wins + Number(r.won && !old?.won),
          },
    ),
  };
}
export function badges(s: Station) {
  const completed = (min: number, long = false) =>
    s.records.filter((_, i) => i % 5 >= min && (!long || i >= 5)).reduce((n, r) => n + r.wins, 0);
  return [
    ['初羽', '首次放飞', s.totals.birds, 1],
    ['同路人', '收集信物', s.pins.filter(Boolean).length, 72],
    ['截网', '截停运笼车', s.totals.convoys, 12],
    ['掠阵', '最高连击', s.totals.combo, 200],
    ['巡河', '累计拦截', s.totals.kills, 3000],
    ['归林', '累计放飞', s.totals.birds, 100],
    ['守望', '护鸟站等级', s.level, 6],
    ['破晓', '任一路线通关', completed(0), 1],
    ['迁徙', '长线通关', completed(0, true), 1],
    ['逆风', '大师或更高通关', completed(2), 1],
    ['绝境', '极限通关', completed(4), 1],
    ['万羽', '极限长线通关', completed(4, true), 1],
  ].map(([name, desc, count, need]) => ({
    name: String(name),
    desc: String(desc),
    count: Number(count),
    need: Number(need),
    done: count >= need,
  }));
}
