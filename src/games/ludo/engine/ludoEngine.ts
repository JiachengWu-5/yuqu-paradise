/**
 * Aeroplane Chess / Ludo (飞行棋) pure engine.
 * Authentic Chinese 飞行棋 rules:
 * - 4 colors (0=红/玩家, 1=黄/AI, 2=蓝/AI, 3=绿/AI), 4 planes each.
 * - 52-cell cyclic outer track (color = idx % 4).
 * - Start track indices: Red=0, Yellow=13, Blue=26, Green=39.
 * - Entry to home lane after stepping 50 cells around outer track (at 50, 11, 24, 37).
 * - 6-step home runway (0..5; step 5 = finished center!).
 * - Takeoff on 6 (or 5/6 quick mode), extra roll on 6 (max 2 consecutive extras).
 * - Same-color landing jump (+4), Super Flight shortcut (+12 across board!), capture kicks enemy to hangar.
 */
export type LudoColor = 0 | 1 | 2 | 3; // 0: 红, 1: 黄, 2: 蓝, 3: 绿

export const LUDO_COLORS: ReadonlyArray<{
  name: string;
  hex: string;
  dark: string;
  light: string;
  startTrack: number;
  homeEntryTrack: number;
}> = [
  { name: '夜鹭队', hex: '#ef4444', dark: '#991b1b', light: '#fecaca', startTrack: 0, homeEntryTrack: 50 },
  { name: '红耳鹎队', hex: '#eab308', dark: '#a16207', light: '#fef08a', startTrack: 13, homeEntryTrack: 11 },
  { name: '八哥队', hex: '#3b82f6', dark: '#1d4ed8', light: '#bfdbfe', startTrack: 26, homeEntryTrack: 24 },
  { name: '翠鸟队', hex: '#22c55e', dark: '#15803d', light: '#bbf7d0', startTrack: 39, homeEntryTrack: 37 },
];

export interface LudoPlane {
  readonly id: number; // 0..3 per player
  readonly owner: LudoColor;
  /** -1 = hangar, 0..50 = steps traveled from player's startTrack on outer ring, 51..56 = home lane (56=finished!) */
  readonly progress: number;
}

export interface LudoMoveOutcome {
  planeId: number;
  events: string[];
  tookOff: boolean;
  jumped: boolean;
  superFlight: boolean;
  tailwind?: boolean;
  capturedCount: number;
  finishedNow: boolean;
}

export interface LudoState {
  phase: 'roll' | 'choose_plane' | 'finished';
  quickTakeoff: boolean; // true: 5 or 6 takes off; false: only 6
  currentSeat: LudoColor;
  lastDice: number | null;
  bonusCount: number; // consecutive 6s rolled
  planes: LudoPlane[][]; // [4][4]
  movablePlaneIds: number[];
  winner: LudoColor | null;
  lastEvent: string;
  log: string[];
  matchId: number;
  hangarMisses: number[];
  skillCooldown: number[];
  frozenSeat: LudoColor | null;
}

export const LUDO_SKILLS: ReadonlyArray<{ name: string; desc: string }> = [
  { name: '夜栖定身', desc: '令下一位对手停飞一回合' },
  { name: '颊羽微调', desc: '将本次点数 ±1（限 1–6）' },
  { name: '拟声跃迁', desc: '让一只已起飞的鸟向前跃 3 格' },
  { name: '翠羽顺风', desc: '本回合额外前进 1 格' },
];

export const OUTER_LEN = 52;
export const MAX_OUTER_PROGRESS = 50;
export const FINISH_PROGRESS = 56; // 51,52,53,54,55,56 (6 steps in home lane; 56 = arrived!)
export const TAILWIND_TRACKS = new Set([6, 19, 32, 45]);

export function planeTrackIndex(owner: LudoColor, progress: number): number | null {
  if (progress < 0 || progress > MAX_OUTER_PROGRESS) return null;
  return (LUDO_COLORS[owner].startTrack + progress) % OUTER_LEN;
}

