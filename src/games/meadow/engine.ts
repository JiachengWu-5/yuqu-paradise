export type MeadowEnv = 'day' | 'night' | 'pool' | 'fog' | 'boss';

export type BirdHabitat = '陆地' | '两栖' | '水面荷台' | '即刻支援';
export type BirdCategory = 'econ' | 'shooter' | 'guard' | 'instant' | 'control';

export interface BirdDef {
  id: string;
  birdId: number;
  name: string;
  role: string;
  habitat: BirdHabitat;
  category: BirdCategory;
  desc: string;
  cost: number;
  cd: number;
  hp: number;
  damage: number;
  rate: number;
  shots?: number;
  amphibious?: boolean;
  carrier?: boolean;
  instant?: boolean;
  spike?: boolean;
  aura?: boolean;
  slow?: boolean;
  splash?: boolean;
  triple?: boolean;
  pierceArmor?: number;
  shortRange?: number;
  produces?: number;
  heals?: number;
  chomper?: boolean;
  defog?: boolean;
  reveal?: boolean;
  mimic?: boolean;
}

export const BIRD_DEFS: readonly BirdDef[] = [
  { id: 'sunbird', birdId: 16, name: '叉尾太阳鸟', role: '产露', habitat: '陆地', category: 'econ', desc: '每 9.5 秒凝结 +25 露珠，防线经济核心', cost: 50, cd: 6, hp: 280, damage: 0, rate: 9.5, produces: 25 },
  { id: 'kingfisher', birdId: 3, name: '普通翠鸟', role: '水箭', habitat: '两栖', category: 'shooter', desc: '直射翠羽水箭（24伤），两栖可驻水路', cost: 100, cd: 5.5, hp: 300, damage: 24, rate: 1.35, amphibious: true },
  { id: 'woodpecker', birdId: 4, name: '大斑啄木鸟', role: '破甲连射', habitat: '陆地', category: 'shooter', desc: '双连发（22×2），对铁桶护甲 180% 破甲', cost: 175, cd: 7, hp: 300, damage: 22, rate: 1.45, shots: 2, pierceArmor: 1.8 },
  { id: 'coot', birdId: 32, name: '白骨顶', role: '反伤盾', habitat: '陆地', category: 'guard', desc: '2200 血高防前排，受啃食时持续反伤', cost: 50, cd: 14, hp: 2200, damage: 0, rate: 1.0 },
  { id: 'owl', birdId: 5, name: '领角鸮', role: '减速', habitat: '陆地', category: 'control', desc: '夜视寒羽（22伤），减速敌人并照亮潜行', cost: 150, cd: 7.5, hp: 300, damage: 22, rate: 1.45, slow: true, reveal: true },
  { id: 'peacock', birdId: 23, name: '蓝孔雀', role: '扎胎刺', habitat: '陆地', category: 'guard', desc: '不被啃食的翎羽地刺，直接扎爆运笼车！', cost: 100, cd: 7, hp: 9999, damage: 24, rate: 0.75, spike: true },
  { id: 'kite', birdId: 11, name: '黑翅鸢', role: '3×3爆', habitat: '即刻支援', category: 'instant', desc: '即刻俯冲轰炸 3×3 区域，造成 1300 巨伤', cost: 150, cd: 24, hp: 9999, damage: 1300, rate: 0.2, instant: true },
  { id: 'eagle', birdId: 63, name: '金雕', role: '整行扫', habitat: '即刻支援', category: 'instant', desc: '即刻横扫整行敌军，造成 1500 毁灭伤害', cost: 150, cd: 28, hp: 9999, damage: 1500, rate: 0.2, instant: true },
  { id: 'pelican', birdId: 53, name: '大白鹈鹕', role: '吞噬', habitat: '陆地', category: 'control', desc: '一口吞下前方非首脑/车辆敌人，咀嚼 15s', cost: 150, cd: 10, hp: 360, damage: 900, rate: 15, chomper: true },
  { id: 'bulbul', birdId: 1, name: '红耳鹎', role: '攻速环', habitat: '陆地', category: 'econ', desc: '领唱光环：周围 3×3 友军攻速与产露 +35%', cost: 175, cd: 10, hp: 320, damage: 0, rate: 1.0, aura: true },
  { id: 'swallow', birdId: 9, name: '家燕', role: '三行射', habitat: '陆地', category: 'shooter', desc: '分叉燕羽同时射击本行与上下相邻共 3 行', cost: 275, cd: 8, hp: 300, damage: 22, rate: 1.4, triple: true },
  { id: 'penguin', birdId: 54, name: '帝企鹅', role: '巨墙', habitat: '陆地', category: 'guard', desc: '4200 血极地巨墙，能拦下撑杆跳盗猎者', cost: 125, cd: 18, hp: 4200, damage: 0, rate: 1.0 },
  { id: 'lotus', birdId: 28, name: '池鹭', role: '水盾台', habitat: '水面荷台', category: 'guard', desc: '水面荷叶护台（900血），承载陆地鸟驻水', cost: 50, cd: 6, hp: 900, damage: 0, rate: 1.0, carrier: true, amphibious: true },
  { id: 'egret', birdId: 6, name: '白鹭', role: '治疗', habitat: '两栖', category: 'econ', desc: '每 2 秒为周围 3×3 受伤友军恢复 40 生命', cost: 100, cd: 10, hp: 380, damage: 0, rate: 2.0, heals: 40, amphibious: true },
  { id: 'heron', birdId: 0, name: '夜鹭', role: '两栖战', habitat: '两栖', category: 'guard', desc: '650 血两栖近战射手（30伤），水陆皆可守', cost: 125, cd: 9, hp: 650, damage: 30, rate: 1.6, amphibious: true },
  { id: 'tit', birdId: 35, name: '长尾山雀', role: '0费夜射', habitat: '陆地', category: 'shooter', desc: '0 费夜行轻骑，射程 3.4 格，夜间开荒神器', cost: 0, cd: 5.5, hp: 180, damage: 15, rate: 1.25, shortRange: 3.4 },
  { id: 'snowowl', birdId: 19, name: '雪鸮', role: '冰雾群控', habitat: '陆地', category: 'control', desc: '发射冰雾弹（28伤），3×3 范围溅射与减速', cost: 225, cd: 11, hp: 320, damage: 28, rate: 1.9, slow: true, splash: true },
  { id: 'hoopoe', birdId: 7, name: '戴胜', role: '驱雾吹退', habitat: '即刻支援', category: 'instant', desc: '即刻吹散全图浓雾 15 秒，并将敌军击退 1 格', cost: 100, cd: 14, hp: 9999, damage: 0, rate: 0.2, instant: true, defog: true },
  { id: 'blackbird', birdId: 24, name: '乌鸫', role: '照雾标记', habitat: '陆地', category: 'control', desc: '照亮周围 3×3 浓雾与潜行敌，命中附加易伤', cost: 75, cd: 8, hp: 300, damage: 14, rate: 1.4, reveal: true },
  { id: 'magpie', birdId: 8, name: '喜鹊', role: '双产磁吸', habitat: '陆地', category: 'econ', desc: '每 10.5 秒产 +50 大露珠，并在场时自动吸露', cost: 125, cd: 10, hp: 320, damage: 0, rate: 10.5, produces: 50 },
];

