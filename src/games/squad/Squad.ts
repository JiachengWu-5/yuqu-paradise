import {
  ArcadeScene,
  clamp,
  type Paint,
  type Sprites,
  type Gesture,
  type ArcadeSetup,
} from '../arcade/core';
import {
  addStats,
  digits,
  gateCount,
  gateStats,
  gear,
  describeUpgrade,
  makeGates,
  perkPool,
  perks,
  sectorLength,
  stepTime,
  upgrade,
  weapons,
  type Stats,
  type Perk,
  type Mods,
  type Gate,
} from './gear';
import { formation, groundY, pointerX, screenX } from './projection';
import { convoyHull, nextWave, reportWave, type Pace } from './director';
import { responseDuration, responseFor, type Response } from './plumage';
import { habitatLink, habitatSkills, riskFork, nextGuide } from './tactics';
import { activePins, signature, cooldown, type Sigil } from './signals';
import {
  flankRate,
  toolShare,
  cooldowns,
  pickFoe,
  sideChoice,
  toolChoices,
  type ToolSlot,
  type WingArc,
} from './mounts';
import { baseArmor, baseAttack, challenges, deliver, depart, type Departure } from './station';
import { drawBridge } from './bridge';
import { birds, findHabitat, speciesNames } from '../birds/species';
import { birdArts, randomBird, accents } from '../birds/skills';
import {
  chapters,
  flightLength,
  tracks,
  truckLoad,
  passengers,
  birdRanks,
  rankText,
  rankId,
  rankCap,
  chorusPerks,
  teamLinks,
} from './migration';
import type { MigrationSave, FlightStorage } from './checkpoint';
import {
  flockBonus,
  rescueTotal,
  resolveCall,
  route,
  type Cage,
  type Callout,
  type FreeFlight,
} from './birds';
import {
  strikes,
  type Arc,
  type Bot,
  type Breakthrough,
  type Hazard,
  type Pulse,
  type SquadHud,
  type Tracer,
} from './types';
import { spawnBot, spawnWaveRow, type SpawnHost } from './waves';

export {
  strikes,
  type Arc,
  type Bot,
  type Breakthrough,
  type Hazard,
  type Pulse,
  type SquadHud,
  type Tracer,
} from './types';
const secondsToGate = 5.7;
const gateSpeed = 7.25;
const gateLine = 2.7;
const botNames = ['布网人', '捕鸟人', '盾手', '追猎者'];
const tint = ['#ff696a', '#65ecff', '#eb8cff', '#ffa124'];

