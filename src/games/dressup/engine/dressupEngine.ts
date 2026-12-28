import type { OutfitItem } from './catalog';

export type StageBackdropId = 'studio' | 'sakura' | 'paris' | 'redcarpet' | 'beach' | 'starlight' | 'wetlands' | 'birdtrail';
export type HairBackId = 'long_straight' | 'wavy' | 'twin_tails' | 'bun' | 'bob' | 'high_pony';
export type HairFrontId = 'air' | 'side' | 'hime' | 'curtain';
export type EyeStyleId = 'gentle' | 'starry' | 'cat' | 'smiling';
export type DressId =
  | 'none'
  | 'lolita_pink'
  | 'velvet_gown'
  | 'qipao_jade'
  | 'star_gown'
  | 'floral_maxi'
  | 'champagne_silk'
  | 'winter_coat_dress';
export type TopId =
  | 'jk_shirt'
  | 'puff_blouse'
  | 'knit_offshoulder'
  | 'ribbon_chiffon'
  | 'crop_black'
  | 'turtleneck_red';
export type BottomId =
  | 'jk_pleated'
  | 'pink_aline'
  | 'denim_flare'
  | 'velvet_pencil'
  | 'cream_midi'
  | 'white_wide';
export type CoatId = 'none' | 'trench' | 'cardigan' | 'leather' | 'cape';
export type SockId = 'none' | 'white_knee' | 'black_sheer' | 'stripe_jk' | 'lace_ankle';
export type ShoeId = 'maryjane' | 'red_heels' | 'sneakers' | 'ugg_boots' | 'ballet' | 'combat_boots';
export type AccessoryId =
  | 'none'
  | 'tiara'
  | 'flower_crown'
  | 'beret'
  | 'ribbon'
  | 'sunglasses'
  | 'pearl_necklace';
export type HandbagId = 'none' | 'chanel_bag' | 'straw_bag' | 'heart_bag';
export type SeasonTag = 'spring' | 'summer' | 'autumn' | 'winter' | 'party';

export interface DressUpLook {
  hairBack: HairBackId;
  hairFront: HairFrontId;
  hairColor: string;
  skinTone: string;
  eyeStyle: EyeStyleId;
  eyeColor: string;
  lipColor: string;
  dress: DressId; // 'none' = wear top + bottom separates
  top: TopId;
  bottom: BottomId;
  coat: CoatId;
  socks: SockId;
  shoes: ShoeId;
  accessory: AccessoryId;
  handbag: HandbagId;
  backdrop: StageBackdropId;
  inspirationNote?: string;
}

export interface SavedLookEntry {
  id: string;
  timestamp: number;
  label: string;
  look: DressUpLook;
  score: number;
  grade: 'SSS' | 'S' | 'A' | 'B';
}

export const HAIR_COLORS: ReadonlyArray<{ id: string; name: string; base: string; shade: string; hi: string }> = [
  { id: 'espresso', name: '黑茶', base: '#2c2220', shade: '#191312', hi: '#544340' },
  { id: 'honey', name: '蜜糖棕', base: '#8c5a3c', shade: '#5c3823', hi: '#be8966' },
  { id: 'sakura', name: '樱花粉', base: '#f48fb1', shade: '#c25e80', hi: '#ffd0df' },
  { id: 'linen', name: '亚麻金', base: '#d9b26f', shade: '#a68242', hi: '#f6dfa9' },
  { id: 'mistblue', name: '雾霾蓝', base: '#5f7da3', shade: '#395273', hi: '#9bb5d6' },
  { id: 'wine', name: '酒红', base: '#7f2435', shade: '#4f121e', hi: '#b55567' },
  { id: 'silver', name: '月光银', base: '#cbd5e1', shade: '#8d99a8', hi: '#f8fafc' },
  { id: 'lavender', name: '薰衣草', base: '#9e82c9', shade: '#684e94', hi: '#d6c4f2' },
];