export const BIRD_DEF_MAP = Object.fromEntries(BIRD_DEFS.map((b) => [b.id, b])) as Record<string, BirdDef>;

export type EnemyKind = 'basic' | 'bucket' | 'pole' | 'speaker' | 'stealth' | 'van' | 'cage' | 'boss';

export interface EnemyInfo {
  kind: EnemyKind;
  name: string;
  hp: string;
  tag: string;
  desc: string;
  counter: string;
}

export const ENEMY_INFO: readonly EnemyInfo[] = [
  { kind: 'basic', name: '普通盗猎客', hp: '200', tag: '常规', desc: '沿路缓慢潜行，啃食阻挡防线的飞鸟。', counter: '任意射手即可击退' },
  { kind: 'bucket', name: '铁桶盗猎客', hp: '200+520甲', tag: '重甲', desc: '头戴铁桶护甲，正面耐久大幅提升。', counter: '大斑啄木鸟 180% 破甲' },
  { kind: 'pole', name: '撑杆偷猎者', hp: '320', tag: '越障', desc: '高速逼近并撑杆跃过第一道前排防线。', counter: '帝企鹅巨墙可直接拦停' },
  { kind: 'speaker', name: '假鸣音箱客', hp: '380', tag: '干扰', desc: '持续干扰周围 3×3 飞鸟使其短暂停摆。', counter: '黑翅鸢/金雕即刻清除' },
  { kind: 'stealth', name: '潜影捕网客', hp: '290', tag: '隐身', desc: '隐入雾影，普通射手无法直接锁定。', counter: '领角鸮、雪鸮或乌鸫破隐' },
  { kind: 'van', name: '装甲运笼车', hp: '1050', tag: '碾压', desc: '直接碾压阻挡飞鸟，极度危险。', counter: '蓝孔雀地刺瞬间扎爆轮胎！' },
  { kind: 'cage', name: '铁丝困鸟笼', hp: '220', tag: '奖励', desc: '静止于战场中的遗弃鸟笼，不会进攻。', counter: '击破救出鸟儿并掉 +50 露珠' },
  { kind: 'boss', name: '盗猎巨型首脑车', hp: '6200', tag: '首脑', desc: '终章巨兽，定期换道并空投铁桶兵与鸟笼。', counter: '破甲连射 + 红耳鹎光环 + 金雕' },
];

export interface MeadowStage {
  index: number;
  name: string;
  chapter: string;
  env: MeadowEnv;
  bg: string;
  rows: number;
  waterRows: number[];
  fogCols: number;
  waves: number;
  startDew: number;
  endless?: boolean;
  conveyor?: boolean;
  pool: EnemyKind[];
  unlocked: string[];
}

