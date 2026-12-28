import { birdArts, type Accent } from '../birds/skills';
import { speciesNames } from '../birds/species';

// Wild emblems combine a situation with the species' signature move.
// This is independent of the 12 passive companion emblems.
export const triggers = [
  '拦车时',
  '过门后',
  '回声时',
  '两翼遭袭时',
  '开笼后',
  '拆网后',
  '受击后',
  '敌人逼近时',
  '每满 24 连击',
  '群飞时',
  '领队出招时',
  '击破重甲后',
] as const;
export const cooldown = 6;
export function signature(id: number, rank: number) {
  const { accent, base, skill } = birdArts[id];
  if (!accent) throw Error('Expected a wild bird');
  const effect: Record<Accent, [string, number]> = {
    frost: ['减速全场', 1 + rank * 0.54],
    haste: ['射速提高', 0.96 + rank * 0.53],
    guard: ['队伍无敌', 0.52 + rank * 0.35],
    piercing: ['子弹穿透', 1 + rank * 0.7],
    wings: ['双翼齐射', 0.7 + rank * 0.65],
    blast: ['重击最强敌人', rank * 24 + 18],
    wave: ['推开近敌', 2 + rank * 1.5],
    pulse: ['震荡全场', 10 + rank * 8],
    spark: ['连锁电击', 2 + rank * 3],
    focus: ['目标易伤', 1 + rank],
    rain: ['发射羽刃', rank],
    relay: ['鸟技冷却缩短', rank],
  };
  const [move, value] = effect[accent];
  const unit =
    ({ blast: '%', pulse: '%', wave: ' 米', spark: ' 人', rain: ' 排' } as Partial<Record<Accent, string>>)[
      accent
    ] ?? ' 秒';
  return {
    id,
    skill,
    rank,
    base,
    accent,
    value,
    move,
    when: triggers[base],
    label: move + ' ' + Number(value.toFixed(2)) + unit,
  };
}
export function activePins(pins: number[]) {
  return pins.flatMap((n, id) => (id >= 12 && n ? [signature(id, n)] : []));
}
export type Sigil = ReturnType<typeof signature>;
export function pinSlots(d: number[]) {
  // A 3.1 preview journal had only the 12 starter emblems.
  return speciesNames.map((_, id) => d[id] ?? 0);
}
