import { speciesNames } from './species';
import { readGuide } from '../squad/birds';

export const sources = {
  survivor: '护林幸存者',
  rookery: '百鸟布阵',
  squad: '护羽行动',
  ranger: '羽林远征',
  trio: '鸟了个鸟',
  lianliankan: '百鸟连连看',
  spider: '蜘蛛纸牌',
  match3: '翠鸟寻宝',
  monopoly: '湿地大亨',
  ludo: '候鸟飞行棋',
  watch: '林间快门',
  dressup: '往期活动',
  flap: '扑扑飞鸟',
  blaster: '八哥突围',
  slice: '护鸟食堂',
  tower: '鸟屋叠叠乐',
  bricks: '往期活动',
  redfive: '四人红五',
  meadow: '鸟儿大战盗猎者',
  plump: '合成大肥鸟',
  arkbirds: '羽翼防线',
} as const;
export type Sighting = keyof typeof sources;
const key = 'qingyi.sightings.v1';

// Only the first game in which a bird was encountered is saved. The separate
// mission log retains the actual number of rescues during bridge runs.
export function readJournal(): (Sighting | null)[] {
  const rescued = readGuide();
  let data: unknown;
  try {
    data = JSON.parse(localStorage.getItem(key) ?? '[]');
  } catch {
    /* private browsing */
  }
  return speciesNames.map((_, id) => {
    const item = Array.isArray(data) ? data[id] : null;
    return typeof item === 'string' && Object.hasOwn(sources, item)
      ? (item as Sighting)
      : rescued[id]
        ? 'squad'
        : null;
  });
}

export function observe(source: Sighting, ...ids: number[]) {
  const log = readJournal();
  let changed = false;
  for (const id of ids) {
    if (!Number.isInteger(id) || id < 0 || id >= log.length || log[id]) continue;
    changed = true;
    log[id] = source;
  }
  if (changed)
    try {
      localStorage.setItem(key, JSON.stringify(log));
    } catch {
      /* Storage errors must never block a turn. */
    }
}
