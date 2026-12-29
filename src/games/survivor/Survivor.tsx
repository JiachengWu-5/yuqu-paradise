import { readLineups, rememberLineup } from '../birds/lineup';
import { feat } from '../../platform/milestones';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { BookOpen, ChevronRight, Timer, Heart, Shuffle, Play, Settings, Pause } from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { MiniResult } from '../../ui/MiniResult';
import { Back, Tool } from '../../ui/Tools';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { BirdIcon } from '../birds/BirdIcon';
import { birdArts } from '../birds/skills';
import { Roster } from '../birds/Roster';
import { observe } from '../birds/journal';
import { profileSheets } from '../birds/flight';
import { useRestart } from '../../ui/Restart';
import { loadSurvival, saveSurvival } from './checkpoint';
import { usePlanning } from '../deployment';
import { arsenal, openingFor, strategy, trait, COUNT, combos, linked, routeName } from './loadout';
import { Draft, Equipment, Report, WeaponIcon, Workshop } from './Workshop';
import { Survival, timeLabel, type Signals } from './game';
import { meetings } from './rescue';
import { paint, type Stick } from './paint';
import './survivor.css';

const images = ['forest-floor', ...profileSheets, ...[1, 2, 3, 4, 5].map((i) => 'space-' + i)];
const payout = (g: Survival) =>
  Math.round((g.stage === 'win' ? 300 + g.difficulty * 150 : 0) + g.kills * 0.16 + g.rescued.length * 20);
