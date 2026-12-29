import {type Duo,selectPilot} from '../birds/lineup';
import { birdArts, randomBird } from '../birds/skills';
import { trails, flightNote, type AirHud, type Trace } from './orbit';
import { ReleasedBirds, birdFlight } from '../birds/flight';
import {
  ArcadeScene,
  clamp,
  disk,
  label,
  rect,
  sprite,
  type ArcadeSetup,
  type Gesture,
  type Paint,
  type Pick,
  type Sprites,
} from './core';

type Species = 'orb' | 'wing' | 'armor' | 'boss' | 'box';
interface Invader {
  id: number;
  kind: Species;
  x: number;
  y: number;
  lane: number;
  r: number;
  vx: number;
  vy: number;
  hp: number;
  max: number;
  hit: number;
  age: number;
  bird?: number;
  grazed?: boolean;
}
interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  power: number;
  through: number;
  hit: number[];
  form?: 'pulse' | 'ion';
}
interface Ray {
  x: number;
  width: number;
  left: number;
  fired: boolean;
  grazed?: boolean;
}
const spriteIndex = { orb: 1, wing: 2, armor: 3, boss: 4, box: 5 };
const candy = { orb: '#f6dea3', wing: '#ff8f72', armor: '#99cfcc', boss: '#d95c37', box: '#ffc967' };
const lastWave = 9;
const suitColor = '#77edff';
const heroY = 475;

export class Blaster extends ArcadeScene {
  leader = 2;
  wing = -1;
  guest = -1;
  level = 1;
  timers = [2.45, 5.35, 9];
  silence = 0;
  waves: Trace[] = [];
  focused = false;
  grazes = 0;
  pulseLevel = 0;
  ionLevel = 0;
  private charge = 0;
  private volley = 0;
  get evolving() { return this.wave === 3 || this.wave === 6; }