export class Squad extends ArcadeScene {
  leader = 0;
  leaderTimer = 0.18;
  freed: number[] = [];
  released: number[] = [];
  cage: Cage | null = null;
  flight: FreeFlight | null = null;
  callout: Callout | null = null;
  still = 0;
  song = 0;
  drill = 0;
  slow = 0;
  fan = 0;
  fastLock = false;
  private lastBird: number | null = null;
  private rescueOrder: number[] = [];
  private readonly rescued?: (id: number) => void;
  gunIndex = 0;
  stats: Stats = { count: 1, attack: 1, rapid: 1, crit: 0.055, armor: 3 };
  mods: Mods = {};
  kit = gear(weapons[0], this.stats, this.mods);
  squad = formation(1);
  target = 0;
  x = 0;
  bank = 0;
  oblique = 0;
  kills = 0;
  energy = 0;
  overdrive = 0;
  heat = 0;
  resonance = 0;
  get voice(): Partial<Response> {
    return this.resonance > 0 ? responseFor(this.gunIndex, this.leader) : {};
  }
  armorFlash = 0;
  recruitGlow = 0;
  wavePlan = nextWave(0, { pressure: 0, previousPower: 0 }, 1);
  pace: Pace = { pressure: 0, previousPower: 0 };
  surgeFx: Breakthrough | null = null;
  volley = 1;
  volleyLeft = 0;
  private startingKills = 0;
  private near = 0;
  private costs = 0;
  private reserve = '';
  private reserveTime = 0;
  private recheck = true;
  advanceWarning = 0;
  private rushes = 0;
  private readyToRush = false;
  road = 0;
  district = 0;
  cleared = 0;
  segmentT = 0;
  readyForBoss = false;
  boss: Bot | null = null;
  alarm: Hazard | null = null;
  netCast = false;
  storedStrike = 0;
  secondCast = false;
  private stack = 0;
  private stackClock = 0;
  private stackCrit = false;
  get reflectCap() {
    return (this.boss?.max ?? 1) * 0.12;
  }
  private nets = 0;
  gates: [Gate, Gate] | null = null;
  waveName = '';
  enemies: Bot[] = [];
  shots: Tracer[] = [];
  arcs: Arc[] = [];
  pulses: Pulse[] = [];
  rerolls = 2;
  tip = '';
  tipT = 0;
  tipColor = '#8af8ff';
  respawned = false;
  private lastId = 0;
  private timer = 0;
  private safe = 0;
  private comboHold = 0;
  private bossClock = 0;
  private bossBurst = 0;
  private bossCount = 0;
  private firing = 0;
  private draftFromBoss = false;
  private finishBoss = -1;
  private planned = 0;
  private batch = 0;
  private pack = 0;
  private nextRank = 0;
  private type = 0;
  private direction = 1;
  private countThisWave = 0;
  private lastFireAt = -1;
  private lastBurstAt = -1;
  private lastToastAt = -1;
  muzzle: number[] = [];
  // A long flight is a sequence of four complete migrations. The local
  // district still indexes the existing three pieces of road scenery.
  campaign = false;
  chapter = 0;
  track = -1;
  guide = -1;
  phase: 'draft' | 'route' = 'draft';
  wings: number[] = [];
  ranks: number[] = speciesNames.map(() => 1);
  allies: number[] = [];
  fieldPins: number[] = [];
  nextLink = 2;
  detour = 0;
  escort = false;
  private activeRank(base:number) {
    return Math.max(this.ranks[base], ...this.team.filter(n=>birdArts[n].base===base).map(n=>this.ranks[n]));
  }
  get link() { return habitatLink([...this.team,this.guide]); }
  timers = [0.22, 4.8, 7.4, 5.3];
  reachGlow = 0;
  aimGlow = 0;
  barrage = 0;
  vulnerable = 0;
  aura: string = '';
  auraTime = 0;
  impacts: { x: number; z: number; critical: boolean; age: number; heavy: boolean; far: boolean }[] = [];
  wakes: { x: number; z: number; age: number; id: number; target: number; level: number }[] = [];
  private echoQueue: number[] = [];
  private chainTime = 0;
  private guideOnArrival = false;
  private tookSave = false;
  private savedDifficulty: number | null = null;
  departure?: Departure;
  supplies = 0;
  stationSaved = true;
  private convoys = 0;
  private sigils: Sigil[] = [];
  private lastSignal: number[] = [];
  private queuedSigils: Sigil[] = [];
  private nextSignal = 0;
  private signal(trigger: number) {
    if (!this.sigils.length) return;
    for (const pin of this.sigils) {
      if (pin.base !== trigger || (this.lastSignal[pin.id] ?? -cooldown) + cooldown > this.time) continue;
      this.lastSignal[pin.id] = this.time;
      this.queuedSigils.push(pin);
    }
  }
  private answer() {
    if (!this.queuedSigils.length || this.nextSignal > this.time || this.settling || this.finishBoss >= 0)
      return;
    const pin = this.queuedSigils.shift()!;
    const amount = pin.value;
    this.nextSignal = this.time + 0.33;
    this.chorus('信物 · ' + speciesNames[pin.id] + ' ' + pin.move);
    this.sound('bird', pin.base);
    this.wakes.push({ x: this.x, z: 20, id: pin.id, target: this.x, level: pin.base, age: 0 });
    if (this.wakes.length > 4) this.wakes.shift();
    switch (pin.accent) {
      case 'frost':
        this.slow = Math.max(this.slow, amount);
        break;
      case 'haste':
        this.song = Math.max(this.song, amount);
        break;
      case 'guard':
        this.safe = Math.max(this.safe, amount);
        break;
      case 'piercing':
        this.drill = Math.max(this.drill, amount);
        break;
      case 'wings':
        this.fan = Math.max(this.fan, amount);
        break;
      case 'blast': {
        const b =
          this.boss ?? this.enemies.filter((b) => b.health > 0).sort((a, b) => b.health - a.health)[0];
        if (b) {
          this.blast(b, 2.5, (b.max * amount) / 180, '#ffb852');
          this.damage(b, ((b.max * amount) / 100) * (b.boss ? 0.084 : 1));
        }
        break;
      }
      case 'wave':
        for (const b of this.enemies) if (b.z < 28 && b.health > 0) b.z += amount * (b.boss ? 0.4 : 1);
        this.pulses.push({ x: this.x, z: 1, radius: 13, age: 0, color: '#c4efff' });
        break;
      case 'pulse':
        this.surge(amount / 100);
        break;
      case 'spark': {
        const b = this.boss ?? this.enemies.find((f) => f.health > 0);
        if (b) {
          this.connect(b, this.kit.power * 0.13, amount - 1);
          this.damage(b, this.kit.power * 0.13);
        }
        break;
      }
      case 'focus':
        this.vulnerable = Math.max(amount, this.vulnerable);
        break;
      case 'rain':
        this.plumeStorm(amount);
        break;
      case 'relay':
        this.timers = this.timers.map((t) => Math.max(0.05, t - amount));
        break;
    }
  }
  private bond(id: number) {
    return this.departure?.pins[id] ?? 0;
  }
  private report(won = false) {
    const station = this.storage?.station;
    if (!station || !this.departure) return;
    const data = deliver(station.read(), this.departure.id, this.campaign, this.level, {
      gates: this.cleared,
      birds: this.freed.length + this.released.length,
      convoys: this.convoys,
      kills: this.kills,
      score: this.score,
      combo: this.bestCombo,
      won,
    });
    this.stationSaved = station.write(data);
    if (this.stationSaved) this.supplies = data[this.campaign ? 'long' : 'quick']!.paid;
  }
  private lastSpark = -1;
  bossTrail = 1;
  private hitHold = 0;
  savedOk = true;
  get level() {
    return this.savedDifficulty ?? this.difficulty;
  }
  get length() {
    return this.campaign ? flightLength : gateCount;
  }
  get localGate() {
    return this.cleared - this.chapter * gateCount;
  }
  get rescueGoal() {
    return this.campaign ? speciesNames.length : rescueTotal;
  }
  get reach() {
    return Math.min(38, this.kit.reach + (this.voice.reach ?? 0) + (this.mods.hymn && this.song > 0 ? 4 : 0));
  }
  get guardian() {
    return chapters[this.chapter].bosses[this.district];
  }
  get lastFlock() {
    return this.released.slice(-(this.campaign ? truckLoad(this.district, this.chapter) : 3));
  }
  get team() {
    return [this.leader, ...this.wings];
  }
  private hasTechnique(base: number) {
    return birdArts[this.leader].base === base || this.wings.some(id=>birdArts[id].base === base);
  }
  private squadHas(a: number, b: number) {
    return this.hasTechnique(a) && this.hasTechnique(b);
  }
  private checkpoint(checkpoint: MigrationSave['checkpoint']) {
    if (!this.campaign || !this.storage || this.settling || this.result) return;
    const data: MigrationSave = {
      version: 1,
      tools: this.tools.map((t) => ({ ...t })),
      ...(this.departure ? { departure: this.departure } : {}),
      bestCombo: this.bestCombo,
      pace: { ...this.pace },
      volley: { amount: this.volley, remaining: this.volleyLeft },
      checkpoint,
      cleared: this.cleared,
      difficulty: this.level,
      leader: this.leader,
      gun: this.gunIndex,
      flight: this.team,
      allies: [...this.allies],
      fieldPins: [...this.fieldPins],
      escort: this.escort,
      nextLink: this.nextLink,
      detour: this.detour,
      ranks: [...this.ranks],
      freed: [...this.freed],
      released: [...this.released],
      order: [...this.rescueOrder],
      track: this.track,
      guide: this.guide,
      stats: { ...this.stats },
      mods: { ...this.mods },
      rerolls: this.rerolls,
      respawned: this.respawned,
      score: this.score,
      kills: this.kills,
      time: this.time,
      energy: this.energy,
      quickLock: this.fastLock,
      last: this.lastBird,
      picks: checkpoint === 'draft' ? this.options.map((k) => k.id) : [],
    };
    this.savedOk = this.storage.commit(data);
  }
  private resume(s: MigrationSave) {
    this.campaign = true;
    this.savedDifficulty = s.difficulty;
    this.bestCombo = s.bestCombo ?? 0;
    this.departure = s.departure;
    this.tools = (s.tools ?? []).map((t) => ({ ...t }));
    if (this.departure) this.sigils = activePins(this.departure.pins);
    this.convoys = Math.floor(s.cleared / 4) - Number(s.checkpoint === 'boss');
    const history = this.storage?.station?.read().long;
    if (history && history.id === s.departure?.id) this.supplies = history.paid;
    if (s.pace) this.pace = { ...s.pace };
    if (s.volley) {
      this.volley = s.volley.amount;
      this.volleyLeft = s.volley.remaining;
    }
    this.cleared = s.cleared;
    const step = s.cleared - Number(s.checkpoint !== 'gate');
    this.chapter = Math.floor(step / gateCount);
    this.district = Math.floor(step / 4) % 3;
    this.leader = s.leader;
    this.gunIndex = s.gun;
    this.wings = s.flight.slice(1);
    this.ranks = speciesNames.map((_,i)=>s.ranks[i] ?? 1);
    this.allies = [...(s.allies ?? [])];
    this.fieldPins = [...(s.fieldPins ?? [])];
    this.sigils.push(...this.fieldPins.map(id=>signature(id,3)));
    this.escort = !!s.escort;
    this.detour = s.detour ?? 0;
    this.nextLink = s.nextLink ?? 2;
    this.freed = [...s.freed];
    this.released = [...s.released];
    this.rescueOrder = [...s.order];
    this.track = s.track;
    this.guide = s.guide;
    this.stats = { ...s.stats };
    this.mods = { ...s.mods };
    this.rerolls = s.rerolls;
    this.respawned = s.respawned;
    this.score = s.score;
    this.kills = s.kills;
    this.time = s.time;
    this.energy = s.energy;
    this.fastLock = s.quickLock;
    this.lastBird = s.last;
    this.progress = this.cleared / this.length;
    this.equip();
    if (s.checkpoint === 'gate') this.newSegment();
    else if (s.checkpoint === 'boss') this.startBoss();
    else if (s.checkpoint === 'route') this.chooseRoute();
    else {
      this.stage = 'choice';
      this.phase = 'draft';
      this.draftFromBoss = this.cleared % 4 === 0;
      this.options = s.picks.map((id) => this.previewOption(id));
    }
    this.tipFor('接力归队 · ' + chapters[this.chapter].name, 1.75);
  }
  private chooseRoute() {
    this.phase = 'route';
    this.stage = 'choice';
    this.options = [];
    this.interrupt();
    this.checkpoint('route');
  }
  private nextDistrict() {
    this.district++;
    if (this.district === 3) {
      this.chapter++;
      this.district = 0;
      // Each new flock includes any species that were missed on an earlier leg.
      this.rescueOrder = route(this.leader, this.random).sort(
        (a, b) => Number(this.freed.includes(a)) - Number(this.freed.includes(b)),
      );
      this.rerolls = Math.min(8 + this.bond(2), this.rerolls + 2);
    }
    this.stats = addStats(this.stats, { armor: 1, count: Math.max(0, 5 - this.stats.count) });
    this.options = [];
    this.stage = 'playing';
    this.phase = 'draft';
    this.safe = 0.92;
    this.newSegment();
  }
  constructor(
    setup: ArcadeSetup,
    rescued?: (id: number) => void,
    private readonly previousRescues: readonly number[] = [],
    private readonly storage?: FlightStorage,
    opening?:{leader:number;guide:number},
  ) {
    super(setup);
    this.rescued = rescued;
    this.campaign = !!storage;
    this.leader=opening?.leader??0;
    this.guide=opening?.guide??randomBird(this.random, [this.leader], 12);
    this.stats.armor = [5, 3, 2, 2, 1][this.level];
    this.equip();
  }
  get gun() {
    return weapons[this.gunIndex];
  }
  get gateZ() {
    return gateLine + (secondsToGate - this.segmentT) * gateSpeed;
  }
  get selected() {
    return Math.abs(this.x) < 0.34 ? -1 : this.x < 0 ? 0 : 1;
  }
  get sideBound() {
    const far = Math.max(...this.squad.slice(0, 6).map((p) => Math.abs(p.x)));
    const depth = this.squad.at(-1)?.z ?? 0;
    return Math.min(4.58, 5.37 * (1 + 0.027 * depth) - 0.45) - far;
  }
  tools: ToolSlot[] = [];
  private reload = [0, 0];
  strokes: WingArc[] = [];
  private castTools(dt: number) {
    for (let index = 0; index < this.tools.length; index++) {
      if ((this.reload[index] -= dt) > 0) continue;
      const { gun, rank } = this.tools[index];
      const x = clamp(this.x + (index === 0 ? 1.51 : -1.51), -4.45, 4.45);
      const target = pickFoe(this.enemies, gun, x, this.reach);
      if (!target) {
        this.reload[index] = 0.064;
        continue;
      }
      this.reload[index] = cooldowns[gun];
      const z = 1.27,
        tx = target.x,
        tz = target.z;
      const damage = this.frontPower * toolShare(rank) * cooldowns[gun];
      const fx: WingArc = { gun, rank, x, z, tx, tz, age: 0 };
      if (this.strokes.length < 6) this.strokes.push(fx);
      this.sound('fire', 1.14 + gun * 0.09);
      switch (gun) {
        case 0: {
          for (let k = 0; k < 4; k++) {
            const b = target.health > 0 ? target : pickFoe(this.enemies, gun, x, this.reach);
            if (!b) break;
            this.damage(b, damage * 0.25 * (b.boss || b.type === 8 || b.type === 2 ? 1.6 : 1));
            if (this.finishBoss >= 0) return;
          }
          break;
        }
        case 1: {
          const n = 4 + rank * 2,
            slope = clamp((tx - x) / Math.max(0.5, tz - z), -0.9, 0.9);
          for (let j = 0; j < n; j++) {
            this.shots.push({
              x,
              z,
              vx: 59 * (slope + (j - (n - 1) / 2) * 0.084),
              vz: 59,
              dmg: damage / n,
              pierce: rank - 1,
              last: -1,
              limit: this.reach,
              critical: false,
              feather: true,
            });
          }
          break;
        }
        case 2: {
          const slope = (tx - x) / Math.max(0.6, tz - z);
          fx.tz = Math.min(this.reach, z + (5 - Math.sign(slope) * x) / Math.max(0.01, Math.abs(slope)));
          fx.tx = x + slope * (fx.tz - z);
          for (const b of this.enemies)
            if (
              b.health > 0 &&
              b.z <= this.reach &&
              (b === target || Math.abs(b.x - x - slope * (b.z - z)) < b.radius + 0.3 + rank * 0.16)
            )
              this.damage(b, damage);
          break;
        }
        case 3: {
          const radius = 1.8 + rank * 0.48;
          for (const b of this.enemies)
            if (b.health > 0 && (b.x - tx) ** 2 + ((b.z - tz) * 0.66) ** 2 < radius ** 2)
              b.chill = Math.max(b.chill, 1 + rank * 0.5);
          this.blast(target, radius, damage * 0.68, '#a9deff');
          this.damage(target, damage);
          break;
        }
        case 4:
          this.connect(target, damage, 3 + rank * 2);
          this.damage(target, damage);
          break;
        case 5:
          for (const b of this.enemies)
            if (b.health > 0 && Math.abs(b.z - tz) < 1.2 + rank * 0.37) this.damage(b, damage);
          break;
      }
      if (this.finishBoss >= 0 || this.settling) return;
    }
  }
  get basePower() {
    return Math.round(this.kit.power * flankRate(this.tools));
  }
  get frontPower() {
    return (
      this.kit.power *
      this.volley *
      (1 + (this.voice.damage ?? 0)) *
      this.speedBonus *
      (1 + this.bonusPellets / this.kit.pellets)
    );
  }
  get power() {
    return Math.round(this.frontPower * flankRate(this.tools));
  }
  get speedBonus() {
    return (
      (this.detour > 0 ? 0.8 : 1) *
      (1 + (this.voice.speed ?? 0)) *
      (1 + this.heat * 0.94) *
      (this.overdrive > 0 ? 1.72 : 1) *
      (this.song > 0 ? 1.5 + 0.1 * (this.activeRank(1) - 1) : 1)
    );
  }
  previewReach(g: Gate) {
    return gear(this.gun, gateStats(this.stats, g, this.mods), this.mods).reach;
  }
  preview(g: Gate) {
    return Math.round(
      gear(this.gun, gateStats(this.stats, g, this.mods), this.mods).power *
        flankRate(this.tools) *
        (g.burst ?? this.volley) *
        (1 + (this.voice.damage ?? 0)) *
        this.speedBonus *
        (1 + this.bonusPellets / this.kit.pellets),
    );
  }
  get hud(): SquadHud {
    return {
      ...super.hud,
      tools: this.tools.map((x) => ({ ...x })),
      flashes: this.reload.map((t, i) => t - (cooldowns[this.tools[i]?.gun] ?? 1) + 0.33),
      level: this.level,
      supplies: this.supplies,
      departure: this.departure,
      stationSaved: this.stationSaved,
      leader: this.leader,
      freed: this.freed,
      released: this.released,
      callout: this.callout,
      leaderTimer: this.leaderTimer,
      multiplier: this.stats.multiplier ?? 1,
      volley: this.volley,
      volleyLeft: this.volleyLeft,
      reserve: this.reserveTime > 0 ? this.reserve : '',
      runningGate: this.cleared + (this.gates ? 1 : 0),
      hp: this.stats.count,
      kills: this.kills,
      gate: this.cleared,
      district: this.district,
      power: this.power,
      armor: this.stats.armor,
      energy: Math.floor(this.energy),
      overdrive: this.overdrive,
      elapsed: Math.floor(this.time),
      mods: { ...this.mods },
      rerolls: this.rerolls,
      gun: this.gunIndex,
      attack: Math.round(100 * (this.stats.attack - 1)),
      rate: this.kit.rate * this.speedBonus,
      bossLife: this.boss ? this.boss.health / this.boss.max : 0,
      netCast: this.netCast,
      stored: Math.floor((100 * this.storedStrike) / this.reflectCap),
      second: this.secondCast,
      bossName: this.boss ? this.guardian : '',
      campaign: this.campaign,
      phase: this.phase,
      chapter: this.chapter,
      route: this.track,
      guide: this.guide,
      team: this.team,
      allies: this.allies,
      fieldPins: this.fieldPins,
      link: this.link,
      nextLink: this.nextLink,
      detour: this.detour,
      escort: this.escort,
      timers: this.timers.map((t) => t * (1 - (this.mods.wingbeat ?? 0) * 0.18)),
      ranks: this.ranks.slice(),
      reach: this.reach,
      resonance: this.resonance,
      baseReach: this.kit.reach,
      length: this.length,
      rescueGoal: this.rescueGoal,
      lastFlock: this.lastFlock,
      savedOk: this.savedOk,
      aura: this.auraTime > 0 ? this.aura : '',
      bossRecover: this.boss ? this.bossTrail : 0,
      tip: this.tipT > 0 ? this.tip : '',
      tipColor: this.tipColor,
    };
  }
  private equip() {
    this.kit = gear(this.gun, this.stats, this.mods);
    this.squad = formation(this.stats.count);
    this.hp = this.stats.count;
    this.detail = this.gun.name;
    this.status = chapters[this.chapter].places[this.district];
    this.x = clamp(this.x, -this.sideBound, this.sideBound);
    this.target = clamp(this.target, -this.sideBound, this.sideBound);
  }
  input(t: Gesture, x: number, _y: number) {
    if (this.stage !== 'playing' || this.settling) return;
    if (t === 'down' || t === 'move') {
      this.target = clamp(pointerX(this.w, x), -this.sideBound, this.sideBound);
    }
  }
  key() {
    this.select('overdrive');
  }
  onStart() {
    if (this.tookSave && this.storage?.save) {
      this.resume(this.storage.save);
      return;
    }
    if (this.storage?.station) {
      const camp = this.storage.station.read();
      this.departure = depart(camp);
      this.sigils = activePins(this.departure.pins);
      this.stats = addStats(this.stats, {
        attack: baseAttack(camp.level) / 100,
        armor: baseArmor(camp.level) + this.bond(6),
        count: this.bond(10),
        rapid: 0.08 * this.bond(1),
        reach: 2 * this.bond(3),
        crit: 0.07 * this.bond(11),
      });
      this.energy = this.bond(8) * 25;
      this.rerolls += this.bond(2);
      if (camp.level > 1 || camp.active.length)
        this.chorus(
          '护鸟站 ' +
            camp.level +
            ' 级 · ' +
            (camp.active.length ? camp.active.map((id) => speciesNames[id]).join(' / ') : '物资就位'),
        );
    }
    this.rescueOrder = route(this.leader, this.random);
    this.newSegment();
    this.tipFor('拖到左边，对准金锁半秒放飞', 4.12);
  }
  private tipFor(text: string, seconds = 1.26, color = '#a7fbff') {
    this.tip = text;
    this.tipT = seconds;
    this.tipColor = color;
  }

