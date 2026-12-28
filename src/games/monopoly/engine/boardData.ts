/**
 * Wetland stewardship (湿地大亨) — 32-Tile Perimeter Board & Cards Data.
 * 9x9 Grid Perimeter: top (0..8), right (9..16), bottom (17..24), left (25..31).
 */
export type TileKind =
  | 'start'
  | 'property'
  | 'chance'
  | 'destiny'
  | 'tax'
  | 'jail'
  | 'jackpot'
  | 'airport'
  | 'shop';

export type DistrictId =
  | 'jiangnan'
  | 'bashu'
  | 'lingnan'
  | 'binhai'
  | 'gudu'
  | 'modu'
  | 'jinghua'
  | 'wanqu';

export interface BoardTile {
  readonly index: number;
  readonly name: string;
  readonly shortName: string;
  readonly kind: TileKind;
  readonly district?: DistrictId;
  readonly bird?: number;
  readonly color: string;
  readonly price?: number;
  readonly upgradeCost?: number;
  readonly rents?: readonly [number, number, number, number]; // 认护点、巡护站、救护站、保护区
  readonly taxAmount?: number;
}

export const DISTRICT_COLORS: Record<DistrictId, string> = {
  jiangnan: '#22c55e',
  bashu: '#f97316',
  lingnan: '#ec4899',
  binhai: '#06b6d4',
  gudu: '#eab308',
  modu: '#3b82f6',
  jinghua: '#ef4444',
  wanqu: '#a855f7',
};

