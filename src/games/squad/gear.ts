export const zones = ['荷塘栈道', '秋林河谷', '月下湖湾'] as const;
export const guardians = ['运笼皮卡', '撒网突击车', '盗猎头目的重卡'] as const;
export const gateCount = 12,
  teamLimit = 30;
export const weapons = [
  {
    name: '啄木哨笛',
    reach: 23,
    tag: '连啄破锁',
    color: '#f7dfb5',
    tip: '连续吹出短促音符，开锁只需 0.4 秒。',
    rate: 9.5,
    damage: 7,
    pellets: 1,
    speed: 80,
    pierce: 0,
    splash: 0,
    chain: 0,
  },
  {
    name: '孔雀羽扇',
    reach: 18,
    tag: '五羽齐开',
    color: '#68ebbf',
    tip: '每次向扇面方向散出五枚尾羽，贴近时可集中命中。',
    rate: 3.05,
    damage: 6,
    pellets: 5,
    speed: 75,
    pierce: 0,
    splash: 0,
    chain: 0,
  },
  {
    name: '翠鸟飞梭',
    reach: 30,
    tag: '俯冲贯穿',
    color: '#8ee7ff',
    tip: '沿直线高速俯冲，一路贯穿四个目标。',
    rate: 2.85,
    damage: 17,
    pellets: 1,
    speed: 126,
    pierce: 3,
    splash: 0,
    chain: 0,
  },
  {
    name: '夜鹭月轮',
    reach: 21,
    tag: '水纹扩散',
    color: '#b4cdff',
    tip: '月轮落下溅起涟漪，波及 1.7 米内的目标。',
    rate: 2.18,
    damage: 21,
    pellets: 1,
    speed: 64,
    pierce: 0,
    splash: 1.72,
    chain: 0,
  },
  {
    name: '八哥回音铃',
    reach: 24,
    tag: '回声连锁',
    color: '#ffdf82',
    tip: '第一声命中后在附近目标之间跳跃两次。',
    rate: 4.3,
    damage: 11,
    pellets: 1,
    speed: 87,
    pierce: 0,
    splash: 0,
    chain: 2,
  },
  {
    name: '红耳风车',
    reach: 26,
    tag: '越转越快',
    color: '#ff9981',
    tip: '连续送出风刃，约三秒后接近双倍射速。受伤会失速。',
    rate: 8,
    damage: 6,
    pellets: 1,
    speed: 90,
    pierce: 0,
    splash: 0,
    chain: 0,
  },
] as const;
export type Gun = (typeof weapons)[number];
export const perks = {
  far: { name: '鹰眼远望', tag: '射程', text: '射程延长 5 米，弹速提高 18%。', color: '#90efff', max: 2 },
  scope: {
    name: '高空俯击',
    tag: '远射联动',
    text: '对 18 米以外的敌人造成双倍伤害，远射命中时落下金色羽光。',
    color: '#ffe099',
    max: 1,
  },
  close: {
    name: '护巢反击',
    tag: '近战',
    text: '距队伍不足 10 米的敌人额外受到 90% 伤害。',
    color: '#ffae72',
    max: 1,
  },
  wingbeat: {
    name: '振翅接力',
    tag: '鸟技',
    text: '在编伙伴的自动出招间隔缩短 18%，包括领队。',
    color: '#a5efff',
    max: 2,
  },
  feathers: {
    name: '万羽齐发',
    tag: '鸟技',
    text: '伙伴出招时射出一排穿透羽刃。再次强化追加一排。',
    color: '#fff4a6',
    max: 2,
  },
  falcon: {
    name: '猎空风暴',
    tag: '鸟技联动',
    text: '羽刃击中后炸开，波及身边的盗猎者。',
    color: '#ffaa79',
    max: 1,
  },
  keeper: { name: '衔枝护巢', tag: '救援', text: '每次开笼放飞额外补 2 层护盾。', color: '#83f6c7', max: 1 },
  spring: {
    name: '春日回响',
    tag: '鸟技',
    text: '每次伙伴出招充能 8 点。群飞结束后可继续积攒。',
    color: '#84ffd3',
    max: 2,
  },
  flock: {
    name: '群鸟掠阵',
    tag: '群飞',
    text: '群飞时三位在编伙伴依次出招，各自的自动出招时间不变。',
    color: '#f9ea98',
    max: 1,
  },
  winter: {
    name: '霜羽共鸣',
    tag: '夜鹭联动',
    text: '定身或减速期间，所有打击额外造成 55% 伤害。',
    color: '#a6eaff',
    max: 1,
  },
  hymn: {
    name: '双声和鸣',
    tag: '红耳鹎联动',
    text: '欢鸣鼓舞期间弹幕增加一束，射程额外延长 4 米。',
    color: '#ffa691',
    max: 1,
  },
  mimic: {
    name: '回声涟漪',
    tag: '八哥联动',
    text: '八哥模仿成功后，再放出一圈横扫栈道的声波。',
    color: '#fff5a6',
    max: 1,
  },
  split: {
    name: '双重喷嘴',
    tag: '弹道',
    text: '每轮多发一束，孔雀羽扇每轮多送两羽。',
    color: '#ffd055',
    max: 2,
  },
  arc: {
    name: '雷霆线圈',
    tag: '电击',
    text: '命中可跳电至额外两名敌人。配合冰霜能引爆冰晶。',
    color: '#ccacff',
    max: 2,
  },
  ice: {
    name: '极寒弹芯',
    tag: '减速',
    text: '冰霜命中时，盗猎者减速一半，持续 1.6 秒。',
    color: '#79eaff',
    max: 1,
  },
  splinter: {
    name: '碎冰风暴',
    tag: '冰霜联动',
    text: '击退附有冰霜的盗猎者时，冰晶炸开波及周围。',
    color: '#80eaff',
    max: 1,
  },
  boom: {
    name: '爆破模块',
    tag: '范围',
    text: '命中发生范围爆炸。已有爆炸效果则提高威力和半径。',
    color: '#ff965c',
    max: 2,
  },
  pierce: {
    name: '穿林回声',
    tag: '贯穿',
    text: '每发多穿透两名盗猎者，沿途触发命中效果。',
    color: '#85ffde',
    max: 2,
  },
  crit: {
    name: '猩红准星',
    tag: '暴击',
    text: '暴击率提高 23 个百分点，暴击造成双倍伤害。',
    color: '#ff909e',
    max: 2,
  },
  nova: {
    name: '连环爆裂',
    tag: '暴击联动',
    text: '暴击引发一次大范围冲击，威力等同本发伤害。',
    color: '#ffbd67',
    max: 1,
  },
  elite: {
    name: '破网专家',
    tag: '攻坚',
    text: '对运笼车与持盾的盗猎者多造成 90% 伤害。',
    color: '#f59dff',
    max: 2,
  },
  charge: {
    name: '百鸟齐鸣',
    tag: '群飞',
    text: '能量补满，群飞延长 2 秒，充能速度加快。',
    color: '#ffd777',
    max: 2,
  },
  rescue: {
    name: '空降支援',
    tag: '增援',
    text: '立刻补充 3 名队员。之后每过一道门再增加 1 人。',
    color: '#72e4ff',
    max: 1,
  },
  barrier: {
    name: '再生屏障',
    tag: '防护',
    text: '立刻获得 4 层护盾。之后每过一道门补 1 层。',
    color: '#8dffb8',
    max: 1,
  },
  veteran: {
    name: '精英训练',
    tag: '火力',
    text: '全队攻击力乘以 1.5，弹速提高 15%。',
    color: '#ffb776',
    max: 2,
  },
  pulse: {
    name: '磁暴超导',
    tag: '雷电联动',
    text: '电弧可多跳 2 次，每次跳跃的伤害提高到主弹的 90%。',
    color: '#dfbcff',
    max: 1,
  },
  revive: {
    name: '紧急重组',
    tag: '保险',
    text: '全员撤退时重组 5 人小队，驱离近处的盗猎者。每局限一次。',
    color: '#8cfbcd',
    max: 1,
  },
} as const;
export type Perk = keyof typeof perks;
export type Mods = Partial<Record<Perk, number>>;
export interface Stats {
  count: number;
  armor: number;
  attack: number;
  rapid: number;
  crit: number;
  reach?: number;
  multiplier?: number;
}
export interface Gate {
  kind: 'count' | 'armor' | 'attack' | 'rapid' | 'crit' | 'range' | 'charge' | 'power' | 'volley' | 'mystery' | 'escort' | 'rescue';
  factor?: 2 | 4;
  burst?: 2 | 4;
  caption?: string;
  name: string;
  value: string;
  change: Partial<Stats>;
}
export function addStats(stats: Stats, change: Partial<Stats>): Stats {
  const excess = Math.max(0, stats.count + (change.count ?? 0) - teamLimit);
  return {
    multiplier: stats.multiplier ?? 1,
    count: Math.min(teamLimit, stats.count + (change.count ?? 0)),
    armor: Math.min(12, stats.armor + (change.armor ?? 0) + excess),
    attack: stats.attack + (change.attack ?? 0),
    rapid: stats.rapid + (change.rapid ?? 0),
    crit: Math.min(0.94, stats.crit + (change.crit ?? 0)),
    reach: (stats.reach ?? 0) + (change.reach ?? 0),
  };
}
export function gear(gun: Gun, s: Stats, m: Mods) {
  const reload = gun === weapons[5];
  const pellets = gun.pellets + (m.split ?? 0) * (gun === weapons[1] ? 2 : 1);
  const damage = gun.damage * s.attack * (s.multiplier ?? 1);
  const crit = Math.min(0.94, s.crit + 0.23 * (m.crit ?? 0));
  const rate = gun.rate * Math.min(3.5, s.rapid);
  const reach = Math.min(38, gun.reach + (s.reach ?? 0) + (m.far ?? 0) * 5);
  const chain = gun.chain + 2 * (m.arc ?? 0) + 2 * (m.pulse ?? 0);
  const splash = gun.splash + (m.boom ? 1.34 + 0.48 * (m.boom - 1) : 0);
  const pierce = gun.pierce + 2 * (m.pierce ?? 0);
  const speed = gun.speed * (1 + 0.15 * (m.veteran ?? 0) + 0.18 * (m.far ?? 0));
  // Sustained single-target DPS, excluding conditional buffs, splash and chains.
  const power = Math.round(damage * pellets * rate * (1 + crit) * s.count);
  return { damage, rate, crit, chain, splash, pierce, speed, pellets, power, reload, reach };
}
export const sectorLength = 4;
export const stepTime = 6.35;
export function makeGates(
  index: number,
  stats: Stats,
  mods: Mods,
  random: () => number,
  gun: Gun = weapons[0],
): [Gate, Gate] {
  const pair = (a: Gate, b: Gate): [Gate, Gate] => (random() > 0.5 ? [a, b] : [b, a]);
  const headroom = 38 - gear(gun, stats, mods).reach;
  const recruits = (factor: 2 | 4): Gate => ({
    kind: 'count',
    name: '队员',
    value: '×' + factor,
    change: { count: stats.count * (factor - 1) },
    caption: '队员 ' + stats.count + ' → ' + stats.count * factor,
  });
  const exponent = (factor: 2 | 4): Gate => ({
    kind: 'power',
    name: '火力',
    value: '×' + factor,
    factor,
    change: {},
  });
  const singer: Gate = {
    kind: 'charge',
    name: '合鸣',
    value: '×2',
    factor: 2,
    change: { armor: 2 },
    caption: '全队出招 · 火力翻倍',
  };
  const scope: Gate = {
    kind: 'range',
    name: '射程',
    value: '+' + Math.min(5, headroom) + '米',
    change: { reach: Math.min(5, headroom), attack: stats.attack * 0.24 },
  };
  const shield: Gate = {
    kind: 'armor',
    name: '护盾',
    value: '+5',
    change: { armor: 5, attack: stats.attack * 0.35 },
    caption: '另加 35% 攻击',
  };
  const critical = gear(gun, stats, mods).crit;
  const reinforcements: Gate = {
    kind: 'count',
    name: '队员',
    value: '+' + Math.min(6, teamLimit - stats.count),
    change: { count: Math.min(6, teamLimit - stats.count) },
  };
  // The first fork always produces a visible flock. A true multiplicative
  // power choice is guaranteed every district, even at full crew / range.
  if (index === 0)
    return [
      recruits(4),
      {
        kind: 'armor',
        name: '队员',
        value: '×2',
        change: { count: stats.count, armor: 4 },
        caption: '队员翻倍 · 盾 +4',
      },
    ];
  if (index === 1 && headroom > 0) return [scope, recruits(2)];
  if (index % 4 === 2) return pair(exponent(4), singer);
  if (index % 4 === 3)
    return pair(
      { kind: 'volley', name: '齐射', value: '×4', burst: 4, change: {}, caption: '四倍火力 · 8 秒' },
      {
        kind: 'charge',
        name: '合鸣',
        value: '×2',
        burst: 2,
        change: { armor: 4 },
        caption: '双倍 8 秒 · 全队出招',
      },
    );
  const pool: Gate[] = [];
  if (stats.count <= teamLimit / 2) pool.push(recruits(stats.count <= 7 ? 4 : 2));
  else if (stats.count < teamLimit) pool.push(reinforcements);
  if (stats.armor < 9) pool.push({ ...shield, value: '+' + Math.min(5, 12 - stats.armor) });
  if (headroom > 0) pool.push(scope);
  if (stats.rapid < 3.25) {
    const scale = Math.min(3.5 / stats.rapid, 2);
    const rate = Math.floor((scale - 1) * 100);
    pool.push({
      kind: 'rapid',
      name: '射速',
      value: scale === 2 ? '×2' : '+' + rate + '%',
      change: { rapid: (stats.rapid * rate) / 100 },
    });
  }
  if (critical < 0.8) {
    const gain = Math.min(0.25, 0.94 - critical);
    pool.push({
      kind: 'crit',
      name: '暴击',
      value: '+' + Number((gain * 100).toFixed(1)) + '%',
      change: { crit: gain },
    });
  }
  const boost: Gate = { kind: 'attack', name: '攻击', value: '+50%', change: { attack: stats.attack * 0.5 } };
  pool.push(boost);
  const riot: Gate = {
    kind: 'charge',
    name: '合鸣',
    value: '×2',
    burst: 2,
    change: {},
    caption: '双倍 8 秒 · 全队出招',
  };
  pool.push(riot);
  const take = () => pool.splice(Math.floor(random() * pool.length), 1)[0];
  return [take(), take()];
}
export function gateStats(s: Stats, g: Gate, m: Mods): Stats {
  const next = addStats(s, g.change);
  next.multiplier = (s.multiplier ?? 1) * (g.factor ?? 1);
  return addStats(next, { count: m.rescue ?? 0, armor: m.barrier ?? 0 });
}
export function digits(v: number) {
  const [scale, suffix] =
    v >= 1e12 ? [1e12, '万亿'] : v >= 1e8 ? [1e8, '亿'] : v >= 1e4 ? [1e4, '万'] : [1, ''];
  const n = v / scale;
  return (scale === 1 ? Math.round(v) : Number(n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2))) + String(suffix);
}
export function perkPool(gun: Gun, stats: Stats, mods: Mods) {
  return (Object.keys(perks) as Perk[]).filter((id) => {
    if ((mods[id] ?? 0) >= perks[id].max) return false;
    if (id === 'far') return gear(gun, stats, mods).reach <= 33;
    if (id === 'scope') return gear(gun, stats, mods).reach >= 26;
    if (id === 'falcon') return !!mods.feathers;
    if (id === 'splinter') return !!mods.ice;
    if (id === 'pulse') return !!mods.arc || gun.chain > 0;
    if (id === 'nova') return !!mods.crit || stats.crit > 0.14;
    if (id === 'crit') return gear(gun, stats, mods).crit < 0.79;
    if (id === 'rescue') return stats.count < teamLimit - 2;
    return true;
  });
}
export function upgrade(s: Stats, id: Perk) {
  if (id === 'rescue') return addStats(s, { count: 3 });
  if (id === 'barrier') return addStats(s, { armor: 4 });
  if (id === 'veteran') return { ...s, attack: s.attack * 1.5 };
  return s;
}

