import { readPhotos } from '../watch/engine';
import {
  newRoute,
  network,
  reachable,
  resolveStory,
  storyRoll,
  find,
  notice,
  roll,
  pick,
  recordBook,
  surprise,
  type Route,
} from './trail';
import {
  setup,
  flag,
  nest,
  hit,
  prepare,
  beforePlay,
  afterPlay,
  prepareTurn,
  cleanup,
  canUse,
  stance,
  type Combat,
} from './combat';
import { isStatus, needsTarget } from './techniques';
import { collections, speciesNames } from '../birds/species';
import {
  heroes,
  cardNames,
  captainBonuses,
  cappedCaptains,
  bondIds,
  describe,
  speciesOf,
  bonds,
  bondedBird,
  startingRelic,
  supportRelics,
  empowered,
  upgradeChanges,
  rivals,
  areas,
  keepsakes,
  cardInfo,
  plain,
  type Card,
  type Effects,
  type Keepsake,
} from './cards';
import { attune, riposte, chorusBonus, chantNames } from './chorus';
import type { AppSettings } from '../../platform/types';

type Difficulty = AppSettings['difficulty'];
export type Stage = 'opening' | 'path' | 'fight' | 'reward' | 'camp' | 'gear' | 'grove' | 'lost' | 'won';
export type Choice = { id: number; elite: boolean };
export type IntentInfo = { title: string; hit: number; count: number; block: number; effect: string };
export type Battle = {
  x?: Combat;
  id: number;
  elite: boolean;
  boss: boolean;
  round: number;
  hp: number;
  max: number;
  intent: number;
  energy: number;
  block: number;
  shield: number;
  attack: number;
  power: number;
  strength: number;
  weak: number;
  marks: number;
  double: boolean;
  thorns: number;
  played: number;
  copied: boolean;
  hit: boolean;
  protected: boolean;
  watching: boolean;
  singing: boolean;
  echoed: boolean;
  enteredWith: number;
  prior: Card | null;
  deck: Card[];
  discard: Card[];
  hand: Card[];
  used: Card[];
};
export type Sale = { price: number; sold: boolean } & (
  | { type: 'card'; card: Card }
  | { type: 'relic'; id: Keepsake }
  | { type: 'train' | 'remove' | 'heal' }
);
export interface Run {
  route?: Route;
  gold: number;
  shop: Sale[];
  roster: 2;
  hero: number;
  difficulty: Difficulty;
  seed: number;
  hp: number;
  max: number;
  score: number;
  wins: number;
  eliteWins: number;
  stage: Stage;
  pack: Card[];
  gear: Keepsake[];
  chorus: number[];
  grove: number[];
  harmony: string[];
  pressure: number;
  firstFoe: number;
  signals: { id: Keepsake; text: string }[];
  choices: Choice[];
  rewards: Card[];
  trinkets: Keepsake[];
  battle: Battle | null;
  note: string;
}
export type Action =
  | { type: 'play'; i: number; target?: number }
  | { type: 'story'; i: number; targets?: number[] }
  | { type: 'aim' | 'refresh' | 'leave' | 'scout' | 'bush' | 'seeds' | 'hut' }
  | { type: 'enter' | 'take' | 'equip' | 'train' | 'remove' | 'tune'; i: number }
  | { type: 'buy'; slot: number; target?: number }
  | { type: 'end' | 'rest' | 'flock' | 'skip' };
const difficulty = { easy: 0.69, medium: 1, hard: 1.23 };
export const chapter = (r: Run) =>
  Math.min(2, r.route ? Math.floor(r.route.step / 5) : Math.floor(r.wins / 3));
export const region = (r: Run) => areas[chapter(r)];
export const handLimit = 7;
const has = (r: Run, item: Keepsake) => r.gear.includes(item);

function signal(r: Run, id: Keepsake, text: string) {
  if (has(r, id) && !r.signals.some((s) => s.id === id)) r.signals.push({ id, text });
}
// Favor bonds with a bird already in the deck. A new companion arrives with
// its relic. Boss choices always feature one matching flock synergy if available.
function relicReward(r: Run, boss: boolean) {
  const available = (Object.keys(keepsakes) as Keepsake[]).filter((id) => !has(r, id));
  const links = shuffle(
    r,
    available.filter((id) => bondedBird(id) !== null),
  );
  const others = shuffle(
    r,
    available.filter((id) => bondedBird(id) === null),
  );
  const known = links.find((id) => r.pack.some((c) => c.bird === bondedBird(id)));
  const synergy = others.find(
    (id) => Object.hasOwn(supportRelics, id) && r.pack.some((c) => empowered(c, [id]).ids.length),
  );
  const picks = boss ? [synergy, ...others, ...links] : [known, ...links, ...others];
  r.trinkets = [...new Set(picks.filter((k): k is Keepsake => k !== undefined))].slice(0, 3);
  r.stage = 'gear';
}
export const earnsBond = (r: Run) => (!r.route && r.wins === 1) || !!r.battle?.elite || !!r.route?.bonus;
export function deckStyle(r: Run) {
  const size = r.pack.length;
  const strength =
    (size <= 8 ? 1 : 0) + (r.hero === 14 ? Math.floor(size / 4) : r.hero === 25 ? Math.max(0, 10 - size) : 0);
  const draw = Number(size >= 14),
    focus = Number(size >= 18),
    guard = size <= 6 ? 3 : 0;
  const bonuses = [
    strength && '每击 +' + strength,
    draw && '每回合多抽 1 张',
    focus && '首回合行动 +1',
    guard && '每回合护盾 +3',
  ].filter(Boolean);
  return { strength, draw, focus, guard, label: size + ' 张 · ' + (bonuses.join(' · ') || '均衡牌组') };
}
export const minDeck = 5;
export function forecast(r: Run) {
  const move = intent(r);
  const reverse = r.battle?.x?.reverse;
  const original = reverse
    ? intent({ ...r, battle: { ...r.battle!, x: { ...r.battle!.x!, reverse: false } } })
    : move;
  const total = move.hit * move.count;
  const reserve = r.hero === 31 ? r.battle!.energy * 9 : 0;
  const stopped = Math.min(total, r.battle!.block + reserve);
  const poison = r.battle!.x ? r.battle!.hand.filter((c) => c.bird === 169).length * 3 : 0;
  const damage = total - stopped + poison;
  const b = r.battle!;
  const response = b.thorns + (b.watching ? riposte(b.block + reserve, r.chorus[0]) : 0);
  return {
    ...move,
    total,
    poison,
    reserve,
    stopped,
    damage,
    lethal: damage >= r.hp,
    counter: total && damage < r.hp ? response + (original.hit - move.hit) * move.count : 0,
  };
}