export function Survivor(props: MiniGameProps & { paused: boolean; best: number }) {
  const { paused, best, settings } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [id, chooseLeader] = useState(() => readLineups().survivor);
  function set(n: number) {
    chooseLeader(n);
    rememberLineup('survivor', n);
  }
  const [duration, length] = useState(180);
  const [difficulty, level] = useState(
    settings.difficulty === 'easy' ? 0 : settings.difficulty === 'hard' ? 2 : 1,
  );
  const restart = useRestart();
  const [previous, checkpoint] = useState(loadSurvival);
  const [saved, savedOk] = useState(true);
  const [g, game] = useState<Survival | null>(null);
  const [panel, show] = useState<'roster' | number | null>(null);
  const [custom, arm] = useState<number | null>(null);
  const opening = custom ?? openingFor(id);
  const [planning, stop] = usePlanning();
  const [, tick] = useState(0);
  const latest = useRef(props);
  latest.current = props;
  const stick = useRef<Stick | null>(null);
  const buttons = useRef(new Set<string>());
  const viewport = useRef({ w: 390, h: 740 });
  const assets = useRef(new Map<string, HTMLImageElement>());
  const [loaded, ready] = useState(false);
  const completed = useRef(false);
  const phase = g?.stage;
  const active = !!g && phase === 'playing' && !planning && !paused && panel === null && !restart.asking;
  const quietSince = useRef(0);
  const event = (kind: Signals, value: number) => {
    const s = latest.current.settings,
      now = performance.now();
    if (kind === 'arrival') {
      observe('survivor', value);
      soundEngine.discover('rescue', value);
      soundEngine.playCoin();
      triggerHapticPattern('pact', s.hapticsEnabled, s.powerMode);
      return;
    }
    if (kind === 'secret' || kind === 'link') {
      soundEngine.playCombo();
      if (kind === 'secret') soundEngine.playPairCall(value === 6 ? 2 : id);
      triggerHapticPattern(kind === 'secret' ? 'cascade' : 'pact', s.hapticsEnabled, s.powerMode);
    } else if (kind === 'loot') {
      if (value === 1) soundEngine.playGateBreak(5);
      else soundEngine.playArcadeEffect(value === 2 ? 'brick' : value === 5 ? 'bird' : 'bounce', value + 1);
      triggerHapticPattern(value === 1 ? 'smash' : 'merge', s.hapticsEnabled, s.powerMode);
    } else if (kind === 'elite' || kind === 'super') {
      soundEngine.playGateBreak(4);
      triggerHapticPattern('release', s.hapticsEnabled, s.powerMode);
    } else if (kind === 'level') {
      soundEngine.playCombo();
      triggerHapticPattern('merge', s.hapticsEnabled, s.powerMode);
    } else if (kind === 'pop' && value % 10 === 0) {
      triggerHapticPattern(value % 50 === 0 ? 'cascade' : 'milestone', s.hapticsEnabled, s.powerMode);
      soundEngine.playMatchPop(8);
    } else if (kind === 'hurt') {
      soundEngine.playArcadeEffect('hurt');
      triggerHapticPattern('smash', s.hapticsEnabled, s.powerMode);
    } else if (kind === 'wing') soundEngine.playArcadeEffect('bird', birdArts[value].base);
    else if (now - quietSince.current > 105) {
      if (kind === 'pop') soundEngine.playMatchPop(Math.min(9, value));
      if (kind === 'strike') {
        const fx = [7, 8, 14, 17, 23].includes(value)
          ? 'slice'
          : [9, 16, 22].includes(value)
            ? 'bounce'
            : 'fire';
        soundEngine.playArcadeEffect(fx, value % 8);
      }
      if (kind === 'pick') soundEngine.playStepTick();
      quietSince.current = now;
    }
  };
  function returnToCamp() {
    if (g && !g.finished) {
      savedOk(saveSurvival(g));
      checkpoint(g);
    }
    stop(false);
    game(null);
  }
  function resume() {
    if (!previous || !loaded) return;
    completed.current = false;
    previous.event = event;
    chooseLeader(previous.leader);
    arm(previous.opened);
    level(previous.difficulty);
    length(previous.duration);
    stop(false);
    show(null);
    soundEngine.resumeIfNeeded();
    soundEngine.playCardSnap();
    checkpoint(null);
    game(previous);
  }
  function launch() {
    checkpoint(null);
    stop(false);
    show(null);
    completed.current = false;
    soundEngine.resumeIfNeeded();
    soundEngine.playCardSnap();
    observe('survivor', id);
    const next = new Survival(id, difficulty, duration, undefined, event, g?.opened ?? opening);
    if (next.birdCount) observe('survivor', ...next.team.slice(1, next.birdCount + 1));
    game(next);
  }
  useEffect(() => {
    let alive = true;
    const bank = assets.current;
    Promise.all(
      images.map(
        (key) =>
          new Promise<void>((resolve) => {
            const image = new Image();
            image.onload = () => {
              bank.set(key, image);
              resolve();
            };
            image.onerror = () => resolve();
            image.src = './art/' + key + '.webp';
          }),
      ),
    ).then(() => {
      if (alive) ready(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!g) return;
    const save = () => {
      saveSurvival(g);
    };
    function background() {
      if (document.hidden) save();
    }
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', background);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', background);
      save();
    };
  }, [g]);
  useEffect(() => {
    if (g) savedOk(saveSurvival(g));
  }, [g, phase, active, g?.rerolls, g?.focus]);
  // A super-weapon shockwave can beat the boss from the draft, between frames.
  useEffect(() => {
    if (!g?.finished || completed.current) return;
    completed.current = true;
    const won = g.stage === 'win';
    if (won) soundEngine.playWin();
    else soundEngine.playLose();
    if (won && g.superCount >= 2) feat('ultimate');
    latest.current.onGameReward(won, g.score, payout(g));
  }, [g, phase]);
  useEffect(() => {
    if (!g || !loaded) return;
    const board = canvas.current!;
    const c = board.getContext('2d', { alpha: false })!;
    const reduced = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    let raf = 0,
      now = performance.now(),
      lastPanel = 0,
      checkAt = g.time + 5;
    const draw = () => {
      const { w, h } = viewport.current;
      c.setTransform(board.width / w, 0, 0, board.height / h, 0, 0);
      paint(c, g, assets.current, w, h, stick.current, reduced || settings.powerMode !== 'standard');
    };
    const resize = () => {
      const r = board.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(devicePixelRatio, settings.powerMode === 'standard' ? 2 : 1.25);
      board.width = Math.round(dpr * r.width);
      board.height = Math.round(dpr * r.height);
      const scale = Math.min(r.width, r.height) / 405;
      viewport.current = { w: r.width / scale, h: r.height / scale };
      draw();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(board);
    resize();
    const keys = buttons.current;
    const key = (e: KeyboardEvent) => {
      if (e.type === 'keydown') keys.add(e.code);
      else keys.delete(e.code);
    };
    const render = (t: number) => {
      const diff = t - now;
      if (diff < (settings.powerMode === 'standard' ? 0 : settings.powerMode === 'eco' ? 31 : 46)) {
        raf = requestAnimationFrame(render);
        return;
      }
      now = t;
      let dt = Math.min(0.11, diff / 1000);
      const dir = (a: string, b: string) => Number(keys.has('Arrow' + a) || keys.has('Key' + b));
      const x = stick.current?.dx ?? dir('Right', 'D') - dir('Left', 'A');
      const y = stick.current?.dy ?? dir('Down', 'S') - dir('Up', 'W');
      while (dt > 0) {
        const d = Math.min(1 / 50, dt);
        g.update(d, x, y);
        dt -= d;
      }
      draw();
      if (g.time >= checkAt && !g.finished) {
        savedOk(saveSurvival(g));
        checkAt = g.time + 5;
      }
      if (t - lastPanel >= 80 || g.stage !== 'playing') {
        tick((k) => k + 1);
        lastPanel = t;
      }
      if (g.stage === 'playing') raf = requestAnimationFrame(render);
    };
    if (active) {
      raf = requestAnimationFrame(render);
      window.addEventListener('keyup', key);
      window.addEventListener('keydown', key);
    }
    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(raf);
      stick.current = null;
      keys.clear();
      window.removeEventListener('keyup', key);
      window.removeEventListener('keydown', key);
    };
  }, [active, g, loaded, settings.powerMode]);
  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * viewport.current.w) / r.width,
      y: ((e.clientY - r.top) * viewport.current.h) / r.height,
    };
  };
  const release = (e: PointerEvent<HTMLCanvasElement>) => {
    if (stick.current?.id === e.pointerId) stick.current = null;
  };
  return (
    <div className="sv-shell safe-area" data-running={!!g}>
      <div className="sv-screen">
        {g && (
          <canvas
            ref={canvas}
            aria-label="护林幸存者 · 滑动移动"
            onPointerDown={(e) => {
              if (!active || !e.isPrimary) return;
              const p = point(e);
              stick.current = { sx: p.x, sy: p.y, dx: 0, dy: 0, id: e.pointerId };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const s = stick.current;
              if (s?.id !== e.pointerId) return;
              const p = point(e),
                dx = p.x - s.sx,
                dy = p.y - s.sy;
              const len = Math.max(39, Math.hypot(dx, dy));
              s.dx = dx / len;
              s.dy = dy / len;
              if (len > 63) {
                s.sx = p.x - s.dx * 63;
                s.sy = p.y - s.dy * 63;
              }
            }}
            onLostPointerCapture={release}
            onPointerUp={release}
            onPointerCancel={release}
          />
        )}
        <header className="sv-hud">
          <Back onClick={props.onExitToLobby} />
          {g ? (
            <>
              <b>
                <Heart size={15} fill="#ec7e68" />
                {Math.ceil(g.hp)}
                {g.shield > 0 ? ' +' + g.shield : ''}
              </b>
              <b>
                <Timer size={16} />
                {g.time < duration
                  ? timeLabel(Math.ceil(duration - g.time))
                  : '+' + timeLabel(g.time - duration)}
              </b>
            </>
          ) : (
            <b>最高 {best.toLocaleString()}</b>
          )}
          {g && phase === 'playing' && !planning && restart.button}
          {!g && <Tool icon={BookOpen} label="超武图谱" onClick={() => show(opening)} />}
          <Tool icon={Settings} label="设置" onClick={props.onOpenSettings} />
          {g && (
            <Tool
              icon={planning ? Play : Pause}
              label={planning ? '继续战斗' : '暂停'}
              onClick={() => stop(!planning)}
            />
          )}
        </header>
        {g ? (
          <>
            <div className="sv-meter">
              <div>
                <b>Lv. {g.level}</b>
                <span>
                  <i style={{ width: Math.min(100, (g.xp / g.need) * 100) + '%' }} />
                </span>
                <b className="sv-earned">{g.score.toLocaleString()} 分</b>
                <b>击退 {g.kills}</b>
              </div>
              {g.boss && (
                <div>
                  <b>指挥机</b>
                  <span>
                    <i style={{ width: (100 * g.boss.hp) / g.boss.max + '%' }} />
                  </span>
                  <b>{Math.ceil(g.boss.hp)}</b>
                </div>
              )}
              {!saved ? (
                <strong>空间不足，本局暂未存档</strong>
              ) : g.rescueCombo ? (
                <aside className="sv-combo" key={g.rescueCombo.until} data-trio={g.rescueCombo.area === 6}>
                  <div>
                    {g.rescueCombo.birds.map((bird) => (
                      <BirdIcon key={bird} id={bird} photoBadge={false} />
                    ))}
                  </div>
                  <div>
                    <b>
                      {meetings[g.rescueCombo.area][0]} ·{' '}
                      {g.rescueCombo.area === 6 ? '三鸟合击 +1,888' : '双鸟合击'}
                    </b>
                    <small>
                      {g.rescueCombo.area === 6
                        ? '凝时 4 秒 · 急速 8 秒 · 全武器齐射'
                        : meetings[g.rescueCombo.area][1]}
                    </small>
                  </div>
                </aside>
              ) : (
                g.notice > 0 && <strong>{g.banner}</strong>
              )}
              {g.streak >= 6 && <em>×{g.streak} 连击</em>}
            </div>
            <div className="sv-status">
              <div className="sv-buffs">
                {g.sweep && <b data-rush>横网 {g.sweep.life.toFixed(1)}s</b>}
                {g.pressure >= 0.31 && (
                  <b data-rush>围攻 {g.pressure >= 0.76 ? 'Ⅲ' : g.pressure >= 0.54 ? 'Ⅱ' : 'Ⅰ'}</b>
                )}
                {g.freeze > 0 && <b>凝时 {Math.ceil(g.freeze)}s</b>}
                {g.haste > 0 && <b>急速 {Math.ceil(g.haste)}s</b>}
                {g.boost > 0 && <b>增伤 {Math.ceil(g.boost)}s</b>}
                {g.double > 0 && <b>得分 ×2 · {Math.ceil(g.double)}s</b>}
              </div>
              <Equipment g={g} open={show} />
            </div>
            {phase === 'choice' && panel === null && (
              <Draft
                g={g}
                open={show}
                restart={restart.button}
                choose={(opt) => {
                  g.choose(opt.id);
                  tick((k) => k + 1);
                  soundEngine.playCardSnap();
                  if (opt.id % COUNT === 2 && g.birdCount)
                    observe('survivor', ...g.team.slice(1, g.birdCount + 1));
                }}
                reroll={() => {
                  g.reroll();
                  tick((k) => k + 1);
                  soundEngine.playCardSnap();
                }}
              />
            )}
            {planning && phase === 'playing' && panel === null && (
              <div className="sv-cover" role="dialog" aria-modal aria-label="林间休整">
                <section className="sv-rest">
                  <h2>林间休整</h2>
                  <p>
                    击退 {g.kills} · 解救 {g.rescued.length} · 拾取 {g.lootCount} · 超武 {g.superCount}
                  </p>
                  <Report g={g} />
                  <div className="sv-rest-tags">
                    {combos.map((pair, i) => linked(g.levels, i) && <b key={i}>{pair.name}</b>)}
                    {g.focus >= 0 && <b>追踪 · {routeName(g.focus)}</b>}
                  </div>
                  <button onClick={() => show(g.focus < 0 ? g.opened : g.focus % COUNT)}>
                    <BookOpen />
                    超武图谱 · 救援记录
                  </button>
                  {restart.button}
                  <button onClick={returnToCamp}>返回营地 · 重新选队长</button>
                  <button className="sv-launch" data-dismiss onClick={() => stop(false)}>
                    <Play />
                    继续战斗
                  </button>
                </section>
              </div>
            )}
            {g.finished && (
              <MiniResult
                title={phase === 'win' ? '林地保卫成功' : g.hp ? '指挥机逃离' : '暂时撤离'}
                won={phase === 'win'}
                score={g.score}
                coins={payout(g)}
                best={best}
                illustration={<Report g={g} />}
                summary={
                  timeLabel(g.time) +
                  ' · 击退 ' +
                  g.kills +
                  ' · 解救 ' +
                  g.rescued.length +
                  ' · 超武 ' +
                  g.superCount
                }
                onExit={props.onExitToLobby}
                action="返回营地"
                onReplay={() => {
                  stop(false);
                  game(null);
                }}
              />
            )}
          </>
        ) : (
          <div className="sv-start">
            <div className="sv-hero">
              <h1>护林幸存者</h1>
              <p>单手滑动　自动攻击　守住林地</p>
            </div>
            <section>
              <header>
                <b>选择队长</b>
                <button onClick={() => set((id + 1 + Math.floor(Math.random() * 71)) % 72)}>
                  <Shuffle />
                  随机
                </button>
              </header>
              <button className="sv-captain" onClick={() => show('roster')}>
                <BirdIcon id={id} />
                <span>
                  <b>
                    {birdArts[id].name} · {birdArts[id].skill}
                  </b>
                  <small>{trait(id)}</small>
                  <em>切换队长 · 72 种</em>
                </span>
                <ChevronRight />
              </button>
              <button className="sv-starter" onClick={() => show(opening)}>
                <WeaponIcon w={opening} />
                <span>
                  <b>
                    {custom === null ? '推荐' : '自选'}起手 · {arsenal[opening].name}
                  </b>
                  <small>{arsenal[opening].action}</small>
                </span>
                <b>换武器</b>
                <ChevronRight />
              </button>
              <nav>
                {[180, 360].map((n) => (
                  <button key={n} aria-pressed={n === duration} onClick={() => length(n)}>
                    {n === 180 ? '3 分钟 · 奔袭' : '6 分钟 · 坚守'}
                  </button>
                ))}
              </nav>
              <nav>
                {['轻松', '进阶', '狂潮'].map((n, i) => (
                  <button key={n} aria-pressed={i === difficulty} onClick={() => level(i)}>
                    {n}
                  </button>
                ))}
              </nav>
              {previous && (
                <button className="sv-resume" disabled={!loaded} onClick={resume}>
                  <BirdIcon id={previous.leader} photoBadge={false} />
                  <span>
                    <b>继续守林 · {previous.art.name}</b>
                    <small>
                      Lv.{previous.level}　{timeLabel(previous.time)} / {timeLabel(previous.duration)}　击退{' '}
                      {previous.kills}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              )}
              <button className="sv-launch" disabled={!loaded} onClick={previous ? restart.open : launch}>
                <Play fill="currentColor" />
                {loaded ? (previous ? '开新局' : '飞入林海') : '准备中…'}
              </button>
            </section>
          </div>
        )}
        {restart.sheet(
          launch,
          g
            ? '本局进度将清空，保留当前队长、时长和难度，不计胜负。'
            : '上次的守林进度将被本次开局替换，取消可继续原来的战斗。',
          g ? '重开本局？' : '开始新一局？',
        )}
        {typeof panel === 'number' && (
          <Workshop
            g={g}
            initial={panel}
            close={() => show(null)}
            onTrack={(recipe) => {
              g?.track(recipe);
              soundEngine.playSelectTick();
              tick((k) => k + 1);
            }}
            onStart={(w) => {
              arm(w);
              show(null);
              soundEngine.playCardSnap();
            }}
          />
        )}
        {panel === 'roster' && (
          <Roster value={id} detail={strategy} onClose={() => show(null)} onPick={set} />
        )}
      </div>
    </div>
  );
}