export const MONOPOLY_TILES: ReadonlyArray<BoardTile> = [
  // Top row (0..8)
  { index: 0, name: '保护站起点', shortName: '起点', kind: 'start', color: '#f59e0b' },
  { index: 1, name: '夜鹭浅滩', shortName: '浅滩', bird: 0, kind: 'property', district: 'jiangnan', color: DISTRICT_COLORS.jiangnan, price: 600, upgradeCost: 400, rents: [120, 320, 700, 1400] },
  { index: 2, name: '护鸟机会卡', shortName: '机会', kind: 'chance', color: '#38bdf8' },
  { index: 3, name: '芦花水湾', shortName: '芦湾', bird: 6, kind: 'property', district: 'jiangnan', color: DISTRICT_COLORS.jiangnan, price: 750, upgradeCost: 450, rents: [150, 380, 820, 1650] },
  { index: 4, name: '巡护费', shortName: '巡护', kind: 'tax', color: '#64748b', taxAmount: 800 },
  { index: 5, name: '林间果园', shortName: '果园', bird: 1, kind: 'property', district: 'bashu', color: DISTRICT_COLORS.bashu, price: 900, upgradeCost: 500, rents: [180, 460, 1000, 2000] },
  { index: 6, name: '道具商店', shortName: '商店', kind: 'shop', color: '#14b8a6' },
  { index: 7, name: '八哥草甸', shortName: '草甸', bird: 2, kind: 'property', district: 'bashu', color: DISTRICT_COLORS.bashu, price: 1000, upgradeCost: 550, rents: [200, 500, 1100, 2200] },
  { index: 8, name: '护林休息站', shortName: '休息', kind: 'jail', color: '#94a3b8' },

  // Right col (9..15) + corner (16)
  { index: 9, name: '翠鸟溪谷', shortName: '溪谷', bird: 3, kind: 'property', district: 'lingnan', color: DISTRICT_COLORS.lingnan, price: 1200, upgradeCost: 650, rents: [240, 620, 1350, 2700] },
  { index: 10, name: '野外事件', shortName: '事件', kind: 'destiny', color: '#c084fc' },
  { index: 11, name: '荔枝林', shortName: '荔林', bird: 10, kind: 'property', district: 'lingnan', color: DISTRICT_COLORS.lingnan, price: 1300, upgradeCost: 700, rents: [260, 680, 1450, 2900] },
  { index: 12, name: '燕子崖', shortName: '燕崖', bird: 9, kind: 'property', district: 'binhai', color: DISTRICT_COLORS.binhai, price: 1500, upgradeCost: 800, rents: [300, 780, 1650, 3300] },
  { index: 13, name: '护鸟机会卡', shortName: '机会', kind: 'chance', color: '#38bdf8' },
  { index: 14, name: '青松岬', shortName: '松岬', bird: 11, kind: 'property', district: 'binhai', color: DISTRICT_COLORS.binhai, price: 1600, upgradeCost: 850, rents: [320, 840, 1800, 3600] },
  { index: 15, name: '清淤费', shortName: '清淤', kind: 'tax', color: '#64748b', taxAmount: 1200 },
  { index: 16, name: '湿地基金', shortName: '基金', kind: 'jackpot', color: '#fbbf24' },

  // Bottom row (17..23) + corner (24) — goes right to left visually
  { index: 17, name: '鸳鸯潭', shortName: '鸳潭', bird: 13, kind: 'property', district: 'gudu', color: DISTRICT_COLORS.gudu, price: 1850, upgradeCost: 950, rents: [370, 960, 2050, 4100] },
  { index: 18, name: '绿头鸭湖', shortName: '鸭湖', bird: 20, kind: 'property', district: 'gudu', color: DISTRICT_COLORS.gudu, price: 1950, upgradeCost: 1000, rents: [400, 1020, 2200, 4400] },
  { index: 19, name: '野外事件', shortName: '事件', kind: 'destiny', color: '#c084fc' },
  { index: 20, name: '喜鹊古榕', shortName: '古榕', bird: 8, kind: 'property', district: 'modu', color: DISTRICT_COLORS.modu, price: 2400, upgradeCost: 1200, rents: [480, 1250, 2700, 5400] },
  { index: 21, name: '道具商店', shortName: '商店', kind: 'shop', color: '#14b8a6' },
  { index: 22, name: '啄木鸟林', shortName: '桦林', bird: 4, kind: 'property', district: 'modu', color: DISTRICT_COLORS.modu, price: 2600, upgradeCost: 1300, rents: [520, 1380, 2950, 5900] },
  { index: 23, name: '护鸟机会卡', shortName: '机会', kind: 'chance', color: '#38bdf8' },
  { index: 24, name: '巡护码头', shortName: '码头', kind: 'airport', color: '#0ea5e9' },

  // Left col (25..31) — goes bottom to top visually
  { index: 25, name: '戴胜沙洲', shortName: '沙洲', bird: 7, kind: 'property', district: 'jinghua', color: DISTRICT_COLORS.jinghua, price: 3000, upgradeCost: 1500, rents: [600, 1580, 3400, 6800] },
  { index: 26, name: '月影竹林', shortName: '竹林', bird: 5, kind: 'property', district: 'jinghua', color: DISTRICT_COLORS.jinghua, price: 3200, upgradeCost: 1600, rents: [640, 1700, 3650, 7300] },
  { index: 27, name: '野外事件', shortName: '事件', kind: 'destiny', color: '#c084fc' },
  { index: 28, name: '绣眼花坡', shortName: '花坡', bird: 12, kind: 'property', district: 'wanqu', color: DISTRICT_COLORS.wanqu, price: 3500, upgradeCost: 1750, rents: [700, 1850, 3950, 7900] },
  { index: 29, name: '太阳鸟谷', shortName: '花谷', bird: 16, kind: 'property', district: 'wanqu', color: DISTRICT_COLORS.wanqu, price: 3800, upgradeCost: 1900, rents: [760, 2000, 4300, 8600] },
  { index: 30, name: '救护费', shortName: '救护', kind: 'tax', color: '#64748b', taxAmount: 1500 },
  { index: 31, name: '鹊鸲红树林', shortName: '红林', bird: 15, kind: 'property', district: 'wanqu', color: DISTRICT_COLORS.wanqu, price: 4000, upgradeCost: 2000, rents: [820, 2150, 4600, 9200] },
];