export function createLudoState(quickTakeoff = true, matchId = 1): LudoState {
  const planes: LudoPlane[][] = ([0, 1, 2, 3] as LudoColor[]).map((owner) =>
    [0, 1, 2, 3].map((id) => ({ id, owner, progress: -1 })),
  );
  return {
    phase: 'roll',
    quickTakeoff,
    currentSeat: 0,
    lastDice: null,
    bonusCount: 0,
    planes,
    movablePlaneIds: [],
    winner: null,
    lastEvent: '掷骰子，准备起飞',
    log: ['夜鹭先飞，四只鸟先到越冬地获胜。'],
    matchId,
    hangarMisses: [0, 0, 0, 0],
    skillCooldown: [0, 0, 0, 0],
    frozenSeat: null,
  };
}

function missesOf(state: LudoState) {
  return state.hangarMisses ?? [0, 0, 0, 0];
}
function skillsOf(state: LudoState) {
  return state.skillCooldown ?? [0, 0, 0, 0];
}
function waitingInHangar(state: LudoState, seat: LudoColor) {
  return state.planes[seat].every((p) => p.progress === -1 || p.progress >= FINISH_PROGRESS);
}

export function getMovablePlaneIds(
  state: LudoState,
  seat: LudoColor,
  dice: number,
): number[] {
  const ids: number[] = [];
  for (const p of state.planes[seat]) {
    if (p.progress >= FINISH_PROGRESS) continue;
    if (p.progress === -1) {
      if (dice === 6 || (state.quickTakeoff && dice === 5)) ids.push(p.id);
    } else {
      ids.push(p.id);
    }
  }
  return ids;
}

export function rollLudoDice(state: LudoState, forcedDice = 0): LudoState {
  if (state.phase !== 'roll') return state;
  const seat = state.currentSeat;
  if (state.frozenSeat === seat) {
    const nextSeat = ((seat + 1) % 4) as LudoColor;
    const skillCooldown = skillsOf(state).map((n, i) => (i === seat ? Math.max(0, n - 1) : n));
    const msg = `${LUDO_COLORS[seat].name}被定身，本回合停飞`;
    return {
      ...state,
      frozenSeat: null,
      currentSeat: nextSeat,
      bonusCount: 0,
      skillCooldown,
      lastEvent: msg,
      log: [msg, ...state.log].slice(0, 12),
    };
  }
  let dice =
    forcedDice >= 1 && forcedDice <= 6
      ? forcedDice
      : Math.floor(Math.random() * 6) + 1;
  const hangarMisses = [...missesOf(state)];
  let pity = false;
  if (waitingInHangar(state, seat) && getMovablePlaneIds(state, seat, dice).length === 0) {
    hangarMisses[seat] += 1;
    if (hangarMisses[seat] >= 3) {
      dice = 6;
      hangarMisses[seat] = 0;
      pity = true;
    }
  } else {
    hangarMisses[seat] = 0;
  }
  const movable = getMovablePlaneIds(state, seat, dice);
  const name = LUDO_COLORS[seat].name;

  if (movable.length === 0) {
    const nextSeat = ((seat + 1) % 4) as LudoColor;
    const msg = `${name} ${dice} 点，等待起飞`;
    return {
      ...state,
      hangarMisses,
      lastDice: dice,
      currentSeat: nextSeat,
      bonusCount: 0,
      movablePlaneIds: [],
      phase: 'roll',
      lastEvent: msg,
      log: [msg, ...state.log].slice(0, 12),
    };
  }

  const msg = pity ? `${name}连续未起飞，顺风补发 6 点` : `${name}掷出 ${dice} 点`;
  return {
    ...state,
    hangarMisses,
    lastDice: dice,
    movablePlaneIds: movable,
    phase: 'choose_plane',
    lastEvent: msg,
    log: [msg, ...state.log].slice(0, 12),
  };
}

export function nudgeLudoDice(state: LudoState, delta: -1 | 1): LudoState {
  if (state.phase !== 'choose_plane' || state.lastDice == null) return state;
  if (state.currentSeat !== 1 || (skillsOf(state)[1] ?? 0) > 0) return state;
  const dice = Math.max(1, Math.min(6, state.lastDice + delta));
  const movable = getMovablePlaneIds(state, 1, dice);
  if (!movable.length) return state;
  const skillCooldown = [...skillsOf(state)];
  skillCooldown[1] = 4;
  const msg = `红耳鹎将点数调整为 ${dice}`;
  return { ...state, lastDice: dice, movablePlaneIds: movable, skillCooldown, lastEvent: msg, log: [msg, ...state.log].slice(0, 12) };
}