function random(r: Run) {
  r.seed = (r.seed * 48271) % 2147483647;
  return r.seed / 2147483647;
}
function shuffle<T>(r: Run, arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random(r) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function restore(r: Run, n: number) {
  r.hp = Math.min(r.max, r.hp + n);
}
export const skipGold = 25;
export const spoils = (b: Battle) => (b.boss ? 65 : b.elite ? (b.x ? 55 : 45) : 30);
function stock(run: Run): Sale[] {
  // An independent stream keeps combat draws fixed when browsing the shop.
  const rng = { ...run, seed: ((run.seed + 719 * run.wins + (run.route?.stockSeed ?? 0)) % 2147483646) + 1 };
  const available = shuffle(
    rng,
    cardNames.map((_, id) => id),
  );
  const featured = available.find((i) => speciesOf(i) === run.hero && i >= 72)!;
  const cards = [featured, ...available.filter((i) => speciesOf(i) !== run.hero).slice(0, 2)];
  if (run.route) cards[1] = 150 + Math.floor(random(rng) * 18);
  const relics = shuffle(
    rng,
    (Object.keys(keepsakes) as Keepsake[]).filter((k) => !has(run, k)),
  );
  const matching = relics.filter(
    (k) => bondedBird(k) !== null && run.pack.some((c) => c.bird === bondedBird(k)),
  );
  const team = relics.filter((k) => bondedBird(k) === null);
  return [
    ...cards.map((bird, i) => ({
      type: 'card' as const,
      price: [35, 18, 50][i],
      sold: false,
      card: { bird, plus: i === 2 },
    })),
    ...[matching[0] ?? team[1], team[0]]
      .filter((k): k is Keepsake => !!k)
      .map((id) => ({ type: 'relic' as const, id, sold: false, price: bondedBird(id) === null ? 85 : 60 })),
    { type: 'train', price: 45, sold: false },
    {
      type: 'remove',
      price: run.route && run.difficulty === 'hard' ? Math.min(60, 30 + 15 * run.route.removals) : 30,
      sold: false,
    },
    { type: 'heal', price: 20, sold: false },
  ];
}
export function canRelease(run: Run, index: number) {
  return (
    run.pack.length > minDeck &&
    !!run.pack[index] &&
    run.pack.some((c, i) => i !== index && !!cardInfo(c).effect.hit)
  );
}
function buy(r: Run, slot: number, target = -1) {
  const item = r.shop[slot];
  if (!Number.isInteger(slot) || !Number.isInteger(target) || !item || item.sold || r.gold < item.price)
    return false;
  let label = '';
  switch (item.type) {
    case 'relic':
      if (has(r, item.id)) return false;
      r.gear.push(item.id);
      label = keepsakes[item.id].name;
      break;
    case 'card':
      r.pack.push(item.card);
      label = cardInfo(item.card).name;
      break;
    case 'train':
      if (!r.pack[target] || r.pack[target].plus) return false;
      r.pack[target] = { ...r.pack[target], plus: true };
      label = '强化 ' + cardInfo(r.pack[target]).name;
      break;
    case 'remove':
      if (!canRelease(r, target)) return false;
      label = '放归 ' + cardInfo(r.pack[target]).name;
      r.pack.splice(target, 1);
      if (r.route) r.route.removals++;
      break;
    case 'heal':
      if (r.hp >= r.max) return false;
      label = '体力 +' + Math.min(r.max - r.hp, 12);
      restore(r, 12);
      break;
  }
  r.gold -= item.price;
  r.shop = r.shop.map((x, i) => (i === slot ? { ...x, sold: true } : x));
  r.note = label + ' · −' + item.price + ' 金币';
  return true;
}
function path(r: Run) {
  if (r.route) {
    trailMap(r, true);
    return;
  }
  const site = region(r);
  const last = r.battle?.id;
  const pool = shuffle(
    r,
    site.pool.filter((i) => i !== last),
  );
  r.stage = 'path';
  r.rewards = [];
  r.trinkets = [];
  r.choices =
    r.wins % 3 === 2
      ? [{ id: site.boss, elite: false }]
      : [
          { id: pool[0], elite: false },
          { id: pool[1], elite: true },
        ];
  if (r.wins === 6 && r.firstFoe >= 0) {
    // Return to the original trap line. A familiar unscaled patrol gives
    // mature decks a quick rescue, with an elite detour for another relic.
    r.choices[0].id = r.firstFoe;
    if (r.choices[1].id === r.firstFoe) r.choices[1].id = pool.find((id) => id !== r.firstFoe)!;
  }
  r.battle = null;
  r.shop = stock(r);
}
export function startRun(hero: number, d: Difficulty, seed = Math.ceil(Math.random() * 2000000000)) {
  const model = heroes[hero];
  const hp = model.hp + (d === 'easy' ? 10 : 0);
  const r: Run = {
    gold: 60,
    shop: [],
    roster: 2,
    hero,
    difficulty: d,
    seed: Math.max(1, seed % 2147483647),
    hp,
    max: hp,
    score: 0,
    wins: 0,
    eliteWins: 0,
    stage: 'path',
    pack: model.deck.map(plain),
    gear: [startingRelic(hero)],
    signals: [],
    harmony: [],
    chorus: Array(heroes.length).fill(0),
    grove: [],
    pressure: 0,
    firstFoe: -1,
    choices: [],
    rewards: [],
    trinkets: [],
    battle: null,
    note: '初始遗物 · ' + bonds[startingRelic(hero)].name + '　' + bonds[startingRelic(hero)].text,
  };
  path(r);
  return r;
}
// Roll once per departure, keep the choices in the run so reload cannot reroll.
export function depart(hero: number, d: Difficulty, seed?: number, previous: number[] = []) {
  const r = startRun(hero, d, seed);
  const candidates = shuffle(
    r,
    bondIds.filter((k) => !has(r, k) && !previous.includes(bonds[k].bird)),
  );
  r.trinkets = (
    candidates.length >= 3
      ? candidates
      : shuffle(
          r,
          bondIds.filter((k) => !has(r, k)),
        )
  ).slice(0, 3);
  r.stage = 'opening';
  r.shop = [];
  return r;
}
const previousKey = 'qingyi.ranger.lastOffers';
export function newJourney(hero: number, d: Difficulty) {
  let previous: number[] = [];
  try {
    const ids = JSON.parse(localStorage.getItem(previousKey) ?? '[]');
    if (Array.isArray(ids)) previous = ids.slice(0, 3);
  } catch {
    /* optional local history */
  }
  const r = expedition(hero, d, undefined, previous);
  try {
    localStorage.setItem(previousKey, JSON.stringify(r.trinkets.map(bondedBird)));
  } catch {
    /* optional */
  }
  return r;
}
export const returnVisit = (r: Run, option: Choice) =>
  (!r.route || (r.difficulty === 'easy' && !isBoss(r))) &&
  r.wins === 6 &&
  !option.elite &&
  option.id === r.firstFoe;
export function reinforced(r: Run, option: Choice) {
  if (r.route) {
    if (!r.wins || returnVisit(r, option) || r.difficulty === 'easy') return 0;
    const level = Math.min(
      5,
      Math.max(
        0,
        Math.min(2, r.pressure) +
          Number(option.elite) +
          Number(isBoss(r)) +
          Number(r.difficulty === 'hard') +
          Number(r.hp >= r.max * 0.85) -
          1,
      ),
    );
    return r.difficulty === 'medium' && r.hp < r.max * 0.3 ? Math.floor(level / 2) : level;
  }
  if (!r.wins || returnVisit(r, option) || r.difficulty === 'easy' || r.hp < r.max * 0.48) return 0;
  const well = r.hp >= r.max * 0.8;
  const successes = r.pressure >= 2 ? 2 : r.pressure > 0 ? 1 : 0;
  const veteran = r.eliteWins >= 2 && r.wins % 3 === 2 ? 1 : 0;
  const bonus =
    (r.wins % 3 === 2 ? 1 : 0) + (r.difficulty === 'hard' ? 1 : 0) + veteran + (option.elite ? 1 : 0);
  return Math.min(6, Math.max(0, successes + bonus + Number(well) - Number(!well)));
}
export function rivalHealth(r: Run, option: Choice) {
  if (r.route) {
    const boss = isBoss(r),
      base = boss ? [96, 146, 208][chapter(r)] : [49, 74, 99][chapter(r)] + (r.route.step % 5) * 6;
    const pace = 1 + r.pressure * (boss ? 0.075 : 0.045) + reinforced(r, option) * 0.065;
    if (returnVisit(r, option)) return 51;
    return Math.round(
      base *
        pace *
        (r.difficulty === 'hard' ? 1.08 : difficulty[r.difficulty]) *
        (option.elite ? 1.29 : 1) *
        (r.route.scout ? 0.85 : 1),
    );
  }
  const base = [51, 60, 108, 80, 92, 163, 109, 127, 238][Math.min(8, r.wins)];
  const threat = reinforced(r, option);
  const pace =
    1 +
    r.pressure * (r.wins % 3 === 2 ? 0.105 : option.elite ? 0.091 : 0.05) +
    threat * (r.wins % 3 === 2 ? 0.16 : option.elite ? 0.112 : 0.06);
  return Math.round(
    (returnVisit(r, option) ? 51 : base * pace) * difficulty[r.difficulty] * (option.elite ? 1.38 : 1),
  );
}
export function ambush(r: Run, elite = r.battle?.elite, boss = r.battle?.boss) {
  return (
    r.difficulty !== 'easy' &&
    (!!elite || (!!boss && (r.eliteWins >= 3 || (!!r.route && r.difficulty === 'hard'))))
  );
}
export function intent(r: Run): IntentInfo {
  const b = r.battle!,
    enemy = rivals[b.id];
  const kind = enemy.pattern[b.intent];
  const force =
    (9.5 +
      chapter(r) * 3.2 +
      (b.elite ? 2.5 : 0) +
      (b.boss ? 4.2 : 0) +
      Math.floor((b.round - 1) / 3) * 2.5) *
      (b.x && r.difficulty === 'hard' ? 1.1 : difficulty[r.difficulty]) +
    b.attack;
  const charge = ambush(r) && b.round % 2 === 0;
  const x = b.x;
  const scale = (x?.stance === 1 ? 1.5 : 1) * (x?.reverse ? 0.5 : 1) * (b.weak > 0 ? 0.58 : 1);
  const hit = (power: number) =>
    Math.max(1, Math.round(force * power * (charge ? (x && b.boss ? 1.18 : 1.44) : 1) * scale));
  const turn = (title: string, power: number, count = 1, block = 0, effect = '') => ({
    title,
    hit: power ? hit(power) : 0,
    count,
    block,
    effect,
  });
  if (x?.stun) return turn('眩晕', 0, 1, 0, '无法行动');
  if (x?.charging) return turn('闪光蓄力', 0, 1, 0, '再打 ' + (26 - x.progress) + ' 打断');
  if (x?.burst) return { ...turn('闪光爆发', 0, 1, 0, '塞入2张噪音'), hit: Math.round(36 * scale) };
  if (x && b.id === 8 && x.phase === 2) return turn('围网突袭', 0.49, 3);
  switch (kind) {
    case 'snare':
      return turn('张网', 1, 1, 3);
    case 'raid':
      return turn('强闯', 1.52);
    case 'bait':
      return turn('投饵诱拍', 0.67, 1, 0, '我方下回合少抽 1 张');
    case 'hide':
      return turn('藏匿', 0, 1, Math.round(force * 0.89), '敌方攻击力永久 +2');
    case 'flare':
      return turn('干扰', 0.81, 1, 0, '我方下回合行动 −1');
    case 'rush':
      return turn('围堵', 0.61, 2);
    case 'wind':
      return turn('集结', 0, 1, 3, '敌方攻击力永久 +4');
    case 'watch':
      return turn('偷袭', 0.65, 1, 4);
  }
}
function draw(r: Run, n: number) {
  const b = r.battle!;
  while (n-- > 0 && b.hand.length < handLimit) {
    if (!b.deck.length) b.deck = shuffle(r, b.discard.splice(0));
    const drawn = b.deck.pop();
    if (!drawn) break;
    b.hand.push(drawn);
    if (b.x && isStatus(drawn.bird)) {
      if (drawn.bird === 170 && !b.played) b.x.noise = true;
      if (b.x.probe) {
        b.block += b.x.probe;
        n++;
      }
    }
  }
}
function startTurn(r: Run, lessCards: number | boolean = false, lessEnergy = false) {
  const b = r.battle!;
  b.round++;
  b.energy = 3 + Number(has(r, 'compass') && b.round % 2 === 1) - Number(lessEnergy);
  b.block = (has(r, 'glove') ? 4 : 0) + (has(r, 'vest') && b.round === 1 ? 12 : 0);
  if (has(r, 'compass') && b.round % 2 === 1) signal(r, 'compass', '行动 +1');
  signal(r, 'glove', '护盾 +4');
  signal(r, 'note', '多抽 1 张');
  const style = deckStyle(r);
  b.block += style.guard;
  if (b.round === 1) b.energy += style.focus;
  b.hit = false;
  b.protected = false;
  b.watching = b.singing = b.echoed = false;
  b.copied = false;
  b.played = 0;
  b.power = 0;
  b.thorns = 0;
  b.double = false;
  if (b.round === 1 && r.hero === 2) {
    const i = b.deck.findIndex((card) => card.bird === 2);
    if (i >= 0) b.deck.push(...b.deck.splice(i, 1));
  }
  if (b.x) prepareTurn(r);
  const extra = b.round === 1 && r.route ? r.route.draw : 0;
  if (r.route) r.route.draw = 0;
  draw(r, 5 + extra + style.draw + Number(has(r, 'note')) - Number(lessCards));
}
function enter(r: Run, choice: Choice) {
  const { id, elite } = choice,
    max = rivalHealth(r, choice);
  const boss = isBoss(r);
  r.stage = 'fight';
  r.shop = [];
  r.note = rivals[id].bio;
  const first = boss ? 0 : Math.floor(random(r) * rivals[id].pattern.length);
  r.battle = {
    id,
    elite,
    boss,
    hp: max,
    max,
    round: 0,
    intent: first,
    energy: 0,
    block: 0,
    shield: 0,
    enteredWith: r.hp,
    watching: false,
    singing: false,
    echoed: false,
    attack: reinforced(r, choice) * 2,
    power: 0,
    strength: deckStyle(r).strength + (has(r, 'pin') ? 2 : 0),
    weak: 0,
    marks: has(r, 'lens') ? 4 : 0,
    double: false,
    thorns: 0,
    played: 0,
    copied: false,
    hit: false,
    protected: false,
    prior: null,
    deck: shuffle(r, r.pack.slice()),
    hand: [],
    discard: [],
    used: [],
  };
  signal(r, 'lens', '标记 +4');
  signal(r, 'pin', '每击 +2');
  if (has(r, 'vest')) {
    const healed = Math.min(5, r.max - r.hp);
    restore(r, 5);
    signal(r, 'vest', '护盾 +12' + (healed ? ' · 体力 +' + healed : ''));
  }
  if (r.route) setup(r);
  startTurn(r);
}
function victory(r: Run) {
  const b = r.battle!;
  r.score += 400 + Math.max(0, 10 - b.round) * 32 + (b.elite ? 280 : 0) + (b.boss ? 500 : 0);
  r.gold += spoils(b);
  if (b.elite) r.eliteWins++;
  // Set the budget for the *next* route only. No health changes after
  // entry, no strength scaling from an individual card or lucky draw.
  if (!r.wins) r.firstFoe = b.boss ? 0 : b.id;
  const spent = b.enteredWith - r.hp;
  const hurt = r.hp < r.max * 0.42 || spent >= r.max * 0.32;
  const change = hurt ? -2 : b.round >= 6 || spent > 10 ? -1 : b.round <= 3 && spent <= 4 ? 1 : 0;
  if (!returnVisit(r, b) || change < 0) r.pressure = Math.max(-2, Math.min(3, r.pressure + change));
  if (r.route) {
    if (r.difficulty === 'medium') r.pressure = Math.max(0, r.pressure);
    if (r.difficulty === 'hard') r.pressure = Math.max(0, r.pressure - Math.min(change, 0));
    if (r.route.bonus && (b.boss || b.elite)) {
      r.route.extraGear++;
      r.route.bonus = false;
    }
    if (b.x?.revenge) {
      r.route.extraGear++;
      r.route.extraReward++;
    }
  }
  r.wins++;
  if (has(r, 'satchel')) {
    signal(r, 'satchel', '体力 +' + Math.min(9, r.max - r.hp));
    restore(r, 9);
  }
  r.note = '已制止' + rivals[b.id].name;
  if (r.route ? r.route.step === 14 && b.boss : r.wins === 9) {
    r.stage = 'won';
    r.score += 1500 + r.hp * 20;
  } else if (b.boss) {
    relicReward(r, true);
    restore(r, 9);
  } else {
    r.stage = 'reward';
    const regionIds = new Set([r.hero, ...collections[chapter(r)].ids]);
    const order = shuffle(r, [...regionIds]);
    const skills = shuffle(
      r,
      cardNames.map((_, i) => i).filter((i) => i >= 72 && regionIds.has(speciesOf(i))),
    );
    const skill = skills.find((i) => !r.pack.some((c) => c.bird === i)) ?? skills[0];
    // Always offer at least one bird not yet in the expedition deck.
    const novel = order.find((id) => !r.pack.some((c) => c.bird === id));
    if (novel !== undefined) order.unshift(...order.splice(order.indexOf(novel), 1));
    order[2] = skill;
    if (r.route) order[1] = nextSkill(r);
    r.rewards = order
      .slice(0, 3)
      .map((bird, i) => ({ bird, plus: b.elite || (i === 2 && random(r) < 0.16) }));
    if (r.route)
      for (const c of r.rewards)
        if (roll(r) < 0.01) {
          c.shiny = c.plus = true;
          find(r, 7, cardInfo(c).name);
          r.route.found.push(100 + speciesOf(c.bird));
        }
  }
}
export function cost(_r: Run, card: Card) {
  return cardInfo(card).cost + Number(!!_r.battle?.x?.noise && !_r.battle.played);
}
export function effective(r: Run, card: Card): Effects {
  if (card.bird !== 2) return empowered(card, r.gear).effect;
  if (!r.battle?.prior) return { guard: 5, draw: 1 };
  const e = empowered(r.battle.prior, r.gear).effect;
  return has(r, 'echo') ? { ...e, mark: (e.mark ?? 0) + 2 } : e;
}
function strike(r: Run, amount: number, pierce = false) {
  if (r.battle?.x) {
    hit(r, amount, pierce);
    return;
  }
  const b = r.battle!;
  const deflect = Math.min(amount, b.shield);
  b.shield -= deflect;
  b.hp = Math.max(0, b.hp - amount + deflect);
  r.score += Math.min(amount - deflect, 35);
}
function captainEffect(r: Run, effect: string) {
  const line = heroes[r.hero].passive + ' · ' + effect;
  if (!r.harmony.includes(line)) r.harmony.push(line);
}
function applyBird(r: Run, e: Effects) {
  const b = r.battle!;
  if (e.hit) {
    const broken = e.pierce && !b.x?.aim ? b.shield : 0;
    if (e.pierce && !b.x) b.shield = 0;
    for (let i = 0; i < (e.times ?? 1) && b.hp > 0 && r.hp > 0; i++) {
      let bonus = 0;
      switch (r.hero) {
        case 3:
          if (!b.hit) {
            bonus = 5;
            if (b.played === 1 && !b.x?.aim) b.shield = 0;
          }
          break;
        case 4:
          bonus = 2 * i;
          break;
        case 5:
          if (b.weak) bonus = 4;
          break;
        case 7:
          if (e.pierce) bonus = 4 + (i === 0 ? broken : 0);
          break;
        case 10:
          if (!b.hit) bonus = Math.min(b.block, 15);
          break;
        case 11:
          if (b.hp * 2 <= b.max) bonus = 7;
          break;
      }
      if (bonus && (r.hero !== 4 || i === 1)) captainEffect(r, r.hero === 4 ? '逐段 +2' : '打击 +' + bonus);
      const amount =
        e.hit +
        bonus +
        b.power +
        b.strength +
        (b.marks ? 4 : 0) +
        (e.finisher && b.hp * 2 <= b.max ? e.finisher : 0);
      if (b.marks) {
        b.marks--;
        flag(b, 'mark');
      }
      strike(r, amount, e.pierce);
      if (!b.hit && has(r, 'whistle')) {
        b.marks += 2;
        signal(r, 'whistle', '标记 +2');
      }
      signal(r, 'pin', '每击 +2');
      b.hit = true;
    }
  }
  if (e.guard) {
    if (!b.protected && r.hero === 0) {
      b.thorns += 8;
      r.harmony.push('月下伏兵 · 反击 +8');
    }
    b.protected = true;
    b.block += Math.round(e.guard * (b.x?.stance === 2 ? 1.4 : 1));
  }
  if (e.heal && r.hp > 0) {
    restore(r, e.heal);
    if (r.hero === 6) {
      b.block += 2 * e.heal;
      captainEffect(r, '护盾 +' + 2 * e.heal);
    }
  }
  if (e.draw) draw(r, e.draw);
  if (e.repeat) b.double = true;
  b.power += e.power ?? 0;
  b.strength += e.vigor ?? 0;
  b.energy += e.focus ?? 0;
  b.thorns += e.thorns ?? 0;
  if (e.weaken) flag(b, 'weak');
  b.weak += e.weaken ?? 0;
  b.marks += e.mark ?? 0;
}
// These triggers resolve once per card, never once per echo or per hit.
function special(r: Run, card: Card, e: Effects, doubled: boolean) {
  const b = r.battle!;
  // Track actual triggers. Re-reading old cards would give mimics the latest
  // copied effect and count cards played before a condition became true.
  if (b.x && cappedCaptains.has(r.hero) && b.x.captainTriggers >= 2) return false;
  const prevUsed = b.used.slice(0, -1);
  switch (r.hero) {
    case 12:
      return cost(r, card) === 0;
    case 13:
    case 34:
      return b.played === 2;
    case 14:
      return b.played === 4;
    case 15:
      return e.mark;
    case 16:
      return e.power || e.vigor;
    case 17:
      return doubled;
    case 18:
      return (e.times ?? 1) >= 3;
    case 19:
    case 30:
      return e.weaken;
    case 20:
      return b.played === 3;
    case 21:
      return e.heal;
    case 22:
      return b.played === 1 && e.hit;
    case 23:
      return e.thorns;
    case 24:
      return (e.draw ?? 0) >= 2 || (!!e.mark && !(b.x ? b.x.markedThisTurn : prevUsed.some((c) => !!effective(r, c).mark)));
    case 25:
      return r.hp * 2 <= r.max;
    case 26:
      return (e.times ?? 1) > 1;
    case 27:
      return !cost(r, card) && !prevUsed.some((c) => cost(r, c) === 0);
    case 28:
      return cost(r, card) >= 2;
    case 29:
      return e.hit && e.guard;
    case 32:
      return (e.guard ?? 0) >= 9;
    case 33:
      return e.focus;
    case 35:
      return b.played % 2 === 0;
    default:
      return false;
  }
}
function play(r: Run, index: number, target?: number) {
  const b = r.battle!;
  const chosen = target === undefined ? undefined : b.hand[target];
  const card = b.hand.splice(index, 1)[0];
  if (chosen) b.hand.splice(b.hand.indexOf(chosen), 1);
  const handBefore = b.hand.length;
  let use = effective(r, card);
  const subject = card.bird === 2 ? b.prior : card;
  if (subject) {
    for (const id of empowered(subject, r.gear).ids) {
      const relic = keepsakes[id];
      if ('gain' in relic) signal(r, id, relic.gain);
    }
    if (card.bird === 2) signal(r, 'echo', bonds.echo.gain);
  }
  const paid = cost(r, card);
  b.energy -= paid;
  b.used.push(card);
  b.played++;
  if (b.x) {
    use = prepare(r, subject, use, chosen);
    beforePlay(r, card, paid, use);
  }
  const echo = card.bird === 2 && !!b.prior && !b.echoed && r.chorus[2] > 0;
  const copying = r.hero === 2 && card.bird === 2 && !!b.prior;
  const mimic = copying && !b.copied;
  if (mimic) {
    b.energy++;
    r.harmony.push('余音绕林 · 行动 +1');
  }
  const doubled = b.double;
  const count = Number(mimic && !!b.prior) + (b.double ? 2 : 1) + (echo ? r.chorus[2] : 0);
  if (echo) {
    b.echoed = true;
    r.harmony.push('八哥复调 ×' + count);
  }
  b.double = false;
  const hp = b.hp;
  r.note = cardInfo(card).name + (count > 1 ? ' ×' + count : '');
  if (card.bird === 2) {
    if (b.prior) b.copied = true;
    r.note += b.prior ? ' 模仿' + cardInfo(b.prior).name : ' 护盾 +5，抽 1 张';
  } else if (!isStatus(card.bird) && !card.temporary) b.prior = card;
  const clear = subject?.bird === 156 ? b.hand.filter((c) => isStatus(c.bird)) : [];
  for (const c of clear) {
    b.hand.splice(b.hand.indexOf(c), 1);
    nest(r, c);
  }
  for (let times = 0; times < count && b.hp > 0 && r.hp > 0; times++) {
    applyBird(r, use);
    for (const _ of clear)
      if (b.hp && r.hp)
        applyBird(r, { hit: 9 + 4 * (subject?.twice ? 2 : Number(subject?.plus)), pierce: true, mark: 2 });
  }
  if (b.x) {
    if (subject?.bird === 150 || subject?.bird === 151) if (stance(r, subject.bird - 149)) draw(r, 1);
    if (r.hp > 0 && b.x.draws === 3 && !r.route!.found.includes(14) && surprise(r, 0.16)) {
      restore(r, 4);
      draw(r, 1);
      find(r, 14, '恢复4 · 抽1');
    }
    afterPlay(r, card);
  }
  if (r.hp > 0 && b.hp > 0 && special(r, card, use, doubled)) {
    if (b.x) b.x.captainTriggers = (b.x.captainTriggers ?? 0) + 1;
    const e = captainBonuses[r.hero - 12];
    applyBird(r, e);
    captainEffect(r, describe(e));
  }
  if (b.x && use.mark) b.x.markedThisTurn = true;
  if (copying && b.hp > 0) draw(r, 1);
  const singer = speciesOf(card.bird);
  if (
    b.hp > 0 &&
    r.hp > 0 &&
    singer >= 3 &&
    r.chorus[singer] &&
    !b.used.slice(0, -1).some((c) => speciesOf(c.bird) === singer)
  ) {
    const e = chorusBonus(singer, r.chorus[singer]);
    applyBird(r, e);
    r.harmony.push(chantNames[singer] + ' · ' + describe(e));
  }
  if (subject?.bird === 0 && r.chorus[0]) {
    b.watching = true;
    r.harmony.push('夜鹭反击 ' + riposte(b.block, r.chorus[0]));
  }
  if (subject?.bird === 1 && !b.singing && r.chorus[1]) {
    b.singing = true;
    b.energy++;
    const n = b.hand.length;
    draw(r, 1);
    r.harmony.push('红耳鹎行动 +1' + (b.hand.length > n ? ' · 抽 1' : ''));
  }
  if (r.hero === 8 && cost(r, card) === 0 && !b.used.slice(0, -1).some((c) => cost(r, c) === 0)) {
    b.double = true;
    captainEffect(r, '下张 ×2');
  }
  if (r.hero === 1 && b.played % 3 === 0) {
    b.energy++;
    draw(r, 1);
    r.harmony.push('三声和鸣 · 行动 +1');
  }
  if (b.singing && b.played % 3 === 0) {
    b.power += r.chorus[1];
    const n = b.hand.length;
    draw(r, 1);
    r.harmony.push(b.played + ' 连唱 · 每击 +' + r.chorus[1] + (b.hand.length > n ? ' · 抽 1' : ''));
  }
  if (r.hp > 0 && r.hero === 9 && b.hp > 0 && b.hand.length > handBefore) {
    const extra = (b.hand.length - handBefore) * 4;
    strike(r, extra);
    captainEffect(r, '飞掠 ' + extra);
  }
  if (hp > b.hp) r.note += '　−' + (hp - b.hp);
  if (!r.hp) r.stage = 'lost';
  else if (b.hp <= 0) victory(r);
}
function endTurn(r: Run) {
  const b = r.battle!;
  const move = forecast(r);
  const type =
    b.x && (b.x.charging || b.x.burst || b.x.stun || (b.x.phase === 2 && b.id === 8))
      ? null
      : rivals[b.id].pattern[b.intent];
  const damage = move.damage;
  const graze =
    b.x &&
    move.total >= r.hp &&
    !damage &&
    move.total === b.block + move.reserve &&
    !r.route!.found.includes(11);
  r.hp = Math.max(0, r.hp - damage);
  r.note = move.title + ' · ' + (damage ? '体力 −' + damage : move.hit ? '完全防住' : '对方正在蓄力');
  if (move.hit && b.weak) b.weak--;
  if (!r.hp) {
    r.stage = 'lost';
    return;
  }
  if (move.counter) {
    if (b.x) {
      flag(b, 'counter');
      hit(r, move.counter, false, true);
    } else b.hp = Math.max(0, b.hp - move.counter);
    r.note += '　反击 ' + move.counter;
    if (b.watching) r.harmony.push('夜鹭反击 −' + move.counter);
    if (!b.hp) {
      victory(r);
      return;
    }
  }
  b.shield = move.block;
  b.attack += type === 'wind' ? 4 : type === 'hide' ? 2 : 0;
  b.intent = (b.intent + 1) % rivals[b.id].pattern.length;
  // Neither a zero-cost card nor the card currently being played can redraw
  // itself. Used cards join the discard pile only on ending the turn.
  if (b.x) {
    const nets = cleanup(r);
    startTurn(r, Number(type === 'bait') + nets, type === 'flare');
    if (graze) {
      b.energy++;
      b.marks += 2;
      find(r, 11, '行动+1 · 标记+2');
    }
  } else {
    b.discard.push(...b.used.splice(0), ...b.hand.splice(0));
    startTurn(r, type === 'bait', type === 'flare');
  }
}

export function expedition(hero: number, d: Difficulty, seed?: number, previous: number[] = []) {
  const r = depart(hero, d, seed, previous);
  const t = (r.route = newRoute());
  r.gold = { easy: 60, medium: 45, hard: 30 }[d];
  t.photos = readPhotos().map((p) => p.bird);
  // Give each captain one of the new tools without displacing their signature cards.
  const starter = [
    158, 159, 161, 150, 157, 164, 153, 156, 166, 159, 167, 151, 152, 165, 153, 154, 160, 166, 161, 162, 151,
    165, 154, 150, 164, 153, 161, 166, 164, 167, 167, 163, 153, 159, 151, 152,
  ][hero];
  r.pack[6] = plain(starter);
  if (roll(r) < 0.05) {
    t.event = 24;
    find(r, 0);
  }
  return r;
}
function nextSkill(r: Run) {
  const ids = Array.from({ length: 18 }, (_, i) => 150 + i);
  const pair: Record<number, number[]> = {
    150: [151, 152],
    151: [150, 152],
    152: [150, 151],
    153: [155],
    154: [155],
    155: [153, 154],
    156: [157, 158],
    157: [156, 158],
    158: [156],
    159: [160],
    160: [159, 166],
    161: [162],
    162: [151],
    163: [167],
    164: [162],
    165: [167],
    166: [160],
    167: [163],
  };
  const candidates = r.pack
    .flatMap((c) => pair[c.bird] ?? [])
    .filter((n) => !r.pack.some((c) => c.bird === n));
  return pick(r, candidates.length && roll(r) < 0.5 ? candidates : ids);
}
function isBoss(r: Run) {
  return r.route ? r.route.step % 5 === 4 && !r.route.revenge : r.wins % 3 === 2;
}
function trailMap(r: Run, forward: boolean) {
  const t = r.route!;
  if (forward) {
    if (t.revenge && t.step % 5 === 4) t.track.pop();
    else t.step++;
    t.revenge = false;
    if (t.step % 5 === 0 && t.deposit) {
      r.gold += t.deposit;
      t.deposit = 0;
      notice(r, '候鸟来信 · +90金');
    }
  }
  t.market = t.cart = t.refreshed = false;
  t.event = -1;
  t.dice = 0;
  t.trial = 0;

  t.bush = surprise(r, 0.04) && !t.found.includes(8) ? 0 : -1;
  r.stage = 'path';
  r.trinkets = [];
  r.rewards = [];
  r.battle = null;
  t.stockSeed = Math.floor(roll(r) * 1000000);
  r.shop = r.difficulty === 'easy' ? stock(r) : [];
  const site = region(r),
    pool = shuffle(r, [...site.pool]);
  r.choices = network[t.step % 5].map((kind, i) => {
    const repeat = r.wins === 6 && r.firstFoe >= 0;
    const revenge = repeat && r.difficulty === 'hard' && ['patrol', 'elite', 'boss'].includes(kind);
    const id =
      revenge || (repeat && r.difficulty === 'easy' && kind === 'patrol')
        ? r.firstFoe
        : kind === 'boss'
          ? site.boss
          : pool[i];
    return { id, elite: kind === 'elite' || revenge };
  });
}
function chooseNode(r: Run, i: number) {
  const t = r.route!,
    row = t.step % 5;
  if (t.event >= 0 || t.market || !reachable(t, i)) return false;
  t.track.push(i);
  r.shop = [];
  switch (network[row][i]) {
    case 'market':
      t.market = true;
      r.shop = stock(r);
      if (!t.found.includes(6) && roll(r) < 0.08) {
        t.cart = true;
        find(r, 6);
      }
      break;
    case 'event':
      storyRoll(r);
      break;
    case 'grove':
      grove(r);
      break;
    case 'camp':
      r.stage = 'camp';
      if (r.hp < r.max * 0.3) find(r, 10, '休息额外恢复10%');
      if (surprise(r, 0.055) && !t.found.includes(20)) {
        t.dice = 1 + Math.floor(roll(r) * 6);
        r.gold += t.dice === 6 ? 40 : 10;
        find(r, 20, '掷出' + t.dice + ' · +' + (t.dice === 6 ? 40 : 10) + '金');
      }
      break;
    default:
      if (r.wins === 6 && r.difficulty === 'hard') t.revenge = true;
      if (r.choices[i].elite && chapter(r) === 1 && !t.found.includes(9) && surprise(r, 0.28)) {
        t.event = 23;
        t.trial = i;
        find(r, 9);
      } else enter(r, r.choices[i]);
  }
  return true;
}
function trailAction(r: Run, a: Action) {
  const t = r.route!;
  if (r.stage === 'fight' && a.type === 'aim' && r.battle?.x?.durability) {
    const x = r.battle.x;
    x.aim = !x.aim;
    r.note = x.aim ? '优先破坏装置' : '优先制止对手';
    return true;
  }
  if (r.stage === 'camp' && a.type === 'scout') {
    t.ward += 2;
    t.shield += 8;
    r.note = '已打探 · 开场护盾+8，免疫两张状态';
    path(r);
    return true;
  }
  if (t.event >= 0) {
    if (a.type !== 'story') return false;
    const id = t.event;
    if (!resolveStory(r, a.i, a.targets ?? [])) return false;
    if (id === 23) enter(r, r.choices[t.trial]);
    else trailMap(r, id !== 24);
    return true;
  }
  if (r.stage !== 'path') return false;
  if (a.type === 'enter') return chooseNode(r, a.i);
  if (t.market && a.type === 'leave') {
    r.note = '整备完成';
    path(r);
    return true;
  }
  if (!t.market && a.type === 'bush' && t.bush >= 0) {
    if (++t.bush === 3) {
      r.gold += 15;
      t.bush = -1;
      find(r, 8, '金松果 +15金');
    }
    return true;
  }
  if (!t.market && r.difficulty !== 'easy') return false;
  if (a.type === 'buy') return buy(r, a.slot, a.target);
  if (a.type === 'refresh' && !t.refreshed && r.gold >= 15) {
    r.gold -= 15;
    t.refreshed = true;
    t.stockSeed += 73123;
    r.shop = stock(r);
    r.note = '新货到站';
    return true;
  }
  if ((a.type === 'seeds' || a.type === 'hut') && t.cart && r.gold >= 10) {
    t.cart = false;
    r.gold -= 10;
    if (a.type === 'seeds') t.energy++;
    else t.shield += 10;
    return true;
  }
  return false;
}
function grove(r: Run) {
  r.stage = 'grove';
  const choices = shuffle(
    r,
    heroes.map((_, id) => id).filter((id) => r.chorus[id] < 3),
  );
  const priority =
    choices.find((i) => r.chorus[i] > 0) ??
    choices.find((i) => r.pack.some((c) => c.bird === i)) ??
    choices[0];
  r.grove = [priority, ...choices.filter((i) => i !== priority && !r.grove.includes(i)).slice(0, 2)];
}
export function playable(r: Run, c: Card) {
  return !!r.battle && r.battle.energy >= cost(r, c) && canUse(r, c);
}
export function advance(run: Run, action: Action) {
  const r = resolve(run, action);
  if (r !== run && r.route) {
    for (const [id, ok, msg] of [
      [30, r.pack.length <= 6, '独飞觉醒 · 轻装如羽'],
      [31, r.pack.length >= 18, '群栖成阵 · 百鸟齐鸣'],
    ] as const)
      if (ok && !r.route.found.includes(id)) {
        r.route.found.push(id);
        notice(r, msg);
      }
  }
  return r;
}

function leaveEncounter(r: Run) {
  if (r.route) {
    if (r.route.extraGear) {
      r.route.extraGear--;
      relicReward(r, !!r.battle?.boss);
    } else path(r);
    return;
  }
  if (r.wins % 3 === 2) r.stage = 'camp';
  else if (r.wins % 3 === 1) {
    r.stage = 'grove';
    const choices = shuffle(
      r,
      heroes.map((_, id) => id).filter((id) => r.chorus[id] < 3),
    );
    const priority =
      choices.find((i) => r.chorus[i] > 0) ?? choices.find((i) => r.pack.some((c) => c.bird === i))!;
    r.grove = [priority, ...choices.filter((i) => i !== priority && !r.grove.includes(i)).slice(0, 2)];
  } else path(r);
}

// All progression and random choices live in the run. The same saved state
// and the same action produce the same next hand, event and reward.
function resolve(run: Run, action: Action): Run {
  const i = 'i' in action ? action.i : -1;
  if (!Number.isInteger(i)) return run;
  const battle = run.battle;
  const r: Run = {
    ...run,
    route: run.route && {
      ...run.route,
      notice: '',
      found: run.route.found.slice(),
      seen: run.route.seen.slice(),
      track: run.route.track.slice(),
    },
    pack: run.pack.slice(),
    gear: run.gear.slice(),
    signals: [],
    harmony: [],
    chorus: run.chorus.slice(),
    battle: battle && {
      ...battle,
      x: battle.x && {
        ...battle.x,
        hits: [],
        flags: [],
        chain: battle.x.chain.slice(),
        names: battle.x.names.slice(),
        nest: battle.x.nest.slice(),
      },
      hand: battle.hand.slice(),
      used: battle.used.slice(),
      discard: battle.discard.slice(),
      deck: battle.deck.slice(),
    },
  };
  if (r.route && (r.stage === 'path' || r.route.event >= 0 || ['aim', 'scout'].includes(action.type)))
    return trailAction(r, action) ? r : run;
  if (run.stage === 'path' && action.type === 'buy') return buy(r, action.slot, action.target) ? r : run;
  if (action.type === 'skip' && ['opening', 'gear', 'grove'].includes(r.stage)) {
    r.trinkets = [];
    r.gold += skipGold;
    r.note = '跳过 · +' + skipGold + ' 金币';
    if (r.stage === 'opening') {
      if (r.route) trailMap(r, false);
      else {
        r.stage = 'path';
        r.shop = stock(r);
      }
    } else if (r.stage === 'grove') path(r);
    else leaveEncounter(r);
    return r;
  }
  if (run.stage === 'path' && action.type === 'enter' && run.choices[i]) {
    enter(r, run.choices[i]);
    return r;
  }
  if (run.stage === 'fight' && battle) {
    if (action.type === 'end') {
      endTurn(r);
      return r;
    }
    if (action.type === 'play' && battle.hand[i] && playable(run, battle.hand[i])) {
      const id = battle.hand[i].bird === 2 ? battle.prior?.bird : battle.hand[i].bird;
      const targeted = needsTarget(id ?? -1);
      if (
        targeted &&
        (action.target === undefined ||
          !Number.isInteger(action.target) ||
          !battle.hand[action.target] ||
          action.target === i)
      )
        return run;
      play(r, i, targeted ? action.target : undefined);
      return r;
    }
  }
  if (run.stage === 'reward' && ['take', 'flock', 'remove'].includes(action.type)) {
    if (action.type === 'flock') {
      r.pack.push(...r.rewards);
      r.note = '结群 · 招募 3 张鸟牌';
    } else if (action.type === 'remove') {
      if (!canRelease(r, i)) return run;
      r.note = '放归了' + cardInfo(r.pack[i]).name;
      r.pack.splice(i, 1);
    } else if (i === -1) {
      restore(r, 5);
      r.note = '稍作休整，恢复 5 点体力';
    } else if (run.rewards[i]) {
      const card = run.rewards[i];
      r.pack.push(card);
      r.note = cardInfo(card).name + ' 加入了牌组';
    } else return run;
    r.rewards = [];
    if (r.route?.extraReward) {
      r.route.extraReward--;
      r.rewards = [0, 1, 2].map(() => ({ bird: nextSkill(r), plus: true }));
      return r;
    }
    if (earnsBond(r)) {
      if (r.route) r.route.bonus = false;
      relicReward(r, false);
    } else leaveEncounter(r);
    return r;
  }
  if ((run.stage === 'gear' || run.stage === 'opening') && action.type === 'equip' && run.trinkets[i]) {
    const id = run.trinkets[i];
    if (has(run, id)) return run;
    r.gear.push(id);
    const bird = bondedBird(id);
    const companion = bird !== null && !r.pack.some((c) => c.bird === bird);
    if (companion) r.pack.push(plain(bird));
    r.note =
      '遗物 · ' +
      keepsakes[id].name +
      (companion ? '　' + speciesNames[bird] + '入队' : '') +
      '　' +
      keepsakes[id].text;
    r.trinkets = [];
    if (run.stage === 'opening') {
      if (r.route) trailMap(r, false);
      else {
        r.stage = 'path';
        r.shop = stock(r);
      }
    } else leaveEncounter(r);
    return r;
  }
  if (run.stage === 'grove' && action.type === 'tune' && i >= 0 && i < 3 && r.chorus[r.grove[i]] < 3) {
    attune(r, r.grove[i]);
    path(r);
    return r;
  }
  if (run.stage === 'camp') {
    if (action.type === 'rest') {
      restore(r, Math.ceil(r.max * (r.route && r.hp < 0.3 * r.max ? 0.42 : 0.32)));
      r.note = '体力恢复，准备拦截头目';
    } else if (action.type === 'train' && r.pack[i] && !r.pack[i].plus) {
      r.pack[i] = { ...r.pack[i], plus: true };
      r.note =
        '已强化 · ' + cardInfo(r.pack[i]).name + '　' + upgradeChanges(r.pack[i].bird, r.gear).join('　');
    } else if (action.type === 'remove' && canRelease(r, i)) {
      r.note = '放归了' + cardInfo(r.pack[i]).name;
      r.pack.splice(i, 1);
    } else return run;
    path(r);
    return r;
  }
  return run;
}

const saveKey = 'qingyi.ranger.v1';
// A damaged save must not leave the player with an empty route or corrupt
// a future reshuffle. This check also covers the piles outside the visible hand.
const integer = (n: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const validCard = (card: Card) => !!card && integer(card.bird, 0, 174) && typeof card.plus === 'boolean';
const validPile = (cards: Card[]) => Array.isArray(cards) && cards.every(validCard);
const validGear = (list: Keepsake[]) =>
  Array.isArray(list) &&
  list.every((k) => typeof k === 'string' && Object.hasOwn(keepsakes, k)) &&
  new Set(list).size === list.length;
function validBattle(r: Run, b: Battle) {
  if (
    !integer(b.id, 0, rivals.length - 1) ||
    !integer(b.intent, 0, rivals[b.id].pattern.length - 1) ||
    !integer(b.enteredWith, 1, r.max) ||
    !integer(b.round, 1) ||
    !integer(b.max, 1) ||
    !integer(b.hp, 0, b.max) ||
    (r.stage === 'fight') !== b.hp > 0
  )
    return false;
  if (
    ![b.energy, b.block, b.shield, b.attack, b.power, b.strength, b.weak, b.marks, b.thorns, b.played].every(
      (n) => integer(n),
    ) ||
    ![b.elite, b.boss, b.double, b.copied, b.hit, b.protected, b.watching, b.singing, b.echoed].every(
      (x) => typeof x === 'boolean',
    )
  )
    return false;
  if (b.prior !== null && (!validCard(b.prior) || b.prior.bird === 2)) return false;
  const piles = [b.hand, b.used, b.discard, b.deck];
  if (!piles.every(validPile) || b.hand.length > handLimit || b.used.length !== b.played) return false;
  if (r.route) {
    const x = b.x;
    if (
      !x ||
      !validPile(x.nest) ||
      ![x.total, x.debt, x.ward, x.stun, x.probe, x.progress, x.blocks, x.draws].every((n) => integer(n)) ||
      ![x.hits, x.flags, x.chain, x.names].every(Array.isArray) ||
      !integer(x.phase, 1, 3) ||
      !integer(x.stance, 0, 2) ||
      !integer(x.device, 0, 3) ||
      !integer(x.durability, 0, 25)
    )
      return false;
    x.captainTriggers ??= 0;
    x.markedThisTurn ??= b.used.some((c) => !!cardInfo(c).effect.mark);
    if (!integer(x.captainTriggers, 0, b.played) || typeof x.markedThisTurn !== 'boolean') return false;
    if (r.stage === 'fight') {
      const permanent = [
        b.hand,
        b.deck,
        b.discard,
        b.used.filter((c) => c.bird !== 153 && !isStatus(c.bird)),
        x.nest,
      ]
        .flat()
        .filter((c) => !c.temporary && !isStatus(c.bird));
      const tally = (a: Card[]) =>
        a
          .map((c) => c.bird * 2 + Number(c.plus))
          .sort()
          .join();
      if (tally(permanent) !== tally(r.pack)) return false;
    }
    return true;
  }
  const signature = (list: Card[]) =>
    list
      .map((c) => 2 * c.bird + Number(c.plus))
      .sort((a, b) => a - b)
      .join(',');
  // A non-boss relic is picked after recruitment and before the next route.
  const inPlay = piles.flat();
  if (r.stage === 'gear' && !b.boss) {
    const delta = r.pack.length - inPlay.length;
    if (delta === -1) {
      const remaining = inPlay.slice();
      return r.pack.every((c) => {
        const idx = remaining.findIndex((x) => x.bird === c.bird && x.plus === c.plus);
        if (idx < 0) return false;
        remaining.splice(idx, 1);
        return true;
      });
    }
    if (delta === 1 || delta === 3) return signature(inPlay) === signature(r.pack.slice(0, -delta));
  }
  return signature(inPlay) === signature(r.pack);
}
export function readRun(): Run | null {
  try {
    return restoreRun(JSON.parse(localStorage.getItem(saveKey) ?? 'null'));
  } catch {
    return null;
  }
}
export function restoreRun(value: unknown): Run | null {
  try {
    const r = value as Run;
    // Old human leaders pass command to the species of their starting relic.
    // Only translate once, including the three avian slots introduced in 3.2.1.
    if (r && r.roster === undefined) {
      if (!integer(r.hero, 0, 5)) return null;
      r.hero = [3, 0, 2, 0, 1, 2][r.hero];
      r.roster = 2;
    }
    if (
      !r ||
      r.roster !== 2 ||
      !integer(r.hero, 0, heroes.length - 1) ||
      !Object.hasOwn(difficulty, r.difficulty) ||
      !['opening', 'fight', 'path', 'camp', 'grove', 'gear', 'reward'].includes(r.stage) ||
      typeof r.note !== 'string' ||
      !integer(r.wins, 0, r.route ? 12 : 8) ||
      !integer(r.seed, 1, 2147483646) ||
      !integer(r.score) ||
      !integer(r.eliteWins, 0, r.wins) ||
      !integer(r.max, 1) ||
      !integer(r.hp, 1, r.max)
    )
      return null;
    if (
      !validPile(r.pack) ||
      r.pack.some((c) => c.bird >= (r.route ? 168 : 150) || c.temporary) ||
      (r.route &&
        (!integer(r.route.step, 0, 14) ||
          !integer(r.route.event, -1, 24) ||
          ![r.route.track, r.route.seen, r.route.found, r.route.photos].every(Array.isArray) ||
          ![
            r.route.removals,
            r.route.extraGear,
            r.route.extraReward,
            r.route.shield,
            r.route.ward,
            r.route.energy,
            r.route.draw,
            r.route.fury,
            r.route.curse,
          ].every((n) => integer(n)) ||
          (r.stage === 'path' && r.route.market && (!r.shop?.length || r.route.event !== -1)) ||
          (r.route.event >= 0 && (r.route.event === 24 ? r.stage !== 'opening' : r.stage !== 'path')) ||
          (r.stage === 'path' &&
            r.route.track.length !== r.route.step + Number(r.route.market || r.route.event >= 0)) ||
          r.route.track.length < r.route.step ||
          r.route.track.length > r.route.step + 1 ||
          r.route.track.some((idx, n) => !reachable({ ...r.route!, step: n }, idx)) ||
          (r.stage === 'path' && r.choices.length !== network[r.route.step % 5].length))) ||
      r.pack.length < minDeck ||
      !validPile(r.rewards) ||
      !validGear(r.gear) ||
      !validGear(r.trinkets) ||
      !Array.isArray(r.choices) ||
      !r.choices.length ||
      !r.choices.every((c) => integer(c.id, 0, rivals.length - 1) && typeof c.elite === 'boolean')
    )
      return null;
    if (r.chorus === undefined) {
      r.chorus = [0, 0, 0];
      r.harmony = [];
      r.pressure = 0;
      r.firstFoe = -1;
      if (r.battle)
        Object.assign(r.battle, { watching: false, singing: false, echoed: false, enteredWith: r.hp });
    }
    if (Array.isArray(r.chorus) && r.chorus.length === 3) r.chorus.push(...Array(heroes.length - 3).fill(0));
    if (r.grove === undefined) r.grove = r.stage === 'grove' ? [0, 1, 2] : [];
    if (
      !Array.isArray(r.grove) ||
      !r.grove.every((id) => integer(id, 0, heroes.length - 1)) ||
      new Set(r.grove).size !== r.grove.length ||
      (r.stage === 'grove' && r.grove.length !== 3)
    )
      return null;
    if (
      r.stage === 'opening' &&
      (r.wins || r.battle || r.trinkets.length !== 3 || r.trinkets.some((k) => bondedBird(k) === null))
    )
      return null;
    if (
      !Array.isArray(r.chorus) ||
      r.chorus.length !== heroes.length ||
      !r.chorus.every((v) => integer(v, 0, 3)) ||
      (!r.route &&
        r.chorus.reduce((s, n) => s + n, 0) > Math.ceil(r.wins / 3) - Number(r.stage === 'grove')) ||
      !Array.isArray(r.harmony) ||
      !r.harmony.every((t) => typeof t === 'string') ||
      !integer(r.pressure, -2, 3) ||
      !integer(r.firstFoe, -1, rivals.length - 1) ||
      (!r.route && r.stage === 'grove' && r.wins % 3 !== 1)
    )
      return null;
    if (r.trinkets.some((id) => has(r, id))) return null;
    // 3.0 saves predate starting relics. Restore the original companion bond.
    if (!r.gear.includes(startingRelic(r.hero))) r.gear.unshift(startingRelic(r.hero));
    if (!Array.isArray(r.signals)) r.signals = [];
    if (r.signals.some((s) => !s || !r.gear.includes(s.id) || typeof s.text !== 'string')) return null;
    if (r.stage === 'path' && r.battle !== null) return null;
    if (r.gold === undefined && r.shop === undefined) {
      r.gold = 60 + 30 * r.wins;
      r.shop = r.stage === 'path' ? stock(r) : [];
    }
    if (
      !integer(r.gold) ||
      !Array.isArray(r.shop) ||
      r.shop.length > 8 ||
      r.shop.some(
        (s) =>
          !s ||
          !integer(s.price, 1) ||
          typeof s.sold !== 'boolean' ||
          (s.type === 'card'
            ? !validCard(s.card)
            : s.type === 'relic'
              ? !validGear([s.id])
              : !['train', 'remove', 'heal'].includes(s.type)),
      )
    )
      return null;
    if ((r.stage === 'reward' && r.rewards.length !== 3) || (r.stage === 'gear' && r.trinkets.length !== 3))
      return null;
    // Camp follows recruitment: the pack can already include a newly
    // recruited bird which was not in the previous fight.
    if (
      r.stage !== 'opening' &&
      r.stage !== 'path' &&
      r.stage !== 'camp' &&
      r.stage !== 'grove' &&
      (!r.battle || !validBattle(r, r.battle))
    )
      return null;
    if (
      !r.route &&
      (r.stage === 'camp' || r.stage === 'grove') &&
      (!r.battle || !integer(r.battle.id, 0, rivals.length - 1))
    )
      return null;
    return r;
  } catch {
    return null;
  }
}
export function saveRun(r: Run | null) {
  try {
    if (r) recordBook(r);
    if (!r || r.stage === 'lost' || r.stage === 'won') localStorage.removeItem(saveKey);
    else localStorage.setItem(saveKey, JSON.stringify(r));
    return true;
  } catch {
    return false;
  }
}
