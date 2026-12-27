import { DRESSUP_FACES, DRESSUP_OUTFITS, type OutfitItem } from './catalog';

export type StageBackdropId = 'studio' | 'sakura' | 'paris' | 'redcarpet' | 'beach' | 'starlight';
export type AccessoryId = 'none' | 'tiara' | 'sunglasses' | 'ribbon' | 'pearl_necklace' | 'flower_crown' | 'beret';
export type SkinToneId = 'fair' | 'natural' | 'warm';
export type DressUpViewMode = 'composite' | 'magazine';

export interface DressUpLook {
  faceId: string;
  outfitId: string;
  backdrop: StageBackdropId;
  accessory: AccessoryId;
  skinTone: SkinToneId;
  headScale: number; // 0.72..1.3
  headOffsetY: number; // -30..35 px
  headOffsetX: number; // -20..20 px
}

export interface SavedLookEntry {
  id: string;
  timestamp: number;
  label: string;
  look: DressUpLook;
  score: number;
  grade: 'SSS' | 'S' | 'A' | 'B';
}

export interface StageBackdropSpec {
  id: StageBackdropId;
  name: string;
  cssBg: string;
  accent: string;
}

export const STAGE_BACKDROPS: ReadonlyArray<StageBackdropSpec> = [
  { id: 'studio', name: '暖光影棚', cssBg: 'linear-gradient(160deg, #fce7f3 0%, #f5d0fe 45%, #fde68a 100%)', accent: '#db2777' },
  { id: 'sakura', name: '樱花步道', cssBg: 'linear-gradient(180deg, #fbcfe8 0%, #fce7f3 55%, #86efac 100%)', accent: '#ec4899' },
  { id: 'paris', name: '巴黎午后', cssBg: 'linear-gradient(180deg, #bae6fd 0%, #e0f2fe 58%, #e2e8f0 100%)', accent: '#0284c7' },
  { id: 'redcarpet', name: '星光红毯', cssBg: 'linear-gradient(180deg, #3b0764 0%, #7f1d1d 68%, #dc2626 100%)', accent: '#fbbf24' },
  { id: 'beach', name: '海风度假', cssBg: 'linear-gradient(180deg, #38bdf8 0%, #7dd3fc 52%, #fde68a 100%)', accent: '#0ea5e9' },
  { id: 'starlight', name: '次元舞台', cssBg: 'linear-gradient(160deg, #1e1b4b 0%, #4c1d95 52%, #be185d 100%)', accent: '#f472b6' },
];

export const ACCESSORIES: ReadonlyArray<{ id: AccessoryId; name: string; icon: string }> = [
  { id: 'none', name: '无配饰', icon: '○' },
  { id: 'tiara', name: '星钻皇冠', icon: '👑' },
  { id: 'sunglasses', name: '墨镜', icon: '🕶️' },
  { id: 'ribbon', name: '丝带蝴蝶', icon: '🎀' },
  { id: 'pearl_necklace', name: '珍珠项链', icon: '📿' },
  { id: 'flower_crown', name: '花环', icon: '🌸' },
  { id: 'beret', name: '贝雷帽', icon: '🎩' },
];

export const SKIN_TONES: ReadonlyArray<{ id: SkinToneId; name: string; hex: string }> = [
  { id: 'fair', name: '冷白', hex: '#fde8dc' },
  { id: 'natural', name: '自然', hex: '#f4ccb0' },
  { id: 'warm', name: '小麦', hex: '#dca57e' },
];

export interface StylingChallenge {
  id: string;
  name: string;
  desc: string;
  targetSeasons: OutfitItem['season'][];
  preferredKind?: 'real' | 'anime';
  preferredBackdrops: StageBackdropId[];
  preferredAccessories: AccessoryId[];
  rewardCoins: number;
}