export function castLudoSkill(state: LudoState): LudoState {
  const seat = state.currentSeat;
  if ((skillsOf(state)[seat] ?? 0) > 0 || state.phase === 'finished') return state;
  const skillCooldown = [...skillsOf(state)];
  skillCooldown[seat] = 4;
  if (seat === 0) {
    const target = ((seat + 1) % 4) as LudoColor;
    const msg = '夜鹭施展夜栖定身，下一位对手停飞一回合';
    return { ...state, frozenSeat: target, skillCooldown, lastEvent: msg, log: [msg, ...state.log].slice(0, 12) };
  }
  if (seat === 1) return nudgeLudoDice({ ...state, skillCooldown: skillsOf(state) }, 1);
  if (seat === 2 || seat === 3) {
    const planes = state.planes.map((arr) => arr.map((p) => ({ ...p })));
    const flyers = planes[seat]
      .filter((p) => p.progress >= 0 && p.progress < FINISH_PROGRESS)
      .sort((a, b) => b.progress - a.progress);
    const flyer = flyers[0];
    if (!flyer) return state;
    const delta = seat === 2 ? 3 : 1;
    const nextProgress = Math.min(FINISH_PROGRESS, flyer.progress + delta);
    planes[seat][flyer.id] = { ...flyer, progress: nextProgress };
    let capturedCount = 0;
    if (nextProgress <= MAX_OUTER_PROGRESS) {
      const destIdx = planeTrackIndex(seat, nextProgress)!;
      capturedCount = captureAtTrack(planes, seat, destIdx);
    }
    const baseMsg = seat === 2 ? '八哥拟声跃迁，前进 3 格' : '翠鸟唤来顺风，前进 1 格';
    const extras: string[] = [];
    if (capturedCount > 0) extras.push(`抢先占位 ×${capturedCount}`);
    if (nextProgress === FINISH_PROGRESS) extras.push(`${flyer.id + 1} 号抵达越冬地`);
    const allDone = planes[seat].every((p) => p.progress >= FINISH_PROGRESS);
    const msg = allDone
      ? `${baseMsg}，${LUDO_COLORS[seat].name}完成迁徙，夺得冠军`
      : [baseMsg, ...extras].join(' · ');
    const movablePlaneIds =
      state.phase === 'choose_plane' && state.lastDice != null
        ? getMovablePlaneIds({ ...state, planes }, seat, state.lastDice)
        : state.movablePlaneIds;
    return {
      ...state,
      planes,
      skillCooldown,
      movablePlaneIds: allDone ? [] : movablePlaneIds,
      phase: allDone ? 'finished' : state.phase,
      winner: allDone ? seat : state.winner,
      lastEvent: msg,
      log: [msg, ...state.log].slice(0, 12),
    };
  }
  return state;
}

function captureAtTrack(planes: LudoPlane[][], owner: LudoColor, trackIdx: number): number {
  let captured = 0;
  for (let s = 0; s < 4; s++) {
    if (s === owner) continue;
    planes[s] = planes[s].map((ep) => {
      if (planeTrackIndex(ep.owner, ep.progress) === trackIdx) {
        captured++;
        return { ...ep, progress: -1 };
      }
      return ep;
    });
  }
  return captured;
}