// Show the actual base numbers for this loadout. Conditional effects are
// spelt out separately so temporary buffs are not counted twice in previews.
export function describeUpgrade(gun: Gun, stats: Stats, mods: Mods, id: Perk) {
  const n = mods[id] ?? 0;
  const before = gear(gun, stats, mods);
  const after = gear(gun, upgrade(stats, id), { ...mods, [id]: n + 1 });
  const pct = (x: number) => +(x * 100).toFixed(1) + '%';
  const meters = (x: number) => +x.toFixed(2) + ' 米';
  switch (id) {
    case 'far':
      return (
        '射程 ' +
        before.reach +
        ' → ' +
        after.reach +
        ' 米。弹速 ' +
        Math.round(before.speed) +
        ' → ' +
        Math.round(after.speed) +
        '。'
      );
    case 'wingbeat':
      return '伙伴冷却 ' + (100 - 18 * n) + '% → ' + (82 - 18 * n) + '%。领队和领航鸟也会更快出招。';
    case 'feathers':
      return '羽刃 ' + n + ' → ' + (n + 1) + ' 排。伙伴每次出招都会追加穿透攻击。';
    case 'spring':
      return '出招充能 ' + 8 * n + ' → ' + (8 * n + 8) + ' 点。群飞结束后继续积攒。';
    case 'split':
      return (
        '每轮 ' +
        before.pellets +
        ' → ' +
        after.pellets +
        ' 束。主手火力 ' +
        digits(before.power) +
        ' → ' +
        digits(after.power) +
        '。'
      );
    case 'arc':
      return '电弧 ' + before.chain + ' → ' + after.chain + ' 跳。击中冰霜时引爆冰晶。';
    case 'boom':
      return '爆炸半径 ' + meters(before.splash) + ' → ' + meters(after.splash) + '。波及周围的盗猎者。';
    case 'pierce':
      return '每发可穿透 ' + before.pierce + ' → ' + after.pierce + ' 人。沿途触发命中效果。';
    case 'crit':
      return '暴击率 ' + pct(before.crit) + ' → ' + pct(after.crit) + '。暴击造成双倍伤害。';
    case 'elite':
      return (
        '攻坚 ×' + (1 + 0.9 * n).toFixed(1) + ' → ×' + (1.9 + 0.9 * n).toFixed(1) + '。对运笼车和持盾者生效。'
      );
    case 'charge':
      return '能量立刻补满。群飞时间 +2 秒，充能倍率 ×' + (1 + 0.5 * n) + ' → ×' + (1.5 + 0.5 * n) + '。';
    case 'rescue':
      return (
        '队员 ' + stats.count + ' → ' + Math.min(teamLimit, stats.count + 3) + ' 人。每过一道门再增援 1 人。'
      );
    case 'barrier':
      return (
        (stats.armor >= 12
          ? '当前护盾已满'
          : '护盾 ' + stats.armor + ' → ' + Math.min(12, stats.armor + 4) + ' 层') + '。每过一道门再补 1 层。'
      );
    case 'veteran':
      return '主手火力 ' + digits(before.power) + ' → ' + digits(after.power) + '。攻击 ×1.5，弹速提高 15%。';
    case 'pulse':
      return '电弧 ' + before.chain + ' → ' + after.chain + ' 跳。跳跃伤害从主弹的 54% 提至 90%。';
    default:
      return perks[id].text;
  }
}
