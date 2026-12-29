import { lineupKey, validLineups } from '../games/birds/lineup';
import { isPlainObject } from './save';
import { DEFAULT_SETTINGS, DEFAULT_STATS } from './storage';
import { recentKey, validRecent } from './recent';
import { dailyKey, validDaily } from './daily';
import { featKey, validFeats } from './milestones';
import { honorsKey, validAwards } from '../ui/honors';
import { studyKey, validStudy } from '../games/practice/progress';
import { fieldNotes, noteStore } from '../games/birds/fieldNotes';
import { sources } from '../games/birds/journal';
import { isPhoto } from '../games/watch/engine';
import { validWallpaper, wallpaperKey } from '../games/watch/wallpaper';
import { restoreRun } from '../games/ranger/engine';
import { key as redKey, restore, type RecordBook } from '../games/redfive/session';
import { validMigration, type MigrationSave } from '../games/squad/checkpoint';
import { stationKey, validStation, type Station } from '../games/squad/station';
import {survivorKey} from '../games/survivor/key';
import {validSurvival} from '../games/survivor/checkpoint';
import { chessKey, restoreChess } from '../games/chess/game';
import { rookeryKey, validRookery } from '../games/rookery/game';
import { ARK_RUN_KEY, validArkRun } from '../games/arkbirds/checkpoint';
import { MEADOW_RUN_KEY, validMeadowRun } from '../games/meadow/checkpoint';
import { PLUMP_RUN_KEY, PLUMP_DAILY_KEY, validPlumpRun, datedNest } from '../games/plump/checkpoint';

const settings = 'qingyi.settings.v1',
  stats = 'qingyi.stats.v1',
  photos = 'yuqu.photos.v1';
