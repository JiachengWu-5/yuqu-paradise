/**
 * High-Craft Chinese Landmark Monopoly (大富翁) — 32-Tile Perimeter Board & Cards Data.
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
  readonly color: string;
  readonly price?: number;
  readonly upgradeCost?: number;
  readonly rents?: readonly [number, number, number, number]; // lv0空地, lv1商铺, lv2广场, lv3大厦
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
  { index: 0, name: '金狮起点', shortName: '起点', kind: 'start', color: '#f59e0b' },
  { index: 1, name: '苏州园林', shortName: '苏州', kind: 'property', district: 'jiangnan', color: DISTRICT_COLORS.jiangnan, price: 600, upgradeCost: 400, rents: [120, 320, 700, 1400] },
  { index: 2, name: '机会卡', shortName: '机会', kind: 'chance', color: '#38bdf8' },
  { index: 3, name: '杭州西湖', shortName: '杭州', kind: 'property', district: 'jiangnan', color: DISTRICT_COLORS.jiangnan, price: 750, upgradeCost: 450, rents: [150, 380, 820, 1650] },
  { index: 4, name: '资产税务', shortName: '税局', kind: 'tax', color: '#64748b', taxAmount: 800 },
  { index: 5, name: '成都太古里', shortName: '成都', kind: 'property', district: 'bashu', color: DISTRICT_COLORS.bashu, price: 900, upgradeCost: 500, rents: [180, 460, 1000, 2000] },
  { index: 6, name: '道具商店', shortName: '商店', kind: 'shop', color: '#14b8a6' },
  { index: 7, name: '重庆洪崖洞', shortName: '重庆', kind: 'property', district: 'bashu', color: DISTRICT_COLORS.bashu, price: 1000, upgradeCost: 550, rents: [200, 500, 1100, 2200] },
  { index: 8, name: '温泉休养所', shortName: '休养', kind: 'jail', color: '#94a3b8' },

  // Right col (9..15) + corner (16)
  { index: 9, name: '广州塔', shortName: '广州', kind: 'property', district: 'lingnan', color: DISTRICT_COLORS.lingnan, price: 1200, upgradeCost: 650, rents: [240, 620, 1350, 2700] },
  { index: 10, name: '命运卡', shortName: '命运', kind: 'destiny', color: '#c084fc' },
  { index: 11, name: '佛山祖庙', shortName: '佛山', kind: 'property', district: 'lingnan', color: DISTRICT_COLORS.lingnan, price: 1300, upgradeCost: 700, rents: [260, 680, 1450, 2900] },
  { index: 12, name: '厦门鼓浪屿', shortName: '厦门', kind: 'property', district: 'binhai', color: DISTRICT_COLORS.binhai, price: 1500, upgradeCost: 800, rents: [300, 780, 1650, 3300] },
  { index: 13, name: '机会卡', shortName: '机会', kind: 'chance', color: '#38bdf8' },
  { index: 14, name: '青岛栈桥', shortName: '青岛', kind: 'property', district: 'binhai', color: DISTRICT_COLORS.binhai, price: 1600, upgradeCost: 850, rents: [320, 840, 1800, 3600] },
  { index: 15, name: '豪车消费税', shortName: '消费税', kind: 'tax', color: '#64748b', taxAmount: 1200 },
  { index: 16, name: '股神彩池', shortName: '彩池', kind: 'jackpot', color: '#fbbf24' },

  // Bottom row (17..23) + corner (24) — goes right to left visually
  { index: 17, name: '西安大唐', shortName: '西安', kind: 'property', district: 'gudu', color: DISTRICT_COLORS.gudu, price: 1850, upgradeCost: 950, rents: [370, 960, 2050, 4100] },
  { index: 18, name: '洛阳龙门', shortName: '洛阳', kind: 'property', district: 'gudu', color: DISTRICT_COLORS.gudu, price: 1950, upgradeCost: 1000, rents: [400, 1020, 2200, 4400] },
  { index: 19, name: '命运卡', shortName: '命运', kind: 'destiny', color: '#c084fc' },
  { index: 20, name: '上海外滩', shortName: '外滩', kind: 'property', district: 'modu', color: DISTRICT_COLORS.modu, price: 2400, upgradeCost: 1200, rents: [480, 1250, 2700, 5400] },
  { index: 21, name: '道具商店', shortName: '商店', kind: 'shop', color: '#14b8a6' },
  { index: 22, name: '陆家嘴中心', shortName: '陆家嘴', kind: 'property', district: 'modu', color: DISTRICT_COLORS.modu, price: 2600, upgradeCost: 1300, rents: [520, 1380, 2950, 5900] },
  { index: 23, name: '机会卡', shortName: '机会', kind: 'chance', color: '#38bdf8' },
  { index: 24, name: '国际机场', shortName: '机场', kind: 'airport', color: '#0ea5e9' },

  // Left col (25..31) — goes bottom to top visually
  { index: 25, name: '北京故宫', shortName: '故宫', kind: 'property', district: 'jinghua', color: DISTRICT_COLORS.jinghua, price: 3000, upgradeCost: 1500, rents: [600, 1580, 3400, 6800] },
  { index: 26, name: '长城八达岭', shortName: '长城', kind: 'property', district: 'jinghua', color: DISTRICT_COLORS.jinghua, price: 3200, upgradeCost: 1600, rents: [640, 1700, 3650, 7300] },
  { index: 27, name: '命运卡', shortName: '命运', kind: 'destiny', color: '#c084fc' },
  { index: 28, name: '深圳湾', shortName: '深圳湾', kind: 'property', district: 'wanqu', color: DISTRICT_COLORS.wanqu, price: 3500, upgradeCost: 1750, rents: [700, 1850, 3950, 7900] },
  { index: 29, name: '香港维港', shortName: '维港', kind: 'property', district: 'wanqu', color: DISTRICT_COLORS.wanqu, price: 3800, upgradeCost: 1900, rents: [760, 2000, 4300, 8600] },
  { index: 30, name: '豪华所得税', shortName: '豪税', kind: 'tax', color: '#64748b', taxAmount: 1500 },
  { index: 31, name: '澳门威尼斯', shortName: '澳门', kind: 'property', district: 'wanqu', color: DISTRICT_COLORS.wanqu, price: 4000, upgradeCost: 2000, rents: [820, 2150, 4600, 9200] },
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
  remote_dice: { name: '遥控骰子', icon: '🎯', price: 800, desc: '指定本回合骰子点数 1~6' },
  roadblock: { name: '路障卡', icon: '🚧', price: 650, desc: '前方1~6格放路障截停对手' },
  rent_free: { name: '免租卡', icon: '🛡️', price: 900, desc: '获得护盾免付下次租金' },
  demolish: { name: '拆迁卡', icon: '💣', price: 1100, desc: '炸降任意对手地产1级' },
  equalize: { name: '均富卡', icon: '⚖️', price: 1400, desc: '平分所有未破产玩家现金' },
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
  { title: '国债派息', desc: '稳健理财获派红利 +¥1,800', effect: 'cash', amount: 1800 },
  { title: '科技股涨停', desc: '重仓AI板块大赚 +¥2,600', effect: 'cash', amount: 2600 },
  { title: '直飞起点', desc: '乘专机直达起点并领薪资 ¥2,000', effect: 'move_to', targetTile: 0 },
  { title: '获得免租卡', desc: '贵人相助，赠送一张 🛡️免租卡', effect: 'gain_item', item: 'rent_free' },
  { title: '获得遥控骰', desc: '好运降临，赠送一张 🎯遥控骰子', effect: 'gain_item', item: 'remote_dice' },
  { title: '网红打卡地', desc: '城市爆火，每位对手向你付推广费 ¥500', effect: 'bonus_all', amount: 500 },
  { title: '机场VIP礼遇', desc: '获免费机票前往 24号 国际机场', effect: 'move_to', targetTile: 24 },
  { title: '彩票中二奖', desc: '惊喜刮刮乐中奖 +¥1,500', effect: 'cash', amount: 1500 },
];

export const DESTINY_CARDS: ReadonlyArray<EventCard> = [
  { title: '市政修路费', desc: '缴纳物业维护费 ¥900 进入股神彩池', effect: 'jackpot_tax', amount: 900 },
  { title: '过度劳累', desc: '前往温泉休养所静养 1 回合', effect: 'jail' },
  { title: '突发急单', desc: '获得应急补贴 +¥1,200', effect: 'cash', amount: 1200 },
  { title: '消防安检', desc: '补充安检罚款 ¥1,200 注入彩池', effect: 'jackpot_tax', amount: 1200 },
  { title: '获得拆迁卡', desc: '神秘来信，获赠 💣拆迁卡 ×1', effect: 'gain_item', item: 'demolish' },
  { title: '获得路障卡', desc: '工程队赞助 🚧路障卡 ×1', effect: 'gain_item', item: 'roadblock' },
  { title: '股神彩池分红', desc: '直通 16号 股神彩池！', effect: 'move_to', targetTile: 16 },
  { title: '慈善晚宴', desc: '捐赠 ¥600 给彩池攒人品', effect: 'jackpot_tax', amount: 600 },
];

/** Converts 0..31 perimeter index to (row, col) in 9x9 CSS grid (1-indexed) */
export function tileToGridPos(idx: number): { row: number; col: number } {
  if (idx <= 8) return { row: 1, col: idx + 1 };
  if (idx <= 16) return { row: idx - 8 + 1, col: 9 };
  if (idx <= 24) return { row: 9, col: 9 - (idx - 16) };
  return { row: 9 - (idx - 24), col: 1 };
}
