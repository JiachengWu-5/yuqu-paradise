import { Layers3, ChevronsUp, Waypoints } from 'lucide-react';
import { FormationDesk, FormationLines, FlockPile } from './FormationDesk';
import {
  ARENA_ROWS,
  COLS,
  cells,
  formationNames,
  isBench,
  locationOf,
  movePile,
  onField,
  pileAt,
} from './board';
import { removeKey, saveJson } from '../../platform/save';
import { feat } from '../../platform/milestones';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Waves,
  Flower2,
  Wind,
  Trees,
  Leaf,
  Shell,
  Trophy,
  Timer,
  Crown,
  ArrowBigUp,
  Check,
  FastForward,
  Coins,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCcw,
  Shield,
  X,
  ChevronRight,
  Shuffle,
  Swords,
  Target,
  UsersRound,
} from 'lucide-react';
import { GameBar } from '../../ui/Tools';
import type { MiniGameProps } from '../../ui/MiniGame';
import { MiniResult } from '../../ui/MiniResult';
import { soundEngine } from '../../platform/soundEngine';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { observe } from '../birds/journal';
import { BirdIcon } from '../birds/BirdIcon';
import { usePlanning, TacticalPause, FieldButton } from '../deployment';
import {
  commands,
  coreIndex,
  appoint,
  hireStarter,
  offerPreview,
  totalPoints,
  battlePoints,
  promotionBonus,
  strength,
  maxHealth,
  banners,
  bannerText,
  buy,
  canBuy,
  canRefresh,
  capacity,
  claim,
  deployed,
  earn,
  FIELD,
  flock,
  focusOf,
  interest,
  jobs,
  links,
  matches,
  outcome,
  price,
  refresh,
  restoreRookery,
  rookeryKey,
  ROUNDS,
  sell,
  settleRound,
  sigils,
  startRookery,
  swap,
  synergy,
  train,
  xpCost,
  type Rookery,
  type Token,
} from './game';
import {
  enemyPlan,
  emptyMessage,
  makeArena,
  stepArena,
  type Arena,
  type Fighter,
  command,
  canCommand,
  captain,
  relayState,
} from './battle';
import { Impacts } from './Impacts';
import { combatLabels } from './combatLabels';
import { CoreMenu } from './CoreMenu';
import './rookery.css';