const int = (v: unknown, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(v) && Number(v) >= 0 && Number(v) <= max;
const list = (v: unknown, max: number) => Array.isArray(v) && v.every((x) => int(x, max));
const oneOf = (v: unknown, ...choices: unknown[]) => choices.includes(v);
function validSettings(v: unknown) {
  if (!isPlainObject(v) || !isPlainObject(v.cheats)) return false;
  const c = v.cheats;
  return (
    oneOf(v.difficulty, 'easy', 'medium', 'hard') &&
    (v.classicChess === undefined || typeof v.classicChess === 'boolean') &&
    oneOf(v.scoringMode, 'classic', 'dual') &&
    oneOf(v.powerMode, 'standard', 'eco', 'oled-eco') &&
    oneOf(v.sortMode, 'rank', 'group') &&
    int(v.xiangqiLevel, 6) &&
    v.xiangqiLevel !== 0 &&
    int(v.baseScore) &&
    ['soundEnabled', 'bgmEnabled', 'hapticsEnabled', 'showCardCounter'].every(
      (k) => typeof v[k] === 'boolean',
    ) &&
    oneOf(v.hapticStrength, undefined, 'soft', 'normal', 'strong') &&
    int(c.diceControl, 6) &&
    oneOf(c.multiplierBoost, 1, 2, 10, 100) &&
    Object.entries(DEFAULT_SETTINGS.cheats).every(([k, d]) => typeof c[k] === typeof d)
  );
}
function validStats(v: unknown) {
  return (
    isPlainObject(v) &&
    Object.entries(DEFAULT_STATS).every(([k, d]) => typeof d !== 'number' || Number.isFinite(v[k])) &&
    Array.isArray(v.history) &&
    v.history.length <= 24 &&
    v.history.every(
      (h) =>
        isPlainObject(h) &&
        typeof h.game === 'string' &&
        typeof h.won === 'boolean' &&
        Number.isFinite(h.netDelta) &&
        Number.isFinite(h.timestamp),
    ) &&
    isPlainObject(v.arcadeStats) &&
    Object.values(v.arcadeStats).every(
      (row) =>
        isPlainObject(row) &&
        int(row.played) &&
        int(row.won) &&
        Number(row.played) >= Number(row.won) &&
        Number.isFinite(row.bestScore) &&
        (row.currentStreak === undefined || int(row.currentStreak)) &&
        (row.maxStreak === undefined || int(row.maxStreak)),
    )
  );
}

// Keep this manifest explicit. Browser storage can also contain unrelated data.
const manifest: Record<string, [string, (v: unknown) => boolean]> = {
  [settings]: ['设置', validSettings],
  [stats]: ['战绩与积分', validStats],
  [recentKey]: ['最近打开', validRecent],
  [lineupKey]: ['自选编队', validLineups],
  [dailyKey]: ['每日成绩', validDaily],
  [featKey]: ['特殊成就', validFeats],
  [honorsKey]: ['勋章与外观', validAwards],
  [studyKey]: ['残局星数', validStudy],
  [noteStore]: ['护鸟小贴士', (v) => int(v, fieldNotes.length - 1)],
  [photos]: ['相册', (v) => Array.isArray(v) && v.length <= 72 && v.every(isPhoto)],
  [wallpaperKey]: ['大厅背景', validWallpaper],
  'qingyi.birds.v1': ['救助记录', (v) => list(v, Number.MAX_SAFE_INTEGER)],
  'qingyi.sightings.v1': [
    '图鉴',
    (v) =>
      Array.isArray(v) &&
      v.length <= 72 &&
      v.every((k) => k === null || (typeof k === 'string' && Object.hasOwn(sources, k))),
  ],
  'qingyi.ranger.secrets.v1': ['远征发现', (v) => list(v, 999)],
  'qingyi.ranger.lastOffers': [
    '开局信物',
    (v) => Array.isArray(v) && v.length <= 3 && v.every((id) => Number.isInteger(id)),
  ],
  'qingyi.ranger.v1': ['羽林远征', (v) => !!restoreRun(JSON.parse(JSON.stringify(v)))],
  [redKey]: ['四人红五', (v) => !!restore(v as RecordBook)],
  'yuqu.squad.migration.v1': ['迁徙路线', (v) => !!validMigration(v as MigrationSave)],
  [stationKey]: ['护羽基地', (v) => !!validStation(v as Station)],
  [survivorKey]: ['护林幸存者',validSurvival],
  [chessKey]: ['国际象棋', (v) => !!restoreChess(v)],
  [rookeryKey]: ['百鸟布阵', validRookery],
  [ARK_RUN_KEY]: ['羽翼防线存档', validArkRun],
  'qingyi.arkbirds.v1': [
    '羽翼防线星数',
    (v) =>
      isPlainObject(v) &&
      isPlainObject(v.stars) &&
      Object.values(v.stars).every((s) => int(s, 3)) &&
      Array.isArray(v.elites) &&
      v.elites.every((k) => typeof k === 'string'),
  ],
  [MEADOW_RUN_KEY]: ['鸟儿大战盗猎者存档', validMeadowRun],
  'qingyi.meadow.cleared.v1': ['庭院关卡', (v) => list(v, 20)],
  [PLUMP_RUN_KEY]: ['合成大肥鸟存档', (v) => validPlumpRun(v) && !datedNest(v)],
  [PLUMP_DAILY_KEY]: ['合成每日存档', (v) => validPlumpRun(v) && datedNest(v)],
  'qingyi.plump.best.v1': ['合成最高分', (v) => isPlainObject(v) && Object.values(v).every(Number.isFinite)],
};
export const backupKeys = Object.keys(manifest);
export const fileLimit = 4 * 1024 * 1024;
type Entries = Record<string, unknown>;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const format = 'yuqu-paradise/offline';
const fits = (v: string) => v.length <= fileLimit && new TextEncoder().encode(v).length <= fileLimit;
function safeTree(v: unknown, level = 0): boolean {
  if (level > 40) return false;
  if (v === null || typeof v !== 'object') return typeof v !== 'number' || Number.isFinite(v);
  return Object.entries(v).every(
    ([k, child]) => !oneOf(k, '__proto__', 'prototype', 'constructor') && safeTree(child, level + 1),
  );
}
function accepts(key: string, v: unknown) {
  try {
    return Object.hasOwn(manifest, key) && safeTree(v) && manifest[key][1](v);
  } catch {
    return false;
  }
}
function snapshot(store: Store) {
  return new Map(backupKeys.map((k) => [k, store.getItem(k)]));
}
export function exportBackup(store: Store = localStorage, now = new Date()) {
  const data: Entries = { [settings]: DEFAULT_SETTINGS, [stats]: DEFAULT_STATS };
  const skipped: string[] = [];
  for (const [key, raw] of snapshot(store)) {
    if (raw === null) continue;
    try {
      const value: unknown = JSON.parse(raw);
      if (accepts(key, value)) {
        data[key] = value;
        continue;
      }
    } catch {
      /* report to player */
    }
    skipped.push(manifest[key][0]);
  }
  const json = JSON.stringify({ format, version: 1, created: now.toISOString(), data });
  if (!fits(json)) throw Error('备份超过 4 MB，请检查本地存档');
  return { json, skipped };
}
export function previewBackup(raw: string) {
  if (!fits(raw)) throw Error('文件超过 4 MB');
  let v: unknown;
  try {
    v = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    throw Error('无法读取 JSON 文件');
  }
  if (
    !isPlainObject(v) ||
    v.format !== format ||
    v.version !== 1 ||
    typeof v.created !== 'string' ||
    !Number.isFinite(Date.parse(v.created)) ||
    !isPlainObject(v.data) ||
    !Object.hasOwn(v.data, settings) ||
    !Object.hasOwn(v.data, stats)
  )
    throw Error('需要羽趣乐园导出的完整存档文件');
  const data = v.data;
  for (const [k, item] of Object.entries(data)) {
    if (!Object.hasOwn(manifest, k)) throw Error('备份含不支持的存档项，请检查版本');
    if (!accepts(k, item)) throw Error(manifest[k][0] + '未通过校验，未覆盖本机存档');
  }
  const states = data[stats] as typeof DEFAULT_STATS;
  const count = (key: string) => (Array.isArray(data[key]) ? data[key].filter(Boolean).length : 0);
  return {
    data,
    created: v.created,
    count: Object.keys(data).length,
    balance: states.balance,
    games: Object.values(states.arcadeStats ?? {}).reduce((n, s) => n + s.played, 0),
    photos: count(photos),
    birds: count('qingyi.sightings.v1'),
    medals: validAwards(data[honorsKey]) ? data[honorsKey].unlocked.length : 0,
  };
}
export function importBackup(raw: string, store: Store = localStorage) {
  const { data } = previewBackup(raw);
  const before = snapshot(store);
  const changes = backupKeys
    .map((k) => ({
      key: k,
      prev: before.get(k) ?? null,
      next: Object.hasOwn(data, k) ? JSON.stringify(data[k]) : null,
    }))
    .filter((c) => c.prev !== c.next)
    .sort(
      (a, b) =>
        (a.next?.length ?? 0) - (a.prev?.length ?? 0) - ((b.next?.length ?? 0) - (b.prev?.length ?? 0)),
    );
  const put = (key: string, v: string | null) => (v == null ? store.removeItem(key) : store.setItem(key, v));
  const applied: typeof changes = [];
  try {
    for (const c of changes) {
      put(c.key, c.next);
      applied.push(c);
      if (store.getItem(c.key) !== c.next) throw Error('校验失败');
    }
  } catch {
    try {
      for (const c of applied.reverse()) put(c.key, c.prev);
    } catch {
      throw Error('写入和回退均失败，请保留备份并检查设备空间');
    }
    throw Error('存储空间不足或无法写入，原存档已保留');
  }
}