const ALL_BIRDS = BIRD_DEFS.map((b) => b.id);
export const MEADOW_STAGES: readonly MeadowStage[] = [
  { index: 0, name: '1-1 林园初守', chapter: '春日林园', env: 'day', bg: 'garden', rows: 5, waterRows: [], fogCols: 0, waves: 6, startDew: 150, pool: ['basic', 'cage'], unlocked: ['sunbird', 'kingfisher', 'coot', 'kite', 'woodpecker', 'peacock'] },
  { index: 1, name: '1-2 铁桶巡线', chapter: '春日林园', env: 'day', bg: 'garden', rows: 5, waterRows: [], fogCols: 0, waves: 8, startDew: 150, pool: ['basic', 'bucket', 'cage'], unlocked: ['sunbird', 'kingfisher', 'woodpecker', 'coot', 'owl', 'peacock', 'kite', 'bulbul'] },
  { index: 2, name: '1-3 园中大波', chapter: '春日林园', env: 'day', bg: 'garden', rows: 5, waterRows: [], fogCols: 0, waves: 10, startDew: 175, pool: ['basic', 'bucket', 'pole', 'cage'], unlocked: ALL_BIRDS.slice(0, 11) },
  { index: 3, name: '2-1 芦荡夜鸣', chapter: '月影芦荡', env: 'night', bg: 'dusk', rows: 5, waterRows: [], fogCols: 0, waves: 8, startDew: 100, pool: ['basic', 'bucket', 'speaker', 'cage'], unlocked: ['tit', 'sunbird', 'kingfisher', 'owl', 'snowowl', 'coot', 'heron', 'kite', 'blackbird'] },
  { index: 4, name: '2-2 潜影迷踪', chapter: '月影芦荡', env: 'night', bg: 'dusk', rows: 5, waterRows: [], fogCols: 0, waves: 10, startDew: 125, pool: ['basic', 'stealth', 'speaker', 'cage'], unlocked: ALL_BIRDS.slice(0, 19) },
  { index: 5, name: '3-1 荷塘两栖', chapter: '荷塘浅滩', env: 'pool', bg: 'lotus', rows: 6, waterRows: [2, 3], fogCols: 0, waves: 9, startDew: 175, pool: ['basic', 'bucket', 'pole', 'cage'], unlocked: ['sunbird', 'lotus', 'kingfisher', 'heron', 'egret', 'woodpecker', 'peacock', 'penguin', 'kite', 'eagle'] },
  { index: 6, name: '3-2 运笼来袭', chapter: '荷塘浅滩', env: 'pool', bg: 'lotus', rows: 6, waterRows: [2, 3], fogCols: 0, waves: 11, startDew: 200, pool: ['basic', 'bucket', 'van', 'cage'], unlocked: ALL_BIRDS },
  { index: 7, name: '4-1 翡翠浓雾', chapter: '翡翠雨林', env: 'fog', bg: 'canopy', rows: 5, waterRows: [], fogCols: 4, waves: 10, startDew: 175, pool: ['basic', 'stealth', 'speaker', 'cage'], unlocked: ALL_BIRDS },
  { index: 8, name: '5-1 枫谷总攻', chapter: '枫谷山坡', env: 'boss', bg: 'field-maple', rows: 5, waterRows: [], fogCols: 0, waves: 12, startDew: 250, pool: ['basic', 'bucket', 'pole', 'van', 'speaker', 'cage'], unlocked: ALL_BIRDS },
  { index: 9, name: '无尽湿地', chapter: '无尽挑战', env: 'day', bg: 'garden', rows: 5, waterRows: [], fogCols: 0, waves: 999, startDew: 200, endless: true, pool: ['basic', 'bucket', 'pole', 'van', 'stealth', 'speaker', 'cage'], unlocked: ALL_BIRDS },
  { index: 10, name: '盲盒传送带', chapter: '迷你模式', env: 'pool', bg: 'lotus', rows: 6, waterRows: [2, 3], fogCols: 0, waves: 10, startDew: 0, conveyor: true, pool: ['basic', 'bucket', 'pole', 'van', 'cage'], unlocked: ALL_BIRDS },
];

export const COLS = 9;

export interface PlantedBird {
  uid: number;
  defId: string;
  row: number;
  col: number;
  hp: number;
  maxHp: number;
  timer: number;
  stunTimer: number;
  chewTimer: number;
  onCarrier?: boolean;
  recoil: number;
}

export interface MeadowEnemy {
  uid: number;
  kind: EnemyKind;
  row: number;
  x: number;
  hp: number;
  maxHp: number;
  armor: number;
  speed: number;
  slowTimer: number;
  markTimer: number;
  vaulted: boolean;
  stunTimer: number;
  hitFlash: number;
  laneTimer: number;
  summonTimer: number;
}

export interface Projectile {
  uid: number;
  row: number;
  x: number;
  speed: number;
  damage: number;
  slow: boolean;
  splash: boolean;
  pierceArmor: number;
  color: string;
}

export interface DewOrb {
  uid: number;
  x: number;
  y: number;
  targetY: number;
  value: number;
  age: number;
  collecting: boolean;
}