  private placeCage() {
    // Never put a cage under the player on two consecutive straight runs.
    // The hint and golden lock are in front of the gate for the entire rescue.
    const side =
      this.cleared === 0 ? -1 : Math.abs(this.x) < 0.5 ? (this.random() > 0.5 ? 1 : -1) : -Math.sign(this.x);
    this.cage = { id: this.rescueOrder[this.localGate], x: 2.16 * side, z: 20.5, progress: 0 };
  }
  get aligned() {
    return !!this.cage && Math.abs(this.x - this.cage.x) < 1.31;
  }
  private updateCage(dt: number) {
    const cage = this.cage;
    if (!cage) return;
    cage.z = 20.5 - 4.38 * this.segmentT;
    if (cage.z < 2.13) {
      this.cage = null;
      this.tipFor('鸟笼已错过，准备选门', 0.96, '#ffeab1');
      return;
    }
    if (this.segmentT < 0.41 || !this.aligned || cage.z > this.reach) return;
    cage.progress +=
      dt / ((this.fastLock ? 0.28 : this.gunIndex === 0 ? 0.4 : 0.56) * (1 - 0.14 * this.bond(4)));
    if (cage.progress < 1) return;
    this.cage = null;
    const repeat = this.freed.includes(cage.id);
    if (!repeat) {
      this.freed = [...this.freed, cage.id];
      this.rescued?.(cage.id);
    } else {
      this.ranks[cage.id] = Math.min(rankCap, this.ranks[cage.id] + 1);
    }
    if (cage.id !== this.leader && cage.id!==this.guide && !this.wings.includes(cage.id) && this.wings.length < 2) {
      this.wings.push(cage.id);
      this.timers[this.wings.length] = this.wings.length === 1 ? 4.2 : 6.2;
    }
    if (this.mods.keeper) this.stats = addStats(this.stats, { armor: 2 });
    const escort = this.cleared > 0 && this.stats.count + this.stats.armor <= 5;
    if (escort) {
      this.stats = addStats(this.stats, { armor: this.chapter === 0 ? 3 : 2 });
      this.safe = Math.max(this.safe, 1.15);
      this.tipFor(speciesNames[cage.id] + '护送 · 护盾 +' + (this.chapter === 0 ? 3 : 2), 1.35, '#acf9f1');
    }
    this.flight = { ...cage, age: 0 };
    const rescueScore = 350 + this.freed.length * 40;
    this.score += rescueScore;
    this.grantEnergy(6);
    const x = screenX(this.w, cage.x, cage.z),
      y = groundY(cage.z);
    this.burst(x, y - 28, '#ffdf66', 23, 154);
    this.ring(x, y - 28, '#ffec99', 74);
    this.text('+'+rescueScore, clamp(x,36,this.w-36), y-42, '#ffe278', 19);
    this.impact(3.6);
    if (!this.reduced) this.hitHold = 0.06;
    this.sound('discovery', cage.id);
    this.call(cage.id, repeat ? '进阶' : '放飞');
    this.signal(4);
    if (!repeat) this.report();
    if (this.cleared === 0) this.tipFor('看火力，移到想穿过的门前', 3.06, '#ffea8f');
  }