export function moveLudoPlane(
  state: LudoState,
  planeId: number,
): { state: LudoState; outcome: LudoMoveOutcome } {
  if (state.phase !== 'choose_plane' || state.lastDice === null) {
    return {
      state,
      outcome: {
        planeId,
        events: [],
        tookOff: false,
        jumped: false,
        superFlight: false,
        capturedCount: 0,
        finishedNow: false,
      },
    };
  }
  const seat = state.currentSeat;
  if (!state.movablePlaneIds.includes(planeId)) {
    return {
      state,
      outcome: {
        planeId,
        events: [],
        tookOff: false,
        jumped: false,
        superFlight: false,
        capturedCount: 0,
        finishedNow: false,
      },
    };
  }

  const dice = state.lastDice;
  const planes = state.planes.map((arr) => arr.map((p) => ({ ...p })));
  const plane = planes[seat][planeId];
  const events: string[] = [];
  let tookOff = false;
  let jumped = false;
  let superFlight = false;
  let tailwind = false;
  let capturedCount = 0;
  let finishedNow = false;
  let nextProgress = plane.progress;

  if (plane.progress === -1) {
    nextProgress = 0;
    tookOff = true;
    events.push(`${LUDO_COLORS[seat].name} ${planeId + 1} 号起飞`);
  } else {
    let raw = plane.progress + dice;
    if (raw > FINISH_PROGRESS) {
      // Overshoot bounce-back in home runway
      raw = FINISH_PROGRESS - (raw - FINISH_PROGRESS);
    }
    nextProgress = raw;

    if (nextProgress === FINISH_PROGRESS) {
      finishedNow = true;
      events.push(`${LUDO_COLORS[seat].name} ${planeId + 1} 号抵达越冬地`);
    } else if (nextProgress <= MAX_OUTER_PROGRESS) {
      // Capture at landing
      const landIdx = planeTrackIndex(seat, nextProgress)!;
      capturedCount += captureAtTrack(planes, seat, landIdx);

      // Same-color check: in classic track color = trackIdx % 4
      // Player starts at their own color square (progress=0 => landIdx === startTrack => same color)
      const isSameColor = nextProgress > 0 && nextProgress < MAX_OUTER_PROGRESS && (landIdx % 4) === seat;
      if (isSameColor) {
        // Super flight shortcut occurs at progress === 16 (same-color tile for ALL 4 seats!) -> jump +12 across the board!
        if (nextProgress === 16) {
          superFlight = true;
          nextProgress += 12;
          const destIdx = planeTrackIndex(seat, nextProgress)!;
          capturedCount += captureAtTrack(planes, seat, destIdx);
          events.push(`${LUDO_COLORS[seat].name}飞越 12 格`);
        } else if (nextProgress + 4 <= MAX_OUTER_PROGRESS) {
          jumped = true;
          nextProgress += 4;
          const destIdx = planeTrackIndex(seat, nextProgress)!;
          capturedCount += captureAtTrack(planes, seat, destIdx);
          events.push(`${LUDO_COLORS[seat].name}同色跳 4 格`);
        }
      }
      if (!jumped && !superFlight && TAILWIND_TRACKS.has(landIdx) && nextProgress + 3 <= MAX_OUTER_PROGRESS) {
        tailwind = true;
        nextProgress += 3;
        const destIdx = planeTrackIndex(seat, nextProgress)!;
        capturedCount += captureAtTrack(planes, seat, destIdx);
        events.push(`${LUDO_COLORS[seat].name}乘顺风滑 3 格`);
      }
    }
  }

  // Also capture on takeoff square if occupied by enemy
  if (tookOff) {
    const startIdx = planeTrackIndex(seat, 0)!;
    capturedCount += captureAtTrack(planes, seat, startIdx);
  }
  if (capturedCount > 0) {
    events.push(`抢先占位 ×${capturedCount}`);
  }

  planes[seat][planeId] = { ...plane, progress: nextProgress };

  const allDone = planes[seat].every((p) => p.progress >= FINISH_PROGRESS);
  if (allDone) {
    const msg = `${LUDO_COLORS[seat].name}完成迁徙，夺得冠军`;
    return {
      state: {
        ...state,
        phase: 'finished',
        planes,
        movablePlaneIds: [],
        winner: seat,
        lastEvent: msg,
        log: [msg, ...state.log].slice(0, 12),
      },
      outcome: { planeId, events, tookOff, jumped, superFlight, tailwind, capturedCount, finishedNow },
    };
  }

  const earnedExtraRoll = dice === 6 && state.bonusCount < 2;
  const nextSeat = earnedExtraRoll ? seat : (((seat + 1) % 4) as LudoColor);
  const nextBonus = earnedExtraRoll ? state.bonusCount + 1 : 0;
  const skillCooldown = skillsOf(state).map((n, i) => (i === seat ? Math.max(0, n - 1) : n));
  const summary =
    events.length > 0
      ? events.join(' · ')
      : `${LUDO_COLORS[seat].name} ${planeId + 1} 号前进 ${dice} 格`;
  const turnNote = earnedExtraRoll ? ' · 再掷一次' : '';

  return {
    state: {
      ...state,
      phase: 'roll',
      planes,
      currentSeat: nextSeat,
      bonusCount: nextBonus,
      skillCooldown,
      movablePlaneIds: [],
      lastEvent: `${summary}${turnNote}`,
      log: [`${summary}${turnNote}`, ...state.log].slice(0, 12),
    },
    outcome: { planeId, events, tookOff, jumped, superFlight, tailwind, capturedCount, finishedNow },
  };
}