export interface MeadowParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface MeadowFloat {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface MeadowState {
  stage: MeadowStage;
  dew: number;
  nextUid: number;
  plants: PlantedBird[];
  enemies: MeadowEnemy[];
  bullets: Projectile[];
  orbs: DewOrb[];
  particles: MeadowParticle[];
  floats: MeadowFloat[];
  cooldowns: Record<string, number>;
  cartReady: boolean[];
  cartActive: number[];
  wave: number;
  waveTimer: number;
  skyTimer: number;
  defogTimer: number;
  conveyor: string[];
  conveyorTimer: number;
  kills: number;
  cagesSaved: number;
  score: number;
  status: 'playing' | 'won' | 'lost';
  elapsed: number;
  rescuedEvents: number[];
  awakens?: number;
}

export function createMeadowState(stageIndex: number): MeadowState {
  const stage = MEADOW_STAGES[Math.max(0, Math.min(MEADOW_STAGES.length - 1, stageIndex))];
  return {
    stage,
    dew: stage.startDew,
    nextUid: 1,
    plants: [],
    enemies: [],
    bullets: [],
    orbs: [],
    particles: [],
    floats: [],
    cooldowns: {},
    cartReady: Array(stage.rows).fill(true),
    cartActive: Array(stage.rows).fill(-1),
    wave: 0,
    waveTimer: 4.5,
    skyTimer: 6,
    defogTimer: 0,
    conveyor: stage.conveyor ? ['kingfisher', 'lotus', 'sunbird', 'peacock'] : [],
    conveyorTimer: 3.5,
    kills: 0,
    cagesSaved: 0,
    score: 0,
    status: 'playing',
    elapsed: 0,
    rescuedEvents: [],
    awakens: 1,
  };
}

export function canPlaceBird(state: MeadowState, defId: string, row: number, col: number): boolean {
  if (row < 0 || row >= state.stage.rows || col < 0 || col >= COLS) return false;
  const def = BIRD_DEF_MAP[defId];
  if (!def) return false;
  if (!state.stage.conveyor) {
    if (state.dew < def.cost) return false;
    if ((state.cooldowns[defId] ?? 0) > 0) return false;
  }
  return habitatFits(state,def,row,col);
}
function habitatFits(state:MeadowState,def:BirdDef,row:number,col:number){
  if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||col<0||row>=state.stage.rows||col>=COLS)return false;
  if (def.instant) return true;
  const isWater = state.stage.waterRows.includes(row);
  const existing = state.plants.filter((p) => p.row === row && p.col === col);
  if (def.carrier) return isWater && existing.length === 0;
  if (isWater && !def.amphibious) {
    return existing.length === 1 && !!BIRD_DEF_MAP[existing[0].defId].carrier;
  }
  return existing.length === 0;
}

// Dragging the top bird off a lotus carrier leaves the carrier in its lane.
export function canMoveBird(state:MeadowState,uid:number,row:number,col:number) {
  const bird=state.plants.find(p=>p.uid===uid);
  if(state.status!=='playing'||!bird||bird.hp<=0)return false;
  if(state.plants.some(p=>p.uid!==uid&&p.row===bird.row&&p.col===bird.col&&p.onCarrier))return false;
  return habitatFits(state,BIRD_DEF_MAP[bird.defId],row,col);
}
function arrivalSparkles(state: MeadowState, row: number, col: number) {
  for (let n = 0; n < 8; n++) {
    const angle = n * Math.PI / 4;
    const x = Math.cos(angle), y = Math.sin(angle);
    state.particles.push({
      x: col + 0.5 + 0.28 * x, y: row + 0.62 + 0.19 * y,
      vx: x * 0.77, vy: y * 0.54 - 0.42,
      color: n % 2 ? '#fff6ad' : '#fffdf4',
      life: 0, maxLife: 0.37, size: n % 2 ? 5 : 3,
    });
  }
}

export function moveBird(state:MeadowState,uid:number,row:number,col:number){
  if(!canMoveBird(state,uid,row,col))return false;
  const bird=state.plants.find(p=>p.uid===uid)!;
  bird.onCarrier=state.plants.some(p=>p.row===row&&p.col===col&&BIRD_DEF_MAP[p.defId].carrier);
  bird.row=row;bird.col=col;
  arrivalSparkles(state, row, col);
  return true;
}

export function placeBird(state: MeadowState, defId: string, row: number, col: number, conveyorIdx?: number): boolean {
  if (state.status !== 'playing' || !canPlaceBird(state, defId, row, col)) return false;
  const def = BIRD_DEF_MAP[defId];
  if (state.stage.conveyor) {
    if (conveyorIdx == null || state.conveyor[conveyorIdx] !== defId) return false;
    state.conveyor.splice(conveyorIdx, 1);
  } else {
    state.dew -= def.cost;
    state.cooldowns[defId] = def.cd;
  }
  if (!state.rescuedEvents.includes(def.birdId)) state.rescuedEvents.push(def.birdId);

  if (def.instant) {
    triggerInstant(state, def, row, col);
    return true;
  }
  const hasCarrier = state.plants.some(
    (p) => p.row === row && p.col === col && BIRD_DEF_MAP[p.defId].carrier,
  );
  state.plants.push({
    uid: state.nextUid++,
    defId,
    row,
    col,
    hp: def.hp,
    maxHp: def.hp,
    timer: def.produces ? 3.5 : 0.4,
    stunTimer: 0,
    chewTimer: 0,
    onCarrier: hasCarrier,
    recoil: 0,
  });
  arrivalSparkles(state, row, col);
  return true;
}

function triggerInstant(state: MeadowState, def: BirdDef, row: number, col: number) {
  if (def.defog) {
    state.defogTimer = 15;
    for (const e of state.enemies) {
      if (e.kind !== 'cage' && e.kind !== 'boss') e.x = Math.min(COLS + 0.2, e.x + 1.0);
    }
    state.floats.push({ x: col + 0.5, y: row + 0.3, text: '驱雾击退!', color: '#c4ffea', life: 0, maxLife: 1.1 });
    return;
  }
  if (def.id === 'kite') {
    for (const e of state.enemies) {
      if (Math.abs(e.row - row) <= 1 && Math.abs(e.x - (col + 0.5)) <= 1.75) {
        dealEnemyDamage(state, e, def.damage, 2.0);
      }
    }
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16;
      state.particles.push({ x: col + 0.5, y: row + 0.5, vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 1.8, color: '#ffbb4a', life: 0, maxLife: 0.5, size: 9 });
    }
    state.floats.push({ x: col + 0.5, y: row + 0.3, text: '俯冲清场!', color: '#ffe073', life: 0, maxLife: 1.0 });
  } else if (def.id === 'eagle') {
    for (const e of state.enemies) {
      if (e.row === row) dealEnemyDamage(state, e, def.damage, 2.0);
    }
    for (let c = 0; c < COLS; c++) {
      state.particles.push({ x: c + 0.5, y: row + 0.5, vx: 1.4, vy: -0.3, color: '#ffdf78', life: 0, maxLife: 0.45, size: 10 });
    }
    state.floats.push({ x: 4.5, y: row + 0.4, text: '金雕横扫!', color: '#ffd360', life: 0, maxLife: 1.0 });
  }
}