  private rescued: number[] = [];
  private song = 0;
  private haze = 0;
  private sight = 0;
  private needle = 0;
  private span = 0;
  private previous = -1;
  private nextActive = 0;
  private note: { id: number; name: string; tip: string; until: number } | null = null;
  get hud(): AirHud {
    return {
      ...super.hud,
      leader: this.leader,
      wing: this.wing,
      guest: this.guest,
      timers: this.timers.slice(),
      level: this.level,
      rescued: this.freed.count,
      casting: this.note && this.time < this.note.until ? this.note : null,
      focused: this.focused,
      grazes: this.grazes,
      pulseLevel: this.pulseLevel,
      ionLevel: this.ionLevel,
      evolution: this.evolving,
    };
  }
  private nextBird(skip: number[] = []) {
    return randomBird(this.random, [this.leader, this.wing, this.guest, ...this.rescued, ...skip]);
  }
  private wake(bird: number, release = false) {
    const art = birdArts[bird];
    const copying = art.base === 2 && this.previous >= 0;
    const actual = copying ? birdArts[this.previous] : art;
    const bonus = bird === this.leader ? (this.level - 1) * 0.15 : 0;
    const duration = 1 + bonus;
    if (art.base !== 2) this.previous = bird;
    const attackers = this.foes.filter((f) => f.kind !== 'box' && f.y > 0 && f.hp > 0);
    const nearest = attackers.slice().sort((a, b) => b.y - a.y)[0];
    const tough = attackers.slice().sort((a, b) => b.hp - a.hp)[0];
    const fx: Trace = {
      id: bird,
      actual: actual.base,
      start: this.time,
      from: this.cannon,
      target: tough?.x ?? this.cannon,
      y: tough?.y ?? 153,
      arcs: [],
    };
    if (actual.key === 'dive') {
      fx.target = this.cannon;
      fx.y = 65;
    }
    this.waves.push(fx);
    this.encounter(bird);
    this.sound('bird', art.base);
    this.nextActive = this.time + 1.28;
    this.note = {
      id: bird,
      name: (release ? '放飞 ' : '') + art.name + ' · ' + (copying ? '模仿' + actual.name : art.skill),
      tip: actual.key === 'echo' ? '双重声波震荡' : flightNote(actual.id),
      until: this.time + 1.92,
    };
    const strike = (f: Invader | undefined, pct: number, armor: number) => {
      if (!f || f.hp <= 0 || this.waveDelay >= 0 || this.settling) return;
      const q = f.kind === 'boss' ? armor : pct;
      this.hit(f, Math.max(1, Math.ceil(f.max * q * duration)), true);
    };
    const blow = (push: number) => {
      for (const f of attackers) if (f.kind !== 'boss') f.y = Math.max(-24, f.y - push * duration);
      for (const r of this.rays) if (!r.fired) r.left += 0.52;
    };
    const recharge = (n: number) => {
      this.timers = this.timers.map((t, i) => Math.max(i === 0 ? 0.12 : 0.4, t - n));
    };
    switch (actual.key) {
      case 'still':
        this.silence = Math.max(this.silence, 1.62 * duration);
        break;
      case 'song':
        this.song = Math.max(this.song, 3.6 * duration);
        break;
      case 'echo':
        for (const f of attackers) strike(f, 0.52, 0.055);
        break;
      case 'dive':
        for (const f of attackers)
          if (Math.abs(f.x - this.cannon) < f.r + 66 * this.unit) strike(f, 1, 0.104);
        break;
      case 'peck':
        this.needle = Math.max(this.needle, 4.8 * duration);
        break;
      case 'gaze':
        this.haze = Math.max(this.haze, 4.6 * duration);
        break;
      case 'guard':
        this.immune = Math.max(this.immune, 2.8 * duration);
        break;
      case 'gust':
        blow(117);
        strike(nearest, 0.85, 0.04);
        break;
      case 'gift':
        recharge(3.8);
        this.boost = Math.max(this.boost, 1.9);
        break;
      case 'fan':
        this.span = Math.max(this.span, 3.62 * duration);
        break;
      case 'rally':
        if (this.hp < 6) {
          this.hp++;
          this.text('防线 +1', this.hero, 400, '#a2ffd1', 26);
        } else this.immune = Math.max(this.immune, 2.4);
        break;
      case 'swoop':
        strike(tough, 1, 0.15);
        break;
    }
    if (this.waveDelay >= 0 || this.settling) return;
    switch (actual.accent) {
      case 'frost':
        this.haze = Math.max(this.haze, 2.7);
        break;
      case 'haste':
        this.song = Math.max(this.song, 2.3);
        break;
      case 'guard':
        this.immune = Math.max(this.immune, 1.9);
        break;
      case 'piercing':
        this.needle = Math.max(this.needle, 2.6);
        break;
      case 'wings':
        this.span = Math.max(this.span, 2.2);
        break;
      case 'blast':
        strike(tough, 0.86, 0.072);
        if (tough) fx.arcs.push([this.hero, heroY, tough.x, tough.y]);
        break;
      case 'wave':
        blow(69);
        break;
      case 'pulse':
        for (const f of attackers) strike(f, 0.31, 0.04);
        this.ring(this.hero, heroY, '#ffeeb3', 595);
        break;
      case 'spark': {
        let x = this.cannon,
          y = this.muzzleY;
        for (const f of attackers
          .filter((a) => a.hp > 0)
          .sort((a, b) => b.y - a.y)
          .slice(0, 3)) {
          fx.arcs.push([x, y, f.x, f.y]);
          x = f.x;
          y = f.y;
          strike(f, 0.79, 0.05);
        }
        break;
      }
      case 'focus':
        this.sight = 3.5;
        break;
      case 'rain':
        for (let i = -2; i <= 2; i++)
          this.shots.push({
            x: this.cannon + i * 39,
            y: heroY - 40,
            vx: i * 14,
            vy: -790,
            power: Math.round(2.1 * this.damage),
            through: 6,
            hit: [],
          });
        break;
      case 'relay':
        recharge(2.25);
        break;
    }
  }
  private escort(dt: number) {
    for (const k of ['song', 'haze', 'sight', 'needle', 'span', 'silence'] as const)
      this[k] = Math.max(0, this[k] - dt);
    this.waves = this.waves.filter((f) => f.start + 1.24 > this.time);
    const ids = [this.leader, this.wing, this.guest];
    for (let i = 0; i < 3; i++) if (ids[i] >= 0) this.timers[i] -= dt;
    if (this.time < this.nextActive || !this.foes.some((f) => f.hp > 0 && f.y > 0 && f.kind !== 'box'))
      return;
    const i = ids.reduce(
      (prev, id, i) =>
        id >= 0 && this.timers[i] <= 0 && (prev < 0 || this.timers[i] < this.timers[prev]) ? i : prev,
      -1,
    );
    if (i < 0) return;
    this.timers[i] = [Math.max(4.7, 8.2 - (this.level - 1) * 0.62), 10.6, 9.4][i];
    this.wake(ids[i]);
  }
  readonly left: number;
  readonly right: number;
  readonly unit: number;
  hero: number;
  target: number;
  wave = 1;
  damage = 12;
  lanes = 1;
  rate = 6;
  pierce = 0;
  blast = 0;
  boost = 0;
  immune = 0;
  killed = 0;
  readonly freed = new ReleasedBirds();
  shots: Shot[] = [];
  foes: Invader[] = [];
  rays: Ray[] = [];
  private serial = 0;
  private fireIn = 0;
  private lastKill = -100;
  private scheduled = 0;
  private pack = 0;
  private nextPack = 0;
  private bossClock = 0;
  private rayCount = 0;
  private waveDelay = -1;
  private firePulse = 0;
  private waveTotal = 0;
  private waveClears = 0;
  constructor(options: ArcadeSetup,pair?:Duo) {
    super(options);
    const span = Math.min(this.w - 40, 1050);
    this.left = (this.w - span) / 2;
    this.right = this.w - this.left;
    this.unit = Math.min(1, span / 875);
    this.hero = this.target = this.w / 2;
    this.hp = [6, 5, 4][this.difficulty];
    if(pair)[this.leader,this.wing]=pair;
    else this.wing = randomBird(this.random, [this.leader], 3);
    this.prepare();
  }
  get ionProgress() { return this.charge / (this.ionLevel === 2 ? 0.9 : 1.2); }
  get bossWave() {
    return this.wave % 3 === 0;
  }
  get boss() {
    return this.foes.find((f) => f.kind === 'boss');
  }
  get cannon() {
    return this.hero;
  }
  get fireRate() {
    return this.rate * (1 + this.pulseLevel * 0.25) * (this.boost > 0 ? 1.32 : 1) * (this.song > 0 ? 1.55 : 1);
  }
  get barrels() {
    return this.lanes + (this.boost > 0 ? 2 : 0) + (this.span > 0 ? 2 : 0);
  }
  get muzzleY() {
    return heroY - 44 * this.unit;
  }
  get focus() {
    return this.foes.filter((f) => f.kind !== 'box');
  }
  private info() {
    this.status = '第 ' + this.wave + ' / ' + lastWave + ' 波';
    this.detail =
      (this.focused ? '集中 · ' : '散射 · ') +
      this.damage +
      ' 攻 · ' +
      this.barrels +
      ' 路 · ' +
      this.fireRate.toFixed(1) +
      '/秒' +
      (this.grazes > 0 ? ' · 擦羽 ' + this.grazes : '');
    const boss = this.boss;
    this.progress = boss ? 1 - boss.hp / boss.max : this.waveClears / Math.max(1, this.waveTotal);
  }
  private prepare() {
    this.shots = [];
    this.foes = [];
    this.rays = [];
    this.note = null;
    this.waves = [];
    this.waveDelay = -1;
    this.fireIn = 0.08;
    this.charge = 0;
    this.volley = 0;
    this.bossClock = 0.82;
    this.rayCount = 0;
    this.waveClears = 0;
    this.streak(0);
    this.lastKill = -100;
    this.pack = 0;
    this.scheduled = this.bossWave ? 0 : this.wave <= 2 ? 2 : this.wave <= 5 ? 3 : 4;
    this.waveTotal = this.bossWave ? 1 : this.scheduled * this.size;
    this.nextPack = 3.15;
    if (this.bossWave) {
      this.spawn('boss', this.w / 2, 139);
      this.supply();
    } else this.formation(true);
    this.info();
  }
  private get size() {
    return this.wave === 1 ? 5 : this.wave <= 5 ? 6 : 7;
  }
  private spawn(kind: Species, x: number, y: number) {
    const wave = this.wave,
      level = wave / 3 - 1;
    const scale = [0.85, 1, 1.18][this.difficulty];
    const base = [0, 11, 17, 22, 28, 36, 48, 57, 72, 85][wave];
    const r = { orb: 33, wing: 30, armor: 39, boss: 84, box: 39 }[kind] * this.unit;
    const hp =
      kind === 'box'
        ? 4 + Math.floor(wave / 2)
        : Math.ceil(
            (kind === 'boss'
              ? [750, 1800, 3700][level]
              : base * (kind === 'wing' ? 0.76 : kind === 'armor' ? 2.45 : 1)) * scale,
          );
    const speed =
      kind === 'boss'
        ? 0
        : kind === 'box'
          ? 39
          : ((kind === 'wing' ? 66 : kind === 'armor' ? 41 : 50) + wave * 1.85) *
            [0.86, 1, 1.13][this.difficulty];
    const f: Invader = {
      id: ++this.serial,
      kind,
      x,
      y,
      lane: x,
      vx: 0,
      vy: speed,
      r,
      max: hp,
      hp,
      hit: 0,
      age: 0,
    };
    this.foes.push(f);
    return f;
  }
  private supply() {
    const x = this.wave % 2 ? this.left + 56 * this.unit : this.right - 56 * this.unit;
    const box = this.spawn('box', x, this.bossWave ? 80 : 53);
    box.bird = this.nextBird();
  }
  private formation(first: boolean) {
    const n = this.size;
    const spacing = (this.right - this.left) / (n + 1);
    for (let i = 0; i < n; i++) {
      const x = this.left + (i + 1) * spacing;
      const lead = (this.pack + i) % 3;
      const kind: Species =
        this.wave > 1 && lead === 1 ? 'wing' : this.wave >= 4 && lead === 0 ? 'armor' : 'orb';
      const y = first ? 96 + (i % 2 ? 0 : 50) : -48 - (i % 2 ? 0 : 54);
      this.spawn(kind, x, y);
    }
    if (first) this.supply();
    this.pack++;
    this.scheduled--;
    this.nextPack = this.wave === 1 ? 3.1 : this.wave < 6 ? 2.75 : 2.65;
  }
  onStart() {
    this.announce('第 1 波', '#87fcff', 0.58);
  }
  input(type: Gesture, x: number) {
    if (type === 'down' || type === 'move')
      this.target = clamp(x - 20 * this.unit, this.left + 20 * this.unit, this.right - 40 * this.unit);
  }
  key() {
    if (this.stage === 'playing') this.select('stance');
  }
  private triggerGraze(x: number, y: number) {
    this.grazes += 1;
    this.score += 35;
    this.timers = this.timers.map((t, i) => Math.max(i === 0 ? 0.12 : 0.35, t - 1.0));
    this.sound('hit', 4);
    this.ring(this.hero, heroY, '#7ef9ff', 68);
    this.burst((this.hero + x) / 2, (heroY + y) / 2, '#9ffcff', 6, 175);
    this.text('擦羽 +35', this.hero, heroY - 70, '#7ef9ff', 22);
    this.info();
  }
  private fire() {
    this.fireIn += 1 / this.fireRate;
    this.firePulse = 1;
    const n = this.barrels,
      origin = this.cannon;
    this.sound('fire', n);
    const echo = this.pulseLevel && ++this.volley % (this.pulseLevel === 2 ? 2 : 3) === 0;
    for (let i = 0; i < n; i++) {
      const spreadStep = this.focused ? (n <= 3 ? 0.042 : 0.036) : n <= 3 ? 0.115 : 0.098;
      const angle = (i - (n - 1) * 0.5) * spreadStep;
      const x = origin + (i - (n - 1) * 0.5) * (this.focused ? 4.5 : 7);
      let angleX = Math.sin(angle);
      // A narrow capture cone corrects the muzzle offset on small touch screens.
      if (Math.abs(angle) < 0.07) {
        const nearest = this.foes
          .filter((f) => f.y < this.muzzleY && f.y > -15 && Math.abs(f.x - x) < f.r + 18)
          .sort((a, b) => b.y - a.y)[0];
        if (nearest) angleX += clamp((nearest.x - x) / (this.muzzleY - nearest.y + 8), -0.075, 0.075);
      }
      this.shots.push({
        x,
        y: this.muzzleY,
        vx: angleX * 940,
        vy: -Math.cos(angle) * 940,
        power: Math.round(this.damage * (this.sight > 0 ? 1.5 : 1) * (this.focused ? 1.22 : 1)),
        form: echo && i === Math.floor(n / 2) ? 'pulse' : undefined,
        through: this.pierce + (this.needle > 0 ? 3 : 0),
        hit: [],
      });
    }
  }
  private loseLife(x: number, y: number) {
    if (this.immune > 0 || this.hp <= 0) return;
    this.hp--;
    this.immune = 1.05;
    this.streak(0);
    this.impact(9, '#ff3955');
    this.sound('hurt', 1);
    this.ring(x, y, '#ff6280', 104);
    this.burst(x, y, '#ff5774', 23);
    this.text('−1', this.hero, heroY - 58, '#ff7891', 34);
    if (this.hp === 0) this.end(false);
  }
  private end(won: boolean) {
    this.finish(
      {
        title: won ? '星港救援成功' : '防线失守',
        won,
        summary: '第 ' + this.wave + ' 波 · 击破 ' + this.killed + ' 架 · 放飞 ' + this.freed.count + ' 只鸟',
        coins: Math.floor(Math.min(530, this.score / 42)) + (won ? 280 : 0),
      },
      won ? 1.02 : 0.64,
    );
    if (won) this.announce('全域肃清', '#fff283', 1);
  }
  private hit(f: Invader, power: number, splash = false) {
    if (f.hp <= 0) return;
    const box = f.kind === 'box',
      boss = f.kind === 'boss';
    const amount = box ? 1 : boss && f.age < 1.75 ? Math.ceil(power * 0.45) : power;
    f.hp -= amount;
    f.hit = 0.12;
    const color = candy[f.kind];
    this.burst(f.x, f.y + f.r * 0.42, color, 4, 135);
    if (!box && (!boss || f.hp <= 0 || this.time - this.lastNumber > 0.09)) {
      this.text('−' + amount, f.x + ((f.id % 3) - 1) * 11, f.y - f.r * 0.5, boss ? '#ffe6ff' : '#fff', 21);
      this.lastNumber = this.time;
    }
    if (f.hp > 0) {
      this.sound('hit', amount);
      return;
    }
    this.burst(f.x, f.y, color, boss ? 60 : 18, boss ? 480 : 265);
    this.ring(f.x, f.y, color, boss ? 190 : 69);
    if (box) {
      const bird = this.freed.add(f.x, f.y, this.time, f.bird ?? this.nextBird());
      this.rescued.push(bird);
      this.sound('discovery', bird);
      this.guest = bird;
      this.timers[2] = 7;
      this.boost = Math.max(3.2, this.boost + 1.7);
      this.sound('boost', 1);
      this.impact(4);
      this.score += 160;
      this.text('放飞 +160',f.x,f.y+30,'#ffeb84',22);
      this.wake(bird, true);
      return;
    }
    this.killed++;
    this.waveClears++;
    this.streak(this.time - this.lastKill < 1.65 ? this.combo + 1 : 1);
    this.lastKill = this.time;
    const gain =
      (boss ? 1400 : f.kind === 'armor' ? 180 : f.kind === 'wing' ? 125 : 90) + Math.min(this.combo, 20) * 10;
    this.score += gain;
    this.text('+' + gain, f.x, f.y + 22, '#fff185', boss ? 40 : 25);
    this.impact(boss ? 13 : this.combo % 5 === 0 ? 4 : 2.4, color);
    this.sound(boss ? 'boom' : 'pop', this.combo);
    if (boss) {
      this.rays = [];
      for (const other of this.foes)
        if (other.hp > 0) {
          other.hp = 0;
          this.ring(other.x, other.y, candy[other.kind]);
        }
      this.beginClear();
    }
    if (this.blast && !boss && !splash) {
      const radius = 115 + this.blast * 26;
      this.ring(f.x, f.y, '#ffb770', radius);
      for (const other of this.foes) {
        if (other.hp > 0 && Math.hypot(f.x - other.x, f.y - other.y) < radius + other.r * 0.45)
          this.hit(other, Math.round(power * (0.6 + 0.2 * this.blast)), true);
      }
    }
  }
  private lastNumber = 0;
  private beginClear() {
    if (this.waveDelay >= 0 || this.settling) return;
    this.shots = [];
    this.foes = [];
    this.rays = [];
    this.waveDelay = this.bossWave ? 1.04 : 0.7;
    this.progress = 1;
    if (this.wave === lastWave) {
      this.end(true);
      return;
    }
    this.sound('clear', this.wave);
    this.announce(this.bossWave ? '首领击破' : '区域清空', '#ffea78', this.waveDelay);
  }
  private offer() {
    const choices: Pick[] = [
      {
        id: 'damage',
        title: '锐羽',
        text: '攻击 ' + this.damage + ' → ' + (this.damage + 9),
        color: '#ffb660',
      },
      {
        id: 'rapid',
        title: '疾风',
        text: '每秒 ' + this.rate.toFixed(1) + ' → ' + (this.rate + 2.5).toFixed(1) + ' 发',
        color: '#50efdb',
      },
    ];
    if (this.lanes < 5)
      choices.push({
        id: 'spread',
        title: '分羽',
        text: '弹道 ' + this.lanes + ' → ' + (this.lanes + 1) + ' 路',
        color: '#79c6ff',
      });
    if (this.pierce < 2)
      choices.push({ id: 'pierce', title: '穿云', text: '再穿过 1 个目标', color: '#d398ff' });
    if (this.blast < 3)
      choices.push({
        id: 'blast',
        title: '星落',
        text: this.blast ? '爆破范围和伤害提升' : '击破时波及周围无人机',
        color: '#ff8390',
      });
    if (this.hp < 5) choices.push({ id: 'repair', title: '筑巢', text: '防线回复 2 点', color: '#aff88a' });
    const pop = (id: string) =>
      choices.splice(
        choices.findIndex((c) => c.id === id),
        1,
      )[0];
    const first = this.wave === 1 ? 'spread' : this.wave % 2 ? 'rapid' : 'damage';
    this.options = [pop(first)];
    if (this.hp <= 2) this.options.push(pop('repair'));
    while (this.options.length < 3)
      this.options.push(choices.splice(Math.floor(this.random() * choices.length), 1)[0]);
    const a = this.nextBird(),
      b = this.nextBird([a]);
    this.options = this.options.map((o, i) => ({ ...o, bird: [a, b, this.leader][i], promote: i === 2 }));
    if (this.evolving) {
      this.options = [
        { id:'pulse', bird:a, title: this.pulseLevel ? '回声 II' : '回声脉冲', color:'#64eed6',
          text: this.pulseLevel ? '总攻速 +50% · 每两轮扩散' : '攻速 +25% · 每三轮震荡周围' },
        { id:'ion', bird:b, title: this.ionLevel ? '离子 II' : '离子羽', color:'#ffb942',
          text: this.ionLevel ? '每 0.9 秒 · 双束贯穿' : '每 1.2 秒 · 贯穿 5 倍伤害' },
        { ...this.options[2], promote:true, bird:this.leader },
      ];
    }
    this.stage = 'choice';
    this.axis = 0;
  }
  select(id: string) {
    if (this.stage === 'playing' && id === 'stance') {
      this.focused = !this.focused;
      this.sound('boost', 0.4);
      this.text(
        this.focused ? '集中阵型 · 1.22×' : '散射阵型',
        this.hero,
        heroY - 62,
        this.focused ? '#ffe57f' : '#80f5ff',
        22,
      );
      this.info();
      return;
    }
    if (this.stage === 'ready') {
      if (/^(bird|wing)-\d{1,2}$/.test(id) && +id.slice(5)<birdArts.length) {
        const bird=+id.slice(5);
        [this.leader,this.wing]=selectPilot([this.leader,this.wing],id.startsWith('wing')?1:0,bird);
        for(const f of this.foes) if(f.kind==='box' && f.bird===bird) f.bird=this.nextBird(this.foes.map(t=>t.bird??-1));
        this.sound('bird',birdArts[bird].base);
      } else if (id === 'wing') {
        this.wing = randomBird(
          this.random,
          [this.wing, this.leader, ...this.foes.map((f) => f.bird ?? -1)],
          3,
        );
        this.sound('bird', birdArts[this.wing].base);
      }
      return;
    }
    const selected = this.options.find((o) => o.id === id);
    if (this.stage !== 'choice' || !selected || selected.bird == null) return;
    if (selected.promote) {
      this.level++;
      this.timers[0] = 0.56;
    } else {
      this.wing = selected.bird;
      this.timers[1] = 0.56;
    }
    this.nextActive = this.time + 0.44;
    if (id === 'pulse') this.pulseLevel++;
    if (id === 'ion') this.ionLevel++;
    if (id === 'rapid') this.rate += 2.5;
    if (id === 'damage') this.damage += 9;
    if (id === 'spread') this.lanes++;
    if (id === 'blast') this.blast++;
    if (id === 'pierce') this.pierce++;
    if (id === 'repair') this.hp = Math.min(6, this.hp + 2);
    this.wave++;
    this.options = [];
    this.stage = 'playing';
    this.sound('boost', this.wave);
    this.immune = 0.48;
    this.ring(this.hero, heroY, '#86f5ff', 125);
    this.prepare();
    this.announce(
      this.bossWave ? '首领来袭' : '第 ' + this.wave + ' 波',
      this.bossWave ? '#ff9fcd' : '#81f2ff',
      0.75,
    );
  }
  private attack(b: Invader, dt: number) {
    const level = this.wave / 3;
    this.bossClock -= dt;
    b.x = this.w / 2 + Math.sin(b.age * (0.88 + level * 0.16)) * (this.right - this.left) * 0.275;
    b.y = 139 + Math.sin(b.age * 2.5) * 10;
    if (this.bossClock <= 0) {
      this.rayCount++;
      const warn = [1.27, 1.06, 0.87][this.difficulty];
      const width = (95 + level * 16) * this.unit;
      this.rays.push({ x: this.hero, width, left: warn, fired: false });
      if (level >= 2) {
        const span = this.right - this.left;
        const x = this.hero + (this.hero > this.w / 2 ? -1 : 1) * span * 0.32;
        this.rays.push({ x, width, left: warn, fired: false });
      }
      if (this.rayCount % 2 === 1 && this.foes.length < 7) {
        for (const sign of [-1, 1]) {
          const x = this.w / 2 + sign * (this.right - this.left) * 0.39;
          this.spawn(level === 3 ? 'wing' : 'orb', x, -10);
        }
      }
      this.bossClock = 3.45 - 0.28 * level;
    }
    for (const ray of this.rays) {
      ray.left -= dt;
      if (ray.left <= 0 && !ray.fired) {
        ray.fired = true;
        this.impact(4, '#ff6c93');
        this.sound('boom', 0.4);
        const dist = Math.abs(this.hero - ray.x);
        if (dist < ray.width / 2 + 11 * this.unit) this.loseLife(this.hero, heroY);
        else if (!ray.grazed && dist < ray.width / 2 + 54 * this.unit) {
          ray.grazed = true;
          this.triggerGraze(ray.x, heroY);
        }
      }
    }
    this.rays = this.rays.filter((r) => r.left > -0.22);
  }
  tick(dt: number) {
    if (this.waveDelay >= 0) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) this.offer();
      return;
    }
    if (this.axis)
      this.target = clamp(
        this.hero + this.axis * dt * 790,
        this.left + 20 * this.unit,
        this.right - 40 * this.unit,
      );
    this.hero += clamp(this.target - this.hero, -dt * 1850, dt * 1850);
    this.escort(dt);
    if (this.waveDelay >= 0 || this.settling) return;
    const drift = this.silence > 0 ? 0 : this.haze > 0 ? 0.46 : 1;
    this.boost = Math.max(0, this.boost - dt);
    this.immune = Math.max(0, this.immune - dt);
    if (this.time - this.lastKill > 1.65) this.streak(0);
    this.firePulse = Math.max(0, this.firePulse - dt * 14);
    if (this.ionLevel && (this.charge += dt) >= (this.ionLevel === 2 ? 0.9 : 1.2)) {
      this.charge = 0;
      for (const dx of this.ionLevel === 2 ? [-21, 21] : [0]) {
        this.shots.push({ x: this.hero + dx, y: this.muzzleY, vx:0, vy:-1210, through:99,
          power: Math.round(this.damage * 5 * (this.focused ? 1.22 : 1)), form:'ion', hit:[] });
      }
      this.ring(this.hero,this.muzzleY,'#ffbf4c',46);
      this.sound('boost',this.ionLevel);
    }
    this.fireIn -= dt;
    if (this.fireIn <= 0) this.fire();
    this.nextPack -= dt;
    if (this.scheduled > 0 && (this.nextPack <= 0 || this.focus.length === 0)) this.formation(false);
    for (const f of this.foes) {
      f.hit = Math.max(0, f.hit - dt);
      if (f.hp <= 0) continue;
      f.age += dt * drift;
      if (f.kind === 'boss') this.attack(f, dt * drift);
      else {
        f.y += f.vy * dt * drift;
        const sway = f.kind === 'wing' ? 43 : f.kind === 'box' ? 0 : 15;
        f.x = f.lane + Math.sin(f.id + f.age * (f.kind === 'wing' ? 2.25 : 1.55)) * sway * this.unit;
        if (f.kind !== 'box' && !f.grazed && f.y >= heroY - 46 && f.y <= heroY + f.r * 0.5) {
          const dx = Math.abs(this.hero - f.x);
          if (dx >= f.r + 12 && dx <= f.r + 58) {
            f.grazed = true;
            this.triggerGraze(f.x, f.y);
          }
        }
        if (f.y + f.r * 0.52 >= heroY) {
          f.hp = 0;
          if (f.kind !== 'box') this.loseLife(f.x, heroY - 12);
        }
      }
      if (this.settling) return;
    }
    for (const s of this.shots) {
      s.x += dt * s.vx;
      s.y += dt * s.vy;
      for (const f of this.foes) {
        if (f.hp <= 0 || f.y < f.r * 0.74 || s.hit.includes(f.id) || Math.abs(s.x - f.x) > f.r + 10) continue;
        if (Math.hypot(s.x - f.x, s.y - f.y) > f.r + 7) continue;
        s.hit.push(f.id);
        this.hit(f, s.power);
        if (this.waveDelay >= 0 || this.settling) return;
        if (s.form === 'pulse') {
          const radius = this.pulseLevel === 2 ? 136 : 106;
          this.ring(f.x,f.y,'#50fce5',radius);
          for (const other of this.foes) {
            if (other === f || other.hp <= 0 || other.y<0 || other.kind === 'box') continue;
            if (Math.hypot(other.x-f.x, other.y-f.y) < radius + other.r)
              this.hit(other, Math.ceil(s.power * 1.35), true);
            if (this.waveDelay >= 0 || this.settling) return;
          }
        }
        if (s.through-- <= 0) break;
      }
    }
    this.shots = this.shots.filter(
      (s) => s.through >= 0 && s.y > -15 && s.x > this.left - 5 && s.x < this.right + 5,
    );
    this.foes = this.foes.filter((f) => f.hp > 0);
    this.info();
    if (!this.scheduled && !this.focus.length) this.beginClear();
  }
  draw(c: Paint, assets: Sprites) {
    drawBlaster(this, c, assets, this.firePulse);
  }
}