const badges = [Waves, Trees, Leaf, Flower2, Shell, Wind];
function Sigil({ camp }: { camp: number }) {
  const Mark = badges[camp];
  return (
    <i className="rk-mark" style={shade(camp)}>
      <Mark />
    </i>
  );
}
const difficulties = ['湖畔', '密林', '风暴'];
const ranks = ['', '★', '★★', '★★★'];
const shade = (i: number) => ({ '--camp': links[i][2] }) as CSSProperties;
const place = (x: number, y: number) => ({
  left: ((x + 0.5) * 100) / COLS + '%',
  top: ((y + 0.5) * 100) / ARENA_ROWS + '%',
});
function ChessBird({ t, core = false }: { t: Token; core?: boolean }) {
  const art = flock[t.bird];
  return (
    <span className="rk-piece" style={shade(art.habitat)} data-rank={t.rank} data-core={core}>
      {core && (
        <em className="rk-crown">
          <Crown />
        </em>
      )}
      <BirdIcon id={t.bird} photoBadge={false} />
      <b>{ranks[t.rank]}</b>
      <i>{jobs[art.job].icon}</i>
    </span>
  );
}
// Movement and hit bursts use the simulation time, so a tactical pause also freezes the effects.
function pose(t: Fighter, motion: boolean): CSSProperties {
  const kick = motion && t.strikes ? Math.max(0, 1 - (t.delay - t.cd) / 0.21) : 0;
  const lunge = kick * (t.cast > 0 ? 27 : 16);
  const back = motion ? Math.min(1, t.flash / 0.16) : 0;
  return {
    ...place(t.x, t.y),
    '--flip': t.bird < 0 ? -t.facing : t.facing,
    '--lunge':
      (lunge * t.ax + t.recoilX * back).toFixed(2) +
      '% ' +
      (lunge * t.ay + t.recoilY * back).toFixed(2) +
      '%',
  } as CSSProperties;
}
function Scout({ arena }: { arena: Arena }) {
  const types = new Map<string, Fighter[]>();
  for (const foe of arena.units.filter((t) => t.bird < 0)) {
    const group = types.get(foe.name) ?? [];
    group.push(foe);
    types.set(foe.name, group);
  }
  const p = arena.layout;
  return (
    <div className="rk-scout" data-many={types.size > 3}>
      {[...types].map(([name, group]) => (
        <span key={name}>
          <i
            className="rk-invader"
            data-boss={group[0].role === 4}
            style={{
              backgroundPosition:
                (([0, 3, 1, 2, 5][group[0].role] % 4) * 100) / 3 +
                '% ' +
                (group[0].role === 4 ? 100 : 0) +
                '%',
            }}
          />
          <small aria-label={name + ' ' + group.length + ' 名'}>
            <em>{name}</em>×{group.length}
          </small>
        </span>
      ))}
      {p.tier > 0 && (
        <b>
          <ChevronsUp />
          {formationNames[p.kind]}
          {p.tier > 1 ? '⁺' : ''}
        </b>
      )}
      {p.group.length > 0 && (
        <b data-stack>
          <Layers3 />×{p.group.length}
        </b>
      )}
    </div>
  );
}
function TeamMeters({ a }: { a: Arena }) {
  const p = a.layout;
  if (!p.tier && !p.group.length) return null;
  return (
    <div className="rk-relay">
      {(['flight', 'stack'] as const).map((k) => {
        const flight = k === 'flight',
          meter = a[k];
        const { leader: lead, status } = relayState(a, k);
        if (!lead || !(flight ? p.tier : p.group.length)) return null;
        const label = flight ? formationNames[p.kind] : p.group.length === 3 ? '三羽齐射' : '双羽齐射';
        const event = !flight ? '协击' : p.kind === 'vee' ? '追击' : p.kind === 'line' ? '加速' : '补盾';
        return (
          <div
            key={k}
            data-mode={k}
            data-glow={meter.flash > 0}
            aria-label={flight ? '组阵蓄力' : '叠层蓄力'}
          >
            {flight ? <ChevronsUp /> : <Layers3 />}
            <BirdIcon id={lead.bird} photoBadge={false} />
            <b>{label}</b>
            <span>
              {meter.flash > 0
                ? event + (meter.gain ? ' +' + meter.gain + '能量' : '')
                : status || meter.count + ' / ' + meter.goal}
            </span>
            <i className="rk-relay-charge">
              <em style={{ width: (meter.flash > 0.58 ? 100 : (meter.count / meter.goal) * 100) + '%' }} />
            </i>
          </div>
        );
      })}
    </div>
  );
}
function BattleView({ a, motion }: { a: Arena; motion: boolean }) {
  return (
    <>
      {a.units.map((t) =>
        t.hp <= 0 ? null : (
          <div
            className="rk-fighter"
            key={t.key}
            style={pose(t, motion)}
            data-foe={t.bird < 0}
            data-hit={t.flash > 0}
            data-frost={t.stun > 0}
            data-ward={t.ward > 0}
          >
            {t.bird < 0 ? (
              <span
                className="rk-invader"
                data-boss={t.role === 4}
                style={{
                  backgroundPosition:
                    (([0, 3, 1, 2, 5][t.role] % 4) * 100) / 3 + '% ' + (t.role === 4 ? 100 : 0) + '%',
                }}
              />
            ) : (
              <ChessBird t={t} core={a.core?.slot === t.key} />
            )}
            <small className="rk-foe-name">
              {t.stun > 0
                ? '冰封'
                : t.taunt > 0
                  ? '嘲讽'
                  : t.cast > 0 && t.bird >= 0
                    ? flock[t.bird].skill
                    : ''}
            </small>
            <div className="rk-vital">
              <i style={{ width: (100 * t.hp) / t.max + '%' }} />
              <b style={{ width: Math.min(100, (100 * t.ward) / t.max) + '%' }} />
            </div>
          </div>
        ),
      )}
      <Impacts g={a} motion={motion} />
      {combatLabels(a.effects).map((f) => (
        <b
          key={f.id}
          data-strong={f.big}
          className="rk-num"
          data-award={f.bonus}
          style={{
            ...place(f.tx, f.ty),
            scale: motion ? 1 + Math.max(0, f.ttl / f.duration - 0.7) * 1.3 : 1,
            color: f.color,
            opacity: Math.min(1, (3 * f.ttl) / f.duration),
          }}
        >
          {f.tag}
        </b>
      ))}
      {a.core && a.core.glow > 0 ? (
        <strong className="rk-burst rk-command-burst" key={'cast' + a.core.used} style={shade(a.core.camp)}>
          <Crown />
          {captain(a)?.name} · {commands[a.core.camp].name}
        </strong>
      ) : (
        a.announce > 0 && (
          <strong className="rk-burst" key={a.banner}>
            大盟约 · {a.banner}
          </strong>
        )
      )}
    </>
  );
}
export function RookeryTable(props: MiniGameProps & { paused: boolean; best: number }) {
  const { settings, paused, best, onGameReward } = props;
  const [saved] = useState(restoreRookery);
  const [s, set] = useState(
    () => saved ?? startRookery(settings.difficulty === 'hard' ? 2 : settings.difficulty === 'easy' ? 0 : 1),
  );
  const [panel, open] = useState<'help' | 'new' | 'pacts' | 'core' | 'formation' | null>(null);
  const [pick, select] = useState<number>(-1);
  const [quote, inspect] = useState(-1);
  const [difficulty, chooseDifficulty] = useState(s.difficulty);
  const info = s.shop[quote] ?? -1;
  const forecast = useMemo(() => offerPreview(s, quote), [s, quote]);
  const coreAt = coreIndex(s),
    core = s.slots[coreAt];
  // The confirmation and battle controls share a thumb position. Make the
  // tap guard visible, and release it early after an intentional shop refresh.
  const [justBought, markPurchase] = useState(0);
  useEffect(() => {
    if (!justBought) return;
    const timer = window.setTimeout(() => markPurchase(0), 285);
    return () => window.clearTimeout(timer);
  }, [justBought]);
  const calm =
    settings.powerMode !== 'standard' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [speed, fast] = useState(1);
  const [planning, stop] = usePlanning();
  const [battle, fight] = useState<Arena | null>(null);
  const [message, tell] = useState(saved ? '已恢复上次布阵' : '');
  useEffect(() => {
    if (!message || panel || s.offers.length) return;
    const timer = window.setTimeout(() => tell(''), 1850);
    return () => clearTimeout(timer);
  }, [message, panel, s.offers.length]);
  const [pointer, move] = useState<{ x: number; y: number; bird: number } | null>(null);
  const touch = useRef<{ x: number; y: number; idx: number; active: boolean; id: number } | null>(null);
  const settled = useRef(false);
  const [, frame] = useState(0);
  const preview = useMemo(() => makeArena(s), [s]);
  const count = synergy(s),
    camp = focusOf(s),
    end = outcome(s),
    victory = end === 'won';
  const token = s.slots[pick];
  const art = info >= 0 ? flock[info] : token ? flock[token.bird] : null;
  const finalBonus = end ? s.gold * 5 + Math.max(0, s.hp) * 100 : 0;
  const score = totalPoints(s) + battlePoints(battle?.kills ?? 0, battle?.finished === 'won') + finalBonus;
  const coins = victory ? 500 + s.difficulty * 200 : Math.min(150, s.victories * 15);
  const playing = !!battle;
  const active = !end && !panel && !s.offers.length && !paused;
  useEffect(() => {
    if (end) {
      removeKey(rookeryKey);
      victory && synergy(s).some((c) => c >= 4) && feat('assembly');
      if (!settled.current) {
        settled.current = true;
        onGameReward(victory, score, coins);
      }
    }
  }, [s, end, coins, score, victory, onGameReward]);
  useEffect(() => {
    if (!end) saveJson(rookeryKey, s);
  }, [s, end]);
  useEffect(() => {
    if (!battle || !active || planning) return;
    let request = 0,
      stamp = performance.now(),
      last = 0,
      after = 0,
      soundAt = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - stamp) / 1000);
      stamp = now;
      const commands = battle.core?.used,
        teamwork = battle.stack.casts + battle.flight.casts,
        serial = battle.serial,
        kills = battle.kills,
        announce = battle.announce;
      let t = dt * speed;
      while (t > 0) {
        const d = Math.min(0.033, t);
        stepArena(battle, d);
        t -= d;
      }
      if (battle.core?.used !== commands) {
        signalCommand(battle);
        soundAt = now;
      } else if (battle.announce > announce) {
        triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
        soundEngine.playSkirmish('pact');
        soundAt = now;
      } else if (teamwork < battle.stack.casts + battle.flight.casts) {
        soundEngine.playSkirmish('flock');
        triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
        soundAt = now;
      } else if (battle.kills > kills && now - soundAt > 45) {
        triggerHapticPattern('match_burst', settings.hapticsEnabled, settings.powerMode);
        soundEngine.playSkirmish('knockout');
        soundAt = now;
      } else if (battle.serial > serial && now - soundAt > 85) {
        const strikes = battle.effects.filter((f) => f.id > serial);
        const fx =
          strikes.find((f) => f.big && f.camp >= 0) ?? strikes.find((f) => f.camp >= 0) ?? strikes[0];
        if (fx) {
          soundEngine.playSkirmish(fx.kind, fx.camp);
          if (fx.big && fx.camp >= 0)
            triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
          soundAt = now;
        }
      }
      if (now - last > (calm ? 38 : 18)) {
        frame((v) => v + 1);
        last = now;
      }
      if (battle.finished) {
        after += dt;
        if (after > 0.65) {
          const won = battle.finished === 'won';
          const next = JSON.parse(JSON.stringify(s)) as Rookery;
          settleRound(next, won, battle.kills);
          set(next);
          fight(null);
          select(-1);
          if (won) triggerHapticPattern('cascade', settings.hapticsEnabled, settings.powerMode);
          tell(
            won
              ? '守住了 +' + battlePoints(battle.kills, true) + ' 分 · 羽币 +' + (next.gold - s.gold)
              : '防线受损 · 耐久 −' + (s.hp - next.hp),
          );
          if (won) soundEngine.playWin();
          else soundEngine.playLose();
          return;
        }
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [battle, active, planning, s, speed, settings.hapticsEnabled, settings.powerMode, calm]);
  function signalCommand(g: Arena) {
    const leader = captain(g);
    if (!g.core || !leader) return;
    soundEngine.playSkirmish('finisher', g.core.camp);
    soundEngine.playPairCall(leader.bird);
    triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
  }
  function apply(op: (next: Rookery) => void) {
    if (playing || paused || end) return;
    const next = JSON.parse(JSON.stringify(s)) as Rookery;
    op(next);
    set(next);
  }
  function chooseCore(index: number, starter = false) {
    if (playing || end || paused) return;
    const next = JSON.parse(JSON.stringify(s)) as Rookery;
    const at = starter ? hireStarter(next, index) : appoint(next, index) ? index : -1;
    if (at < 0) return;
    const bird = flock[next.slots[at]!.bird];
    set(next);
    select(-1);
    inspect(-1);
    open(null);
    observe('rookery', bird.id);
    soundEngine.playSkirmish('pact', bird.habitat);
    soundEngine.playPairCall(bird.id);
    triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
    tell(bird.name + ' · ' + commands[bird.habitat].name);
  }
  function newGame(d: number) {
    soundEngine.stopCall();
    settled.current = false;
    markPurchase(0);
    fight(null);
    stop(false);
    select(-1);
    inspect(-1);
    move(null);
    touch.current = null;
    set(startRookery(d));
    open(null);
    fast(1);
    tell('先选核心，或点商店的鸟查看技能');
  }
  function recruit(i: number) {
    if (i !== quote || !canBuy(s, i)) return;
    apply((n) => {
      const at = buy(n, i);
      if (at < 0) {
        tell(n.gold < flock[n.shop[i]]?.cost ? '羽币不足' : '候补已满 · 可出售棋子');
        return;
      }
      const t = n.slots[at]!;
      tell(
        flock[t.bird].name +
          (t.rank > 1
            ? ' 升至 ' + t.rank + ' 星  +' + promotionBonus(t.rank) + ' 分'
            : isBench(at)
              ? ' 加入候补'
              : ' 已上阵'),
      );
      if (t.rank > 1) {
        soundEngine.playCombo();
        triggerHapticPattern('match_burst', settings.hapticsEnabled, settings.powerMode);
      } else {
        const joined = synergy(n).some((v, i) => [2, 4, 6].includes(v) && v > count[i]);
        if (joined) {
          const nBird = flock[t.bird].habitat;
          tell(banners[nBird][0] + ' · ' + bannerText(synergy(n)[nBird]) + '达成');
          soundEngine.playGateBreak(2);
          triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
        } else {
          soundEngine.playCoin();
          triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
        }
      }
      observe('rookery', t.bird);
      markPurchase((n) => n + 1);
      select(-1);
      inspect(-1);
    });
  }
  function relocate(a: number, b: number) {
    inspect(-1);
    if (a === b) {
      select(-1);
      return;
    }
    apply((n) => {
      if (!(onField(a) && onField(b) ? movePile(n, a, b) : swap(n, a, b))) {
        tell('上阵已满，交换棋子或扩编');
        return;
      }
      const idx = synergy(n).findIndex((v, i) => [2, 4, 6].includes(v) && v > count[i]);
      if (idx >= 0) {
        soundEngine.playGateBreak(2);
        triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
        tell(banners[idx][0] + ' · ' + bannerText(synergy(n)[idx]) + '达成');
      } else {
        soundEngine.playCardSnap();
        triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
        tell('阵型已调整');
      }
      select(b);
      inspect(-1);
    });
  }
  function slot(i: number) {
    const item = s.slots[i];
    const ids = isBench(i) ? (item ? [i] : []) : pileAt(s, i);
    return (
      <button
        key={i}
        className="rk-slot"
        data-cell={i}
        data-occupied={!!item}
        data-core={ids.includes(coreAt)}
        data-layer-count={ids.length}
        data-in-formation={preview.layout.cells.includes(i)}
        aria-pressed={i === pick}
        aria-label={
          locationOf(i) + ' ' + (item ? ids.map((j) => flock[s.slots[j]!.bird].name).join('、') : '空格')
        }
        disabled={playing}
        onPointerDown={(e) => {
          if (!item || !e.isPrimary || playing) return;
          touch.current = { idx: i, x: e.clientX, y: e.clientY, active: false, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const t = touch.current;
          if (!item || !t || e.pointerId !== t.id) return;
          if (Math.hypot(t.x - e.clientX, t.y - e.clientY) > 7) t.active = true;
          if (t.active) move({ x: e.clientX, y: e.clientY, bird: item.bird });
        }}
        onPointerCancel={() => {
          touch.current = null;
          move(null);
        }}
        onPointerUp={(e) => {
          const t = touch.current;
          touch.current = null;
          move(null);
          if (t?.active) {
            const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('button')?.dataset.cell;
            if (b != null) relocate(i, +b);
            else select(i);
          } else if (pick >= 0 && token && !item) relocate(pick, i);
          else if (pick >= 0 && token && pick !== i && item) relocate(pick, i);
          else {
            select(pick === i ? -1 : item ? i : -1);
            inspect(-1);
          }
        }}
        onClick={(e) => {
          if (!e.detail) {
            if (pick >= 0 && token) relocate(pick, i);
            else select(item ? i : -1);
          }
        }}
      >
        {item ? (
          <FlockPile s={s} slots={ids} layout={preview.layout} active={pick} />
        ) : (
          <span>{isBench(i) ? '＋' : i % COLS === 0 ? locationOf(i).slice(0, 2) : '·'}</span>
        )}
      </button>
    );
  }
  function go() {
    if (!active || playing || justBought) return;
    if (!deployed(s).length) {
      tell(emptyMessage(s));
      return;
    }
    observe('rookery', ...deployed(s).map((t) => t.bird));
    tell('');
    triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
    soundEngine.resumeIfNeeded();
    soundEngine.playGateBreak(capacity(s));
    stop(false);
    select(-1);
    inspect(-1);
    fight(makeArena(s));
  }
  function draw(mode: 'camp' | 'random') {
    apply((n) => {
      if (!refresh(n, mode)) return;
      markPurchase(0);
      triggerHapticPattern(
        n.shop.some((id) => matches(n, id).length >= 2) ? 'merge' : 'tap',
        settings.hapticsEnabled,
        settings.powerMode,
      );
      soundEngine.playCardSnap();
      select(-1);
      inspect(-1);
      tell(mode === 'camp' ? banners[camp][0] + ' · 至少三张本阵营' : '随机 D · 全牌池等概率');
    });
  }
  const danger = s.round % 4 === 0;
  const enemies = battle?.units.filter((t) => t.bird < 0) ?? [];
  const friends = battle?.units.filter((t) => t.bird >= 0) ?? [];
  const ratio = (team: Arena['units']) =>
    Math.round(
      (team.reduce((a, t) => a + t.hp, 0) * 100) /
        Math.max(
          1,
          team.reduce((a, t) => a + t.max, 0),
        ),
    );
  const statScale = art ? strength(art.id, info === -1 && token ? token.rank : (forecast?.rank ?? 1)) : 1;
  const selectedStats =
    token && info < 0 ? preview.units.find((t) => t.bird >= 0 && t.key === pick) : undefined;
  const liveLeader = battle && captain(battle);
  const readyToFire = !!battle && canCommand(battle);
  return (
    <main className="rk-shell safe-area" data-live={playing} data-pause={planning}>
      <GameBar {...props} onOpenRules={() => open('help')}>
        {playing ? (
          <strong>百鸟布阵</strong>
        ) : (
          <button
            type="button"
            className="rk-arrange"
            aria-label="组阵与叠放"
            onClick={() => open('formation')}
          >
            <Waypoints />
            组阵 · 叠放
          </button>
        )}
        <b className="rk-wave">
          {difficulties[s.difficulty]} · {Math.min(ROUNDS, s.round)}/{ROUNDS} 波
        </b>
        <span aria-label="营地耐久">
          <Shield />
          {Math.max(0, s.hp)}
        </span>
        <span className="rk-money" key={'pay' + s.gold}>
          <Coins />
          羽币 {s.gold}
        </span>
        <span>
          <UsersRound />
          {deployed(s).length}/{capacity(s)}
        </span>
        <span aria-label="得分" key={'score' + score} className="rk-score">
          <Trophy />
          {score.toLocaleString()}
        </span>
        <button onClick={() => fast(speed === 1 ? 2 : 1)} aria-label="切换战斗速度">
          <FastForward size={15} />
          {speed}×
        </button>
        <FieldButton
          className="rk-restart"
          data-restart
          aria-label="重开"
          onPress={() => {
            chooseDifficulty(s.difficulty);
            open('new');
          }}
        >
          <RotateCcw />
          重开
        </FieldButton>
      </GameBar>
      <div className="rk-main">
        <aside className="rk-bonds">
          <button
            className="rk-label"
            aria-label="盟约核心"
            disabled={!!s.slots.some(Boolean) && !core}
            onClick={() => open(playing ? 'pacts' : 'core')}
          >
            <Crown />
            <span>{core ? '盟约核心' : '自选核心'}</span>
            <ChevronRight />
          </button>
          {banners.map(([name], i) => (
            <button
              key={i}
              className="rk-faction"
              data-awake={count[i] >= 2}
              data-lead={!!core && flock[core.bird].habitat === i}
              aria-pressed={camp === i}
              disabled={playing}
              style={shade(i)}
              onClick={() => {
                apply((n) => (n.focus = n.focus === i ? -1 : i));
                inspect(-1);
                select(-1);
                tell(s.focus === i ? '已自动追主阵营' : '已锁定 ' + name + ' · 再点恢复自动');
              }}
            >
              <Sigil camp={i} />
              <span>
                {name}
                <i>
                  {Array.from({ length: 6 }, (_, n) => (
                    <b key={n} data-on={count[i] > n} />
                  ))}
                </i>
              </span>
              <small>
                {count[i] >= 2 ? (count[i] >= 6 ? '大⁺' : count[i] >= 4 ? '大' : '小') : count[i] + '/2'}
              </small>
            </button>
          ))}
          <div className="rk-sigils">
            {s.relics.length ? (
              s.relics.map((i) => <b key={i}>{sigils[i][0]}</b>)
            ) : (
              <small>每 3 波选信物</small>
            )}
          </div>
        </aside>
        <section className="rk-stage">
          <div
            className="rk-board"
            data-event={battle?.serial}
            data-impact={battle && battle.impact > 0 ? 'heavy' : undefined}
            style={
              battle && !calm && battle.shake > 0
                ? {
                    translate:
                      Math.sin(battle.time * 132) * battle.shake * 18 +
                      'px ' +
                      Math.cos(battle.time * 151) * battle.shake * 14 +
                      'px',
                  }
                : undefined
            }
          >
            {battle ? (
              <BattleView a={battle} motion={!calm} />
            ) : (
              <>
                <Scout arena={preview} />
                <div className="rk-grid">
                  <FormationLines layout={preview.layout} />
                  {cells.map(slot)}
                </div>
              </>
            )}
          </div>
          {battle && <TeamMeters a={battle} />}
          {!playing && (
            <div className="rk-bench" aria-label="候补席">
              <small>候补</small>
              {Array.from({ length: 6 }, (_, i) => slot(i + FIELD))}
            </div>
          )}
          {message && !playing && (
            <span key={message} role="status" className="rk-notice">
              {message}
            </span>
          )}
        </section>
        <aside className="rk-plan">
          {battle ? (
            <div className="rk-tally">
              <strong>
                <Timer />{' '}
                {battle.finished
                  ? battle.finished === 'won'
                    ? '守卫成功'
                    : '防线失守'
                  : planning
                    ? '战术暂停'
                    : Math.max(0, Math.ceil(40 - battle.time)) + ' 秒'}
              </strong>
              {[friends, enemies].map((side, i) => (
                <div key={i} className="rk-collective">
                  <b>
                    {i ? '盗猎队' : '飞鸟队'}{' '}
                    <span>
                      {side.filter((t) => t.hp > 0).length} / {side.length}
                    </span>
                  </b>
                  <div>
                    <i style={{ width: ratio(side) + '%' }} />
                  </div>
                </div>
              ))}
              <div className="rk-count">
                <b key={battle.kills}>+{battlePoints(battle.kills, battle.finished === 'won')}</b>
                <small>本波得分</small>
              </div>
              {liveLeader && battle.core && (
                <div className="rk-live-core" style={shade(battle.core.camp)}>
                  <div>
                    <BirdIcon id={liveLeader.bird} photoBadge={false} />
                    <span>
                      <small>核心 · {liveLeader.name}</small>
                      <b>{commands[battle.core.camp].name}</b>
                    </span>
                  </div>
                  <div
                    className="rk-energy"
                    aria-label="核心蓄能"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.floor(battle.core.energy)}
                  >
                    <i style={{ width: battle.core.energy + '%' }} />
                  </div>
                  <div className="rk-command-tools">
                    <FieldButton
                      aria-pressed={battle.core.auto}
                      aria-label="自动释放核心技"
                      onPress={() => {
                        const auto = !battle.core!.auto;
                        battle.core!.auto = auto;
                        set({ ...s, autoCore: auto });
                        soundEngine.playSelectTick();
                      }}
                    >
                      {battle.core.auto ? '自动' : '手动'}
                    </FieldButton>
                    <FieldButton
                      disabled={!active || planning || !readyToFire || battle.core.auto}
                      aria-label="释放核心技"
                      onPress={() => {
                        if (!active || planning || !command(battle)) return;
                        signalCommand(battle);
                        frame((v) => v + 1);
                      }}
                    >
                      {liveLeader.hp <= 0
                        ? '离场'
                        : liveLeader.stun > 0
                          ? '冰封'
                          : readyToFire
                            ? '释放'
                            : Math.floor(battle.core.energy) + '%'}
                    </FieldButton>
                  </div>
                </div>
              )}
              <p className="rk-kills">
                击退 {battle.kills} · 鸟技 {battle.casts}
              </p>
              <TacticalPause stopped={planning} toggle={() => stop(!planning)} />
            </div>
          ) : (
            <>
              <div className="rk-intel" data-danger={danger} hidden={!!art}>
                <Swords />
                {enemyPlan(s.round)}
              </div>
              {art ? (
                <div className="rk-details" data-bird={true} style={shade(art.habitat)}>
                  <div className="rk-card-tit">
                    <BirdIcon id={art.id} />
                    <div>
                      <b>{art.name}</b>
                      <small>
                        {banners[art.habitat][0]} · {jobs[art.job].name}
                      </small>
                    </div>
                    <button
                      aria-label="收起棋子"
                      onClick={() => {
                        select(-1);
                        inspect(-1);
                      }}
                    >
                      <X />
                    </button>
                  </div>
                  <p>
                    <b>{art.skill}</b>　{art.desc}
                  </p>
                  {forecast ? (
                    <div className="rk-prospect">
                      <b>
                        {forecast.rank > 1
                          ? '合成 ' + forecast.rank + ' 星'
                          : forecast.at < 0
                            ? '候补已满'
                            : forecast.core
                              ? '成为核心'
                              : isBench(forecast.at)
                                ? '进入候补'
                                : '直接上阵'}
                      </b>
                      <span>
                        {banners[art.habitat][0]} {forecast.before} → {forecast.after}
                      </span>
                    </div>
                  ) : (
                    token &&
                    onField(pick) && (
                      <button
                        className="rk-appoint"
                        onClick={() => (pick === coreAt ? open('core') : chooseCore(pick))}
                      >
                        <Crown />
                        {pick === coreAt ? commands[art.habitat].name : '设为核心'}
                        <ChevronRight />
                      </button>
                    )
                  )}
                  <div className="rk-extra">
                    <b>攻击间隔</b>　
                    {(
                      selectedStats?.delay ??
                      jobs[art.job].delay /
                        (1 + 0.17 * Math.floor(count[3] / 2) + 0.2 * Number(s.relics.includes(8)))
                    ).toFixed(2)}{' '}
                    秒<br />
                    <b>射程</b>　{jobs[art.job].reach} 格
                  </div>
                  <div className="rk-trade">
                    <span>
                      <Shield />
                      {maxHealth(art.job, statScale)} <Swords />
                      {Math.round(
                        selectedStats?.power ??
                          jobs[art.job].power *
                            statScale *
                            (1 + 0.16 * Math.floor(count[2] / 2) + 0.18 * Number(s.relics.includes(4))),
                      )}
                    </span>
                    {token && info === -1 && (
                      <button
                        disabled={s.slots.filter(Boolean).length <= 1}
                        onClick={() =>
                          apply((n) => {
                            if (sell(n, pick)) {
                              tell('回收 +' + price(token) + ' 羽币');
                              select(-1);
                              soundEngine.playCoin();
                              triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
                            }
                          })
                        }
                      >
                        出售 +{price(token)}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rk-details" style={shade(camp)}>
                  <button
                    className="rk-captain"
                    disabled={!!s.slots.some(Boolean) && !core}
                    onClick={() => open('core')}
                  >
                    {core ? <BirdIcon id={core.bird} photoBadge={false} /> : <Crown />}
                    <span>
                      <b>{core ? flock[core.bird].name : '自选核心'}</b>
                      <small>
                        {core
                          ? commands[flock[core.bird].habitat].name
                          : s.slots.some(Boolean)
                            ? '先上阵一位伙伴'
                            : '六选一 · 1羽币'}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                  <p className="rk-shop-focus">
                    <b>{banners[camp][0]}</b>　{s.focus === -1 ? '自动跟随' : '锁定补牌'} · {count[camp]} 种
                  </p>
                  <p data-lit={count[camp] >= 2}>
                    <b>2 小盟约</b> {links[camp][1]}
                  </p>
                  <p data-lit={count[camp] >= 4}>
                    <b>4 大盟约</b> {banners[camp][1]}
                    <span className="rk-effect">　{banners[camp][2]}</span>
                  </p>
                  <div className="rk-extra">
                    <b>6 强化盟约</b> 每 3.5 秒触发
                  </div>
                </div>
              )}
              {forecast && art ? (
                <FieldButton
                  className="rk-go rk-purchase"
                  disabled={!canBuy(s, quote)}
                  onPress={() => recruit(quote)}
                >
                  <Coins />
                  {forecast.missing > 0
                    ? '还差 ' + forecast.missing + ' 羽币'
                    : forecast.at < 0
                      ? '候补已满'
                      : '确认招募 · ' + art.cost + ' 羽币'}
                </FieldButton>
              ) : (
                <FieldButton className="rk-go" onPress={go} disabled={!deployed(s).length || !!justBought}>
                  <Swords />
                  {deployed(s).length ? '开始战斗' : s.slots.some(Boolean) ? '拖候补上阵' : '选下方鸟卡'}
                </FieldButton>
              )}
            </>
          )}
        </aside>
      </div>
      {!playing && (
        <footer className="rk-shop">
          <div className="rk-level">
            <button
              disabled={playing || s.gold < 4 || s.level >= 8 || (!s.slots.some(Boolean) && s.gold < 8)}
              onClick={() =>
                apply((n) => {
                  train(n);
                  soundEngine.playCoin();
                  tell('扩编经验 +4');
                })
              }
            >
              <b>
                <ArrowBigUp />
                {s.level >= 8 ? '已满级' : '扩编 4'}
              </b>
              <span>
                {s.level}级　{s.level < 8 ? s.xp + '/' + xpCost(s.level) : ''}
              </span>
              <i>
                <b style={{ width: (s.level < 8 ? (100 * s.xp) / xpCost(s.level) : 100) + '%' }} />
              </i>
            </button>
            <button
              aria-label="锁定商店"
              disabled={playing}
              aria-pressed={s.lock}
              onClick={() => apply((n) => (n.lock = !n.lock))}
            >
              {s.lock ? <LockKeyhole /> : <LockKeyholeOpen />}
              {s.lock ? '已锁' : '锁店'}
            </button>
          </div>
          <div className="rk-deck">
            {s.shop.map((id, i) => {
              const b = flock[id];
              return b ? (
                <div
                  className="rk-offer"
                  key={s.seed + '-' + i}
                  style={shade(b.habitat)}
                  data-camp={b.habitat}
                  data-merge={matches(s, id).length >= 2}
                >
                  <FieldButton
                    data-price={b.cost}
                    data-poor={!canBuy(s, i)}
                    aria-label={'查看' + b.name + ' · ' + b.cost + ' 羽币'}
                    aria-pressed={quote === i}
                    onPress={() => {
                      select(-1);
                      inspect(quote === i ? -1 : i);
                      tell('');
                      soundEngine.playSelectTick();
                    }}
                  >
                    <span>
                      {banners[b.habitat][0]} · {jobs[b.job].icon}
                    </span>
                    <BirdIcon id={id} />
                    <b>{b.name}</b>
                    <em>{b.cost}</em>
                    {matches(s, id).length >= 2 ? (
                      <i>升星</i>
                    ) : matches(s, id).length === 1 ? (
                      <i className="rk-owned">已持</i>
                    ) : null}
                    {quote === i && (
                      <strong className="rk-check">
                        <Check />
                      </strong>
                    )}
                  </FieldButton>
                </div>
              ) : (
                <div key={i} className="rk-sold">
                  <Check />
                  已招募
                </div>
              );
            })}
          </div>
          <div className="rk-roll">
            <button disabled={playing || !canRefresh(s, 'camp')} onClick={() => draw('camp')}>
              <Target />
              阵营 D · 2
            </button>
            <button disabled={playing || !canRefresh(s, 'random')} onClick={() => draw('random')}>
              <Shuffle />
              随机 D · 1
            </button>
            <small>
              收入 {earn(s)} · 含利息 {interest(s)}
            </small>
          </div>
        </footer>
      )}
      {pointer && (
        <span
          style={{
            position: 'fixed',
            zIndex: 60,
            pointerEvents: 'none',
            left: pointer.x - 24,
            top: pointer.y - 54,
            width: 48,
            height: 48,
          }}
          className="rk-drag"
        >
          <BirdIcon id={pointer.bird} />
        </span>
      )}
      {panel === 'formation' && (
        <FormationDesk
          s={s}
          initial={pick}
          close={() => open(null)}
          tick={() => triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode)}
          save={(next) => {
            set(next);
            open(null);
            select(-1);
            inspect(-1);
            tell('布阵已应用');
            soundEngine.playSkirmish('pact');
            triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
          }}
        />
      )}
      {panel === 'core' && <CoreMenu s={s} close={() => open(null)} confirm={chooseCore} />}
      {panel !== 'core' && panel !== 'formation' && (panel || s.offers.length > 0) && !end && (
        <div className="modal-backdrop" role="dialog" aria-modal>
          <article className="rk-modal">
            {panel && (
              <button className="rk-close" data-dismiss onClick={() => open(null)} aria-label="关闭">
                <X />
              </button>
            )}
            {panel === 'new' ? (
              <>
                <h2>重开百鸟布阵？</h2>
                <p>从第 1 波重新组队，当前第 {s.round} 波和商店会被替换。本局不计胜负。</p>
                <div className="rk-modes">
                  {difficulties.map((d, i) => (
                    <button key={d} aria-pressed={difficulty === i} onClick={() => chooseDifficulty(i)}>
                      {d}
                    </button>
                  ))}
                </div>
                <div className="rk-actions">
                  <button onClick={() => open(null)}>继续本局</button>
                  <button onClick={() => newGame(difficulty)}>确认重开</button>
                </div>
              </>
            ) : panel === 'help' || panel === 'pacts' ? (
              <>
                <h2>营地手册</h2>
                <p>
                  <b>盟约核心</b>　开局可花 1
                  羽币选核心，或让第一只上阵鸟带队。点左上「盟约核心」可免费改派任意上阵鸟，核心升星后保留身份。换到候补或出售时由同盟高星伙伴优先接替。阵营
                  D 自动跟随核心，点左侧阵营可改为锁定。
                </p>
                <p>
                  核心开战时蓄能
                  60%，随时间和攻击蓄能。满能量自动释放，也可切手动，等满能量点「释放」。核心离场时核心技停用。2
                  / 4 / 6 种同盟鸟让核心威力提高 15 / 35 / 55%。
                </p>
                <p>
                  <b>组阵核心</b>　点「组阵 ·
                  叠放」试摆。选一只鸟领飞，再选阵型。人字阵需要斜后方左右各一只，每 6
                  次普攻使双翼追击。站成一排，每 6 击全阵加速。前后护航只需两格，每 4 击补盾。双翼或横排延长到
                  5 格、护航延长到 3 格，阵型强化。
                </p>
                <p>
                  <b>叠层核心</b>　切到「叠放」，将两三只上阵鸟移到同格，分别加 8% 或 16%
                  攻击。每只都占上阵名额。同格的鸟加成相同，叠层核心所在格每普攻 3
                  次额外齐射，主攻鸟伤害更高。选中叠放格后点头像，能拆开或换人。
                </p>
                <p>
                  三种核心可分别指派，也可由同一只鸟兼任。组阵和齐射各触发一次都给盟约核心补 8
                  点能量。按「应用布阵」生效。回主棋盘后拖动叠放格可整组换位。
                </p>
                <p>
                  守 12 波，失守扣 2 耐久，掠夺车扣 3。最后一波必须取胜。每波限时 40
                  秒。中途退出可从本波布阵继续。
                </p>
                <p>
                  羽币仅本局有效。点卡片只预览，在右侧确认招募。满员进入候补。拖动或先后点两个格子换位。3
                  张同星同名合成，最高三星。扩编花 4 羽币换 4 经验，每波另得 2 经验，4 级解锁三费，6
                  级解锁四费。
                </p>
                <p>
                  每击退一名敌人得 35 分，守住一波再得 500 分。升二星和三星分别加 100、350 分。结算时每羽币加
                  5 分，每点耐久加 100 分。
                </p>
                <p>
                  每 5 羽币加 1 利息，上限 4。胜利多得 1 羽币。锁店保留剩余卡。点阵营锁定，再点恢复自动。阵营
                  D 保底三张本阵营，有可升星伙伴时至少一张同名。随机 D 等概率抽当前等级全部牌。
                </p>
                <p>
                  同阵营上阵 2 种鸟缔结小盟约，4 种追加大盟约，每 6 秒释放一次，6 种加快至 3.5
                  秒。重复棋子不叠计。
                </p>
                {banners.map(([name, ability, effect], i) => (
                  <p key={name}>
                    <b>{name}</b>　{links[i][1]}　<b>{ability}</b> · {effect}
                    <br />
                    <b>{commands[i].name}</b>　{commands[i].effect}
                  </p>
                ))}
                {s.relics.map((i) => (
                  <p key={i}>{sigils[i].join(' · ')}</p>
                ))}
              </>
            ) : (
              <>
                <button
                  className="rk-relic-reset"
                  onClick={() => {
                    chooseDifficulty(s.difficulty);
                    open('new');
                  }}
                >
                  <RotateCcw />
                  重开
                </button>
                <h2>信物三选一</h2>
                <p>永久生效至本局结束</p>
                <div>
                  {s.offers.map((i) => (
                    <button
                      key={i}
                      onClick={() =>
                        apply((n) => {
                          claim(n, i);
                          soundEngine.playCombo();
                          triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
                        })
                      }
                    >
                      <BirdIcon id={[3, 2, 8, 16, 11, 7, 5, 6, 9][i]} />
                      <b>{sigils[i][0]}</b>
                      <p>{sigils[i][1]}</p>
                    </button>
                  ))}
                </div>
              </>
            )}
          </article>
        </div>
      )}
      {end && (
        <MiniResult
          title={victory ? '百鸟归林' : '重整阵容'}
          won={victory}
          score={score}
          best={best}
          coins={coins}
          summary={'守住 ' + s.victories + ' 波 · ' + difficulties[s.difficulty]}
          onExit={props.onExitToLobby}
          onReplay={() => newGame(s.difficulty)}
        />
      )}
    </main>
  );
}