export function removeBird(state: MeadowState, row: number, col: number): boolean {
  const idx = state.plants.findIndex((p) => p.row === row && p.col === col && !p.onCarrier);
  const topIdx = state.plants.findIndex((p) => p.row === row && p.col === col && p.onCarrier);
  const pick = topIdx >= 0 ? topIdx : idx;
  if (pick < 0) return false;
  const [removed] = state.plants.splice(pick, 1);
  state.dew += Math.round(BIRD_DEF_MAP[removed.defId].cost * 0.25);
  return true;
}

export function collectDewAt(state: MeadowState, gx: number, gy: number, radius = 0.72): number {
  let got = 0;
  for (const orb of state.orbs) {
    if (orb.collecting) continue;
    if (Math.hypot(orb.x - gx, orb.y - gy) <= radius) {
      orb.collecting = true;
      state.dew += orb.value;
      got += orb.value;
      state.floats.push({ x: orb.x, y: orb.y - 0.15, text: `+${orb.value}`, color: '#fff3a0', life: 0, maxLife: 0.6 });
    }
  }
  return got;
}

export function spawnEnemy(state: MeadowState, kind: EnemyKind, row: number, x?: number) {
  const stats: Record<EnemyKind, { hp: number; armor: number; speed: number }> = {
    basic: { hp: 200, armor: 0, speed: 0.23 },
    bucket: { hp: 200, armor: 520, speed: 0.22 },
    pole: { hp: 320, armor: 0, speed: 0.42 },
    speaker: { hp: 380, armor: 0, speed: 0.19 },
    stealth: { hp: 290, armor: 0, speed: 0.27 },
    van: { hp: 1050, armor: 0, speed: 0.29 },
    cage: { hp: 220, armor: 0, speed: 0 },
    boss: { hp: 6200, armor: 0, speed: 0.08 },
  };
  const st = stats[kind];
  const scale = state.stage.endless ? 1 + Math.max(0, state.wave - 5) * 0.09 : 1;
  state.enemies.push({
    uid: state.nextUid++,
    kind,
    row,
    x: kind === 'cage' ? (x ?? 4.5 + Math.floor(Math.random() * 4)) : (x ?? COLS + 0.25),
    hp: Math.round(st.hp * scale),
    maxHp: Math.round(st.hp * scale),
    armor: Math.round(st.armor * scale),
    speed: st.speed,
    slowTimer: 0,
    markTimer: 0,
    vaulted: false,
    stunTimer: 0,
    hitFlash: 0,
    laneTimer: 8,
    summonTimer: 9,
  });
}

function dealEnemyDamage(state: MeadowState, e: MeadowEnemy, raw: number, pierceArmor = 1) {
  if (e.hp <= 0) return;
  const dmg = raw * (e.markTimer > 0 ? 1.25 : 1);
  e.hitFlash = 0.09;
  if (e.armor > 0) {
    const ad = Math.min(e.armor, dmg * pierceArmor);
    e.armor -= ad;
    const leftover = Math.max(0, dmg - ad / pierceArmor);
    e.hp -= leftover;
  } else {
    e.hp -= dmg;
  }
  if (e.hp <= 0) {
    state.kills++;
    const points=e.kind==='boss'?2000:e.kind==='van'?250:e.kind==='cage'?180:60;
    state.score+=points;
    state.floats.push({x:Math.max(.7,Math.min(COLS-.7,e.x)),y:e.row+.72,text:'+'+points+'分',color:'#ffde7b',life:0,maxLife:.85});
    if (e.kind === 'cage') {
      state.cagesSaved++;
      const prevAw = state.awakens ?? 0;
      state.awakens = Math.min(3, prevAw + 1);
      const gotAw = state.awakens > prevAw;
      state.orbs.push({ uid: state.nextUid++, x: e.x, y: e.row + 0.5, targetY: e.row + 0.6, value: 50, age: 0, collecting: false });
      state.floats.push({
        x: e.x,
        y: e.row + 0.3,
        text: gotAw ? '破笼救鸟 +50 · 觉醒+1!' : '破笼救鸟 +50!',
        color: '#7dffcd',
        life: 0,
        maxLife: 1.1,
      });
    }
    for (let i = 0; i < 6; i++) {
      state.particles.push({
        x: e.x,
        y: e.row + 0.5,
        vx: (Math.random() - 0.5) * 1.6,
        vy: -0.6 - Math.random() * 0.9,
        color: e.kind === 'cage' ? '#ffe073' : '#ff9a76',
        life: 0,
        maxLife: 0.45,
        size: 6,
      });
    }
  }
}

