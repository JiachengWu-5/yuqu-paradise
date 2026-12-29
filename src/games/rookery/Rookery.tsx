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
  CircleHelp,
  ArrowBigUp,
  Check,
  FastForward,
  Coins,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCcw,
  BookOpen,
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
import { usePlanning, TacticalPause } from '../deployment';
import {
  totalPoints,
  battlePoints,
  promotionBonus,
  strength,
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
  type Flash,
} from './battle';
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
const place = (x: number, y: number) => ({ left: ((x + 0.5) * 100) / 6 + '%', top: (y + 0.5) * 25 + '%' });
function ChessBird({ t }: { t: Token }) {
  const art = flock[t.bird];
  return (
    <span className="rk-piece" style={shade(art.habitat)} data-rank={t.rank}>
      <BirdIcon id={t.bird} photoBadge={false} />
      <b>{ranks[t.rank]}</b>
      <i>{jobs[art.job].icon}</i>
    </span>
  );
}
// Movement and hit bursts use the simulation time, so a tactical pause also freezes the effects.
function pose(t: Fighter, motion: boolean): CSSProperties {
  const kick = motion && t.strikes ? Math.max(0, 1 - (t.delay - t.cd) / 0.21) : 0;
  const lunge = kick * (t.cast > 0 ? 17 : 10);
  return {
    ...place(t.x, t.y),
    '--flip': t.bird < 0 ? -t.facing : t.facing,
    '--lunge': (lunge * t.ax).toFixed(2) + '% ' + (lunge * t.ay).toFixed(2) + '%',
  } as CSSProperties;
}
function Impact({ f, motion }: { f: Flash; motion: boolean }) {
  const age = 1 - f.ttl / f.duration;
  const x = 50 + f.x * 100,
    y = 50 + f.y * 100,
    tx = 50 + f.tx * 100,
    ty = 50 + f.ty * 100;
  const spark = motion && (f.bonus || f.big) && age < 0.73;
  if (age > 0.52 && !spark) return null;
  const r = 11 + (f.bonus ? 51 : 36) * age;
  return (
    <g>
      {age < 0.52 && (
        <line
          x1={x}
          y1={y}
          x2={tx}
          y2={ty}
          stroke={f.color}
          strokeWidth={f.big ? 6 : 3}
          opacity={Math.max(0, 1 - age * 2)}
        />
      )}
      {spark && (
        <g
          transform={'translate(' + tx + ' ' + ty + ')'}
          opacity={Math.max(0, 1 - age * 1.37)}
          stroke={f.color}
          fill="none"
        >
          <circle r={r} strokeWidth={f.bonus ? 5 : 2} />
          {f.bonus && (
            <path
              d="M0-44v-17 M0 44v17 M-44 0h-17 M44 0h17 M-31-31l-11-11 M31-31l11-11 M-31 31l-11 11 M31 31l11 11"
              stroke="#fff8bc"
              strokeWidth="6"
              strokeLinecap="round"
              transform={'scale(' + r / 40 + ')'}
            />
          )}
        </g>
      )}
    </g>
  );
}
function BattleView({ a, live, motion }: { a: Arena; live: boolean; motion: boolean }) {
  return (
    <>
      {a.units.map((t) =>
        t.hp <= 0 || (!live && t.bird >= 0) ? null : (
          <div
            className="rk-fighter"
            key={t.key}
            style={pose(t, motion)}
            data-foe={t.bird < 0}
            data-hit={t.flash > 0}
            data-frost={t.stun > 0}
            data-ward={live && t.ward > 0}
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
              <ChessBird t={t} />
            )}
            <small className="rk-foe-name">
              {t.stun > 0
                ? '冰封'
                : t.taunt > 0
                  ? '嘲讽'
                  : t.cast > 0 && t.bird >= 0
                    ? flock[t.bird].skill
                    : t.bird < 0 && !live
                      ? t.name
                      : ''}
            </small>
            {live && (
              <div className="rk-vital">
                <i style={{ width: (100 * t.hp) / t.max + '%' }} />
                <b style={{ width: Math.min(100, (100 * t.ward) / t.max) + '%' }} />
              </div>
            )}
          </div>
        ),
      )}
      <svg className="rk-rays" viewBox="0 0 600 400" preserveAspectRatio="none">
        {a.effects.map((f, i) => (
          <Impact f={f} key={i} motion={motion} />
        ))}
      </svg>
      {a.effects
        .filter((f) => !f.bonus)
        .slice(-12)
        .concat(a.effects.filter((f) => f.bonus))
        .map((f, i) => (
          <b
            key={i}
            className="rk-num"
            data-award={f.bonus}
            style={{
              ...place(f.tx, Math.max(-0.27, f.ty + (f.ttl / f.duration) * 0.66 - 0.77)),
              color: f.color,
              opacity: Math.min(1, (3 * f.ttl) / f.duration),
            }}
          >
            {f.tag}
          </b>
        ))}
      {a.announce > 0 && (
        <strong className="rk-burst" key={a.banner}>
          大盟约 · {a.banner}
        </strong>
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
  const [panel, open] = useState<'help' | 'new' | 'pacts' | null>(null);
  const [pick, select] = useState<number>(-1);
  const [info, inspect] = useState(-1);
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
      try {
        localStorage.removeItem(rookeryKey);
      } catch {
        /* private browsing */
      }
      victory && synergy(s).some((c) => c >= 4) && feat('assembly');
      if (!settled.current) {
        settled.current = true;
        onGameReward(victory, score, coins);
      }
    } else
      try {
        localStorage.setItem(rookeryKey, JSON.stringify(s));
      } catch {
        /* session only */
      }
  }, [s, end, coins, score, victory, onGameReward]);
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
      const casts = battle.casts,
        hits = battle.hits,
        kills = battle.kills,
        announce = battle.announce;
      let t = dt * speed;
      while (t > 0) {
        const d = Math.min(0.033, t);
        stepArena(battle, d);
        t -= d;
      }
      if (battle.announce > announce)
        triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
      else if (battle.kills > kills && battle.kills % 4 === 0)
        triggerHapticPattern('milestone', settings.hapticsEnabled, settings.powerMode);
      if (battle.casts !== casts && now - soundAt > 130) {
        soundEngine.playArcadeEffect('bird', battle.casts % 12);
        soundAt = now;
      } else if (battle.kills !== kills) {
        soundEngine.playMatchPop(battle.kills);
        soundAt = now;
      } else if (battle.hits !== hits && now - soundAt > 110) {
        soundEngine.playArcadeEffect('hit');
        soundAt = now;
      }
      if (now - last > 31) {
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
  }, [battle, active, planning, s, speed, settings.hapticsEnabled, settings.powerMode]);
  function apply(op: (next: Rookery) => void) {
    if (playing || paused || end) return;
    const next = JSON.parse(JSON.stringify(s)) as Rookery;
    op(next);
    set(next);
  }
  function recruit(i: number) {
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
            : at >= FIELD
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
      select(at);
      inspect(-1);
    });
  }
  function relocate(a: number, b: number) {
    if (a === b) {
      select(-1);
      return;
    }
    apply((n) => {
      if (!swap(n, a, b)) {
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
    return (
      <button
        key={i}
        className="rk-slot"
        data-cell={i}
        data-occupied={!!item}
        aria-pressed={i === pick}
        aria-label={
          (i >= FIELD ? '候补' : i < 6 ? '前排' : '后排') +
          ((i % 6) + 1) +
          (item ? ' ' + flock[item.bird].name : ' 空格')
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
          <ChessBird t={item} />
        ) : (
          <span>{i >= FIELD ? '＋' : i === 0 ? '前排' : i === 6 ? '后排' : '·'}</span>
        )}
      </button>
    );
  }
  function go() {
    if (!active || playing) return;
    if (!deployed(s).length) {
      tell(emptyMessage(s));
      return;
    }
    observe('rookery', ...deployed(s).map((t) => t.bird));
    tell('');
    triggerHapticPattern('pact', settings.hapticsEnabled, settings.powerMode);
    soundEngine.playGateBreak(capacity(s));
    stop(false);
    select(-1);
    inspect(-1);
    fight(makeArena(s));
  }
  function draw(mode: 'camp' | 'random') {
    apply((n) => {
      if (!refresh(n, mode)) return;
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
  const statScale = art ? strength(art.id, info === -1 && token ? token.rank : 1) : 1;
  return (
    <main className="rk-shell safe-area" data-live={playing} data-pause={planning}>
      <GameBar {...props} onOpenRules={() => open('help')}>
        <strong>百鸟布阵</strong>
        <b className="rk-wave">
          {difficulties[s.difficulty]} · 第 {Math.min(ROUNDS, s.round)}/{ROUNDS} 波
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
        {!playing && (
          <button onClick={() => open('new')} aria-label="重新开局">
            <RotateCcw size={15} />
          </button>
        )}
      </GameBar>
      <div className="rk-main">
        <aside className="rk-bonds">
          <button className="rk-label" onClick={() => open('pacts')}>
            <BookOpen />
            阵营盟约
            <ChevronRight />
          </button>
          {banners.map(([name], i) => (
            <button
              key={i}
              className="rk-faction"
              data-awake={count[i] >= 2}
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
          <div className="rk-board">
            <div className="rk-grid">
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i} />
              ))}
              {Array.from({ length: 12 }, (_, i) => (playing ? <span key={'t' + i} /> : slot(i)))}
            </div>
            <BattleView a={battle ?? preview} live={playing} motion={settings.powerMode === 'standard'} />
          </div>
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
              <p>
                击退 {battle.kills} 人<br />
                施展 {battle.casts} 次鸟技
              </p>
              <TacticalPause stopped={planning} toggle={() => stop(!planning)} />
            </div>
          ) : (
            <>
              <div className="rk-intel" data-danger={danger}>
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
                  <div className="rk-extra">
                    <b>攻击间隔</b>　
                    {(
                      jobs[art.job].delay /
                      (1 + 0.17 * Math.floor(count[3] / 2) + 0.2 * Number(s.relics.includes(8)))
                    ).toFixed(2)}{' '}
                    秒<br />
                    <b>射程</b>　{jobs[art.job].reach} 格
                  </div>
                  <div className="rk-trade">
                    <span>
                      <Shield />
                      {Math.round(jobs[art.job].hp * statScale * 1.39)} <Swords />
                      {Math.round(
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
                  <div className="rk-card-tit">
                    <Sigil camp={camp} />
                    <div>
                      <b>{banners[camp][0]}</b>
                      <small>
                        {s.focus === -1 ? '自动' : '已锁定'} · 上阵 {count[camp]} 种
                      </small>
                    </div>
                  </div>
                  <p data-lit={count[camp] >= 2}>
                    <b>2　小盟约</b>　{links[camp][1]}
                  </p>
                  <p data-lit={count[camp] >= 4}>
                    <b>4　大盟约</b>　{banners[camp][1]}
                    <br />
                    {banners[camp][2]}
                  </p>
                  <div className="rk-extra">
                    <b>6　强化盟约</b>　每 3.5 秒触发
                  </div>
                </div>
              )}
              <button className="rk-go" onClick={go} disabled={!deployed(s).length}>
                <Swords />
                {deployed(s).length ? '开始战斗' : s.slots.some(Boolean) ? '拖候补上阵' : '点下方招募'}
              </button>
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
                  <button
                    disabled={!canBuy(s, i) || playing}
                    aria-label={'招募' + b.name}
                    onClick={() => recruit(i)}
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
                  </button>
                  <button
                    className="rk-more"
                    disabled={playing}
                    aria-label={'查看' + b.name}
                    onClick={() => {
                      select(-1);
                      inspect(info === id ? -1 : id);
                    }}
                  >
                    <CircleHelp />
                  </button>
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
      {(panel || s.offers.length > 0) && !end && (
        <div className="modal-backdrop" role="dialog" aria-modal>
          <article className="rk-modal">
            {panel && (
              <button className="rk-close" data-dismiss onClick={() => open(null)} aria-label="关闭">
                <X />
              </button>
            )}
            {panel === 'new' ? (
              <>
                <h2>重新布阵</h2>
                <p>新局会替换当前进度。选择营地难度</p>
                <div>
                  {difficulties.map((d, i) => (
                    <button
                      key={d}
                      onClick={() => {
                        set(startRookery(i));
                        select(-1);
                        inspect(-1);
                        open(null);
                        tell('点卡招募，拖动换位');
                      }}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </>
            ) : panel === 'help' || panel === 'pacts' ? (
              <>
                <h2>营地手册</h2>
                <p>
                  守 12 波，失守扣 2 耐久，掠夺车扣 3。最后一波必须取胜。每波限时 40
                  秒。中途退出可从本波布阵继续。
                </p>
                <p>
                  羽币仅本局有效。点卡招募，满员进入候补。拖动或先后点两个格子换位。3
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
                  </p>
                ))}
                {s.relics.map((i) => (
                  <p key={i}>{sigils[i].join(' · ')}</p>
                ))}
              </>
            ) : (
              <>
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
          onReplay={() => {
            settled.current = false;
            set(startRookery(s.difficulty));
            select(-1);
            inspect(-1);
            tell('点卡招募 · 拖动换位');
          }}
        />
      )}
    </main>
  );
}