export type MonopolyItemType =
  | 'remote_dice'
  | 'roadblock'
  | 'rent_free'
  | 'demolish'
  | 'equalize'
  | 'double_dice';

export const MONOPOLY_ITEMS: Record<
  MonopolyItemType,
  { name: string; icon: string; price: number; desc: string }
> = {
  remote_dice: { name: '遥控骰子', icon: '🎯', price: 800, desc: '指定本回合点数，双骰时两颗相同' },
  roadblock: { name: '路障卡', icon: '🚧', price: 650, desc: '放置路障，截停首位经过的人' },
  rent_free: { name: '援助卡', icon: '🛡️', price: 900, desc: '下一笔协作费由基金承担' },
  demolish: { name: '复查卡', icon: '📋', price: 1100, desc: '复查一处对手站点，降低一级或取消认护' },
  equalize: { name: '互助卡', icon: '⚖️', price: 1400, desc: '平分在场各队的经费' },
  double_dice: { name: '双倍骰子', icon: '⚡', price: 750, desc: '本回合掷两颗骰子极速冲刺' },
};

export interface EventCard {
  title: string;
  desc: string;
  effect: 'cash' | 'jackpot_tax' | 'move_to' | 'gain_item' | 'jail' | 'bonus_all';
  amount?: number;
  targetTile?: number;
  item?: MonopolyItemType;
}

export const CHANCE_CARDS: ReadonlyArray<EventCard> = [
  { title: '拆网有功', desc: '拆除了林间的捕鸟网，获奖励 +¥1,800', effect: 'cash', amount: 1800 },
  { title: '迁徙通道', desc: '打通迁徙通道，获专项资助 +¥2,600', effect: 'cash', amount: 2600 },
  { title: '回站汇报', desc: '回到保护站，领取经费 ¥2,000', effect: 'move_to', targetTile: 0 },
  { title: '救护援助', desc: '友邻站送来一张援助卡', effect: 'gain_item', item: 'rent_free' },
  { title: '地图更新', desc: '巡护队送来一个遥控骰子', effect: 'gain_item', item: 'remote_dice' },
  { title: '护鸟讲堂', desc: '分享反盗猎经验，其他队各付 ¥500', effect: 'bonus_all', amount: 500 },
  { title: '巡护快艇', desc: '前往巡护码头，任选一站前往', effect: 'move_to', targetTile: 24 },
  { title: '湿地摄影展', desc: '无干扰观鸟摄影展募款 +¥1,500', effect: 'cash', amount: 1500 },
];

export const DESTINY_CARDS: ReadonlyArray<EventCard> = [
  { title: '修复栈道', desc: '向湿地基金缴纳维修费 ¥900', effect: 'jackpot_tax', amount: 900 },
  { title: '夜间巡护', desc: '返回休息站，休整 1 回合', effect: 'jail' },
  { title: '救助幼鸟', desc: '获得应急补贴 +¥1,200', effect: 'cash', amount: 1200 },
  { title: '水质异常', desc: '投入湿地基金 ¥1,200 修复水域', effect: 'jackpot_tax', amount: 1200 },
  { title: '交叉复查', desc: '拿到一张站点复查卡', effect: 'gain_item', item: 'demolish' },
  { title: '封闭小径', desc: '为护巢临时封路，获得路障卡', effect: 'gain_item', item: 'roadblock' },
  { title: '年度护鸟奖', desc: '前往第 16 格领取湿地基金', effect: 'move_to', targetTile: 16 },
  { title: '鸟类义诊', desc: '向湿地基金捐赠 ¥600', effect: 'jackpot_tax', amount: 600 },
];

/** Converts 0..31 perimeter index to (row, col) in 9x9 CSS grid (1-indexed) */
export function tileToGridPos(idx: number): { row: number; col: number } {
  if (idx <= 8) return { row: 1, col: idx + 1 };
  if (idx <= 16) return { row: idx - 8 + 1, col: 9 };
  if (idx <= 24) return { row: 9, col: 9 - (idx - 16) };
  return { row: 9 - (idx - 24), col: 1 };
}