// Run the last burst and score text to completion in planning mode.
export function advanceMeadowFeedback(state: MeadowState, dt: number) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life >= p.maxLife) state.particles.splice(i, 1);
  }
  for (let i = state.floats.length - 1; i >= 0; i--) {
    const f = state.floats[i];
    f.life += dt;
    f.y -= 0.45 * dt;
    if (f.life >= f.maxLife) state.floats.splice(i, 1);
  }
}

export function stepMeadow(state: MeadowState, dt: number) {
  if (state.status !== 'playing') return;
  state.elapsed += dt;
  if (state.defogTimer > 0) state.defogTimer = Math.max(0, state.defogTimer - dt);

  for (const k of Object.keys(state.cooldowns)) {
    state.cooldowns[k] = Math.max(0, state.cooldowns[k] - dt);
  }

  // Sky dew drops (except night)
  if (state.stage.env !== 'night' && !state.stage.conveyor) {
    state.skyTimer -= dt;
    if (state.skyTimer <= 0) {
      state.skyTimer = 7.5;
      const col = 1 + Math.random() * 7;
      state.orbs.push({
        uid: state.nextUid++,
        x: col,
        y: 0.2,
        targetY: 1 + Math.random() * (state.stage.rows - 1.6),
        value: 25,
        age: 0,
        collecting: false,
      });
    }
  }

  // Conveyor belt feed
  if (state.stage.conveyor && state.conveyor.length < 7) {
    state.conveyorTimer -= dt;
    if (state.conveyorTimer <= 0) {
      state.conveyorTimer = 3.2;
      const pool = ['kingfisher', 'woodpecker', 'coot', 'lotus', 'owl', 'peacock', 'kite', 'heron', 'egret', 'swallow'];
      state.conveyor.push(pool[Math.floor(Math.random() * pool.length)]);
    }
  }

  // Wave spawning
  if (state.wave < state.stage.waves) {
    state.waveTimer -= dt;
    if (state.waveTimer <= 0) {
      state.wave++;
      state.waveTimer = state.wave === 1 ? 10 : Math.max(5.2, 10.5 - state.wave * 0.35);
      const count = 1 + Math.floor(state.wave / 2);
      const nonCage = state.stage.pool.filter((k) => k !== 'cage');
      for (let i = 0; i < count; i++) {
        const r = Math.floor(Math.random() * state.stage.rows);
        const kind = state.wave === 1 ? 'basic' : nonCage[Math.floor(Math.random() * nonCage.length)];
        spawnEnemy(state, kind, r, COLS + 0.2 + i * 0.55);
      }
      if (state.stage.pool.includes('cage') && state.wave % 3 === 2 && state.enemies.filter((e) => e.kind === 'cage').length < 2) {
        spawnEnemy(state, 'cage', Math.floor(Math.random() * state.stage.rows));
      }
      if (state.stage.env === 'boss' && state.wave === state.stage.waves) {
        spawnEnemy(state, 'boss', 2, COLS + 0.5);
      }
    }
  }

  // Magpie auto-collect aura
  const hasMagpie = state.plants.some((p) => p.defId === 'magpie');
  for (let i = state.orbs.length - 1; i >= 0; i--) {
    const orb = state.orbs[i];
    orb.age += dt;
    if (!orb.collecting) {
      if (orb.y < orb.targetY) orb.y += 1.4 * dt;
      if (hasMagpie && orb.age > 0.4) {
        orb.collecting = true;
        state.dew += orb.value;
      } else if (orb.age > 2.8) {
        orb.collecting = true;
        state.dew += Math.round(orb.value * 0.8);
      }
    }
    if (orb.collecting) state.orbs.splice(i, 1);
  }

  // Plants act
  for (const p of state.plants) {
    const def = BIRD_DEF_MAP[p.defId];
    p.recoil = Math.max(0, p.recoil - dt * 4);
    if (p.stunTimer > 0) {
      p.stunTimer -= dt;
      continue;
    }
    if (p.chewTimer > 0) {
      p.chewTimer -= dt;
      continue;
    }
    const buffed = state.plants.some(
      (o) => BIRD_DEF_MAP[o.defId].aura && Math.abs(o.row - p.row) <= 1 && Math.abs(o.col - p.col) <= 1,
    );
    const speedMult = buffed ? 1.35 : 1;

    if (def.produces) {
      p.timer -= dt * speedMult;
      if (p.timer <= 0) {
        p.timer = def.rate;
        state.orbs.push({ uid: state.nextUid++, x: p.col + 0.5, y: p.row + 0.35, targetY: p.row + 0.65, value: def.produces, age: 0, collecting: false });
      }
    } else if (def.heals) {
      p.timer -= dt;
      if (p.timer <= 0) {
        p.timer = def.rate;
        for (const ally of state.plants) {
          if (Math.abs(ally.row - p.row) <= 1 && Math.abs(ally.col - p.col) <= 1 && ally.hp < ally.maxHp) {
            ally.hp = Math.min(ally.maxHp, ally.hp + def.heals);
          }
        }
      }
    } else if (def.spike) {
      p.timer -= dt * speedMult;
      if (p.timer <= 0) {
        p.timer = def.rate;
        for (const e of state.enemies) {
          if (e.row === p.row && Math.abs(e.x - (p.col + 0.5)) < 0.55) {
            if (e.kind === 'van') {
              dealEnemyDamage(state, e, 9999, 2);
              state.floats.push({ x: e.x, y: e.row + 0.3, text: '扎爆轮胎!', color: '#ffe57f', life: 0, maxLife: 0.9 });
            } else {
              dealEnemyDamage(state, e, def.damage);
            }
          }
        }
      }
    } else if (def.chomper) {
      const target = state.enemies.find(
        (e) => e.hp > 0 && e.row === p.row && e.x > p.col && e.x < p.col + 1.55 && e.kind !== 'boss' && e.kind !== 'van',
      );
      if (target) {
        dealEnemyDamage(state, target, 9999, 2);
        p.chewTimer = def.rate;
        p.recoil = 1;
        state.floats.push({ x: p.col + 0.7, y: p.row + 0.3, text: '吞下!', color: '#ffd369', life: 0, maxLife: 0.8 });
      }
    } else if (def.damage > 0) {
      const maxRange = def.shortRange ? p.col + def.shortRange : COLS + 0.4;
      const rowsToCheck = def.triple ? [p.row - 1, p.row, p.row + 1] : [p.row];
      const hasTarget = state.enemies.some((e) => {
        if (e.hp <= 0 || !rowsToCheck.includes(e.row)) return false;
        if (e.x < p.col + 0.1 || e.x > maxRange) return false;
        if (e.kind === 'stealth' && !def.reveal) return false;
        return true;
      });
      if (hasTarget) {
        p.timer -= dt * speedMult;
        if (p.timer <= 0) {
          p.timer = def.rate;
          p.recoil = 1;
          const count = def.shots ?? 1;
          for (const rr of rowsToCheck) {
            if (rr < 0 || rr >= state.stage.rows) continue;
            for (let k = 0; k < count; k++) {
              state.bullets.push({
                uid: state.nextUid++,
                row: rr,
                x: p.col + 0.65 - k * 0.2,
                speed: 5.2,
                damage: def.damage,
                slow: !!def.slow,
                splash: !!def.splash,
                pierceArmor: def.pierceArmor ?? 1,
                color: def.slow ? '#80e5ff' : def.reveal ? '#ffe066' : def.pierceArmor ? '#ff9d5c' : '#a8ff8e',
              });
            }
          }
        }
      }
    }
  }

  // Bullets
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const bl = state.bullets[i];
    bl.x += bl.speed * dt;
    const hit = state.enemies.find(
      (e) => e.hp > 0 && e.row === bl.row && Math.abs(e.x - bl.x) < 0.36 && (e.kind !== 'stealth' || bl.slow || bl.color === '#ffe066'),
    );
    if (hit) {
      if (bl.splash) {
        for (const e of state.enemies) {
          if (Math.abs(e.row - hit.row) <= 1 && Math.abs(e.x - hit.x) <= 1.1) {
            dealEnemyDamage(state, e, bl.damage, bl.pierceArmor);
            if (bl.slow) e.slowTimer = 3.5;
          }
        }
      } else {
        dealEnemyDamage(state, hit, bl.damage, bl.pierceArmor);
        if (bl.slow) hit.slowTimer = 3.5;
        if (bl.color === '#ffe066') hit.markTimer = 4.0;
      }
      state.bullets.splice(i, 1);
    } else if (bl.x > COLS + 0.8) {
      state.bullets.splice(i, 1);
    }
  }

  // Enemies move & attack
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
    if (e.markTimer > 0) e.markTimer = Math.max(0, e.markTimer - dt);
    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      continue;
    }

    if (e.kind === 'speaker') {
      for (const p of state.plants) {
        if (Math.abs(p.row - e.row) <= 1 && Math.abs(p.col + 0.5 - e.x) < 1.35) {
          p.stunTimer = Math.max(p.stunTimer, 0.35);
        }
      }
    }
    if (e.kind === 'boss') {
      e.laneTimer -= dt;
      if (e.laneTimer <= 0) {
        e.laneTimer = 7.5;
        e.row = Math.floor(Math.random() * state.stage.rows);
      }
      e.summonTimer -= dt;
      if (e.summonTimer <= 0) {
        e.summonTimer = 9;
        spawnEnemy(state, Math.random() < 0.35 ? 'cage' : 'bucket', Math.floor(Math.random() * state.stage.rows), e.x - 0.5);
      }
    }

    const speed = e.speed * (e.slowTimer > 0 ? 0.55 : 1);
    // Water platforms are placed first. Attack the passenger before its support.
    const blocks = (p: MeadowState['plants'][number]) =>
      p.hp > 0 && p.row === e.row && !BIRD_DEF_MAP[p.defId].spike && Math.abs(p.col + 0.5 - e.x) < 0.42;
    const blocker = state.plants.find(p => p.onCarrier && blocks(p)) ?? state.plants.find(blocks);
    if (blocker) {
      const bdef = BIRD_DEF_MAP[blocker.defId];
      if (e.kind === 'pole' && !e.vaulted && bdef.id !== 'penguin') {
        e.vaulted = true;
        e.x -= 0.95;
        e.speed = 0.22;
      } else if (e.kind === 'van' || e.kind === 'boss') {
        blocker.hp = 0;
      } else {
        blocker.hp -= 100 * dt;
        if (bdef.id === 'coot' || bdef.id === 'heron') dealEnemyDamage(state, e, (bdef.id === 'heron' ? 28 : 12) * dt);
      }
    } else if (e.kind !== 'cage') {
      e.x -= speed * dt;
    }

    // Rescue cart defense
    if (e.x < 0.15 && e.kind !== 'cage') {
      if (state.cartReady[e.row]) {
        state.cartReady[e.row] = false;
        state.cartActive[e.row] = 0;
      } else if (e.x < -0.35) {
        state.status = 'lost';
      }
    }
  }

  // Active rescue carts sweep entire row
  for (let r = 0; r < state.stage.rows; r++) {
    if (state.cartActive[r] < 0) continue;
    state.cartActive[r] += 6.2 * dt;
    for (const e of state.enemies) {
      if (e.row === r && e.kind !== 'boss' && Math.abs(e.x - state.cartActive[r]) < 0.65) {
        dealEnemyDamage(state, e, 9999, 2);
      }
    }
    if (state.cartActive[r] > COLS + 1) state.cartActive[r] = -1;
  }

  state.plants = state.plants.filter((p) => p.hp > 0 && (!p.onCarrier ||
    state.plants.some(base => base.row === p.row && base.col === p.col && base.hp > 0 && BIRD_DEF_MAP[base.defId].carrier)));
  state.enemies = state.enemies.filter((e) => e.hp > 0);

  advanceMeadowFeedback(state, dt);

  if (
    !state.stage.endless &&
    state.wave >= state.stage.waves &&
    state.enemies.filter((e) => e.kind !== 'cage').length === 0
  ) {
    state.status = 'won';
    state.score += 600 + state.cagesSaved * 150;
  }
}

