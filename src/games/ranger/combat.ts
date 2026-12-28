import { plain, cardInfo, rivals, speciesOf, type Card, type Effects } from './cards';
import { isStatus, retained, exhausts, needsTarget } from './techniques';
import type { Run, Battle } from './engine';
import { find, notice, roll, pick, surprise } from './trail';

export const devices = ['', '铁丝鸟笼', '干扰音箱', '加固车锁'];
export const deviceHp = [0, 20, 18, 25];
export function combat() {
  return {
    captainTriggers: 0,
    markedThisTurn: false,
    phase: 1,
    device: 0,
    durability: 0,
    aim: false,
    charging: false,
    burst: false,
    progress: 0,
    stun: 0,
    stance: 0,
    nest: [] as Card[],
    cleared: false,
    probe: 0,
    silence: false,
    debt: 0,
    noise: false,
    ward: 0,
    reverse: false,
    total: 0,
    chain: [] as number[],
    rainbow: false,
    mult: false,
    red: false,
    draws: 0,
    blocks: 0,
    names: [] as number[],
    hits: [] as number[],
    flags: [] as string[],
    revenge: false,
  };
}
export type Combat = ReturnType<typeof combat>;
export function flag(b: Battle, v: string) {
  if (b.x && !b.x.flags.includes(v)) b.x.flags.push(v);
}
export function spawn(b: Battle, id: number) {
  const x = b.x!;
  x.device = id;
  x.durability = deviceHp[id];
}
export function insert(r: Run, id: number, n: number, deck = false) {
  const b = r.battle!,
    x = b.x!;
  for (let i = 0; i < n; i++) {
    if (x.ward) {
      x.ward--;
      continue;
    }
    if (deck) b.deck.splice(Math.floor(roll(r) * (b.deck.length + 1)), 0, plain(id));
    else b.discard.push(plain(id));
  }
}
export function aid(b: Battle, id: number) {
  const c = { ...plain(id), temporary: true, free: id < 72 };
  if (b.hand.length < 7) b.hand.push(c);
  else b.deck.push(c);
}
export function setup(r: Run) {
  const b = r.battle!,
    t = r.route!,
    x = (b.x = combat());
  x.revenge = t.revenge;
  b.attack += t.fury;
  b.marks += t.mark;
  x.ward = t.ward;
  if (b.id === 0 || b.id === 5 || b.id === 3) spawn(b, b.id === 0 ? 1 : b.id === 5 ? 2 : 3);
  if (r.difficulty !== 'easy') {
    if (b.id === 2) insert(r, 169, 2, true);
    if (b.id === 8) b.shield = 16;
  }
  insert(r, 168, t.curse, true);
  t.curse = t.fury = t.mark = t.ward = 0;
  t.scout = false;
}
export function stance(r: Run, id: number) {
  const b = r.battle!,
    x = b.x!;
  if (x.stance === id) return false;
  const exit = x.stance === 2;
  x.stance = id;
  if (exit) b.energy++;
  flag(b, ['exit', 'dive', 'soar'][id]);
  return exit;
}
export function nest(r: Run, c: Card) {
  const b = r.battle!,
    x = b.x!;
  x.nest.push(c);
  flag(b, 'nest');
  if (isStatus(c.bird)) x.cleared = true;
  if (r.route!.branch && !c.temporary) aid(b, Math.floor(roll(r) * 72));
}
export function canUse(r: Run, card: Card) {
  const b = r.battle!,
    x = b.x;
  if (!x) return true;
  const id = card.bird === 2 ? b.prior?.bird : card.bird;
  return (
    card.bird !== 169 &&
    card.bird !== 170 &&
    !(
      x.silence &&
      (cardInfo(card).kind === 'attack' || (id !== undefined && cardInfo(plain(id)).kind === 'attack'))
    ) &&
    !(id === 165 && r.hp <= 4) &&
    !(needsTarget(id ?? -1) && b.hand.length < 2)
  );
}
export function prepare(r: Run, subject: Card | null, base: Effects, target: Card | undefined) {
  const b = r.battle!,
    x = b.x!,
    e = { ...base };
  if (!subject) return e;
  const u = subject.twice ? 2 : Number(subject.plus);
  switch (subject.bird) {
    case 152:
      if (x.stance === 1) e.guard = 6 + 3 * u;
      else if (x.stance === 2) e.hit = 9 + 4 * u;
      if (stance(r, 0)) e.draw = (e.draw ?? 0) + 1;
      break;
    case 154:
      if (target) nest(r, target);
      break;
    case 155:
      e.hit = Math.min(x.nest.length, 10) * (5 + 2 * u);
      break;
    case 157:
      x.probe = Math.max(x.probe, 4 + 2 * u);
      break;
    case 158:
      if (x.cleared) {
        e.focus = 1;
        e.weaken = 1;
      }
      break;
    case 159:
      if (b.played === 1) {
        e.pierce = true;
        e.mark = 3;
        e.draw = 1;
      }
      break;
    case 160:
      if (!b.energy || !b.hand.length) {
        e.hit = 24 + 7 * u;
        e.guard = 8;
      }
      break;
    case 161:
      if (target) {
        b.discard.push({ ...target, held: 0 });
        if (cardInfo(target).kind === 'attack') e.power = (e.power ?? 0) + 2 + u;
      }
      break;
    case 162:
      e.hit = (e.hit ?? 0) + (subject.held ?? 0) * (10 + 2 * u);
      break;
    case 163:
      e.thorns = (e.thorns ?? 0) + (subject.held ?? 0) * (8 + 2 * u);
      break;
    case 164:
      if (x.charging || (!x.burst && !x.stun && ['hide', 'wind'].includes(rivals[b.id].pattern[b.intent]))) {
        e.hit! *= 2;
        e.pierce = true;
      }
      break;
    case 165:
      r.hp -= 4;
      break;
    case 166:
      x.debt++;
      break;
    case 167:
      x.silence = true;
      break;
    case 172:
      x.stun = 1;
      break;
    case 173:
      x.reverse = true;
      break;
  }
  return e;
}
export function beforePlay(r: Run, card: Card, paid: number, e: Effects) {
  const b = r.battle!,
    x = b.x!,
    t = r.route!;
  x.noise = false;
  x.total++;
  if (card.bird === 2 && b.prior) flag(b, 'echo');
  if (card.bird === 171) flag(b, 'sling');
  if (card.bird === 172) flag(b, 'joker');
  if (card.bird === 174) flag(b, 'laser');
  if (exhausts(card.bird) || card.temporary) nest(r, card);
  if (t.photos.includes(speciesOf(card.bird)) && !t.found.includes(18)) t.found.push(18);
  x.chain.push(paid);
  x.names.push(card.bird);
  if (
    !x.rainbow &&
    !t.found.includes(4) &&
    (new Set(x.chain).size >= 5 || x.chain.slice(-3).join() === '0,1,2')
  ) {
    x.rainbow = x.mult = true;
    find(r, 4, '下一击 ×1.5');
  }
  if (
    !x.red &&
    b.played === 5 &&
    cardInfo(card).kind === 'attack' &&
    !t.found.includes(13) &&
    surprise(r, 0.11)
  ) {
    x.red = true;
    e.hit = (e.hit ?? 0) + 10;
    find(r, 13, '+10');
  }
  x.draws = e.draw ? x.draws + 1 : 0;
  if (e.guard) x.blocks++;
  if (
    !t.found.includes(21) &&
    (x.blocks === 3 || x.names.filter((n) => n === card.bird).length === 3) &&
    surprise(r, 0.04)
  ) {
    const n = x.blocks === 3 ? 6 : 8;
    b.block += n;
    find(r, 21, '护盾 +' + n);
  }
  if (b.id === 4 && b.played === 12 && !t.found.includes(2)) {
    find(r, 2, '好快的翅膀……可惜钟响了！+30金');
    r.gold += 30;
  }
  if (b.played === 10 && !t.found.includes(32)) {
    t.found.push(32);
    notice(r, '林间交响 · 满分节拍');
  }
}
export function afterPlay(r: Run, card: Card) {
  const b = r.battle!,
    x = b.x!;
  if (r.difficulty !== 'easy' && b.hp > 0) {
    if (b.id === 1 && cardInfo(card).kind === 'tactic') {
      b.attack += 2;
      r.harmony.push('掏巢人攻+2');
    }
    if (b.id === 4 && x.total % 6 === 0) {
      b.attack += 2;
      b.shield += 10;
      r.harmony.push('反制 · 盾+10 攻+2');
    }
  }
}
export function phase(r: Run) {
  const b = r.battle!,
    x = b.x!;
  if (!b.hp) return;
  if (b.id === 4 && x.phase === 1 && b.hp * 2 <= b.max) {
    x.phase = 2;
    spawn(b, 1);
    notice(r, '鸟笼出现 · 点笼切换目标');
  }
  if (r.difficulty === 'easy') return;
  if (b.id === 7 && x.charging && x.progress >= 26) {
    x.charging = false;
    x.stun = 2;
    flag(b, 'break');
    notice(r, '蓄力打断 · 眩晕');
  }
  if (b.id === 8) {
    if (x.phase === 1 && b.hp <= 0.6 * b.max) {
      x.phase = 2;
      insert(r, 168, 3, true);
      notice(r, '撒网 · 三连击');
    }
    if (x.phase === 2 && b.hp <= 0.25 * b.max) {
      x.phase = 3;
      b.attack += 4;
      notice(r, '最后反扑 · 易伤25%');
    }
  }
}
export function hit(r: Run, amount: number, pierce = false, counter = false) {
  const b = r.battle!,
    x = b.x!,
    t = r.route!,
    rules = r.difficulty !== 'easy';
  if (!counter) {
    if (x.mult) {
      amount = Math.round(amount * 1.5);
      x.mult = false;
      flag(b, 'rainbow');
    }
    if (x.stance === 1) amount = Math.round(amount * 1.5);
  }
  if (x.aim && x.durability && !counter) {
    const dealt = Math.min(amount, x.durability);
    x.durability -= dealt;
    x.hits.push(dealt);
    if (!x.durability) {
      x.aim = false;
      flag(b, 'break');
      if (x.device === 1) {
        r.gold += 20;
        b.weak++;
        if (!t.found.includes(5) && surprise(r, 0.12)) {
          aid(b, 171);
          find(r, 5);
        } else
          aid(
            b,
            pick(
              r,
              [3, 4, 9, 11, 62, 63].filter((id) => !!cardInfo(plain(id)).effect.hit),
            ),
          );
        notice(r, '破笼 · +20金 · 援军入手');
        if (b.boss && !t.found.includes(17) && surprise(r, 0.25)) {
          find(r, 17, '齐射15');
          flag(b, 'squad');
          hit(r, 15, true, true);
        }
      } else notice(r, x.device === 3 ? '开锁 · 易伤35%' : '音箱已关闭');
    }
    return;
  }
  if (b.id === 3 && !x.durability) amount = Math.round(amount * 1.35);
  if (b.id === 8 && x.phase === 3) amount = Math.round(amount * 1.25);
  if (rules && b.id === 3 && !pierce && !counter && x.durability) amount = Math.min(12, amount);
  if (pierce && b.shield) {
    flag(b, 'break');
    b.shield = 0;
  }
  const blocked = counter ? 0 : Math.min(b.shield, amount);
  b.shield -= blocked;
  if (blocked && !b.shield) flag(b, 'break');
  const dealt = Math.min(b.hp, amount - blocked);
  b.hp -= dealt;
  x.hits.push(dealt);
  r.score += Math.min(35, dealt);
  if (x.charging) x.progress += dealt;
  if (rules && !pierce && !counter && (b.id === 6 || (b.id === 8 && x.phase === 1))) {
    r.hp = Math.max(0, r.hp - 2);
    flag(b, 'reflect');
  }
  phase(r);
}
export function prepareTurn(r: Run) {
  const b = r.battle!,
    x = b.x!,
    t = r.route!;
  x.chain = [];
  x.captainTriggers = 0;
  x.markedThisTurn = false;
  x.draws = x.blocks = 0;
  x.noise = x.reverse = x.silence = x.cleared = false;
  b.energy = Math.max(0, b.energy - x.debt);
  x.debt = 0;
  if (t.chime && r.pack.length <= 8) b.block += 3;
  if (b.round === 1) {
    b.energy += t.energy;
    b.block += t.shield + (t.wind ? 8 : 0);
    if (t.wind) t.wind--;
    t.energy = t.shield = 0;
    if (t.guest) {
      aid(b, t.guest);
      t.guest = 0;
    }
  }
  x.charging = b.id === 7 && b.round % 2 === 0 && r.difficulty !== 'easy' && !x.stun;
  x.progress = 0;
  if (r.hp < r.max * 0.25 && !t.found.includes(12) && surprise(r, 0.09)) {
    aid(b, 172);
    find(r, 12);
  }
}
export function cleanup(r: Run) {
  const b = r.battle!,
    x = b.x!;
  if (x.stun) {
    x.stun--;
    x.burst = false;
  } else if (x.burst) {
    insert(r, 170, 2);
    x.burst = false;
  } else if (x.charging) x.burst = true;
  x.charging = false;
  if (x.durability) {
    if (x.device === 2) insert(r, 170, 1);
    else b.shield += x.device === 1 ? 6 : 12;
  }
  if (b.id === 2 && b.round % 2 === 0 && r.difficulty !== 'easy') insert(r, 169, 1);
  if (b.id === 8 && x.phase === 3) b.attack += 4;
  const hand = b.hand.splice(0);
  for (const c of b.used.splice(0)) if (!exhausts(c.bird) && !c.temporary) b.discard.push({ ...c, held: 0 });
  for (const c of hand) {
    if (c.bird === 170) nest(r, c);
    else if (retained(c.bird) || c.retain) {
      b.hand.push({ ...c, held: Math.min(c.bird === 162 ? 3 : 999, (c.held ?? 0) + 1) });
      flag(b, 'retain');
    } else b.discard.push(c);
  }
  return hand.filter((c) => c.bird === 168).length;
}