export const SKIN_TONES: ReadonlyArray<{ id: string; name: string; base: string; shade: string }> = [
  { id: 'fair', name: '冷白', base: '#fde9df', shade: '#f0cbbd' },
  { id: 'natural', name: '自然', base: '#f6d2bc', shade: '#e0b195' },
  { id: 'peach', name: '暖杏', base: '#f2c6a6', shade: '#d49d79' },
  { id: 'tan', name: '小麦', base: '#dfa982', shade: '#ba825c' },
];

export const EYE_COLORS: ReadonlyArray<{ id: string; name: string; hex: string }> = [
  { id: 'amber', name: '琥珀棕', hex: '#8b5a2b' },
  { id: 'starblue', name: '星空蓝', hex: '#2563eb' },
  { id: 'emerald', name: '翡翠绿', hex: '#059669' },
  { id: 'cherry', name: '樱桃粉', hex: '#db2777' },
  { id: 'violet', name: '神秘紫', hex: '#7c3aed' },
  { id: 'obsidian', name: '曜石黑', hex: '#1e293b' },
];

export const LIP_COLORS: ReadonlyArray<{ id: string; name: string; hex: string }> = [
  { id: 'peach', name: '蜜桃粉', hex: '#f48999' },
  { id: 'crimson', name: '复古红', hex: '#c81e3a' },
  { id: 'rose', name: '豆沙玫', hex: '#cc6b7d' },
  { id: 'coral', name: '珊瑚橘', hex: '#f0715d' },
];

export const HAIR_BACK_STYLES: ReadonlyArray<{ id: HairBackId; name: string }> = [
  { id: 'long_straight', name: '黑长直' },
  { id: 'wavy', name: '浪漫波浪' },
  { id: 'twin_tails', name: '俏皮双马尾' },
  { id: 'bun', name: '优雅丸子头' },
  { id: 'bob', name: '内扣波波' },
  { id: 'high_pony', name: '活力高马尾' },
];

export const HAIR_FRONT_STYLES: ReadonlyArray<{ id: HairFrontId; name: string }> = [
  { id: 'air', name: '空气刘海' },
  { id: 'side', name: '偏分御姐' },
  { id: 'hime', name: '公主切' },
  { id: 'curtain', name: '八字刘海' },
];

export const EYE_STYLES: ReadonlyArray<{ id: EyeStyleId; name: string }> = [
  { id: 'gentle', name: '温柔杏眼' },
  { id: 'starry', name: '星辰大眼' },
  { id: 'cat', name: '魅惑猫眼' },
  { id: 'smiling', name: '甜美笑眼' },
];

export const DRESS_ITEMS: ReadonlyArray<{ id: DressId; name: string; color: string; season: SeasonTag }> = [
  { id: 'none', name: '自由上下装', color: '#64748b', season: 'spring' },
  { id: 'lolita_pink', name: '樱花公主裙', color: '#f472b6', season: 'spring' },
  { id: 'velvet_gown', name: '酒红晚礼服', color: '#991b1b', season: 'party' },
  { id: 'qipao_jade', name: '青花新旗袍', color: '#0d9488', season: 'party' },
  { id: 'star_gown', name: '星空拖尾裙', color: '#4c1d95', season: 'party' },
  { id: 'floral_maxi', name: '夏日碎花裙', color: '#38bdf8', season: 'summer' },
  { id: 'champagne_silk', name: '香槟缎面裙', color: '#eab308', season: 'autumn' },
  { id: 'winter_coat_dress', name: '学院斗篷裙', color: '#b45309', season: 'winter' },
];

export const TOP_ITEMS: ReadonlyArray<{ id: TopId; name: string; color: string; season: SeasonTag }> = [
  { id: 'jk_shirt', name: '学院白衬衫', color: '#f8fafc', season: 'spring' },
  { id: 'puff_blouse', name: '泡泡袖衬衣', color: '#fce7f3', season: 'spring' },
  { id: 'knit_offshoulder', name: '露肩针织衫', color: '#fde68a', season: 'autumn' },
  { id: 'ribbon_chiffon', name: '丝带雪纺衫', color: '#e0f2fe', season: 'summer' },
  { id: 'crop_black', name: '甜酷露腰衣', color: '#1e293b', season: 'summer' },
  { id: 'turtleneck_red', name: '酒红高领衫', color: '#7f1d1d', season: 'winter' },
];