export function awakenBird(state: MeadowState, row: number, col: number): boolean {
  if (state.status !== 'playing' || (state.awakens ?? 0) <= 0) return false;
  const p =
    state.plants.find((x) => x.row === row && x.col === col && x.onCarrier) ??
    state.plants.find((x) => x.row === row && x.col === col);
  if (!p) return false;
  const def = BIRD_DEF_MAP[p.defId];
  state.awakens = (state.awakens ?? 0) - 1;
  p.stunTimer = 0;
  p.recoil = 1;

  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12;
    state.particles.push({
      x: col + 0.5,
      y: row + 0.5,
      vx: Math.cos(a) * 1.9,
      vy: Math.sin(a) * 1.4,
      color: '#a8ff98',
      life: 0,
      maxLife: 0.45,
      size: 7,
    });
  }

  if (def.produces) {
    for (let i = 0; i < 3; i++) {
      state.orbs.push({
        uid: state.nextUid++,
        x: Math.max(0.4, Math.min(COLS - 0.4, col + 0.25 + i * 0.25)),
        y: row + 0.3,
        targetY: row + 0.7,
        value: 50,
        age: 0,
        collecting: false,
      });
    }
    state.floats.push({ x: col + 0.5, y: row + 0.25, text: '觉醒 · 露珠爆发!', color: '#ffe57f', life: 0, maxLife: 1.1 });
  } else if (def.hp >= 900 && !def.damage && !def.spike) {
    p.hp += 1000;
    p.maxHp = Math.max(p.maxHp, p.hp);
    for (const e of state.enemies) {
      if (Math.abs(e.row - row) <= 1 && Math.abs(e.x - (col + 0.5)) <= 1.8) {
        dealEnemyDamage(state, e, 450, 1.5);
      }
    }
    state.floats.push({ x: col + 0.5, y: row + 0.25, text: '觉醒 · 铁壁反震!', color: '#8deeff', life: 0, maxLife: 1.1 });
  } else if (def.chomper) {
    p.chewTimer = 0;
    const victims = state.enemies
      .filter((e) => e.hp > 0 && e.row === row && e.x > col - 0.1 && e.x < col + 3.2 && e.kind !== 'boss' && e.kind !== 'van')
      .slice(0, 2);
    for (const v of victims) dealEnemyDamage(state, v, 9999, 2);
    state.floats.push({ x: col + 0.5, y: row + 0.25, text: '觉醒 · 双吞!', color: '#ffd369', life: 0, maxLife: 1.1 });
  } else if (def.aura || def.heals) {
    for (const ally of state.plants) ally.hp = Math.min(ally.maxHp, ally.hp + 180);
    state.dew += 50;
    state.floats.push({ x: col + 0.5, y: row + 0.25, text: '觉醒 · 群愈+50露!', color: '#9effd3', life: 0, maxLife: 1.1 });
  } else {
    const rowsToFire = def.triple ? [row - 1, row, row + 1] : [row];
    const baseDmg = Math.max(24, def.damage || 24);
    for (const rr of rowsToFire) {
      if (rr < 0 || rr >= state.stage.rows) continue;
      for (let k = 0; k < 6; k++) {
        state.bullets.push({
          uid: state.nextUid++,
          row: rr,
          x: col + 0.65 - k * 0.22,
          speed: 6.2,
          damage: Math.round(baseDmg * 1.5),
          slow: !!def.slow,
          splash: !!def.splash,
          pierceArmor: (def.pierceArmor ?? 1) + 0.6,
          color: '#ffe066',
        });
      }
    }
    state.floats.push({ x: col + 0.5, y: row + 0.25, text: '觉醒 · 齐射!', color: '#ffe066', life: 0, maxLife: 1.1 });
  }
  return true;
}

export function meadowCheat(state: MeadowState) {
  state.dew += 500;
  state.awakens = 3;
  for (const k of Object.keys(state.cooldowns)) state.cooldowns[k] = 0;
}