export const STYLING_CHALLENGES: ReadonlyArray<StylingChallenge> = [
  {
    id: 'sakura_date',
    name: '春日樱花约会',
    desc: '温柔春日穿搭 + 樱花/影棚背景 + 丝带或花环',
    targetSeasons: ['spring'],
    preferredBackdrops: ['sakura', 'studio'],
    preferredAccessories: ['flower_crown', 'ribbon', 'pearl_necklace'],
    rewardCoins: 180,
  },
  {
    id: 'redcarpet',
    name: '星光红毯晚宴',
    desc: '华丽派对礼服 + 红毯舞台 + 皇冠或珍珠项链',
    targetSeasons: ['party'],
    preferredBackdrops: ['redcarpet', 'starlight'],
    preferredAccessories: ['tiara', 'pearl_necklace'],
    rewardCoins: 240,
  },
  {
    id: 'autumn_paris',
    name: '秋日巴黎漫步',
    desc: '复古秋日氛围 + 巴黎午后背景 + 贝雷帽或墨镜',
    targetSeasons: ['autumn'],
    preferredBackdrops: ['paris', 'studio'],
    preferredAccessories: ['beret', 'sunglasses', 'ribbon'],
    rewardCoins: 200,
  },
  {
    id: 'winter_cozy',
    name: '冬日暖萌甜心',
    desc: '温暖冬日外套 + 暖光影棚 + 贝雷帽或丝带',
    targetSeasons: ['winter'],
    preferredBackdrops: ['studio', 'paris'],
    preferredAccessories: ['beret', 'ribbon', 'pearl_necklace'],
    rewardCoins: 200,
  },
  {
    id: 'summer_beach',
    name: '夏日海风度假',
    desc: '清爽夏日造型 + 海风度假背景 + 墨镜或花环',
    targetSeasons: ['summer'],
    preferredBackdrops: ['beach', 'paris'],
    preferredAccessories: ['sunglasses', 'flower_crown'],
    rewardCoins: 190,
  },
  {
    id: 'anime_debut',
    name: '二次元偶像出道',
    desc: '动漫服饰 + 次元舞台背景 + 皇冠或蝴蝶结',
    targetSeasons: ['spring', 'party', 'summer'],
    preferredKind: 'anime',
    preferredBackdrops: ['starlight', 'sakura'],
    preferredAccessories: ['tiara', 'ribbon', 'flower_crown'],
    rewardCoins: 260,
  },
];

export interface StylingScoreResult {
  score: number;
  grade: 'SSS' | 'S' | 'A' | 'B';
  critique: string;
  coins: number;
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
      critique: `⚡ 时尚修改器加成！这套「${challenge.name}」造型惊艳全场，满分封面级！`,
      coins: Math.round(challenge.rewardCoins * 2),
    };
  }

  const outfit = DRESSUP_OUTFITS.find((o) => o.id === look.outfitId) ?? DRESSUP_OUTFITS[0];
  let score = 58;
  const notes: string[] = [];

  if (challenge.targetSeasons.includes(outfit.season)) {
    score += 20;
    notes.push('季节主题非常契合');
  } else {
    notes.push('服饰季节与主题略有反差');
  }

  if (challenge.preferredKind) {
    if (outfit.kind === challenge.preferredKind) {
      score += 10;
      notes.push('二次元画风精准切题');
    } else {
      score -= 4;
      notes.push('尝试动漫服饰会更出彩');
    }
  } else {
    score += 6;
  }

  if (challenge.preferredBackdrops.includes(look.backdrop)) {
    score += 8;
    notes.push('舞台布景氛围感拉满');
  }

  if (challenge.preferredAccessories.includes(look.accessory)) {
    score += 6;
    notes.push('配饰点睛之笔');
  }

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

export function createDefaultLook(): DressUpLook {
  return {
    faceId: DRESSUP_FACES[0]?.id ?? '',
    outfitId: DRESSUP_OUTFITS[0]?.id ?? '',
    backdrop: 'studio',
    accessory: 'none',
    skinTone: 'fair',
    headScale: 0.96,
    headOffsetY: 0,
    headOffsetX: 0,
  };
}

const LOOKBOOK_KEY = 'qingyi.dressup.lookbook.v1';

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