export const BOTTOM_ITEMS: ReadonlyArray<{ id: BottomId; name: string; color: string; season: SeasonTag }> = [
  { id: 'jk_pleated', name: '百褶JK裙', color: '#1e3a5f', season: 'spring' },
  { id: 'pink_aline', name: '蜜桃A字裙', color: '#f9a8d4', season: 'spring' },
  { id: 'denim_flare', name: '牛仔喇叭裤', color: '#3b82f6', season: 'autumn' },
  { id: 'velvet_pencil', name: '蕾丝包臀裙', color: '#1f2937', season: 'party' },
  { id: 'cream_midi', name: '奶油半身裙', color: '#fef3c7', season: 'summer' },
  { id: 'white_wide', name: '极简阔腿裤', color: '#f1f5f9', season: 'autumn' },
];

export const COAT_ITEMS: ReadonlyArray<{ id: CoatId; name: string; color: string; season: SeasonTag }> = [
  { id: 'none', name: '无外套', color: '#64748b', season: 'summer' },
  { id: 'trench', name: '卡其长风衣', color: '#d6bc93', season: 'autumn' },
  { id: 'cardigan', name: '奶油针织衫', color: '#fef3c7', season: 'spring' },
  { id: 'leather', name: '酷黑皮夹克', color: '#1e293b', season: 'autumn' },
  { id: 'cape', name: '小香风披肩', color: '#fbcfe8', season: 'winter' },
];

export const SOCK_ITEMS: ReadonlyArray<{ id: SockId; name: string }> = [
  { id: 'none', name: '光腿' },
  { id: 'white_knee', name: '白过膝袜' },
  { id: 'black_sheer', name: '黑透肉丝袜' },
  { id: 'stripe_jk', name: '学院条纹袜' },
  { id: 'lace_ankle', name: '蕾丝短袜' },
];

export const SHOE_ITEMS: ReadonlyArray<{ id: ShoeId; name: string; color: string }> = [
  { id: 'maryjane', name: '漆皮玛丽珍', color: '#111827' },
  { id: 'red_heels', name: '酒红高跟', color: '#991b1b' },
  { id: 'sneakers', name: '厚底小白鞋', color: '#f8fafc' },
  { id: 'ugg_boots', name: '奶茶雪地靴', color: '#c49a6c' },
  { id: 'ballet', name: '丝带芭蕾鞋', color: '#f472b6' },
  { id: 'combat_boots', name: '酷黑马丁靴', color: '#1f2937' },
];

export const ACCESSORIES: ReadonlyArray<{ id: AccessoryId; name: string; icon: string }> = [
  { id: 'none', name: '无配饰', icon: '○' },
  { id: 'tiara', name: '星钻皇冠', icon: '👑' },
  { id: 'flower_crown', name: '樱花花环', icon: '🌸' },
  { id: 'beret', name: '法式贝雷帽', icon: '🎩' },
  { id: 'ribbon', name: '双色蝴蝶结', icon: '🎀' },
  { id: 'sunglasses', name: '酷感墨镜', icon: '🕶️' },
  { id: 'pearl_necklace', name: '珍珠项链', icon: '📿' },
];

export const HANDBAGS: ReadonlyArray<{ id: HandbagId; name: string; icon: string }> = [
  { id: 'none', name: '不拎包', icon: '○' },
  { id: 'chanel_bag', name: '链条小香包', icon: '👜' },
  { id: 'straw_bag', name: '编织度假包', icon: '🧺' },
  { id: 'heart_bag', name: '粉钻心形包', icon: '💗' },
];