  private chorus(text: string) {
    this.aura = text;
    this.auraTime = 2.05;
  }
  private surge(fraction: number, limit = 36) {
    for (const foe of this.enemies)
      if (foe.health > 0 && foe.z < limit) this.damage(foe, foe.max * fraction * (foe.boss ? 0.082 : 1));
    this.pulses.push({ x: this.x, z: 7, radius: 16, age: 0, color: '#ffdc77' });
  }
  private plumeStorm(rows = 1) {
    for (let y = 0; y < rows; y++)
      for (let k = -5; k <= 5; k++) {
        this.shots.push({
          x: this.x + k * 0.18,
          z: 1 - y * 0.68,
          vx: k * 5.5,
          vz: 43,
          dmg: this.kit.damage * (2.6 + Math.sqrt(this.stats.count)),
          pierce: 5,
          last: -1,
          limit: 38,
          critical: false,
          feather: true,
        });
      }
  }
  private accent(id: number) {
    const { accent } = birdArts[id];
    if (!accent) return;
    this.chorus(speciesNames[id] + ' · ' + accents[accent]);
    switch (accent) {
      case 'frost':
        this.slow = Math.max(2.6, this.slow);
        break;
      case 'haste':
        this.song = Math.max(2.5, this.song);
        break;
      case 'guard':
        this.safe = Math.max(2.4, this.safe);
        break;
      case 'piercing':
        this.drill = Math.max(3, this.drill);
        break;
      case 'wings':
        this.fan = Math.max(2.6, this.fan);
        break;
      case 'blast': {
        const target =
          this.boss ?? this.enemies.filter((b) => b.health > 0).sort((a, b) => b.health - a.health)[0];
        if (target) {
          this.blast(target, 2.5, target.max * 0.6, '#ffb852');
          this.damage(target, target.max * (target.boss ? 0.066 : 1));
        }
        break;
      }
      case 'wave':
        for (const b of this.enemies) if (b.z < 28 && b.health > 0) b.z += b.boss ? 2 : 5;
        break;
      case 'pulse':
        this.surge(0.33);
        break;
      case 'spark': {
        const b = this.boss ?? this.enemies.find((f) => f.health > 0);
        if (b) {
          this.connect(b, this.kit.damage * 7, 9);
          this.damage(b, this.kit.damage * 7);
        }
        break;
      }
      case 'focus':
        this.vulnerable = 4;
        break;
      case 'rain':
        this.plumeStorm(2);
        break;
      case 'relay':
        this.timers = this.timers.map((t) => Math.max(0.05, t - 3));
        break;
    }
  }
  private call(id: number, source = '') {
    const art = birdArts[id];
    const { effective, skill, label } = resolveCall(art.base, this.lastBird);
    if (effective !== null) this.lastBird = effective;
    const bird = birds[art.base];
    const subject = effective ?? art.base;
    const rank = this.ranks[id] ?? 1;
    const lv = rank - 1;
    const color = bird.color;
    const echo = art.base === 2 && effective !== null;
    const title = art.accent ? art.skill : label;
    const detail = echo ? birds[subject].tag : art.accent ? art.tag : rankText(subject, rank);
    const start = {
      id,
      skill,
      label: (source ? source + ' ' : '') + art.name + ' · ' + title,
      detail,
      life: 1.67,
      target: this.x,
      z: 21,
    };
    this.callout = start;
    if (id === this.leader) {
      this.signal(10);
      this.resonance = responseDuration;
      if (this.voice.wind) this.heat = 1;
      if (this.voice.reach) this.reachGlow = 1.3;
    }
    if (this.mods.spring) this.grantEnergy(8 * this.mods.spring);
    this.sound('bird', art.base);
    // Wing partners cast their own instrument a second time when they sing.
    const seat = this.wings.indexOf(id);
    if (seat >= 0 && this.tools[seat]) this.reload[seat] = 0;
    if (id === this.leader && this.tools.length) this.reload = [0, 0.22];
    this.pulses.push({ x: this.x, z: 1, radius: 4.2, age: 0, color });
    if (this.mods.feathers) this.plumeStorm(this.mods.feathers);
    switch (skill) {
      case 'still':
        this.still = Math.max(this.still, 1.6 + lv * 0.35);
        for (const f of this.enemies) f.chill = Math.max(f.chill, 2.1 + lv * 0.5);
        if (lv > 0) this.surge(0.09 * lv);
        if (echo && this.squadHas(0, 2)) {
          this.surge(0.25);
          this.chorus('寒潮回声 · 冰封震荡');
        }
        break;
      case 'song':
        this.song = Math.min(7, this.song + 3.5 + lv * 0.4);
        if (echo && this.squadHas(1, 2)) {
          this.barrage = this.song;
          this.chorus('双声部 · 额外弹幕');
        }
        break;
      case 'echo':
        this.surge(0.77, 30);
        this.pulses.push({ x: this.x, z: 4, radius: 13, age: 0, color });
        break;
      case 'dive':
        for (const f of this.enemies) {
          if (f.health <= 0 || Math.abs(f.x - this.x) > f.radius + 1.31 + lv * 0.36) continue;
          this.damage(f, f.max * (f.boss ? 0.072 + lv * 0.022 : 1.04));
          if (f.boss) this.still = Math.max(0.92, this.still);
        }
        break;
      case 'peck':
        this.fastLock = true;
        this.drill = Math.min(9, this.drill + 4 + lv * 0.58);
        break;
      case 'gaze':
        this.slow = Math.min(9, this.slow + 4 + lv * 0.65);
        break;
      case 'guard':
        this.grantEnergy(Math.max(0, this.stats.armor + 3 + lv - 12) * 5);
        this.stats = addStats(this.stats, { armor: 3 + lv });
        this.ring(screenX(this.w, this.x, 0), 409, color, 58);
        break;
      case 'gust': {
        const pair = this.squadHas(4, 7);
        if (pair) this.chorus('破阵长风 · 风压打击');
        for (const f of this.enemies)
          if (f.z < 26 && f.health > 0) {
            f.z += f.boss ? 4 : 8 + 2 * lv;
            if (pair || lv) this.damage(f, f.max * (0.09 * lv + (pair ? 0.3 : 0)) * (f.boss ? 0.07 : 1));
          }
        this.pulses.push({ x: this.x, z: 4, radius: 15, age: 0, color });
        break;
      }
      case 'gift':
        this.energy = Math.min(this.overdrive > 0 ? 72 : 100, this.energy + 60 + lv * 12);
        if (lv) this.timers = this.timers.map((t) => Math.max(0, t - 0.65 * lv));
        if (this.hasTechnique(8) && this.team.length === 3) {
          this.stats = addStats(this.stats, { armor: 2 });
          this.chorus('喜鹊报春 · 护盾 +2');
        }
        break;
      case 'fan':
        this.fan = Math.min(9, this.fan + 4 + lv * 0.6);
        if (this.squadHas(3, 9)) this.chorus('掠水双飞 · 穿透 +2');
        break;
      case 'rally':
        this.stats = addStats(this.stats, { count: 2 + lv, armor: this.squadHas(6, 10) ? 3 : 0 });
        if (this.squadHas(6, 10)) this.chorus('众鸟筑巢 · 护盾 +3');
        this.recruitGlow = 0.85;
        this.equip();
        break;
      case 'swoop': {
        const strongest =
          this.boss ?? this.enemies.filter((b) => b.health > 0).sort((a, b) => b.health - a.health)[0];
        if (strongest) {
          start.target = strongest.x;
          start.z = strongest.z;
          const multi = this.squadHas(5, 11) ? 1.5 : 1;
          if (multi > 1) this.chorus('黑夜猎手 · 俯冲 +50%');
          this.blast(
            strongest,
            3.2 + lv * 0.5,
            strongest.max * multi * (strongest.boss ? 0.07 : 1),
            '#ffc783',
          );
          this.damage(strongest, strongest.max * multi * (strongest.boss ? 0.15 + lv * 0.03 : 1));
          this.impact(3.2);
        } else this.grantEnergy(14);
        break;
      }
    }
    if ((skill === 'still' || skill === 'song') && this.still && this.song && this.squadHas(0, 1)) {
      this.chorus('霜火合鸣 · 冰晶爆裂');
      this.surge(0.31);
    }
    if (echo && (lv || this.mods.mimic)) this.surge(0.12 * lv + (this.mods.mimic ? 0.41 : 0));
    if (art.accent) this.accent(id);
    this.wakes.push({ x: this.x, z: start.z, id, target: start.target, level: subject, age: 0 });
    if (this.wakes.length > 4) this.wakes.shift();
  }
  get statusSpeed() {
    return this.still > 0 ? 0 : this.slow > 0 ? 0.45 - (this.activeRank(5) - 1) * 0.07 : 1;
  }
  get bonusPellets() {
    return (
      (this.voice.extra ?? 0) +
      (this.fan > 0 ? 2 + this.activeRank(9) - 1 : 0) +
      Number(this.barrage > 0) +
      Number(this.song > 0 && !!this.mods.hymn)
    );
  }
  get companions() {
    return this.team;
  }
  private updateBirds(dt: number) {
    for (const k of [
      'still',
      'song',
      'drill',
      'slow',
      'fan',
      'barrage',
      'resonance',
      'vulnerable',
      'reachGlow',
      'auraTime',
      'aimGlow',
    ] as const)
      this[k] = Math.max(0, this[k] - dt);
    if (this.callout && (this.callout.life -= dt) <= 0) this.callout = null;
    if (this.flight && (this.flight.age += dt) > 0.81) this.flight = null;
    this.detour = Math.max(0, this.detour-dt);
    const h = this.link;
    if (h>=0 && this.finishBoss < 0 && (this.nextLink-=dt)<=0) {
      this.nextLink = 8;
      const [name,desc] = habitatSkills[h];
      this.chorus(name+' · '+desc);
      this.sound('flock',this.leader);
      this.pulses.push({x:this.x,z:1,age:0,radius:20,color:['#92edff','#f5ed82','#ade0ff','#ff946e','#6cf4cd','#f8ae45'][h]});
      this.ring(screenX(this.w,this.x,0),380,'#ffdf88',118);
      if(h===0) {
        this.stats=addStats(this.stats,{armor:2});
        for(const enemy of this.enemies) if(!enemy.boss && enemy.z<24) enemy.z+=9;
      } else if(h===1) {
        this.song=Math.max(3.2,this.song);
        this.timers=this.timers.map(t=>t-2);
      } else if(h===2) {
        this.still=Math.max(1.7,this.still);
        this.surge(0.45);
      } else if(h===3) {
        this.fan=Math.max(4,this.fan);
        this.plumeStorm(4);
      } else if(h===4) {
        this.safe=Math.max(2.1,this.safe);
        this.grantEnergy(35);
      } else this.surge(1.24,24);
    }
    const speed = 1 / (1 - (this.mods.wingbeat ?? 0) * 0.18);
    for (let i = 0; i < 4; i++) this.timers[i] -= dt * speed;
    this.leaderTimer = this.timers[0] / speed;
    this.chainTime -= dt;
    if (this.finishBoss >= 0) return;
    if (this.echoQueue.length && this.chainTime <= 0) {
      this.chainTime = 0.54;
      this.call(this.echoQueue.shift()!, '齐鸣');
      return;
    }
    if (this.callout?.life && this.callout.life > 0.5) return;
    const members = [this.leader, this.wings[0], this.wings[1], this.guide];
    const i = members.reduce(
      (j, id, i) =>
        id != null && id >= 0 && this.timers[i] <= 0 && (j < 0 || this.timers[i] < this.timers[j]) ? i : j,
      -1,
    );
    if (i !== -1) {
      this.timers[i] = [9, 13, 13, 16][i];
      this.call(members[i], i === 3 ? '助阵' : '');
    }
  }
  private newSegment() {
    if (this.guideOnArrival) {
      this.timers[3] = 0.35;
      this.guideOnArrival = false;
    }
    this.phase = 'draft';
    this.segmentT = 0;
    this.readyForBoss = false;
    this.placeCage();
    this.gates = riskFork(this.cleared, this.stats,
      makeGates(this.cleared, this.stats, this.mods, this.random, this.gun), this.random);
    this.type = this.cleared === 0 ? 0 : Math.floor(this.random() * Math.min(4, this.cleared + 1));
    this.direction = this.random() < 0.5 ? -1 : 1;
    if (this.track >= 0) this.type = [3, 2, 1][this.track];
    this.waveName = botNames[this.type];
    this.countThisWave = 0;
    this.wavePlan = nextWave(this.cleared, this.pace, this.level);
    this.startingKills = this.kills;
    this.costs = 0;
    this.near = 0;
    this.recheck = true;
    this.rushes = 0;
    this.advanceWarning = 0;
    this.readyToRush = false;
    this.planned = this.wavePlan.size;
    this.batch = Math.min(10, 6 + this.cleared);
    this.pack = 0;
    this.nextRank = 0;
    this.equip();
    const first = Math.min(3 + this.district, Math.ceil(this.planned / this.batch));
    for (let i = 0; i < first; i++) this.spawnRow((this.cleared === 0 ? 21 : 23) + i * 2.01);
    this.nextRank = 0.27;
    this.timer = 0;
    this.checkpoint('gate');
  }
  private rush(dt: number) {
    if (this.advanceWarning > 0) {
      this.advanceWarning = Math.max(0, this.advanceWarning - dt);
      if (!this.advanceWarning) {
        this.readyToRush = false;
        this.signal(3);
        const pressure = this.wavePlan.pressure;
        const full = this.chapter > 0 && this.stats.count >= 23 && pressure > -0.2;
        const n =
          3 +
          this.chapter +
          (this.cleared < 4 ? Math.min(2, this.level) : this.level) +
          (pressure > 0.5 ? 2 : 0) +
          (full ? 1 : 0);
        this.reserve = '两翼冲锋  +' + n * 2;
        this.reserveTime = 0.85;
        // The outriders enter from the edges just beyond the formation.
        // Their plates damp ordinary area effects, not direct hits or bird skills.
        for (const side of [-1, 1])
          for (let i = 0; i < n; i++) {
            const heavy = i % 3 === 0;
            this.spawn(heavy ? 8 : 3, side * (3.98 - i * 0.4), 8.6 + 0.96 * i + this.range(-0.25, 0.25));
            const s = this.enemies[this.enemies.length - 1];
            s.raid = side;
            s.speed = 9.35 + this.chapter * 0.6;
            s.health = s.max = Math.max(
              this.wavePlan.baseHP * 1.25,
              this.pace.previousPower *
                (heavy ? 0.46 : 0.107) *
                [0.64, 1.16, 1.59, 1.96, 2.14][this.cleared < 4 ? Math.min(2, this.level) : this.level] *
                (1 + this.chapter * 0.21) *
                (full ? 1.66 : this.chapter === 0 ? 0.8 : 1),
            );
          }
      }
      return;
    }
    if (
      this.cleared < 2 ||
      this.costs >= (this.chapter >= 2 ? 5 : 3) ||
      this.stats.count + this.stats.armor <
        (this.cleared < 4 && this.level >= 3 ? 10 : this.chapter === 0 ? 7 : 5) ||
      this.rushes >= (this.level === 4 && this.cleared >= 4 ? 3 : 2) ||
      this.wavePlan.pressure < -0.54 ||
      this.enemies.length > 178
    )
      return;
    if (
      (this.rushes === 0 && this.segmentT > 1.27) ||
      (this.rushes === 1 &&
        this.segmentT > (this.level === 4 && this.cleared >= 4 ? 2.58 : 3.44) &&
        this.level + this.wavePlan.pressure > 1.08 &&
        (this.near < 6 || this.level >= 3)) ||
      (this.rushes === 2 && this.level === 4 && this.segmentT > 3.88)
    ) {
      this.readyToRush = true;
    }
    if (this.readyToRush && this.segmentT < 4.4 && this.kills - this.startingKills >= this.planned * 0.1) {
      this.advanceWarning = 0.76;
      this.rushes++;
      this.sound('hurt', 0.32);
    }
  }
  private reinforcements() {
    this.recheck = false;
    const cleared = this.kills - this.startingKills;
    if (
      this.cleared < 2 ||
      this.costs > 0 ||
      this.near >= 4 ||
      this.enemies.length > 165 ||
      this.stats.count + this.stats.armor <= 3 ||
      cleared < Math.max(10, this.countThisWave * 0.59)
    )
      return;
    const rows = this.wavePlan.pressure > 0.45 ? 4 : 2;
    const n = 8 + this.chapter;
    this.reserve = '侧翼增援  +' + rows * n;
    this.reserveTime = 1.2;
    this.sound('flap', 1);
    for (let i = 0; i < rows; i++)
      for (let k = 0; k < n; k++) {
        const x = (k % 2 ? 1 : -1) * (4.25 - (k >> 1) * 0.74);
        const type = k < 2 ? (this.chapter ? 7 : 3) : k === 3 && this.chapter >= 2 ? 8 : i === 0 ? 2 : 1;
        this.spawn(type, x, Math.max(21, this.reach * 0.89) + i * 1.82 + this.range(-0.35, 0.35));
      }
  }
  private spawnHost(): SpawnHost {
    return {
      enemies: this.enemies,
      lastId: this.lastId,
      wavePlan: this.wavePlan,
      cleared: this.cleared,
      pack: this.pack,
      chapter: this.chapter,
      level: this.level,
      district: this.district,
      type: this.type,
      direction: this.direction,
      planned: this.planned,
      countThisWave: this.countThisWave,
      batch: this.batch,
      random: this.random,
      range: (a, b) => this.range(a, b),
    };
  }
  private syncSpawnHost(host: SpawnHost) {
    this.lastId = host.lastId;
    this.pack = host.pack;
    this.countThisWave = host.countThisWave;
  }
  private spawnRow(z: number) {
    const host = this.spawnHost();
    spawnWaveRow(host, z);
    this.syncSpawnHost(host);
  }
  private spawn(type: number, x: number, z: number) {
    const host = this.spawnHost();
    spawnBot(host, type, x, z);
    this.syncSpawnHost(host);
  }
  private startBoss() {
    this.readyForBoss = false;
    this.bossClock = 2.52;
    this.bossBurst = 3.6;
    this.bossCount = 0;
    this.nets = this.netCount;
    this.bossTrail = 1;
    this.netCast = false;
    this.secondCast = false;
    this.storedStrike = 0;
    this.stack = 0;
    this.stackClock = 0;
    this.stackCrit = false;
    this.wavePlan = nextWave(this.cleared - 1, this.pace, this.level);
    const health = convoyHull(this.cleared / 4 - 1, this.level, this.pace, this.kit.power);
    this.boss = {
      type: 4 + this.district,
      id: ++this.lastId,
      x: 0,
      home: 0,
      z: 44,
      health,
      max: health,
      speed: 8.2,
      radius: 1.79,
      age: 0,
      glow: 0,
      chill: 0,
      boss: true,
    };
    this.enemies.push(this.boss);
    this.signal(0);
    this.tipFor(this.guardian + ' · 躲开红色警戒区', 1.85, '#ffbf85');
    this.sound('boom', 1.1);
    this.impact(4);
    this.checkpoint('boss');
  }
  get netCount() {
    return (this.district === 2 ? 2 : 1) + (this.chapter >= 2 ? 1 : 0);
  }
  // A truck drives into reach before locking on. Frost delays the net
  // actuator, but overlapping heron echoes can never hold it off-screen.
  private get truckPace() {
    if (this.boss && this.boss.z > this.reach) return 1;
    return Math.max(0.48, this.statusSpeed);
  }
  private updateBoss(dt: number) {
    const b = this.boss!;
    if (dt === 0) return;
    const enraged = b.health < b.max * 0.35;
    b.x = (this.district === 0 ? 1.94 : 2.53) * Math.sin(b.age * (0.61 + this.district * 0.18));
    const push = this.chapter >= 2 ? 4.2 * Math.max(0, Math.sin(b.age * 1.42)) : 0;
    b.z = Math.max(13.5 + Math.cos(b.age * 1.15) * 2 - push, b.z - dt * 10.2);
    if (this.chapter === 1 || this.chapter === 3) b.x += 0.7 * Math.sin(b.age * 2.46);
    this.bossClock -= dt;
    this.bossBurst -= dt;
    if (this.bossClock <= 0 && !this.alarm) {
      const period = [1.42, 1.29, 1.16, 1.03, 0.92][this.level] + this.bond(0) * 0.2;
      const pattern = this.secondCast
        ? this.level === 4
          ? 2
          : 1
        : (this.district + this.chapter + (this.chapter >= 2 ? this.bossCount : 0)) % 3;
      this.alarm = {
        zones: strikes(pattern, this.x, this.secondCast ? 0 : this.bossCount, this.sideBound),
        period,
        left: period,
        fired: false,
      };
      this.bossClock = (enraged ? 2.15 : 2.76) - 0.105 * this.district;
      this.bossCount++;
      this.sound('hurt', 0.24);
    }
    const a = this.alarm;
    if (a) {
      a.left -= dt;
      if (a.left <= 0 && !a.fired) {
        a.fired = true;
        const caught = a.zones.some((zone) => Math.abs(this.x - zone.x) < zone.radius);
        const double = this.netCast && this.level >= 3 && !this.secondCast;
        if (caught) {
          this.hurt(double ? 2 + this.chapter : this.district + 2 + this.chapter);
          if (this.settling) return;
        } else {
          this.grantEnergy(9);
          this.score += 80;
          this.tipFor('闪避成功  +80', 0.71, '#a1ffcc');
        }
        if (double) {
          this.secondCast = true;
          this.bossClock = 0;
          this.tipFor('第二张网 · 再换位', 0.89, '#ffe19a');
        } else if (this.netCast) {
          const counter = this.storedStrike * (caught ? 0.25 : 1);
          this.netCast = false;
          this.secondCast = false;
          this.storedStrike = 0;
          this.nets--;
          const sx = screenX(this.w, b.x, b.z),
            sy = groundY(b.z) - 39;
          this.ring(sx, sy, '#ffe69a', 80);
          if (counter > 0) {
            this.text(
              (caught ? '破网 ' : '反击 ') + digits(counter),
              sx,
              sy - 22,
              caught ? '#ffe0af' : '#a9ffcf',
              caught ? 18 : 23,
            );
            this.damage(b, counter, false, true);
            if (this.finishBoss >= 0 || this.settling) return;
            this.tipFor(
              (caught ? '破网 · ' : '完美闪避 · ') + '反击 ' + digits(counter),
              0.88,
              caught ? '#fff1ce' : '#91ffd0',
            );
          }
          this.signal(5);
        }
        this.impact(caught ? 6 : 3, caught ? '#ff585f' : '#8bf2bd');
        this.sound('boom', caught ? 0.85 : 1.11);
      }
      if (a.left < -0.27) this.alarm = null;
    }
    if (this.bossBurst <= 0) {
      this.bossBurst = enraged ? 3.35 : 4.04;
      for (const s of [-1, 1])
        for (let i = 0; i < 3 + this.district; i++)
          this.spawn(
            i === 1 && this.chapter > 0 ? 7 : i === 2 && this.chapter >= 2 ? 8 : i === 0 ? 3 : 0,
            s * (3.68 - i * 0.36),
            b.z + 2 * i + 3,
          );
    }
    // A prolonged siege tightens the interval, not the enemy health.
    if (this.bossCount >= 4) this.bossClock -= dt * 0.26;
  }
  private cross() {
    const pick = this.selected;
    let escortScore = 0;
    if (this.escort) {
      this.escort = false;
      if (pick !== -1 && this.costs === 0) {
        escortScore = 1000;
        const before = this.ranks[this.leader];
        this.ranks[this.leader] = Math.min(rankCap,before+2);
        const overflow = Math.max(0,before+2-rankCap);
        if (overflow) this.grantEnergy(30*overflow);
        this.chorus('幼鸟归巢 · 领队 '+before+'→'+this.ranks[this.leader]+' 星'+(overflow?' · 充能 +'+30*overflow:''));
        this.echoQueue = [this.leader,this.leader];
        this.chainTime = 0.12;
      } else this.chorus('护送中断 · 未获强化');
    }
    const oldPower = this.basePower;
    this.pace = reportWave(
      this.pace,
      { kills: this.kills - this.startingKills, loss: this.costs, size: this.planned, near: this.near },
      this.stats,
      this.basePower,
    );
    if (pick === -1) {
      this.gates = null;
      this.cleared++;
      this.report();
      this.progress = this.cleared / this.length;
      this.readyForBoss = this.cleared % sectorLength === 0;
      this.hurt(1);
      this.tipFor('撞到隔栏！移到左侧或右侧', 1.46, '#ffb092');
      return;
    }
    const gate = this.gates![pick];
    if (gate.kind === 'mystery') {
      const id = randomBird(this.random,this.sigils.map(p=>p.id),12);
      this.fieldPins = [...this.fieldPins,id];
      const pin = signature(id,3);
      this.sigils.push(pin);
      this.queuedSigils.push(pin);
      this.lastSignal[id] = this.time;
      this.chorus('三星信物 · '+speciesNames[id]+' · '+pin.when+pin.move);
    } else if (gate.kind === 'escort') {
      this.escort = true;
      this.chorus('护送幼鸟 · 下道门前保持无伤');
    } else if (gate.kind === 'rescue') {
      const avoid = [...this.team,this.guide,...this.released,...this.allies];
      const pool = birdArts.filter(a=>a.id>=12 && !avoid.includes(a.id) && findHabitat(a.id)===findHabitat(this.leader));
      const id = pool.length ? pool[Math.floor(this.random()*pool.length)].id : randomBird(this.random,avoid,12);
      this.allies = [...this.allies,id];
      this.detour = 6;
      this.sound('discovery',id);
      this.call(id,'拆笼');
      this.chorus(speciesNames[id]+'入候补 · 火力 −20% 6秒');
    }
    const previous = this.stats.count;
    if (gate.kind === 'range') this.reachGlow = 1.3;
    if (gate.kind === 'charge') {
      this.echoQueue = [...this.team];
      this.chainTime = 0.15;
      this.chorus('过门齐鸣 · 全队接力');
    }
    this.stats = gateStats(this.stats, gate, this.mods);
    if (gate.burst) {
      this.volley = gate.burst;
      this.volleyLeft = 8;
    }
    this.cleared++;
    this.gates = null;
    this.progress = this.cleared / this.length;
    const gateScore = 160 + this.cleared * 26 + escortScore + (gate.kind === 'rescue' ? 500 : 0);
    this.score += gateScore;
    this.report();
    this.equip();
    const scale = gate.factor ?? gate.burst ?? (gate.value.startsWith('×') ? Number(gate.value.slice(1)) : 1);
    const color = pick === 0 ? '#8ff9cd' : '#ffdb81';
    this.surgeFx = {
      age: 0,
      side: pick ? 1 : -1,
      factor: scale,
      color,
      before: previous,
      after: this.stats.count,
      oldPower,
      targetPower: this.basePower * (gate.burst ?? 1),
      label: gate.name + ' ' + gate.value + (gate.burst ? '  ·  8 秒' : gate.factor ? '  ·  本局' : ''),
    };
    this.signal(1);
    this.sound('gate', scale);
    this.impact(scale >= 4 ? 7 : 4.6, color);
    this.recruitGlow = 0.85;
    this.tipT = 0;
    if (!this.reduced) this.hitHold = scale >= 4 ? 0.072 : 0.039;
    this.plumeStorm(scale >= 4 ? 2 : 1);
    this.grantEnergy(scale >= 4 ? 16 : 8);
    const x = screenX(this.w, this.x, 0);
    this.burst(x, 391, '#55f9ff', 26, 199);
    this.ring(x, 400, '#ffe04b', 71);
    this.text((escortScore ? '护送成功 ' : gate.kind === 'rescue' ? '拆笼 ' : '')+'+'+gateScore, clamp(x,80,this.w-80), 346, '#ffe278', 20);
    if (this.stats.count > previous) this.muzzle = [];
    this.readyForBoss = this.cleared % sectorLength === 0;
  }
  private previewOption(id: string) {
    if (id.startsWith('flank-')) return sideChoice(this.tools, Number(id.slice(6)));
    if (id.startsWith('rank-')) {
      const bird = Number(id.slice(5)),
        n = this.ranks[bird];
      const b = birdArts[bird];
      return {
        id,
        title: b.name + ' ' + n + ' → ' + (n + 1) + ' 星',
        text: rankText(bird, n) + ' → ' + rankText(bird, n + 1) + '。' + birdRanks[b.base] + '。',
        color: b.color,
      };
    }
    const p = perks[id as Perk];
    return {
      id,
      title: p.name,
      color: p.color,
      text: describeUpgrade(this.gun, this.stats, this.mods, id as Perk),
    };
  }
  private offer(fromBoss: boolean, reroll = false) {
    if (!reroll) {
      this.phase = 'draft';
      this.draftFromBoss = fromBoss;
      this.stage = 'choice';
      this.interrupt();
      this.sound('cash', 1);
    }
    const eligible = perkPool(this.gun, this.stats, this.mods).filter(
      (id) =>
        (id !== 'winter' || this.hasTechnique(0) || this.hasTechnique(5)) &&
        (id !== 'hymn' || this.hasTechnique(1)) &&
        (id !== 'mimic' || this.hasTechnique(2)) &&
        (id !== 'keeper' || this.cleared < this.length - 2),
    );
    const ranks = this.team.filter((id) => this.ranks[id] < rankCap).map(rankId);
    const previous = this.options.map((p) => p.id);
    const picks: string[] = [];
    const fresh = (pool: string[]) => pool.filter((id) => !previous.includes(id));
    const pick = (pool: string[]) => {
      const remaining = pool.filter((id) => !picks.includes(id));
      if (!remaining.length || picks.length === 3) return;
      picks.push(remaining[Math.floor(this.random() * remaining.length)]);
    };
    const bond = eligible.filter((id) => chorusPerks.some((k) => k === id));
    const field = eligible.filter((id) => !bond.includes(id));
    const options = toolChoices(this.gunIndex, this.tools);
    const additions = options.filter((k) => !this.tools.some((t) => t.gun === Number(k.slice(6))));
    pick(fresh(ranks));
    if (additions.length) pick(fresh(additions));
    else if (options.length && (this.cleared % 4 === 0 || reroll)) pick(fresh(options));
    if (!this.mods.rescue && this.stats.count < 4 && !reroll && eligible.includes('rescue')) pick(['rescue']);
    if (this.cleared % 4 === 2 || this.random() < 0.52) pick(fresh(bond));
    const linked = field.filter((k) => ['nova', 'pulse', 'splinter', 'scope'].includes(k));
    if (linked.length && this.random() < 0.55) pick(fresh(linked));
    pick(fresh(field));
    for (const pool of [fresh([...ranks, ...bond, ...field]), [...ranks, ...bond, ...field]]) {
      for (let i = 0; i < 3; i++) pick(pool);
    }
    this.options = picks.map((id) => this.previewOption(id));
    this.checkpoint('draft');
  }
  select(id: string) {
    if (this.stage === 'ready') {
      if (/^level-[0-4]$/.test(id)) {
        this.savedDifficulty = Number(id.slice(6));
        this.stats.armor = [5, 3, 2, 2, 1][this.level];
        this.equip();
        return;
      }
      if (id === 'migration' || id === 'quick') {
        this.campaign = id === 'migration';
        this.tookSave = false;
        return;
      }
      if (id === 'resume') {
        this.tookSave = !!this.storage?.save;
        return;
      }
      if (id === 'guide') {
        this.guide = randomBird(this.random, [this.guide,this.leader], 12);
        this.sound('bird', birdArts[this.guide].base);
        return;
      }
    }
    if ((this.stage === 'choice' || this.stage === 'playing') && id.startsWith('wing-') && !this.settling) {
      const [, slotText, key] = id.split('-'),
        slot = Number(slotText),
        bird = Number(key);
      if (
        !Number.isInteger(slot) ||
        slot < 0 ||
        slot > 1 ||
        slot > this.wings.length ||
        !(this.freed.includes(bird) || this.released.includes(bird) || this.allies.includes(bird)) ||
        bird === this.guide ||
        this.team.includes(bird)
      )
        return;
      this.wings[slot] = bird;
      this.timers[1 + slot] = Math.max(1.1, this.timers[1 + slot]);
      this.chorus(teamLinks(this.team,this.guide)[0]?.name ?? speciesNames[bird] + '入队');
      if (this.stage === 'choice') this.checkpoint(this.phase);
      return;
    }
    if (this.stage === 'ready' && id.startsWith('guide-')) {
      const n = +id.slice(6);
      if (Number.isInteger(n) && n!==this.leader && birdArts[n]) {
        this.guide=n;
        this.sound('bird',birdArts[n].base);
      }
      return;
    }
    if (this.stage === 'ready' && id.startsWith('bird-')) {
      const n = Number(id.slice(5));
      if (Number.isInteger(n) && n >= 0 && n < birdArts.length) {
        if(n===this.guide)this.guide=this.leader;
        this.leader=n;
        this.sound('bird', birdArts[n].base);
      }
      return;
    }
    if (this.stage === 'ready' && id.startsWith('gun-')) {
      const n = Number(id.slice(4));
      if (Number.isInteger(n) && n >= 0 && n < weapons.length) {
        this.gunIndex = n;
        this.equip();
      }
      return;
    }
    if (
      id === 'overdrive' &&
      this.stage === 'playing' &&
      !this.settling &&
      this.energy >= 100 &&
      this.overdrive <= 0 &&
      this.finishBoss < 0
    ) {
      this.overdrive = 3.35 + this.bond(9) * 0.6 + 2 * (this.mods.charge ?? 0);
      this.energy = 0;
      this.signal(9);
      this.impact(7.8, '#69efff');
      this.sound('boom', 1.2);
      this.pulses.push({ x: this.x, z: 0, radius: 15, age: 0, color: '#91ffff' });
      this.tipFor('群飞 · 驱离近敌，射速 +72%', 1.22, '#abffff');
      if (this.mods.flock) {
        this.echoQueue = [...this.team];
        this.chainTime = 0.05;
      }
      if (this.guide >= 0) this.call(this.guide, '群飞');
      else if (this.freed.length) this.call(this.freed[this.freed.length - 1]);
      for (const enemy of this.enemies)
        if (enemy.z < 12 + this.bond(7) * 2 && !enemy.boss) this.damage(enemy, enemy.max * 1.05);
      return;
    }
    if (this.stage !== 'choice') return;
    if (this.phase === 'route') {
      if (!id.startsWith('route-')) return;
      const i = Number(id.slice(6));
      if (!Number.isInteger(i) || i < 0 || i >= this.lastFlock.length) return;
      this.track = i % 3;
      const chosen = this.lastFlock[i];
      // The route is always available, even if its bird is already deployed.
      this.guide = nextGuide(chosen,this.team,this.lastFlock,this.guide);
      this.guideOnArrival = true;
      this.stats = addStats(
        this.stats,
        [
          this.kit.reach < 37 ? { reach: 2 } : { armor: 3 },
          { attack: this.stats.attack * 0.25 },
          { count: 2 },
        ][this.track],
      );
      this.sound('bird', birdArts[this.guide].base);
      this.nextDistrict();
      this.tipFor(tracks[this.track].name + ' · ' + tracks[this.track].risk, 1.76, '#ffef9b');
      return;
    }
    if (id === 'refresh' && this.rerolls > 0) {
      this.rerolls--;
      this.sound('cash', 1);
      this.offer(this.draftFromBoss, true);
      return;
    }
    const option = this.options.find((item) => item.id === id);
    if (!option) return;
    if (id.startsWith('flank-')) {
      if (!toolChoices(this.gunIndex, this.tools).includes(id)) return;
      const gun = Number(id.slice(6));
      const current = this.tools.find((x) => x.gun === gun);
      if (current) current.rank++;
      else this.tools.push({ gun, rank: 1 });
      this.reload[this.tools.findIndex((x) => x.gun === gun)] = 0.08;
    } else if (id.startsWith('rank-')) {
      const bird = Number(id.slice(5));
      if (this.ranks[bird] >= rankCap) return;
      this.ranks[bird]++;
      const slot = this.team.indexOf(bird);
      if (slot >= 0) this.timers[slot] = 0.2;
    } else {
      const perk = id as Perk;
      this.mods[perk] = (this.mods[perk] ?? 0) + 1;
      this.stats = upgrade(this.stats, perk);
      if (perk === 'charge') this.energy = 100;
      if (perk === 'far') this.reachGlow = 1.3;
    }
    // Make a new sight / launcher visible on the route screen immediately.
    this.equip();
    this.options = [];
    this.sound('boost', 1);
    if (this.draftFromBoss) {
      if (this.campaign) {
        this.chooseRoute();
        return;
      }
      this.nextDistrict();
    } else {
      this.stage = 'playing';
      this.safe = 0.84;
      this.newSegment();
    }
    this.tipFor(option.title + ' 已生效', 1.48, option.color);
  }
  private grantEnergy(amt: number) {
    if (this.overdrive > 0) return;
    const ready = this.energy >= 100;
    this.energy = Math.min(100, this.energy + amt * (1 + 0.5 * (this.mods.charge ?? 0)));
    if (!ready && this.energy >= 100) this.sound('cash', 1);
  }
  private hurt(cost: number) {
    if (this.settling || this.safe > 0 || this.finishBoss >= 0) return;
    this.safe =
      [0.39, 0.31, 0.245, 0.223, 0.2][this.level] + 0.09 * this.bond(5) + (this.stats.count <= 5 ? 0.2 : 0);
    this.costs += cost;
    if (this.escort) { this.escort=false; this.chorus('护送中断 · 幼鸟已回站'); }
    this.signal(6);
    if (!this.voice.wind) this.heat = 0;
    this.armorFlash = 0.36;
    this.streak(0);
    const lost = Math.min(this.stats.armor, cost);
    this.stats.armor -= lost;
    this.stats.count = Math.max(0, this.stats.count - cost + lost);
    this.impact(7.3, '#ff233d');
    this.sound('hurt', 1);
    this.tipFor(lost === cost ? '护盾 −' + lost : '队员 −' + (cost - lost), 0.85, '#ffb19e');
    if (this.stats.count === 0) {
      if (this.mods.revive && !this.respawned) {
        this.respawned = true;
        this.stats.count = 5;
        this.safe = 2.1;
        for (const b of this.enemies) if (!b.boss && b.z <= 16) b.health = 0;
        this.tipFor('紧急重组 · 五人归队', 1.22, '#98ffcd');
        this.sound('boost', 1);
      } else {
        this.hp = 0;
        this.finishRun(false);
        return;
      }
    }
    this.equip();
  }
  private finishRun(won: boolean) {
    if (this.campaign && this.storage) this.savedOk = this.storage.commit(null);
    if (won)
      this.score +=
        1500 + this.stats.count * 80 + Math.max(0, (this.campaign ? 660 : 180) - Math.round(this.time)) * 12;
    if (won && this.freed.length === birds.length) this.score += 3000;
    this.report(won);
    this.finish(
      {
        won,
        title: won ? (this.freed.length === birds.length ? '群鸟归林' : '拦下盗猎头目') : '救援队撤回',
        coins: Math.round((won ? 600 : 30) + this.score / 215),
        summary:
          '放飞 ' +
          (this.freed.length + this.released.length) +
          ' / ' +
          this.rescueGoal +
          ' 种鸟 · 拦截 ' +
          this.kills +
          ' 次' +
          (this.departure
            ? this.stationSaved
              ? ' · ' + challenges[this.level].name + ' 物资 +' + this.supplies
              : ' · 物资未存入'
            : ''),
      },
      won ? 1.09 : 0.65,
    );
  }
  private damage(target: Bot, points: number, critical = false, reflected = false) {
    if (target.health <= 0) return;
    const vsHeavy =
      target.boss || target.type === 2 || target.type === 8 ? 1 + (this.mods.elite ?? 0) * 0.9 : 1;
    const long = target.z > 18 && !!this.mods.scope;
    const total = reflected
      ? points
      : points *
        vsHeavy *
        (long ? 2 : target.z < 10 && this.mods.close ? 1.9 : 1) *
        (this.vulnerable > 0 ? 1.44 : 1) *
        (this.mods.winter && this.statusSpeed < 1 ? 1.55 : 1);
    if (this.time - this.lastSpark > (this.eco ? 0.087 : 0.035)) {
      this.lastSpark = this.time;
      this.impacts.push({
        x: target.x,
        z: target.z,
        critical,
        age: 0,
        heavy: target.boss || target.type === 8,
        far: long,
      });
    }
    if (target.boss && this.netCast) {
      const charged = this.storedStrike < this.reflectCap;
      this.storedStrike = Math.min(this.reflectCap, this.storedStrike + total * 0.48);
      if (charged && this.storedStrike >= this.reflectCap) this.sound('cash', 0.65);
      return;
    }
    if (target.boss && !reflected) {
      this.stack += Math.min(target.health, total);
      this.stackCrit ||= critical;
      if (this.stackClock <= 0) {
        this.stackClock = 0.26;
        this.text(
          (this.stackCrit ? '暴击 ' : '−') + digits(this.stack),
          screenX(this.w, target.x, target.z),
          groundY(target.z) - 76,
          this.stackCrit ? '#ffda66' : '#fff9da',
          this.stackCrit ? 22 : 18,
        );
        if (this.stackCrit) this.sound('hit', 1.18);
        this.stack = 0;
        this.stackCrit = false;
      }
    }
    target.health -= total;
    target.glow = 0.072;
    const x = screenX(this.w, target.x, target.z),
      y = groundY(target.z) - (target.boss ? 44 : 13);
    // The last truck launches two nets at fixed durability milestones. Even
    // a high-damage build gets time to see and dodge each telegraphed attack.
    const checkpoint = (target.max * this.nets) / (this.netCount + 1);
    if (target.boss && this.nets > 0 && target.health <= checkpoint) {
      this.storedStrike = Math.min(this.reflectCap, (checkpoint - target.health) * 0.48);
      target.health = checkpoint;
      this.netCast = true;
      this.bossClock = 0;
      this.tipFor('射网蓄力，移出红区反击', 1.28, '#ffcf83');
      this.ring(x, y, '#ffbe68', 69);
      return;
    }
    if (!target.boss && this.time - this.lastToastAt > (critical ? 0.22 : 0.48) && (!this.eco || critical)) {
      this.lastToastAt = this.time;
      this.text(
        (critical ? '暴击 ' : long ? '远击 ' : '−') + digits(total),
        x,
        y - 14,
        critical ? '#ffdb62' : long ? '#ffeab9' : '#fbffff',
        critical ? 17 : 14,
      );
      if (critical) {
        this.impact(1.7);
        this.sound('hit', 1.28);
      }
    }
    if (target.health > 0) {
      if (this.time - this.lastBurstAt > 0.054) {
        this.lastBurstAt = this.time;
        this.burst(x, y, critical ? '#ffca62' : '#a4f6ff', 3, 119);
        this.sound('hit', 0.48);
      }
      return;
    }
    this.kills++;
    this.streak(this.comboHold > 0 ? this.combo + 1 : 1);
    this.comboHold = 1.11;
    if (this.combo % 24 === 0) this.signal(8);
    if (target.type === 8 || target.type === 2) this.signal(11);
    const defeatScore =
      (target.boss ? (this.district + 1) * 1000 : target.type === 2 ? 98 : 40) +
      Math.min(100, this.combo * 2);
    this.score += defeatScore;
    if (target.boss || (target.type === 2 && this.combo % 3 === 0))
      this.text('+'+(defeatScore + (target.boss ? flockBonus : 0)), clamp(x,42,this.w-42),y-34,'#ffe278',target.boss ? 22 : 15);
    this.grantEnergy(target.boss ? 28 : target.type === 2 ? 2.2 : 0.92);
    this.burst(
      x,
      y,
      tint[target.type] ?? '#ffcc51',
      target.boss ? 45 : critical ? 8 : 4,
      target.boss ? 292 : 121,
    );
    if ((target.boss || target.type === 8 || this.combo % 25 === 0) && !this.reduced)
      this.hitHold = target.boss ? 0.085 : 0.026;
    if (this.time - this.lastBurstAt > 0.095 || target.boss) {
      this.lastBurstAt = this.time;
      this.sound('boom', target.boss ? 1.3 : 0.43);
    }
    if (target.boss) {
      const flock = passengers(
        this.district,
        this.previousRescues,
        this.released,
        this.random,
        this.campaign,
      );
      this.released = [...this.released, ...flock];
      this.score += flockBonus;
      this.convoys++;
      this.report();
      for (const id of flock) this.rescued?.(id);
      this.sound('flock', flock[0] ?? this.leader);
      this.finishBoss = 0.84;
      this.alarm = null;
      this.overdrive = 0;
      this.boss = null;
      this.impact(10.5, '#ffef8e');
      this.ring(x, y, '#fff29c', 170);
      for (const bot of this.enemies)
        if (bot.health > 0) {
          this.burst(screenX(this.w, bot.x, bot.z), groundY(bot.z), '#ffca51', 4, 110);
          bot.health = 0;
        }
      this.shots.length = 0;
      this.tipFor('放归 ' + flock.length + ' 种鸟　+' + flockBonus, 0.85, '#fff09c');
      if (this.cleared === this.length) this.finishRun(true);
      return;
    }
    if (this.combo === 10 || (this.combo > 10 && this.combo % 25 === 0)) {
      this.text(this.combo + ' 连击', clamp(x, 50, this.w - 50), y - 19, '#ffe867', 17);
      this.sound('pop', Math.min(7, this.combo / 10));
    }
    if (target.chill > 0 && this.mods.splinter) {
      this.blast(target, 2.2, 0.63 * target.max, '#78eeff');
    }
  }
  private blast(center: Bot, r: number, points: number, color: string) {
    if (this.pulses.length < (this.eco ? 7 : 20))
      this.pulses.push({ x: center.x, z: center.z, radius: r, age: 0, color });
    for (const b of this.enemies) {
      if (b === center || b.health <= 0) continue;
      const dx = b.x - center.x,
        dz = (b.z - center.z) * 0.66;
      if (dx * dx + dz * dz < (r + b.radius * 0.33) ** 2) this.damage(b, points * (b.raid ? 0.58 : 1));
    }
  }
  private connect(origin: Bot, damage: number, count: number) {
    const used = [origin];
    let src = origin;
    for (let i = 0; i < count; i++) {
      let best = 10;
      let next: Bot | undefined;
      for (const foe of this.enemies) {
        if (foe.health <= 0 || used.includes(foe)) continue;
        const d = (foe.x - src.x) ** 2 + ((foe.z - src.z) * 0.73) ** 2;
        if (d < best) {
          best = d;
          next = foe;
        }
      }
      if (!next) break;
      const frozen = next.chill > 0;
      this.arcs.push({ x: src.x, z: src.z, tx: next.x, tz: next.z, time: 0.156, frost: frozen });
      this.damage(next, damage * (this.mods.pulse ? 0.9 : 0.54));
      if (frozen) this.blast(next, 1.58, damage * 0.46, '#87f5ff');
      src = next;
      used.push(next);
    }
  }
  private fire() {
    const kit = this.kit;
    const n = this.stats.count;
    // Each shooter has a firing clock. Starting offsets keep bullets flowing
    // instead of landing an entire platoon's damage on a single target.
    // Bound the simulated volley density on later chapters. Each tracer
    // carries the damage of the shots it represents, keeping actual DPS intact.
    const hz = kit.rate * this.speedBonus * n;
    const pellets = (kit.pellets + this.bonusPellets) * this.volley;
    const budget = this.eco ? 240 : 390;
    const spacing = Math.max(1 / hz, pellets / budget);
    const share = spacing * hz;
    this.timer += spacing;
    const id = this.firing++ % n;
    this.muzzle[id] = this.time;
    const soldier = this.squad[id];
    const sx = this.x + soldier.x + 0.19,
      sz = soldier.z + 0.83;
    let best = Infinity;
    let aim = 0;
    for (const b of this.enemies) {
      if (b.health <= 0 || b.z > this.reach) continue;
      const dx = b.x - sx,
        dz = b.z - sz;
      if (dz < -0.25) continue;
      const rank = Math.abs(dx) * 2.1 + dz + (b.boss ? 3 : 0);
      if (rank < best && Math.abs(dx) < b.radius + Math.max(0.79, dz * 0.093)) {
        best = rank;
        aim = clamp((dx / Math.max(1, dz)) * 1.08, -0.39, 0.39);
      }
    }
    const voice = this.voice;
    const critical = this.random() < Math.min(1, kit.crit + (voice.crit ?? 0));
    const scatter = (this.gunIndex === 1 ? 0.081 : 0.039) / Math.sqrt(this.volley);
    const slope = kit.reload ? this.range(-0.047, 0.047) : 0;
    for (let i = 0; i < pellets; i++) {
      const offset = (i - (pellets - 1) * 0.5) * scatter;
      this.shots.push({
        x: sx,
        z: sz,
        vx: kit.speed * (aim + offset + slope),
        vz: kit.speed,
        dmg: kit.damage * (1 + (voice.damage ?? 0)) * (critical ? 2 : 1) * share,
        limit: this.reach,
        last: -1,
        pierce:
          kit.pierce +
          (voice.pierce ?? 0) +
          (this.drill > 0 ? 1 + this.activeRank(4) : 0) +
          (this.fan > 0 && this.squadHas(3, 9) ? 2 : 0),
        critical,
      });
    }
    if (this.time - this.lastFireAt > 0.058) {
      this.sound('fire', this.gunIndex === 3 ? 1.55 : 0.69);
      this.lastFireAt = this.time;
    }
  }
  private bulletTick(dt: number) {
    let n = 0;
    const kit = this.kit;
    const voice = this.voice;
    const radius = kit.splash + (voice.splash ?? 0),
      chain = kit.chain + (voice.chain ?? 0);
    for (const s of this.shots) {
      const prev = s.z,
        oldX = s.x;
      const travel = Math.max(0, Math.min(dt, (s.limit - prev) / s.vz));
      s.x += s.vx * travel;
      s.z += s.vz * travel;
      if (Math.abs(s.x) > 6) continue;
      let dead = false;
      for (const foe of this.enemies) {
        if (foe.health <= 0 || foe.id === s.last || s.z < foe.z - foe.radius || prev > foe.z + foe.radius)
          continue;
        const projected = oldX + (s.x - oldX) * clamp((foe.z - prev) / (s.z - prev || 1), 0, 1);
        if (
          foe.z > s.limit ||
          Math.abs(projected - foe.x) > foe.radius + (s.feather ? 0.21 : 0.056) ||
          s.seen?.includes(foe.id)
        )
          continue;
        if (s.last !== -1) (s.seen ??= []).push(s.last);
        s.last = foe.id;
        if (this.mods.ice || voice.ice) foe.chill = Math.max(foe.chill, this.mods.ice ? 1.6 : 1);
        this.damage(foe, s.dmg * (foe.z < 10 ? 1 + (voice.close ?? 0) : 1), s.critical);
        if (this.finishBoss >= 0) return;
        if (s.feather && this.mods.falcon) this.blast(foe, 1.98, s.dmg * 0.76, '#ffe399');
        if (radius > 0)
          this.blast(
            foe,
            radius,
            s.dmg * (0.53 + (this.mods.boom ?? 0) * 0.18),
            this.gunIndex === 3 ? '#adf1ff' : '#ffb834',
          );
        if (this.mods.nova && s.critical) this.blast(foe, 2.52, s.dmg, '#ff6279');
        if (chain > 0) this.connect(foe, s.dmg, chain);
        if (this.finishBoss >= 0) return;
        if (s.pierce-- <= 0) {
          dead = true;
          break;
        }
        s.dmg *= 0.86;
      }
      if (!dead && s.z < s.limit - 0.0001) this.shots[n++] = s;
    }
    this.shots.length = n;
  }
  private animate(dt: number) {
    this.bossTrail = this.boss ? Math.max(this.boss.health / this.boss.max, this.bossTrail - dt * 0.29) : 1;
    if (this.strokes.length) this.strokes = this.strokes.filter((a) => (a.age += dt) < 0.38);
    for (const effect of this.impacts) effect.age += dt;
    for (const wake of this.wakes) wake.age += dt;
    this.impacts = this.impacts.filter((x) => x.age < 0.18);
    this.wakes = this.wakes.filter((x) => x.age < 1.24);
    this.road += dt * (this.boss ? 3.21 : gateSpeed);
    this.tipT -= dt;
    this.armorFlash = Math.max(0, this.armorFlash - dt);
    this.recruitGlow = Math.max(0, this.recruitGlow - dt);
    if (this.surgeFx && (this.surgeFx.age += dt) > 1.16) this.surgeFx = null;
    this.reserveTime = Math.max(0, this.reserveTime - dt);
    for (const spark of this.arcs) spark.time -= dt;
    this.arcs = this.arcs.filter((s) => s.time > 0).slice(-32);
    for (const p of this.pulses) p.age += dt;
    this.pulses = this.pulses.filter((p) => p.age < 0.3);
  }
  onSettling(dt: number) {
    this.animate(dt);
  }
  tick(dt: number) {
    this.animate(dt);
    if (this.hitHold > 0) {
      this.hitHold -= dt;
      return;
    }
    this.safe -= dt;
    this.stackClock -= dt;
    if (this.volley > 1 && (this.volleyLeft = Math.max(0, this.volleyLeft - dt)) === 0) this.volley = 1;
    this.comboHold -= dt;
    if (this.comboHold <= 0) this.combo = 0;
    if (this.finishBoss >= 0) {
      this.finishBoss -= dt;
      if (this.finishBoss <= 0) {
        this.finishBoss = -1;
        this.enemies = [];
        this.offer(true);
      }
      return;
    }
    this.answer();
    if (this.settling || this.finishBoss >= 0) return;
    this.updateBirds(dt);
    if (this.settling || this.finishBoss >= 0) return;
    if (this.axis) this.target = clamp(this.target + this.axis * dt * 15, -this.sideBound, this.sideBound);
    this.bank = clamp((this.target - this.x) * 19, -22, 22);
    this.x += dt * this.bank;
    this.oblique += (this.bank / 22 - this.oblique) * Math.min(1, dt * 14);
    if (this.kit.reload) this.heat = Math.min(1, this.heat + dt * 0.34);
    this.overdrive = Math.max(0, this.overdrive - dt);
    if (this.boss) this.updateBoss(dt * this.truckPace);
    else {
      this.segmentT += dt;
      this.updateCage(dt);
      this.rush(dt);
      if (this.recheck && this.segmentT >= 2.43) this.reinforcements();
      if (this.segmentT >= this.nextRank && this.countThisWave < this.planned && this.enemies.length < 210) {
        this.spawnRow(36.5 + this.range(0, 1.6));
        this.nextRank += 3.75 / Math.max(1, Math.ceil(this.planned / this.batch) - 3 - this.district);
      }
      if (this.gates && this.segmentT >= secondsToGate) this.cross();
      if (this.segmentT >= stepTime) {
        if (this.readyForBoss) this.startBoss();
        else if (this.cleared % 2 === 0) {
          this.offer(false);
          return;
        } else this.newSegment();
      }
    }
    if (this.settling) return;
    this.castTools(dt);
    if (this.settling || this.finishBoss >= 0) return;
    this.timer -= dt;
    while (this.timer <= 0) this.fire();
    this.bulletTick(dt);
    let n = 0;
    for (const b of this.enemies) {
      if (b.health <= 0) continue;
      b.age += dt * (b.boss ? this.truckPace : this.statusSpeed);
      b.glow = Math.max(0, b.glow - dt);
      b.chill = Math.max(0, b.chill - dt);
      if (!b.boss) {
        const rush = (b.type === 3 || b.type === 7 || b.raid != null) && b.z < 12;
        if (b.z < 5.6 && !b.close) {
          b.close = true;
          this.near++;
          this.signal(7);
        }
        const chase = b.z < 7.6;
        const pos =
          b.type === 7 && !chase
            ? clamp(b.home + 2.15 * Math.sin(b.age * 2.4 + b.id), -4.2, 4.2)
            : b.type === 8 && !chase
              ? clamp(this.x, -3.1, 3.1)
              : chase
                ? this.x
                : b.home + (b.type === 1 ? 0.84 * Math.sin(b.age * 2.4 + b.id * 0.93) : 0);
        const normalSpeed = this.statusSpeed * (b.chill > 0 ? 0.5 : 1) * (this.overdrive > 0 ? 0.51 : 1);
        const mult = b.raid ? Math.max(this.still > 0 ? 0 : 0.61, normalSpeed) : normalSpeed;
        b.z -= dt * b.speed * mult * (rush ? 1.18 : 1) * (b.glow > 0 ? 0.79 : 1);
        if (b.raid && b.age < 0.36) b.x = b.home + b.raid * (1 - clamp(b.age / 0.36, 0, 1)) ** 2 * 2.3;
        else b.x += clamp(pos - b.x, -1, 1) * dt * mult * (chase ? (b.raid ? 3.3 : 1.62) : 1.31);
        if (b.z < 0.93 && Math.abs(b.x - this.x) < 0.67 + Math.abs(this.squad[1]?.x ?? 0) * 0.55) {
          this.hurt(
            b.type === 8
              ? b.raid
                ? 3 + (this.cleared < 4 ? Math.min(2, this.level) : this.level)
                : 3
              : b.type === 2
                ? 2
                : 1,
          );
          if (this.settling) return;
          continue;
        }
        if (b.z < -0.97) {
          this.hurt(
            b.raid && b.type === 8 ? 2 + (this.cleared < 4 ? Math.min(2, this.level) : this.level) : 1,
          );
          if (this.settling) return;
          continue;
        }
      }
      this.enemies[n++] = b;
    }
    this.enemies.length = n;
    this.grantEnergy(1.63 * dt);
  }
  draw(c: Paint, assets: Sprites) {
    drawBridge(this, c, assets);
  }
}
