import { openingSeed, dayString } from '../../platform/daily';
export interface PlumpTier {
  level: number;
  birdId: number;
  name: string;
  radius: number;
  mass: number;
  restitution: number;
  score: number;
  fill: string;
  rim: string;
  cheek: string;
}

export const PLUMP_W = 360;
export const PLUMP_H = 520;
export const DANGER_Y = 86;
export const DROP_Y = 50;
export const GRACE_SECONDS = 3.0;
export const FIXED_DT = 1 / 60;

export const PLUMP_TIERS: readonly PlumpTier[] = [
  {
    level: 1,
    birdId: 46,
    name: '红喉蜂鸟',
    radius: 16,
    mass: 1.0,
    restitution: 0.28,
    score: 2,
    fill: '#f9e3d8',
    rim: '#e07b63',
    cheek: '#ff9da6',
  },
  {
    level: 2,
    birdId: 12,
    name: '暗绿绣眼鸟',
    radius: 22,
    mass: 1.5,
    restitution: 0.26,
    score: 4,
    fill: '#e6f5d5',
    rim: '#78b159',
    cheek: '#ffb3a7',
  },
  {
    level: 3,
    birdId: 35,
    name: '长尾山雀',
    radius: 29,
    mass: 2.2,
    restitution: 0.24,
    score: 8,
    fill: '#fff8ef',
    rim: '#c7a495',
    cheek: '#ffaec0',
  },
  {
    level: 4,
    birdId: 27,
    name: '大山雀',
    radius: 36,
    mass: 3.1,
    restitution: 0.22,
    score: 16,
    fill: '#fff4c4',
    rim: '#4f6d61',
    cheek: '#ffa08f',
  },
  {
    level: 5,
    birdId: 1,
    name: '红耳鹎',
    radius: 44,
    mass: 4.2,
    restitution: 0.2,
    score: 32,
    fill: '#f9ebd9',
    rim: '#c9564b',
    cheek: '#ff7e7e',
  },
  {
    level: 6,
    birdId: 3,
    name: '普通翠鸟',
    radius: 53,
    mass: 5.6,
    restitution: 0.18,
    score: 64,
    fill: '#d6f3fb',
    rim: '#2493b8',
    cheek: '#ff9e7d',
  },
  {
    level: 7,
    birdId: 2,
    name: '八哥',
    radius: 63,
    mass: 7.3,
    restitution: 0.16,
    score: 128,
    fill: '#e2e6ef',
    rim: '#3a4658',
    cheek: '#f7c15a',
  },
  {
    level: 8,
    birdId: 5,
    name: '领角鸮',
    radius: 74,
    mass: 9.4,
    restitution: 0.14,
    score: 256,
    fill: '#eee3d3',
    rim: '#8b684d',
    cheek: '#e8a87c',
  },
  {
    level: 9,
    birdId: 0,
    name: '夜鹭',
    radius: 86,
    mass: 11.8,
    restitution: 0.12,
    score: 512,
    fill: '#e1ebf0',
    rim: '#2a5668',
    cheek: '#ff9885',
  },
  {
    level: 10,
    birdId: 66,
    name: '丹顶鹤',
    radius: 99,
    mass: 14.5,
    restitution: 0.1,
    score: 1024,
    fill: '#fffaf3',
    rim: '#d94d4d',
    cheek: '#ff9e9e',
  },
  {
    level: 11,
    birdId: 54,
    name: '帝企鹅王',
    radius: 114,
    mass: 18.0,
    restitution: 0.08,
    score: 2048,
    fill: '#dce8f6',
    rim: '#223859',
    cheek: '#f9b851',
  },
];

export type PlumpMode = 'classic' | 'lotus' | 'daily' | 'frenzy';

export interface PlumpModeInfo {
  id: PlumpMode;
  name: string;
  desc: string;
  gravity: number;
  buoyancyY?: number;
  friction: number;
  maxDropLevel: number;
}

export const PLUMP_MODES: Record<PlumpMode, PlumpModeInfo> = {
  classic: {
    id: 'classic',
    name: '经典无限窝',
    desc: '温暖原木鸟窝，标准重力',
    gravity: 980,
    friction: 0.996,
    maxDropLevel: 5,
  },
  lotus: {
    id: 'lotus',
    name: '荷塘浮力窝',
    desc: '轻盈浮水，低重力高弹性',
    gravity: 740,
    buoyancyY: 365,
    friction: 0.985,
    maxDropLevel: 5,
  },
  daily: {
    id: 'daily',
    name: '每日挑战',
    desc: '今日固定掉落序列，纯离线刷分',
    gravity: 980,
    friction: 0.996,
    maxDropLevel: 5,
  },
  frenzy: {
    id: 'frenzy',
    name: '极速狂欢',
    desc: '开局自带八哥，高阶连续掉落',
    gravity: 1020,
    friction: 0.995,
    maxDropLevel: 6,
  },
};