function drawBlaster(g: Blaster, c: Paint, assets: Sprites, pulse: number) {
  const { w, h, unit, left, right, time } = g;
  c.save();
  const floor = c.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#1338361b');
  floor.addColorStop(0.65, '#12383424');
  floor.addColorStop(1, '#062b2e4f');
  c.fillStyle = floor;
  c.fillRect(left, 0, right - left, h);
  const movement = g.reduced ? 0 : time;
  for (let i = 0; i < (g.eco ? 33 : 68); i++) {
    const x = (i * 137.325) % w,
      y = (i * 167.835 + movement * (45 + (i % 8) * 25)) % h;
    rect(c, x, y, 1.5 + (i % 3) * 0.55, (i % 5) + 2, 1, i % 3 ? '#b9eeff99' : '#ffdccc95');
  }
  for (const side of [left, right]) {
    rect(c, side - 3, 0, 6, h, 3, '#8cd3b733');
    rect(c, side - 1, 0, 2, h, 1, '#d9e5bf64');
    for (let i = 0; i < 5; i++) {
      const x = side === left ? side + 7 : side - 12;
      const y = (i * 120 + movement * 176) % 600;
      rect(c, x, y - 40, 5, 30, 2, '#e2e8b057');
    }
  }
  c.save();
  c.strokeStyle = '#a2e9ff83';
  c.lineWidth = 1.8;
  c.setLineDash([12, 14]);
  c.beginPath();
  c.moveTo(left, heroY + 1);
  c.lineTo(right, heroY + 1);
  c.stroke();
  c.restore();
  for (const r of g.rays) {
    const x = r.x - r.width / 2;
    if (r.fired) {
      c.fillStyle = '#ff317fbc';
      c.fillRect(x, 0, r.width, h);
      c.fillStyle = '#fff0fe';
      c.fillRect(x + r.width * 0.2, 0, r.width * 0.6, h);
    } else {
      c.fillStyle = '#ff236838';
      c.fillRect(x, 0, r.width, h);
      c.fillStyle = '#ff6f9b';
      c.fillRect(x, 0, 3, h);
      c.fillRect(x + r.width - 3, 0, 3, h);
      for (let i = 0; i < 8; i++) {
        const y = (i * 76 + movement * 230) % 608;
        c.beginPath();
        c.moveTo(x + 10, y);
        c.lineTo(r.x, y + 24);
        c.lineTo(x + r.width - 10, y);
        c.lineWidth = 6;
        c.strokeStyle = '#ff346b90';
        c.stroke();
      }
      label(c, '躲开', r.x, heroY - 76, 26, '#fff8da', '#c21752');
    }
  }
  for (const shot of g.shots) {
    c.save();
    c.translate(shot.x, shot.y);
    c.rotate(Math.atan2(shot.vx, -shot.vy));
    if (shot.form === 'ion') {
      rect(c,-13,-16,26,122,13,'#ffad4560');
      rect(c,-7,-15,14,108,7,'#ffac33');
      rect(c,-3,-13,6,101,3,'#fffdec');
      c.restore();
      continue;
    }
    if (shot.form === 'pulse') {
      disk(c,0,0,16,'#55fff690');
      disk(c,0,0,11,'#0eb8b8');
      disk(c,0,0,7,'#edffff');
      c.restore();
      continue;
    }
    const glow = g.boost > 0 ? '#ffd441' : g.pierce ? '#fca986' : '#6fe2c5';
    rect(c, -8, -12, 16, 42, 8, glow + '45');
    rect(c, -5, -10, 10, 30, 5, glow);
    rect(c, -2.7, -7, 5.4, 20, 3, 'white');
    c.restore();
  }
  for (const f of g.foes) {
    if (f.y < -f.r * 1.3) continue;
    const { x, y, r, kind, hit } = f;
    const color = candy[kind],
      box = kind === 'box',
      boss = kind === 'boss';
    const size = (box ? 2.15 : 2.34) * r,
      flash = hit / 0.12;
    c.save();
    c.translate(x, y);
    if (!box && !g.reduced) c.rotate(Math.sin(f.age * 4 + f.id) * (boss ? 0.05 : 0.095));
    if (!g.reduced) c.scale(1 + 0.13 * flash, 1 - 0.13 * flash);
    if (!sprite(c, assets, 'space-' + spriteIndex[kind], 0, 0, size)) {
      disk(c, 0, 0, r, color);
      disk(c, 0, -3, r * 0.43, '#fff');
      disk(c, 0, 0, r * 0.22, '#1e2049');
    }
    if (flash > 0) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.64 * flash;
      sprite(c, assets, 'space-' + spriteIndex[kind], 0, 0, size);
    }
    c.restore();
    if (box) {
      const cy = y + r + 14;
      if (f.bird != null) {
        birdFlight(c, assets, f.bird, x, y, 1.3 * r, movement);
        label(c, birdArts[f.bird].name, x, y - r * 0.93, Math.max(15, 18 * unit), '#ffeda9', '#18372a');
      }
      rect(c, x - 40 * unit, cy - 14, 80 * unit, 28, 14, '#331535ed');
      label(c, '开锁 ' + f.hp, x, cy, 20 * unit, '#ffe875', '');
    } else if (boss) {
      const barWidth = Math.min(355, w * 0.42);
      const left = (w - barWidth) / 2;
      rect(c, left - 4, 8, barWidth + 8, 25, 13, '#291232');
      rect(c, left, 12, barWidth * clamp(f.hp / f.max, 0, 1), 17, 8, color);
      label(
        c,
        (f.age < 1.75 ? '装甲  ' : '首领  ') + Math.max(0, f.hp) + ' / ' + f.max,
        w / 2,
        21,
        19,
        'white',
        '#400b48',
      );
    } else if (f.max > g.damage || f.hit > 0) {
      const length = 1.7 * r;
      rect(c, x - length / 2 - 1.5, y + r + 2, length + 3, 9, 5, '#0a193a');
      rect(c, x - length / 2, y + r + 3.5, length * clamp(f.hp / f.max, 0, 1), 6, 3, color);
    }
  }
  g.freed.draw(c, assets, time, w, g.reduced);
  if (g.stage === 'playing') trails(g, c, assets);
  const x = g.hero,
    y = heroY;
  if (g.hp) {
    c.save();
    c.translate(x, y + (g.reduced ? 0 : Math.sin(time * 6) * 2 + 6 * pulse));
    c.scale(unit, unit);
    if (g.immune > 0) {
      disk(c, 0, 0, 59, '#35deff4b');
      c.lineWidth = 3;
      c.strokeStyle = '#a6f8ff';
      c.stroke();
    }
    for (const i of [-1, 1]) {
      const length = 26 + Math.sin(time * 33) * 6;
      rect(c, i * 9 - 6, 19, 12, length, 6, '#00caff88');
      rect(c, i * 9 - 3, 19, 6, length * 0.76, 3, '#9cfbff');
    }
    if (!sprite(c, assets, 'space-0', 0, 0, 108)) {
      disk(c, 0, 0, 32, '#ffaf51');
      rect(c, 14, -46, 15, 44, 6, '#5af9ff');
    }
    if (pulse > 0) {
      disk(c, 0, -47, 16 * pulse, g.boost ? '#ffe947bb' : '#31eeffce');
      disk(c, 0, -47, 9 * pulse, 'white');
    }
    c.restore();
    if (g.boost > 0) {
      const tx = x < w / 2 ? x + 103 * unit : x - 103 * unit;
      label(c, '超频 ' + g.boost.toFixed(1), tx, heroY + 19, 20, '#ffed74');
      rect(c, tx - 46, heroY + 37, 92 * Math.min(1, g.boost / 3.2), 6, 3, '#ffe579');
    }
  }
  if (g.stage === 'playing' && g.focused) {
    c.save();
    c.setLineDash([7, 10]);
    c.strokeStyle = '#ffe68468';
    c.lineWidth = 2;
    for (const sign of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + sign * 26 * unit, g.muzzleY);
      c.lineTo(x + sign * 11 * unit, 68);
      c.stroke();
    }
    c.restore();
  }
  if (g.stage === 'ready') {
    c.save();
    c.setLineDash([9, 12]);
    c.strokeStyle = '#9ffcffdd';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(g.cannon, g.muzzleY);
    c.lineTo(g.cannon, 171);
    c.stroke();
    c.restore();
    for (const dir of [-1, 1]) {
      const edge = x + dir * 147 * unit;
      c.beginPath();
      c.moveTo(x + dir * 66 * unit, y);
      c.lineTo(edge, y);
      c.moveTo(edge - dir * 16, y - 13);
      c.lineTo(edge, y);
      c.lineTo(edge - dir * 16, y + 13);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = 6;
      c.strokeStyle = suitColor;
      c.stroke();
    }
  }
  if (g.ionLevel) {
    rect(c, x-34, y+43, 68, 5, 3, '#362344');
    rect(c, x-34, y+43, 68*g.ionProgress, 5, 3, '#ffb952');
  }
  if (g.combo >= 3) label(c, g.combo + ' 连击', right - 18, 42, 31, '#ffef96', '#272053', 'right');
  c.restore();
}
