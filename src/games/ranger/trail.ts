import { saveJson } from '../../platform/save';
import { cardInfo, plain, speciesOf, keepsakes, bondedBird, type Card, type Keepsake } from './cards';
import type { Run } from './engine';
import { collections } from '../birds/species';
import { attune } from './chorus';

export const legends = [
  '古老巨鹭的赐福',
  '枯枝归巢契',
  '怀表老翁的警告',
  '红兜帽观鸟员',
  '七彩羽同花顺',
  '滚圆弹弓雀',
  '铁锅护林员小推车',
  '闪光异色鸟',
  '摇晃的藏宝灌木',
  '双神鸟试炼',
  '雨夜长椅',
  '完美擦羽',
  '巡护王炸',
  '红五锦囊',
  '杠上开花',
  '楚河残局',
  '反转哨',
  '荷塘小队援护',
  '图鉴写真',
  '星港头盔八哥',
  '保护站分红',
  '三消齐飞',
];
export const clues = [
  '出发礼中偶遇古鹭',
  '在未知林径捡拾枯枝',
  '盗猎贩子面前一轮出12张牌',
  '林径深处的夜行鸟',
  '连续打出0、1、2费牌',
  '击碎铁丝鸟笼',
  '集市偶遇隐藏货架',
  '战后招募的金色羽毛',
  '连点地图上颤动的树叶三次',
  '第二章挑战精英',
  '低于三成体力抵达营地',
  '用恰好的护盾挡住致命一击',
  '残血时的特别援助',
  '第五张牌打出攻击',
  '同一回合连续三张抽牌效果',
  '未知林径里的棋盘',
  '林间偶遇反转哨',
  '击破头目召来的鸟笼',
  '在林间快门拍摄同行的伙伴',
  '带八哥穿越星港',
  '营地的幸运骰子',
  '三张同名鸟牌、三次护盾或鲜果',
];
const bookKey = 'qingyi.ranger.secrets.v1';
export function readBook(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(bookKey) ?? '[]');
    return Array.isArray(v) ? v.filter(Number.isInteger) : [];
  } catch {
    return [];
  }
}
export function recordBook(r: Run) {
  if (!r.route) return;
  try {
    const old = readBook(),
      all = new Set([...old, ...r.route.found]);
    if (old.length < all.size) saveJson(bookKey, [...all]);
  } catch {
    /* optional archive */
  }
}
export function newRoute() {
  return {
    step: 0,
    track: [] as number[],
    event: -1,
    market: false,
    refreshed: false,
    removals: 0,
    stockSeed: 0,
    bush: -1,
    cart: false,
    extraGear: 0,
    extraReward: 0,
    found: [] as number[],
    notice: '',

    seen: [] as number[],
    shield: 0,
    ward: 0,
    draw: 0,
    energy: 0,
    wind: 0,
    fury: 0,
    mark: 0,
    scout: false,
    bonus: false,
    deposit: 0,
    curse: 0,
    branch: false,
    chime: false,
    guest: 0,
    trial: 0,
    revenge: false,
    photos: [] as number[],
    dice: 0,
  };
}
export type Route = ReturnType<typeof newRoute>;
export function notice(r: Run, s: string) {
  if (r.route) r.route.notice = [r.route.notice, s].filter(Boolean).join(' · ');
}
// Luck-based cameos become less common after the first discovery.
// Skill achievements and shiny stamps are never blocked by this budget.
export function surprise(r: Run, odds: number) {
  const n = r.route!.found.filter((id) => id < 22 && id !== 18).length;
  return roll(r) < odds * (n === 0 ? 1 : n === 1 ? 0.45 : 0);
}
export function find(r: Run, id: number, msg = '') {
  const t = r.route!;
  if (!t.found.includes(id)) t.found.push(id);
  notice(r, legends[id] + (msg ? ' · ' + msg : ''));
}
export function roll(r: Run) {
  r.seed = (r.seed * 48271) % 2147483647;
  return r.seed / 2147483647;
}
export function pick<T>(r: Run, list: readonly T[]): T {
  return list[Math.floor(roll(r) * list.length)];
}
export const network = [
  ['patrol', 'event', 'patrol'],
  ['grove', 'patrol', 'patrol'],
  ['elite', 'market', 'event', 'elite'],
  ['camp', 'camp'],
  ['boss'],
] as const;
export type NodeType = (typeof network)[number][number];
export const nodeNames = {
  patrol: '常规巡护',
  event: '未知林径',
  grove: '林间奇遇',
  elite: '高危精英',
  market: '林间集市',
  camp: '巡护营地',
  boss: '区域头目',
};
export const edges = [
  [
    [0, 1],
    [0, 1, 2],
    [1, 2],
  ],
  [
    [0, 1],
    [1, 2, 3],
    [2, 3],
  ],
  [[0], [0, 1], [0, 1], [1]],
  [[0], [0]],
];
export function reachable(t: Route, i: number) {
  const row = t.step % 5;
  return !!network[row][i] && (!row || edges[row - 1][t.track[t.step - 1]].includes(i));
}
export const exams = [
  '鸟笼每回合加6盾，破笼得援军与20金',
  '每出一张战术牌，敌攻永久+2',
  '开场混入2张毒饵，之后每两轮再加1张',
  '车锁每轮加12盾，单击上限12，破盾牌例外。开锁后易伤35%',
  '每6张牌敌盾+10、攻+2，半血召鸟笼',
  '音箱每回合向弃牌堆塞1张噪音',
  '每击反伤2，破盾和反击可避开',
  '偶数轮蓄力，打掉26血可打断，否则下轮36伤加两张噪音',
  '盾刺反伤2，六成血撒3网并三连击，四分之一血后每轮攻+4、易伤25%',
];
export function exam(r: Run, id: number) {
  return r.difficulty !== 'easy'
    ? exams[id]
    : id === 3
      ? '车锁每轮加12盾，开锁后易伤35%'
      : id === 4
        ? '半血召唤铁丝鸟笼'
        : [0, 5].includes(id)
          ? exams[id]
          : '观察意图，在猛攻前留好护盾';
}
export function supply(r: Run, team: boolean) {
  const ids = (Object.keys(keepsakes) as Keepsake[]).filter(
    (k) => !r.gear.includes(k) && (bondedBird(k) === null) === team,
  );
  if (!ids.length) {
    r.gold += 40;
    return;
  }
  const k = pick(r, ids);
  r.gear.push(k);
  const bird = bondedBird(k);
  if (bird !== null && !r.pack.some((c) => c.bird === bird)) r.pack.push(plain(bird));
  notice(r, keepsakes[k].name);
}
export const stories = [
  [
    '受伤的雏鸟',
    '暴雨过后，芦苇丛传来微弱的叫声。',
    '护送救援 · 失6血，获强化牌',
    '联系救护站 · 恢复6血',
    '白鹭或大红鹳领路 · 得50金',
  ],
  ['弃置捕鸟网', '林缘挂着一张缠满落叶的旧网。', '拆除 · 放归一张牌', '翻找遗物 · 伙伴遗物，下战多一张网'],
  [
    '迁徙驿站',
    '护林员在驿站前摆好了热茶。',
    '喝茶 · 恢复25%',
    '捐45金修巢 · 随机强化两张',
    '替人捎信 · 得15金',
  ],
  ['跨章孤鸟', '一只远方来的候鸟停在树梢。', '邀请同行 · 选一张跨章鸟牌', '指引归途 · 得40金'],
  [
    '林间空谷回声',
    '对岸传来同样的鸣声，三重回音绕过山谷。',
    '练声 · 复制一张牌，八哥额外强化',
    '放飞 · 放归一张牌',
  ],
  ['偷拍者的遗落包', '灌木里露出一角伪装布。', '上交巡护站 · 得55金', '拆解镜头 · 全队遗物，下战敌攻+2'],
  [
    '腐木虫宴',
    '老松下，虫群钻出温暖的朽木。',
    '饱餐 · 体力与上限+6',
    '敲木 · 强化一张攻击牌',
    '啄木鸟带路 · 体力与上限+10',
  ],
  ['双岔雾林', '两种鸟鸣把你引向不同的岔路。', '跟随低鸣 · 下战敌体力−15%', '跟随急鸣 · 下战多一件遗物'],
  ['护鸟小课摊', '志愿者递来一本手绘鸟类图鉴。', '捐20金 · 随机解锁专长', '哨探 · 下战起手多抽1张'],
  ['夜雨树洞', '雨势越来越大，树洞只能容下半边翅膀。', '避雨 · 恢复10血', '冒雨搜林 · 失8血，得80金'],
  ['生锈鸟环', '一枚旧环刻着遥远海岸的地名。', '归档 · 得35金与300分', '校准 · 基础牌换同费跨章牌'],
  [
    '稻田丰收季',
    '村民为过境的候鸟留出半亩稻穗。',
    '随群 · 招募两张零费鸟牌',
    '护收 · 获群栖鸟牌',
    '牌组至少16张 · 强化一张',
  ],
  [
    '轻装驿标',
    '青石上刻着四个字，轻羽致远。',
    '轻装 · 失7血，放归两张非队长牌',
    '擦拭石碑 · 恢复5血',
    '至多8张 · 轻羽风铃，每轮+3盾',
  ],
  ['反光风铃', '风吹过果园，窗前亮片闪闪发光。', '帮忙悬挂 · 下两战开场+8盾', '回收旧件 · 得30金'],
  ['孤立高枝', '视野开阔，正适合猛禽守望。', '登枝 · 一张攻击牌永久留枝', '悄悄离开'],
  ['假鸣音箱残骸', '废弃的音箱还在重复播放同一声鸣叫。', '拔电 · 下战免疫前两张状态', '改造 · 获啄木·探网'],
  ['候鸟邮局', '远方的驿站正等待下一封信。', '存40金 · 下章收到90金', '支援药剂 · 下战起手行动+1'],
  [
    '月光浅滩的诺言',
    '湖面泛起金光，满血到达额外得500分。',
    '许愿 · 失10血，选择一张牌强化至++',
    '赏月 · 恢复8血，得20金',
  ],
  ['枯枝归巢契', '枝条上刻着熟悉的爪印。', '结契 · 归巢时生成临时免费小鸟', '收藏 · 得35金'],
  ['红兜帽观鸟员', '她翻开笔记本，指向月光里的树梢。', '满月夜鸣 · 强化一张夜行鸟', '收集羽毛 · 得30金'],
  [
    '楚河残局',
    '残棋停在木墩上。下一战你会怎样开局？',
    '车冲阵 · 标记4',
    '马踏营 · 行动+1',
    '炮翻山 · 护盾+12',
  ],
  ['星港来信', '八哥戴着发亮的头盔飞向银河。', '请求支援 · 下战获得星港八哥', '接收信号 · 得25金'],
  ['护鸟食堂', '树下的野果已经成熟。', '鲜果切 · 恢复12血', '带走反转哨 · 下战反弹一半伤害'],
  [
    '双神鸟试炼',
    '另一位守护者将令精英攻击+2。取胜可连选两件遗物。',
    '烈阳金雕 · 开场标记5',
    '月影雪鸮 · 开场护盾16',
  ],
  [
    '古老巨鹭的赐福',
    '芦苇间升起一片白雾，巨鹭向你张开翅膀。',
    '上限−12 · 获两件全队遗物',
    '多带50金',
    '强化一张牌',
    '体力上限+8',
  ],
];
export function storyRoll(r: Run) {
  const t = r.route!;
  const rare = [18, 19, 20, 22, ...(r.hero === 2 || r.pack.some((c) => c.bird === 2) ? [21] : [])].filter(
    (i) => !t.seen.includes(i),
  );
  const id = pick(
    r,
    rare.length && surprise(r, 0.13)
      ? rare
      : stories
          .slice(0, 18)
          .map((_, i) => i)
          .filter((i) => !t.seen.includes(i)),
  );
  t.seen.push(id);
  t.event = id;
  if (id === 17 && r.hp === r.max) {
    r.score += 500;
    notice(r, '满月 +500 分');
  }
  if (id === 19 || id === 20) find(r, id === 19 ? 3 : 15);
}
const outOfArea = (r: Run) =>
  collections
    .filter((_, i) => i !== Math.floor(r.route!.step / 5))
    .flatMap((c) => c.ids as readonly number[])
    .map(plain)
    .filter((c) => !r.pack.some((p) => p.bird === c.bird));