export interface PlumpBall {
  id: number;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  shiny: boolean;
  age: number;
  squash: number;
  scale: number;
  merging?: boolean;
  dropping?: boolean;
}

export interface PlumpParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  rot: number;
}

export interface PlumpFloat {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

export interface PlumpMergeEvent {
  level: number;
  birdId: number;
  x: number;
  y: number;
  score: number;
  combo: number;
  shiny: boolean;
  grandRelease: boolean;
  multiplier: number;
  bonus: number;
}

export interface PlumpState {
  mode: PlumpMode;
  dailyDate?: string;
  seed: number;
  dropSeed: number;
  nextId: number;
  balls: PlumpBall[];
  particles: PlumpParticle[];
  floats: PlumpFloat[];
  score: number;
  bestLevel: number;
  merges: number;
  shinyCount: number;
  combo: number;
  maxCombo: number;
  energy: number;
  currentLevel: number;
  currentShiny: boolean;
  nextLevel: number;
  nextShiny: boolean;
  dropX: number;
  dropCooldown: number;
  dangerTimer: number;
  shakeTimer: number;
  shakeAmp: number;
  releaseMode: boolean;
  gameOver: boolean;
  grandReleases: number;
  discovered: number[];
  feverTimer?: number;
}

export function dailySeed(date = new Date()): number {
  return openingSeed('plump', dayString(date));
}

function nextRand(state: PlumpState): number {
  state.seed = (state.seed * 48271) % 2147483647;
  return state.seed / 2147483647;
}

// The daily queue must not depend on merges, rotations or tool usage.
function dropRand(state: PlumpState) {
  if (state.mode !== 'daily') return nextRand(state);
  state.dropSeed = (state.dropSeed * 48271) % 2147483647;
  return state.dropSeed / 2147483647;
}
function rollDrop(state: PlumpState): { level: number; shiny: boolean } {
  const max = PLUMP_MODES[state.mode].maxDropLevel;
  const r = dropRand(state);
  let level = 1;
  if (max === 6) {
    level = r < 0.16 ? 1 : r < 0.34 ? 2 : r < 0.54 ? 3 : r < 0.74 ? 4 : r < 0.9 ? 5 : 6;
  } else {
    level = r < 0.24 ? 1 : r < 0.48 ? 2 : r < 0.72 ? 3 : r < 0.89 ? 4 : 5;
  }
  const shiny = dropRand(state) < 0.015;
  return { level, shiny };
}

export function createPlumpState(mode: PlumpMode, seed?: number): PlumpState {
  const baseSeed = seed ?? (mode === 'daily' ? dailySeed() : Math.floor(Math.random() * 2000000000) + 1);
  const s: PlumpState = {
    mode,
    dailyDate: mode === 'daily' ? dayString() : undefined,
    seed: Math.max(1, baseSeed % 2147483647),
    dropSeed: Math.max(1, baseSeed % 2147483647),
    nextId: 1,
    balls: [],
    particles: [],
    floats: [],
    score: 0,
    bestLevel: mode === 'frenzy' ? 7 : 1,
    merges: 0,
    shinyCount: 0,
    combo: 0,
    maxCombo: 0,
    energy: 30,
    currentLevel: 1,
    currentShiny: false,
    nextLevel: 1,
    nextShiny: false,
    dropX: PLUMP_W / 2,
    dropCooldown: 0,
    dangerTimer: 0,
    shakeTimer: 0,
    shakeAmp: 0,
    releaseMode: false,
    gameOver: false,
    grandReleases: 0,
    discovered: [],
    feverTimer: 0,
  };
  const a = rollDrop(s);
  const b = rollDrop(s);
  s.currentLevel = a.level;
  s.currentShiny = a.shiny;
  s.nextLevel = b.level;
  s.nextShiny = b.shiny;
  if (mode === 'frenzy') {
    const t = PLUMP_TIERS[6];
    s.balls.push({
      id: s.nextId++,
      level: 7,
      x: PLUMP_W / 2,
      y: PLUMP_H - t.radius - 6,
      vx: 0,
      vy: 0,
      angle: 0,
      angVel: 0,
      shiny: false,
      age: 5,
      squash: 0,
      scale: 1,
    });
    s.discovered.push(t.birdId);
  }
  return s;
}

export function clampDropX(x: number, level: number): number {
  const r = PLUMP_TIERS[level - 1].radius;
  return Math.max(r + 4, Math.min(PLUMP_W - r - 4, x));
}

export function dropPlumpBird(state: PlumpState, x?: number): PlumpBall | null {
  if (state.gameOver || state.dropCooldown > 0) return null;
  state.releaseMode = false;
  const level = state.currentLevel;
  const t = PLUMP_TIERS[level - 1];
  const px = clampDropX(x ?? state.dropX, level);
  const ball: PlumpBall = {
    id: state.nextId++,
    level,
    x: px,
    y: DROP_Y,
    vx: 0,
    vy: 60,
    dropping: true,
    angle: 0,
    angVel: (nextRand(state) - 0.5) * 0.4,
    shiny: state.currentShiny,
    age: 0,
    squash: 0.08,
    scale: 1,
  };
  state.balls.push(ball);
  state.bestLevel = Math.max(state.bestLevel, level);
  if (!state.discovered.includes(t.birdId)) state.discovered.push(t.birdId);
  state.combo = 0;
  state.dropX = px;
  state.dropCooldown = 0.36;
  const next = rollDrop(state);
  state.currentLevel = state.nextLevel;
  state.currentShiny = state.nextShiny;
  state.nextLevel = next.level;
  state.nextShiny = next.shiny;
  state.dropX = clampDropX(px, state.currentLevel);
  return ball;
}

export function swapPreview(state: PlumpState): boolean {
  if (state.gameOver || state.energy < 30) return false;
  state.energy -= 30;
  [state.currentLevel, state.nextLevel] = [state.nextLevel, state.currentLevel];
  [state.currentShiny, state.nextShiny] = [state.nextShiny, state.currentShiny];
  state.dropX = clampDropX(state.dropX, state.currentLevel);
  return true;
}

export function shakeNest(state: PlumpState): boolean {
  if (state.gameOver || state.energy < 60) return false;
  state.energy -= 60;
  state.shakeTimer = 0.55;
  state.shakeAmp = 7;
  for (const b of state.balls) {
    b.vx += (nextRand(state) - 0.5) * 260;
    b.vy -= 120 + nextRand(state) * 140;
    b.squash = 0.12;
  }
  return true;
}

export function releaseBirdAt(state: PlumpState, x: number, y: number): PlumpBall | null {
  if (state.gameOver || state.energy < 100) return null;
  let found = -1;
  let bestDist = Infinity;
  for (let i = 0; i < state.balls.length; i++) {
    const b = state.balls[i];
    if (b.level > 4) continue;
    const r = PLUMP_TIERS[b.level - 1].radius + 10;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d <= r && d < bestDist) {
      bestDist = d;
      found = i;
    }
  }
  if (found < 0) return null;
  const [removed] = state.balls.splice(found, 1);
  state.energy -= 100;
  state.releaseMode = false;
  spawnFeathers(state, removed.x, removed.y, PLUMP_TIERS[removed.level - 1].rim, 12);
  state.floats.push({ x: removed.x, y: removed.y, text: '放归!', color: '#7dffcd', life: 0, maxLife: 0.9 });
  return removed;
}