export const STAGE_BACKDROPS: ReadonlyArray<{ id: StageBackdropId; name: string; cssBg: string }> = [
  { id: 'studio', name: '暖光影棚', cssBg: 'linear-gradient(160deg, #fce7f3 0%, #f5d0fe 45%, #fde68a 100%)' },
  { id: 'sakura', name: '樱花步道', cssBg: 'linear-gradient(180deg, #fbcfe8 0%, #fce7f3 60%, #a7f3d0 100%)' },
  { id: 'paris', name: '巴黎午后', cssBg: 'linear-gradient(180deg, #bae6fd 0%, #e0f2fe 65%, #e2e8f0 100%)' },
  { id: 'redcarpet', name: '星光红毯', cssBg: 'linear-gradient(180deg, #2e1065 0%, #7f1d1d 65%, #dc2626 100%)' },
  { id: 'beach', name: '海风度假', cssBg: 'linear-gradient(180deg, #38bdf8 0%, #7dd3fc 52%, #fde68a 100%)' },
  { id: 'starlight', name: '次元舞台', cssBg: 'linear-gradient(160deg, #1e1b4b 0%, #4c1d95 52%, #be185d 100%)' },
  { id:'wetlands', name:'观鸟栈道', cssBg:'linear-gradient(#8adfea,#abbf71)' },
  { id:'birdtrail', name:'林间鸟径', cssBg:'linear-gradient(#b7ece2,#5e8940)' },
];

export interface StylingChallenge {
  id: string;
  name: string;
  desc: string;
  targetSeasons: SeasonTag[];
  preferredBackdrops: StageBackdropId[];
  preferredAccessories: AccessoryId[];
  rewardCoins: number;
}

export const STYLING_CHALLENGES: ReadonlyArray<StylingChallenge> = [
  {
    id: 'sakura_date',
    name: '春日樱花约会',
    desc: '粉嫩公主裙或学院风 + 樱花/影棚 + 花环/蝴蝶结',
    targetSeasons: ['spring'],
    preferredBackdrops: ['sakura', 'studio'],
    preferredAccessories: ['flower_crown', 'ribbon', 'pearl_necklace'],
    rewardCoins: 180,
  },
  {
    id: 'redcarpet',
    name: '星光红毯晚宴',
    desc: '酒红晚礼服/星空拖尾/青花旗袍 + 红毯舞台 + 皇冠/珍珠',
    targetSeasons: ['party'],
    preferredBackdrops: ['redcarpet', 'starlight'],
    preferredAccessories: ['tiara', 'pearl_necklace'],
    rewardCoins: 240,
  },
  {
    id: 'autumn_paris',
    name: '秋日巴黎漫步',
    desc: '长风衣/缎面裙/牛仔喇叭裤 + 巴黎午后 + 贝雷帽/墨镜',
    targetSeasons: ['autumn'],
    preferredBackdrops: ['paris', 'studio'],
    preferredAccessories: ['beret', 'sunglasses', 'pearl_necklace'],
    rewardCoins: 200,
  },
  {
    id: 'winter_cozy',
    name: '冬日暖萌甜心',
    desc: '学院斗篷裙/高领衫/雪地靴 + 影棚/巴黎 + 贝雷帽',
    targetSeasons: ['winter'],
    preferredBackdrops: ['studio', 'paris'],
    preferredAccessories: ['beret', 'ribbon', 'pearl_necklace'],
    rewardCoins: 200,
  },
  {
    id: 'summer_beach',
    name: '夏日海风度假',
    desc: '碎花长裙/雪纺衫 + 海风度假背景 + 墨镜/花环',
    targetSeasons: ['summer'],
    preferredBackdrops: ['beach', 'paris'],
    preferredAccessories: ['sunglasses', 'flower_crown'],
    rewardCoins: 190,
  },
  {
    id:'wetland_watch',
    name:'湿地观鸟日',
    desc:'秋日长裤与外套，配贝雷帽或墨镜，去观鸟栈道或林间鸟径。',
    targetSeasons:['autumn'],
    preferredBackdrops:['wetlands','birdtrail'],
    preferredAccessories:['beret','sunglasses'],
    rewardCoins:235,
  },
];