/** Progress values visited in order, including overshoot and shortcut endpoints. */
export function flightPath(state:LudoState, planeId:number, next:LudoState):number[] {
  if (state.phase!=='choose_plane'||!state.lastDice||!state.movablePlaneIds.includes(planeId)) return [];
  const start=state.planes[state.currentSeat][planeId].progress;
  const end=next.planes[state.currentSeat][planeId].progress;
  if (start<0) return [end];
  const steps=Array.from({length:state.lastDice},(_,i)=>FINISH_PROGRESS-Math.abs(FINISH_PROGRESS-start-i-1));
  if(steps.at(-1)!==end) steps.push(end);
  return steps;
}

function bestAiScore(state: LudoState): { id: number | null; score: number } {
  if (state.movablePlaneIds.length === 0) return { id: null, score: -1e9 };
  let bestId = state.movablePlaneIds[0];
  let bestScore = -1e9;
  for (const id of state.movablePlaneIds) {
    const { outcome, state: next } = moveLudoPlane(state, id);
    const p = next.planes[state.currentSeat][id];
    let score = p.progress;
    if (outcome.finishedNow) score += 1000;
    if (outcome.capturedCount > 0) score += 500 * outcome.capturedCount;
    if (outcome.superFlight) score += 320;
    if (outcome.jumped) score += 140;
    if (outcome.tailwind) score += 110;
    if (outcome.tookOff) score += 220;
    if (p.progress >= 51) score += 80;
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return { id: bestId, score: bestScore };
}

/** Smart heuristic AI selector for Ludo */
export function chooseLudoAiPlane(state: LudoState): number | null {
  return bestAiScore(state).id;
}

/** AI casts its species skill when it clearly wins, captures, or advances a lead flyer. */
export function maybeCastAiLudoSkill(state: LudoState): LudoState | null {
  const seat = state.currentSeat;
  if (state.phase === 'finished' || seat === 0 || (skillsOf(state)[seat] ?? 0) > 0) return null;
  if (seat === 1 && state.phase === 'choose_plane' && state.lastDice != null) {
    const base = bestAiScore(state).score;
    let bestState: LudoState | null = null;
    let bestScore = base;
    for (const delta of [-1, 1] as const) {
      const nudged = nudgeLudoDice(state, delta);
      if (nudged === state) continue;
      const s = bestAiScore(nudged).score;
      if (s > bestScore) {
        bestScore = s;
        bestState = nudged;
      }
    }
    return bestState && bestScore - base >= 200 ? bestState : null;
  }
  if ((seat === 2 || seat === 3) && state.phase === 'roll') {
    const flyers = state.planes[seat]
      .filter((p) => p.progress >= 0 && p.progress < FINISH_PROGRESS)
      .sort((a, b) => b.progress - a.progress);
    const lead = flyers[0];
    if (!lead) return null;
    const after = castLudoSkill(state);
    if (after === state) return null;
    const leadAfter = after.planes[seat][lead.id];
    const captured =
      after.planes.flat().filter((p) => p.progress === -1).length >
      state.planes.flat().filter((p) => p.progress === -1).length;
    if (after.phase === 'finished' || captured || leadAfter.progress === FINISH_PROGRESS || lead.progress >= 25) {
      return after;
    }
  }
  return null;
}