export function cheatBoost(state: PlumpState): number {
  state.energy = 300;
  let removed = 0;
  for (let i = state.balls.length - 1; i >= 0 && removed < 3; i--) {
    if (state.balls[i].level <= 4) {
      const b = state.balls.splice(i, 1)[0];
      spawnFeathers(state, b.x, b.y, '#ffe078', 8);
      removed++;
    }
  }
  state.dangerTimer = 0;
  return removed;
}

function spawnFeathers(state: PlumpState, x: number, y: number, color: string, count: number) {
  for (let i = 0; i < count; i++) {
    if (state.particles.length > 96) state.particles.shift();
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const spd = 70 + Math.random() * 140;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 45,
      color,
      size: 4 + Math.random() * 4,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.35,
      rot: ang,
    });
  }
}

export function stepPlump(
  state: PlumpState,
  dt: number,
  onLand?: (level: number) => void,
): PlumpMergeEvent[] {
  const land = (b: PlumpBall) => {
    if (!b.dropping) return;
    b.dropping = false;
    onLand?.(b.level);
  };
  const events: PlumpMergeEvent[] = [];
  if (state.gameOver) return events;
  const cfg = PLUMP_MODES[state.mode];
  state.dropCooldown = Math.max(0, state.dropCooldown - dt);
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if ((state.feverTimer ?? 0) > 0) state.feverTimer = Math.max(0, (state.feverTimer ?? 0) - dt);

  for (const b of state.balls) {
    b.age += dt;
    b.squash *= Math.pow(0.015, dt);
    if (b.scale < 1) b.scale = Math.min(1, b.scale + dt * 3.8);
    else if (b.scale > 1) b.scale = Math.max(1, b.scale - dt * 2.5);
    const r = PLUMP_TIERS[b.level - 1].radius;
    let ay = cfg.gravity;
    if (cfg.buoyancyY != null && b.y + r > cfg.buoyancyY) {
      const sub = Math.min(1, (b.y + r - cfg.buoyancyY) / (r * 2));
      ay -= sub * (cfg.gravity * 0.58 + b.vy * 2.2);
    }
    b.vy += ay * dt;
    b.vx *= cfg.friction;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angVel * dt;
    b.angVel *= 0.94;
  }

  const mergeQueue: [PlumpBall, PlumpBall][] = [];
  for (let iter = 0; iter < 6; iter++) {
    for (const b of state.balls) {
      if (b.merging) continue;
      const t = PLUMP_TIERS[b.level - 1];
      if (b.x - t.radius < 0) {
        b.x = t.radius;
        if (b.vx < 0) b.vx = -b.vx * t.restitution;
      } else if (b.x + t.radius > PLUMP_W) {
        b.x = PLUMP_W - t.radius;
        if (b.vx > 0) b.vx = -b.vx * t.restitution;
      }
      if (b.y + t.radius > PLUMP_H) {
        b.y = PLUMP_H - t.radius;
        land(b);
        if (b.vy > 95 && iter === 0) b.squash = Math.min(0.16, b.vy / 2600);
        if (b.vy > 0) {
          b.vy = Math.abs(b.vy) < 18 ? 0 : -b.vy * t.restitution;
          b.vx *= 0.9;
          b.angVel = b.vx / t.radius;
        }
      }
    }

    for (let i = 0; i < state.balls.length; i++) {
      const a = state.balls[i];
      if (a.merging) continue;
      const ta = PLUMP_TIERS[a.level - 1];
      for (let j = i + 1; j < state.balls.length; j++) {
        const b = state.balls[j];
        if (b.merging) continue;
        const tb = PLUMP_TIERS[b.level - 1];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        const minDist = ta.radius + tb.radius;
        if (dist >= minDist) continue;
        if (a.level === b.level) {
          a.merging = true;
          b.merging = true;
          mergeQueue.push([a, b]);
          continue;
        }
        land(a);
        land(b);
        if (dist < 0.001) {
          dx = 1;
          dy = 0;
          dist = 1;
        }
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        const invA = 1 / ta.mass;
        const invB = 1 / tb.mass;
        const invSum = invA + invB;
        a.x -= nx * overlap * (invA / invSum);
        a.y -= ny * overlap * (invA / invSum);
        b.x += nx * overlap * (invB / invSum);
        b.y += ny * overlap * (invB / invSum);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const e = Math.min(ta.restitution, tb.restitution);
          const imp = (-(1 + e) * vn) / invSum;
          a.vx -= nx * imp * invA;
          a.vy -= ny * imp * invA;
          b.vx += nx * imp * invB;
          b.vy += ny * imp * invB;
          const tx = -ny;
          const ty = nx;
          const vt = rvx * tx + rvy * ty;
          const frictionImp = (-vt * 0.25) / invSum;
          a.vx -= tx * frictionImp * invA;
          a.vy -= ty * frictionImp * invA;
          b.vx += tx * frictionImp * invB;
          b.vy += ty * frictionImp * invB;
          a.angVel -= (frictionImp * invA) / ta.radius;
          b.angVel += (frictionImp * invB) / tb.radius;
          if (iter === 0 && -vn > 110) {
            const sq = Math.min(0.14, -vn / 2400);
            a.squash = Math.max(a.squash, sq);
            b.squash = Math.max(b.squash, sq);
          }
        }
      }
    }
  }

  if (mergeQueue.length > 0) {
    state.balls = state.balls.filter((b) => !b.merging);
    for (const [a, b] of mergeQueue) {
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const shiny = a.shiny || b.shiny || nextRand(state) < 0.01;
      state.combo++;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.merges++;
      if (state.combo >= 3) state.feverTimer = Math.max(state.feverTimer ?? 0, 6.0);
      const inFever = (state.feverTimer ?? 0) > 0;
      const mult = Math.min(4, 1 + (state.combo - 1) * 0.5) * (shiny ? 3 : 1) * (inFever ? 1.5 : 1);
      if (a.level === 11) {
        const pts = Math.round(5000 * mult);
        state.score += pts;
        state.grandReleases++;
        state.energy = Math.min(300, state.energy + Math.round(80 * (inFever ? 1.6 : 1)));
        state.shakeTimer = 0.45;
        state.shakeAmp = 10;
        spawnFeathers(state, mx, my, '#ffdd73', 28);
        state.floats.push({
          x: mx,
          y: my,
          text: `+${pts}!`,
          color: '#ffe57f',
          life: 0,
          maxLife: 1.4,
          big: true,
        });
        events.push({
          level: 11,
          birdId: 54,
          x: mx,
          y: my,
          score: pts,
          combo: state.combo,
          shiny,
          multiplier: mult,
          bonus: 0,
          grandRelease: true,
        });
        continue;
      }
      const nextLv = a.level + 1;
      const nt = PLUMP_TIERS[nextLv - 1];
      const bonus = nextLv >= 5 && nextLv > state.bestLevel ? 20 * nextLv : 0;
      const pts = Math.round(nt.score * mult) + bonus;
      state.score += pts;
      state.bestLevel = Math.max(state.bestLevel, nextLv);
      if (shiny) state.shinyCount++;
      state.energy = Math.min(300, state.energy + Math.round((12 + nextLv * 2) * (inFever ? 1.6 : 1)));
      if (!state.discovered.includes(nt.birdId)) state.discovered.push(nt.birdId);
      const newborn: PlumpBall = {
        id: state.nextId++,
        level: nextLv,
        x: Math.max(nt.radius, Math.min(PLUMP_W - nt.radius, mx)),
        y: Math.min(PLUMP_H - nt.radius, my),
        vx: (a.vx + b.vx) * 0.3,
        vy: -135,
        angle: 0,
        angVel: 0,
        shiny,
        age: 0,
        squash: 0.16,
        scale: 1.18,
      };
      state.balls.push(newborn);
      // Gentle radial pop push to trigger juicy cascading merges
      for (const other of state.balls) {
        if (other.id === newborn.id) continue;
        const dx = other.x - newborn.x;
        const dy = other.y - newborn.y;
        const d = Math.hypot(dx, dy);
        if (d > 1 && d < nt.radius + 70) {
          const push = ((1 - d / (nt.radius + 70)) * 115) / PLUMP_TIERS[other.level - 1].mass;
          other.vx += (dx / d) * push;
          other.vy += (dy / d) * push - 20;
        }
      }
      if (nextLv >= 8) {
        state.shakeTimer = 0.22;
        state.shakeAmp = nextLv >= 10 ? 7 : 4;
      }
      spawnFeathers(state, newborn.x, newborn.y, shiny ? '#ffe066' : nt.rim, 6 + nextLv);
      state.floats.push({
        x: newborn.x,
        y: newborn.y - nt.radius * 0.4,
        text: '+' + pts + (shiny ? ' ★' : ''),
        color: shiny ? '#ffe566' : nextLv >= 8 ? '#ffd36b' : '#ffffff',
        life: 0,
        maxLife: 0.85,
        big: nextLv >= 8 || state.combo >= 3,
      });
      events.push({
        level: nextLv,
        birdId: nt.birdId,
        x: newborn.x,
        y: newborn.y,
        score: pts,
        combo: state.combo,
        shiny,
        multiplier: mult,
        bonus,
        grandRelease: false,
      });
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dt;
    p.vy += 260 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += dt * 5;
    if (p.life >= p.maxLife) state.particles.splice(i, 1);
  }
  for (let i = state.floats.length - 1; i >= 0; i--) {
    const f = state.floats[i];
    f.life += dt;
    f.y -= 42 * dt;
    if (f.life >= f.maxLife) state.floats.splice(i, 1);
  }

  // Danger line check (ignore newly dropped birds for 1.2s)
  const over = state.balls.some((b) => b.age > 1.2 && b.y - PLUMP_TIERS[b.level - 1].radius < DANGER_Y);
  if (over) {
    state.dangerTimer += dt;
    if (state.dangerTimer >= GRACE_SECONDS) state.gameOver = true;
  } else {
    state.dangerTimer = Math.max(0, state.dangerTimer - dt * 1.8);
  }
  return events;
}