export interface StylingScoreResult {
  score: number;
  grade: 'SSS' | 'S' | 'A' | 'B';
  critique: string;
  coins: number;
}

export function createDefaultLook(): DressUpLook {
  return {
    hairBack: 'wavy',
    hairFront: 'air',
    hairColor: 'honey',
    skinTone: 'fair',
    eyeStyle: 'starry',
    eyeColor: 'amber',
    lipColor: 'peach',
    dress: 'lolita_pink',
    top: 'puff_blouse',
    bottom: 'pink_aline',
    coat: 'none',
    socks: 'white_knee',
    shoes: 'ballet',
    accessory: 'ribbon',
    handbag: 'heart_bag',
    backdrop: 'sakura',
  };
}

/**
 * 1-click Inspiration Transfer: maps any curated D:\nvzhuang reference outfit onto
 * a harmonious, seamless Paper-Doll ensemble so the local library drives gameplay cleanly!
 */
export function applyInspirationFromCatalog(
  outfit: OutfitItem,
  current: DressUpLook,
): DressUpLook {
  const kw = outfit.tags.join(' ').toLowerCase();
  const next: DressUpLook = { ...current, inspirationNote: outfit.name };

  if (outfit.season === 'party') {
    next.dress = kw.includes('blue') || kw.includes('purple') ? 'star_gown' : kw.includes('green') ? 'qipao_jade' : 'velvet_gown';
    next.coat = 'none';
    next.socks = 'black_sheer';
    next.shoes = 'red_heels';
    next.accessory = 'tiara';
    next.handbag = 'chanel_bag';
    next.backdrop = 'redcarpet';
    next.hairBack = 'wavy';
    next.lipColor = 'crimson';
  } else if (outfit.season === 'spring') {
    if (kw.includes('denim') || kw.includes('skirt')) {
      next.dress = 'none';
      next.top = kw.includes('ribbon') ? 'jk_shirt' : 'puff_blouse';
      next.bottom = kw.includes('denim') ? 'denim_flare' : 'pink_aline';
      next.coat = kw.includes('coat') ? 'trench' : 'cardigan';
    } else {
      next.dress = 'lolita_pink';
      next.coat = 'none';
    }
    next.socks = 'white_knee';
    next.shoes = kw.includes('sneaker') ? 'sneakers' : 'ballet';
    next.accessory = 'flower_crown';
    next.handbag = 'straw_bag';
    next.backdrop = 'sakura';
    next.lipColor = 'peach';
  } else if (outfit.season === 'summer') {
    if (kw.includes('dress') || kw.includes('floral')) {
      next.dress = 'floral_maxi';
      next.coat = 'none';
    } else {
      next.dress = 'none';
      next.top = kw.includes('black') ? 'crop_black' : 'ribbon_chiffon';
      next.bottom = kw.includes('white') ? 'white_wide' : 'cream_midi';
      next.coat = 'none';
    }
    next.socks = 'none';
    next.shoes = 'sneakers';
    next.accessory = 'sunglasses';
    next.handbag = 'straw_bag';
    next.backdrop = 'beach';
    next.hairBack = 'high_pony';
    next.lipColor = 'coral';
  } else if (outfit.season === 'autumn') {
    if (kw.includes('dress') || kw.includes('satin')) {
      next.dress = 'champagne_silk';
      next.coat = 'trench';
    } else {
      next.dress = 'none';
      next.top = kw.includes('red') || kw.includes('wine') ? 'turtleneck_red' : 'knit_offshoulder';
      next.bottom = 'denim_flare';
      next.coat = kw.includes('black') ? 'leather' : 'trench';
    }
    next.socks = 'black_sheer';
    next.shoes = kw.includes('boot') ? 'combat_boots' : 'maryjane';
    next.accessory = 'beret';
    next.handbag = 'chanel_bag';
    next.backdrop = 'paris';
    next.lipColor = 'rose';
  } else {
    // winter
    next.dress = kw.includes('dress') || kw.includes('coat') ? 'winter_coat_dress' : 'none';
    next.top = 'turtleneck_red';
    next.bottom = 'jk_pleated';
    next.coat = 'cape';
    next.socks = 'white_knee';
    next.shoes = 'ugg_boots';
    next.accessory = 'beret';
    next.handbag = 'chanel_bag';
    next.backdrop = 'studio';
    next.lipColor = 'rose';
  }

  if (outfit.kind === 'anime') {
    next.backdrop = 'starlight';
    next.hairColor = kw.includes('pink') ? 'sakura' : kw.includes('blue') ? 'mistblue' : 'lavender';
    next.hairBack = 'twin_tails';
    next.eyeStyle = 'starry';
  }

  return next;
}