export function eventOptions(r: Run, i: number) {
  const t = r.route!,
    id = t.event,
    k = id * 10 + i;
  const have = (...birds: number[]) => r.pack.some((c) => birds.includes(speciesOf(c.bird)));
  const targets: Record<number, (c: Card) => boolean> = {
    10: (c) => r.pack.some((p) => p !== c && !!cardInfo(p).effect.hit),
    30: () => true,
    40: () => true,
    41: (c) => r.pack.some((p) => p !== c && !!cardInfo(p).effect.hit),
    61: (c) => !c.plus && cardInfo(c).kind === 'attack',
    101: (c) =>
      c.bird < 72 &&
      outOfArea(r).some(
        (p) => cardInfo(p).cost === cardInfo(c).cost && (!cardInfo(c).effect.hit || !!cardInfo(p).effect.hit),
      ),
    112: (c) => !c.plus,
    120: (c) => speciesOf(c.bird) !== r.hero && r.pack.some((p) => p !== c && !!cardInfo(p).effect.hit),
    140: (c) => cardInfo(c).kind === 'attack' && !c.retain && c.bird !== 162,
    170: (c) => !c.twice && (c.bird >= 150 || !!cardInfo(c).effect.hit || !!cardInfo(c).effect.guard),
    190: (c) => !c.plus && [0, 5, 19, 65].includes(speciesOf(c.bird)),
    242: (c) => !c.plus,
  };
  const pool = k === 30 ? outOfArea(r) : r.pack;
  const list = targets[k] ? pool.map((card, j) => ({ card, j })).filter(({ card }) => targets[k](card)) : [];
  const disabled =
    (!!targets[k] && !list.length) ||
    (
      {
        0: r.hp <= 6,
        2: !have(6, 21),
        10: r.pack.length <= 5,
        21: r.gold < 45 || r.pack.filter((c) => !c.plus).length < 2,
        41: r.pack.length <= 5,
        62: !have(4, 39),
        80: r.gold < 20,
        91: r.hp <= 8,
        112: r.pack.length < 16,
        120: r.hp <= 7 || r.pack.length < 7 || list.length < 2,
        122: r.pack.length > 8 || t.chime,
        160: r.gold < 40 || t.step >= 10 || !!t.deposit,
        170: r.hp <= 10,
        240: r.max <= 12,
      } as Record<number, boolean>
    )[k];
  return { list, disabled: !!disabled, k };
}
export function resolveStory(r: Run, i: number, targets: number[]) {
  const t = r.route!,
    id = t.event;
  if (!stories[id]?.[i + 2] || i < 0) return false;
  const { list, disabled, k } = eventOptions(r, i);
  if (
    disabled ||
    (list.length &&
      (targets.length !== (k === 120 ? 2 : 1) ||
        new Set(targets).size !== targets.length ||
        targets.some((j) => !list.some((x) => x.j === j))))
  )
    return false;
  const j = targets[0],
    c = r.pack[j];
  const heal = (n: number) => (r.hp = Math.min(r.max, r.hp + n));
  const add = (p: Card) => {
    r.pack.push(p);
    notice(r, cardInfo(p).name);
  };
  r.note = stories[id][i + 2];
  switch (k) {
    case 0:
      r.hp -= 6;
      add({ ...plain(150 + Math.floor(roll(r) * 18)), plus: true });
      break;
    case 1:
      heal(6);
      break;
    case 2:
      r.gold += 50;
      break;
    case 10:
    case 41:
    case 120:
      for (const n of targets.slice().sort((a, b) => b - a)) r.pack.splice(n, 1);
      if (!r.pack.some((p) => cardInfo(p).effect.hit)) return false;
      if (k === 120) r.hp -= 7;
      break;
    case 11:
      supply(r, false);
      t.curse++;
      break;
    case 20:
      heal(Math.ceil(r.max / 4));
      break;
    case 21:
      r.gold -= 45;
      for (let n = 0; n < 2; n++) {
        const p = pick(
          r,
          r.pack.filter((x) => !x.plus),
        );
        r.pack[r.pack.indexOf(p)] = { ...p, plus: true };
        notice(r, cardInfo(p).name + '+');
      }
      break;
    case 22:
      r.gold += 15;
      break;
    case 30:
      add(outOfArea(r)[j]);
      break;
    case 31:
      r.gold += 40;
      break;
    case 40:
      add({ ...c, plus: c.plus || r.hero === 2 });
      break;
    case 50:
      r.gold += 55;
      break;
    case 51:
      supply(r, true);
      t.fury += 2;
      break;
    case 60:
    case 62:
    case 243: {
      const n = k === 60 ? 6 : k === 62 ? 10 : 8;
      r.max += n;
      heal(n);
      break;
    }
    case 61:
    case 112:
    case 190:
    case 242:
      r.pack[j] = { ...c, plus: true };
      break;
    case 70:
      t.scout = true;
      break;
    case 71:
      t.bonus = true;
      break;
    case 80:
      r.gold -= 20;
      attune(
        r,
        pick(
          r,
          r.chorus.map((_, n) => n).filter((n) => !r.chorus[n]),
        ),
      );
      break;
    case 81:
      t.draw++;
      break;
    case 90:
      heal(10);
      break;
    case 91:
      r.hp -= 8;
      r.gold += 80;
      break;
    case 100:
      r.gold += 35;
      r.score += 300;
      break;
    case 101:
      r.pack[j] = {
        ...c,
        bird: pick(
          r,
          outOfArea(r).filter(
            (p) =>
              cardInfo(p).cost === cardInfo(c).cost && (!cardInfo(c).effect.hit || !!cardInfo(p).effect.hit),
          ),
        ).bird,
      };
      notice(r, cardInfo(r.pack[j]).name);
      break;
    case 110: {
      const pool = Array.from({ length: 72 }, (_, n) => plain(n)).filter((p) => !cardInfo(p).cost);
      add(pick(r, pool));
      add(pick(r, pool));
      break;
    }
    case 111:
      add({ ...plain(14), plus: true });
      break;
    case 121:
      heal(5);
      break;
    case 122:
      t.chime = true;
      break;
    case 130:
      t.wind += 2;
      break;
    case 131:
    case 191:
      r.gold += 30;
      break;
    case 140:
      r.pack[j] = { ...c, retain: true };
      break;
    case 141:
      break;
    case 150:
      t.ward += 2;
      break;
    case 151:
      add(plain(157));
      break;
    case 160:
      r.gold -= 40;
      t.deposit = 90;
      break;
    case 161:
    case 201:
      t.energy++;
      break;
    case 170:
      r.hp -= 10;
      r.pack[j] = { ...c, plus: true, twice: true };
      break;
    case 171:
      heal(8);
      r.gold += 20;
      break;
    case 180:
      t.branch = true;
      find(r, 1);
      break;
    case 181:
      r.gold += 35;
      break;
    case 200:
      t.mark += 4;
      break;
    case 202:
      t.shield += 12;
      break;
    case 210:
      t.guest = 174;
      find(r, 19);
      break;
    case 211:
      r.gold += 25;
      break;
    case 220:
      heal(12);
      find(r, 21, '鲜果切');
      break;
    case 221:
      t.guest = 173;
      find(r, 16);
      break;
    case 230:
    case 231:
      t.fury += 2;
      t.extraGear++;
      if (k === 230) t.mark += 5;
      else t.shield += 16;
      break;
    case 240:
      r.max -= 12;
      r.hp = Math.min(r.max, r.hp);
      supply(r, true);
      supply(r, true);
      break;
    case 241:
      r.gold += 50;
      break;
    default:
      return false;
  }
  t.event = -1;
  return true;
}