export function evaluateLook(
  look: DressUpLook,
  challenge: StylingChallenge,
  perfectCheat = false,
): StylingScoreResult {
  if (perfectCheat) {
    return {
      score: 100,
      grade: 'SSS',
      critique: `⚡ 时尚修改器加成！这套「${challenge.name}」造型浑然天成，满分封面级！`,
      coins: Math.round(challenge.rewardCoins * 2),
    };
  }

  let score = 58;
  const notes: string[] = [];

  let matchedSeason = false;
  if (look.dress !== 'none') {
    const d = DRESS_ITEMS.find((x) => x.id === look.dress);
    if (d && challenge.targetSeasons.includes(d.season)) matchedSeason = true;
  } else {
    const t = TOP_ITEMS.find((x) => x.id === look.top);
    const b = BOTTOM_ITEMS.find((x) => x.id === look.bottom);
    if (
      (t && challenge.targetSeasons.includes(t.season)) ||
      (b && challenge.targetSeasons.includes(b.season))
    ) {
      matchedSeason = true;
    }
  }
  const c = COAT_ITEMS.find((x) => x.id === look.coat);
  if (c && c.id !== 'none' && challenge.targetSeasons.includes(c.season)) {
    score += 6;
  }

  if (matchedSeason) {
    score += 20;
    notes.push('主服饰完美契合主题季节');
  } else {
    notes.push('可尝试更贴合季节的裙装/上衣');
  }

  if (challenge.preferredBackdrops.includes(look.backdrop)) {
    score += 8;
    notes.push('舞台氛围拉满');
  }

  if (challenge.preferredAccessories.includes(look.accessory)) {
    score += 8;
    notes.push('配饰点睛之笔');
  }

  if (look.handbag !== 'none') score += 4;
  if (look.socks !== 'none' || challenge.targetSeasons.includes('summer')) score += 2;

  score = Math.max(55, Math.min(100, score));
  const grade: StylingScoreResult['grade'] =
    score >= 95 ? 'SSS' : score >= 86 ? 'S' : score >= 74 ? 'A' : 'B';
  const mult = grade === 'SSS' ? 1.6 : grade === 'S' ? 1.25 : grade === 'A' ? 1.0 : 0.7;

  return {
    score,
    grade,
    critique: notes.join('，') + '。',
    coins: Math.round(challenge.rewardCoins * mult),
  };
}

const LOOKBOOK_KEY = 'qingyi.dressup.lookbook.v2';

export function loadLookbook(): SavedLookEntry[] {
  try {
    const raw = localStorage.getItem(LOOKBOOK_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveLookbookEntry(entry: SavedLookEntry): SavedLookEntry[] {
  const prev = loadLookbook();
  const next = [entry, ...prev].slice(0, 18);
  try {
    localStorage.setItem(LOOKBOOK_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
  return next;
}

export function deleteLookbookEntry(id: string): SavedLookEntry[] {
  const next = loadLookbook().filter((x) => x.id !== id);
  try {
    localStorage.setItem(LOOKBOOK_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
