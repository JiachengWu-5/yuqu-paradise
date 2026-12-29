import { feat } from '../../platform/milestones';
import { openingSeed, dayString, recordDaily } from '../../platform/daily';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Feather,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Wind,
  Trophy,
  Pause,
  Play,
  Check,
  X,
} from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { guide } from '../../ui/gameGuide';
import { Back, GameTools } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { plumage, nestRenderer } from './nest';
import { observe } from '../birds/journal';
import { fitHiDpiCanvas } from '../canvasFit';
import { consumeFixedSteps } from '../timestep';
import { isPlainObject, loadRecord, saveJson } from '../../platform/save';
import { clearPlumpRun, loadPlumpRun, savePlumpRun, datedNest, hasNest } from './checkpoint';
import {
  FIXED_DT,
  PLUMP_H,
  PLUMP_MODES,
  PLUMP_TIERS,
  PLUMP_W,
  cheatBoost,
  clampDropX,
  createPlumpState,
  dropPlumpBird,
  releaseBirdAt,
  shakeNest,
  stepPlump,
  swapPreview,
  type PlumpMode,
  type PlumpMergeEvent,
  type PlumpState,
} from './physics';
import './plump.css';

const SAVE_BEST_KEY = 'qingyi.plump.best.v1';
function loadBestMap(): Partial<Record<PlumpMode, number>> {
  return loadRecord(SAVE_BEST_KEY, {}, (v): v is Partial<Record<PlumpMode, number>> => {
    if (!isPlainObject(v)) return false;
    return Object.values(v).every((n) => typeof n === 'number' && Number.isFinite(n));
  });
}
function saveBestMap(m: Partial<Record<PlumpMode, number>>) {
  saveJson(SAVE_BEST_KEY, m);
}

function Fluff({ level, shiny = false }: { level: number; shiny?: boolean }) {
  const i = level - 1;
  return (
    <span
      className="plump-fluff"
      data-shiny={shiny}
      aria-hidden
      style={{
        backgroundImage: 'url(' + plumage + ')',
        backgroundPosition: ((i % 4) * 100) / 3 + '% ' + Math.floor(i / 4) * 50 + '%',
      }}
    >
      {shiny && <Sparkles size={16} />}
    </span>
  );
}

const TIER_SHORT: Record<number, string> = {
  1: '蜂鸟',
  2: '绣眼',
  3: '长尾',
  4: '大山雀',
  5: '红耳鹎',
  6: '翠鸟',
  7: '八哥',
  8: '角鸮',
  9: '夜鹭',
  10: '丹顶鹤',
  11: '企鹅王',
};

const MODE_BG: Record<PlumpMode, string> = {
  classic: './art/garden.webp',
  daily: './art/garden.webp',
  lotus: './art/lotus.webp',
  frenzy: './art/field-maple.webp',
};

export function PlumpTable({
  daily,
  settings,
  paused,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
  cheatSignalRef,
}: MiniGameProps & { best: number; paused?: boolean }) {
  const fresh = (m: PlumpMode) => {
    if (m !== 'daily') return createPlumpState(m);
    const day = daily?.day ?? dayString();
    return { ...createPlumpState(m, openingSeed('plump', day)), dailyDate: day };
  };
  const [restored] = useState(() => {
    const saved = loadPlumpRun(!!daily);
    return daily && saved?.dailyDate !== daily.day ? null : saved;
  });
  const [mode, setMode] = useState<PlumpMode>(restored?.mode ?? (daily ? 'daily' : 'classic'));
  const [bests, setBests] = useState(loadBestMap);
  const [resumeOffer, setResumeOffer] = useState(() => restored);
  const [initial] = useState(() => restored ?? fresh(mode));
  const stateRef = useRef<PlumpState>(initial);
  const [hud, setHud] = useState(() => {
    const s = stateRef.current;
    return {
      score: s.score,
      energy: Math.floor(s.energy),
      bestLevel: s.bestLevel,
      combo: s.combo,
      merges: s.merges,
      shiny: s.shinyCount,
      currentLevel: s.currentLevel,
      currentShiny: s.currentShiny,
      nextLevel: s.nextLevel,
      nextShiny: s.nextShiny,
      releaseMode: s.releaseMode,
      gameOver: s.gameOver,
      grandReleases: s.grandReleases,
      fever: s.feverTimer ?? 0,
    };
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [reward, credit] = useState<PlumpMergeEvent | null>(null);
  useEffect(() => {
    if (!reward || paused || resumeOffer) return;
    const timer = window.setTimeout(() => credit(null), 1850);
    return () => clearTimeout(timer);
  }, [reward, paused, resumeOffer]);
  const [sheet, show] = useState<'mode' | 'restart' | 'pause' | 'help' | null>(null);
  const [confirm, request] = useState<PlumpMode | null>(null);
  const painter = useRef<ReturnType<typeof nestRenderer> | null>(null);
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const draggingRef = useRef(false);
  const paidRef = useRef(false);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused || sheet || resumeOffer);

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      score: s.score,
      energy: Math.floor(s.energy),
      bestLevel: s.bestLevel,
      combo: s.combo,
      merges: s.merges,
      shiny: s.shinyCount,
      currentLevel: s.currentLevel,
      currentShiny: s.currentShiny,
      nextLevel: s.nextLevel,
      nextShiny: s.nextShiny,
      releaseMode: s.releaseMode,
      gameOver: s.gameOver,
      grandReleases: s.grandReleases,
      fever: s.feverTimer ?? 0,
    });
  }, []);

  useEffect(() => {
    const flush = () => {
      if (!stateRef.current.gameOver && hasNest(stateRef.current)) savePlumpRun(stateRef.current);
    };
    const onVis = () => {
      if (document.hidden) flush();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      flush();
    };
  }, []);

  const restart = useCallback(
    (nextMode: PlumpMode = mode) => {
      paidRef.current = false;
      draggingRef.current = false;
      setMode(nextMode);
      show(null);
      request(null);
      credit(null);
      setResumeOffer(null);
      if (mode === 'daily' && !stateRef.current.dailyDate) clearPlumpRun(false);
      clearPlumpRun(nextMode === 'daily');
      stateRef.current = fresh(nextMode);
      syncHud();
      soundEngine.playCardSnap(3);
    },
    [mode, syncHud, daily?.day],
  );

  const changeMode = (m: PlumpMode) => {
    const old = stateRef.current;
    if (m === old.mode) {
      show(null);
      return;
    }
    const acrossDaily = (m === 'daily') !== (old.mode === 'daily');
    if (acrossDaily) {
      if (!old.gameOver && hasNest(old)) savePlumpRun(old);
      const saved = loadPlumpRun(m === 'daily');
      if (saved && (m === 'daily' ? saved.dailyDate === dayString() : saved.mode === m)) {
        paidRef.current = false;
        draggingRef.current = false;
        stateRef.current = saved;
        setMode(m);
        setResumeOffer(saved);
        show(null);
        syncHud();
        return;
      }
    }
    const normalSave = m !== 'daily' && old.mode === 'daily' ? loadPlumpRun() : null;
    if ((!acrossDaily && hasNest(old)) || normalSave) {
      request(m);
      show('restart');
    } else restart(m);
  };

  useEffect(() => {
    if (!cheatSignalRef) return;
    cheatSignalRef.current = () => {
      const n = cheatBoost(stateRef.current);
      syncHud();
      soundEngine.playCoin();
      triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
      if (n > 0) soundEngine.playMatchPop(4);
    };
    return () => {
      cheatSignalRef.current = null;
    };
  }, [cheatSignalRef, settings.hapticsEnabled, settings.powerMode, syncHud]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudTick = 0;
    let saveTick = 0;

    const draw = painter.current ?? (painter.current = nestRenderer());
    let clock = 0;
    let rendered = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (!pausedRef.current && !s.gameOver) {
        clock += rawDt;
        acc += rawDt;
        let landed = 0;
        const merged: PlumpMergeEvent[] = [];
        acc = consumeFixedSteps(acc, FIXED_DT, 3, () => {
          const evs = stepPlump(s, FIXED_DT, (level) => {
            landed = level;
          });
          merged.push(...evs);
          for (const ev of evs) {
            ev.level === 11 && feat('penguin');
            observe('plump', ev.birdId);
          }
        });
        if (merged.length) {
          const ev = merged.reduce((a, b) => (a.grandRelease ? a : b));
          const points = merged.reduce((n, e) => n + e.score, 0);
          const mult = merged.every((e) => e.multiplier === ev.multiplier) ? ev.multiplier : 0;
          credit({ ...ev, score: points, multiplier: mult, bonus: merged.reduce((n, e) => n + e.bonus, 0) });
          const pattern = ev.grandRelease
            ? 'hu_win'
            : ev.combo >= 3 || ev.level >= 9
              ? 'fever'
              : ev.combo >= 2 || ev.bonus || ev.shiny
                ? 'cascade'
                : 'merge';
          triggerHapticPattern(pattern, settings.hapticsEnabled, settings.powerMode);
          soundEngine.playMatchPop(Math.min(9, ev.level + ev.combo - 1));
          if (ev.grandRelease) soundEngine.playWin();
          else if (ev.bonus) soundEngine.playArcadeEffect('bird', ev.birdId);
          if (ev.combo >= 2 || ev.bonus) {
            s.shakeTimer = Math.max(s.shakeTimer, 0.125);
            s.shakeAmp = Math.max(s.shakeTimer > 0.14 ? s.shakeAmp : 0, Math.min(5, 1 + ev.combo));
          }
          syncHud();
        } else if (landed) {
          triggerHapticPattern('nest', settings.hapticsEnabled, settings.powerMode);
          soundEngine.playArcadeEffect('drop', landed);
        }
        if (s.gameOver && !paidRef.current) {
          paidRef.current = true;
          const coins = Math.max(10, Math.round(s.score / 25)) * settings.cheats.multiplierBoost;
          const prev = loadBestMap();
          if (s.score > (prev[s.mode] ?? 0)) {
            const nextMap = { ...prev, [s.mode]: s.score };
            saveBestMap(nextMap);
            setBests(nextMap);
          }
          onGameReward(s.bestLevel >= 9 || s.grandReleases > 0, s.score, coins);
          if (s.mode === 'daily')
            recordDaily('plump', s.dailyDate, s.bestLevel >= 9 || s.grandReleases > 0, s.score);
          clearPlumpRun(datedNest(s));
          syncHud();
        } else if (hasNest(s)) {
          saveTick += rawDt;
          if (saveTick > 0.45) {
            saveTick = 0;
            savePlumpRun(s);
          }
        }
      }

      hudTick += rawDt;
      if (hudTick > 0.2) {
        hudTick = 0;
        if (
          Math.floor(s.energy) !== hudRef.current.energy ||
          s.combo !== hudRef.current.combo ||
          (!s.feverTimer && hudRef.current.fever > 0) ||
          Math.abs((s.feverTimer ?? 0) - hudRef.current.fever) > 0.08
        )
          syncHud();
      }

      if (settings.powerMode !== 'standard' && now - rendered < 30) return;
      rendered = now;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const fitted = fitHiDpiCanvas(canvas, PLUMP_W, PLUMP_H, settings.powerMode !== 'standard');
      if (!fitted) return;
      const ctx = fitted.ctx;

      ctx.save();
      if (!pausedRef.current && s.shakeTimer > 0 && settings.powerMode === 'standard') {
        const dx = (Math.random() - 0.5) * 2 * s.shakeAmp;
        const dy = (Math.random() - 0.5) * 2 * s.shakeAmp;
        ctx.translate(dx, dy);
      }

      draw(ctx, s, settings.powerMode === 'standard' ? clock : 0, draggingRef.current);
      ctx.restore();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [onGameReward, settings.cheats.multiplierBoost, settings.hapticsEnabled, settings.powerMode, syncHud]);

  const toLogical = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * PLUMP_W,
      y: ((e.clientY - rect.top) / rect.height) * PLUMP_H,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.gameOver || pausedRef.current || !e.isPrimary) return;
    const pt = toLogical(e);
    if (s.releaseMode) {
      if (releaseBirdAt(s, pt.x, pt.y)) {
        soundEngine.playArcadeEffect('bird', 12);
        triggerHapticPattern('merge', settings.hapticsEnabled, settings.powerMode);
        savePlumpRun(s);
        syncHud();
      }
      return;
    }
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    s.dropX = clampDropX(pt.x, s.currentLevel);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary || !draggingRef.current || pausedRef.current) return;
    const pt = toLogical(e);
    stateRef.current.dropX = clampDropX(pt.x, stateRef.current.currentLevel);
  };

  const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary || !draggingRef.current || pausedRef.current) return;
    draggingRef.current = false;
    const pt = toLogical(e);
    const b = dropPlumpBird(stateRef.current, pt.x);
    if (b) {
      soundEngine.playSelectTick();
      observe('plump', PLUMP_TIERS[b.level - 1].birdId);
      setResumeOffer(null);
      syncHud();
    }
  };

  const curTier = PLUMP_TIERS[hud.currentLevel - 1];
  const nextTier = PLUMP_TIERS[hud.nextLevel - 1];
  const modeBest = Math.max(bests[mode] ?? 0, hud.score);

  return (
    <div
      className="plump-shell safe-area"
      style={
        { '--plump-bg': `url("${new URL(MODE_BG[mode], document.baseURI).href}")` } as React.CSSProperties
      }
    >
      <main className="plump-stage">
        <aside className="plump-side">
          <header className="game-bar">
            <Back onClick={onExitToLobby} />
            <strong className="plump-brand">合成大肥鸟</strong>
          </header>
          <section className="plump-score">
            <button className="plump-mode-btn" disabled={!!daily} onClick={() => show('mode')}>
              {mode === 'daily'
                ? stateRef.current.dailyDate
                  ? '每日 · ' + stateRef.current.dailyDate.slice(5)
                  : '每日 · 往期'
                : PLUMP_MODES[mode].name}
              {!daily && <ChevronDown />}
            </button>
            <div className="plump-balance" data-wide={hud.score >= 100000} data-huge={hud.score >= 1000000}>
              <strong key={hud.score}>{hud.score.toLocaleString()}</strong>
              {reward && <i key={'plus' + hud.score}>+{reward.score.toLocaleString()}</i>}
            </div>
            <span>
              <Trophy />
              最高 {modeBest.toLocaleString()}　合成 {hud.merges}
            </span>
          </section>
          <section className="plump-card plump-supply">
            <div className="plump-energy-head">
              <span>羽能道具</span>
              <b>{hud.energy} / 300</b>
            </div>
            <div className="plump-meter">
              <i style={{ width: `${Math.min(100, (hud.energy / 300) * 100)}%` }} />
            </div>
            <div className="plump-tools">
              <button
                type="button"
                disabled={hud.energy < 30 || hud.gameOver}
                onClick={() => {
                  if (swapPreview(stateRef.current)) {
                    triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
                    soundEngine.playSelectTick();
                    syncHud();
                  }
                }}
              >
                <RefreshCw size={15} />
                <div>
                  <strong>换鸟</strong>
                  <small>交换落鸟顺序</small>
                </div>
                <b>30</b>
              </button>
              <button
                type="button"
                disabled={hud.energy < 60 || hud.gameOver}
                onClick={() => {
                  if (shakeNest(stateRef.current)) {
                    soundEngine.playCardSnap(4);
                    triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
                    syncHud();
                  }
                }}
              >
                <Wind size={15} />
                <div>
                  <strong>轻摇</strong>
                  <small>摇一摇促合成</small>
                </div>
                <b>60</b>
              </button>
              <button
                type="button"
                aria-pressed={hud.releaseMode}
                disabled={hud.energy < 100 || hud.gameOver}
                onClick={() => {
                  stateRef.current.releaseMode = !stateRef.current.releaseMode;
                  soundEngine.playSelectTick();
                  syncHud();
                }}
              >
                <Feather size={15} />
                <div>
                  <strong>放归</strong>
                  <small>移走 1 至 4 阶</small>
                </div>
                <b>100</b>
              </button>
            </div>
          </section>
          <div className="plump-actions">
            <button
              onClick={() => {
                request(mode);
                show('restart');
              }}
            >
              <RotateCcw />
              重开
            </button>
            <button onClick={() => show('pause')}>
              <Pause />
              暂停
            </button>
          </div>
        </aside>
        <section className="plump-nest-wrap" aria-label="大肥鸟合成窝">
          <div className="plump-nest" data-fever={hud.fever > 0 ? '1' : undefined}>
            <canvas
              ref={canvasRef}
              width={PLUMP_W}
              height={PLUMP_H}
              data-resume={resumeOffer ? '1' : undefined}
              aria-label="拖动瞄准，松手落鸟"
              onPointerDown={handleDown}
              onPointerMove={handleMove}
              onPointerUp={handleUp}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
            />
            {reward && (
              <div className="plump-burst" key={hud.score} role="status" data-hot={reward.combo >= 3}>
                <strong>
                  {reward.grandRelease
                    ? '满窝放飞'
                    : reward.combo > 1
                      ? reward.combo + ' 连合'
                      : reward.shiny
                        ? '闪光合成'
                        : '合成 ' + TIER_SHORT[reward.level]}
                  {reward.multiplier > 1 ? ' ×' + reward.multiplier : ''}
                </strong>
                {reward.bonus > 0 && <small>含新高阶奖励 +{reward.bonus}</small>}
              </div>
            )}
          </div>
        </section>

        <aside className="plump-side plump-guide">
          <header className="game-bar">
            <b>
              {hud.fever > 0
                ? '狂热 ×1.5 · ' + hud.fever.toFixed(1) + ' 秒'
                : hud.combo > 1
                  ? hud.combo + ' 连合！'
                  : hud.releaseMode
                    ? '点选小鸟放归'
                    : '拖动瞄准 · 松手落鸟'}
            </b>
            <GameTools
              settings={settings}
              onOpenSettings={onOpenSettings}
              onOpenTrainer={onOpenTrainer}
              onOpenRules={() => show('help')}
            />
          </header>
          <section className="plump-card plump-preview-card">
            <div className="plump-slot">
              <small>当前</small>
              <Fluff level={curTier.level} shiny={hud.currentShiny} />
              <b>
                {curTier.level} 阶 · {TIER_SHORT[curTier.level]}
              </b>
            </div>
            <ArrowRight className="plump-arrow" />
            <div className="plump-slot">
              <small>下一只</small>
              <Fluff level={nextTier.level} shiny={hud.nextShiny} />
              <b>
                {nextTier.level} 阶 · {TIER_SHORT[nextTier.level]}
              </b>
            </div>
          </section>
          <section className="plump-card plump-chain">
            <div className="plump-energy-head">
              <span>进化图谱</span>
              <b>最高 {hud.bestLevel} 阶</b>
            </div>
            <div className="plump-tiers">
              {PLUMP_TIERS.map((t) => (
                <div
                  key={t.level}
                  data-current={t.level === curTier.level}
                  data-reached={t.level <= hud.bestLevel}
                  title={t.name}
                >
                  <Fluff level={t.level} />
                  <small>
                    {t.level} {TIER_SHORT[t.level]}
                  </small>
                </div>
              ))}
              <div className="plump-finale">
                <Feather />
                <small>放飞</small>
              </div>
            </div>
          </section>
        </aside>
      </main>
      {(sheet || resumeOffer) && !hud.gameOver && (
        <div className="modal-backdrop" role="dialog" aria-label="鸟窝管理" aria-modal>
          <section className="modal-card plump-sheet">
            <div className="modal-header">
              <h2 className="modal-title">
                {sheet === 'help'
                  ? '落鸟玩法'
                  : sheet === 'mode'
                    ? '切换鸟窝'
                    : sheet === 'restart'
                      ? '重新开局？'
                      : resumeOffer
                        ? '上次的鸟窝'
                        : '已暂停'}
              </h2>
              <button
                data-dismiss
                className="btn-chip"
                aria-label="关闭"
                onClick={() => {
                  show(null);
                  setResumeOffer(null);
                  request(null);
                }}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              {sheet === 'help' ? (
                guide.plump.rules.map((t) => <p key={t}>{t}</p>)
              ) : sheet === 'mode' ? (
                <div className="plump-modes">
                  {(Object.keys(PLUMP_MODES) as PlumpMode[]).map((m) => (
                    <button key={m} aria-pressed={mode === m} onClick={() => changeMode(m)}>
                      <strong>
                        {PLUMP_MODES[m].name}
                        {mode === m && <Check size={16} />}
                      </strong>
                      <small>{PLUMP_MODES[m].desc}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <div className="plump-keep">
                    <Fluff level={hud.bestLevel} />
                    <div>
                      <strong>
                        {PLUMP_MODES[mode].name} · {hud.score} 分
                      </strong>
                      <p>
                        {sheet === 'restart'
                          ? mode === 'daily' && confirm !== 'daily'
                            ? '将覆盖原来的普通鸟窝，每日挑战单独保存。'
                            : '本局进度将被替换，历史最高分保留。'
                          : '最高 ' + hud.bestLevel + ' 阶 · 已合成 ' + hud.merges + ' 次'}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
            {sheet !== 'mode' && sheet !== 'help' && (
              <div className="modal-footer">
                <button
                  className="btn"
                  onClick={() => {
                    if (sheet === 'restart') {
                      show(null);
                      return;
                    }
                    request(mode);
                    show('restart');
                  }}
                >
                  {sheet === 'restart' ? '取消' : '重新开始'}
                </button>
                <button
                  className="btn btn-gold"
                  onClick={() => {
                    if (sheet === 'restart') {
                      restart(confirm ?? mode);
                      return;
                    }
                    setResumeOffer(null);
                    show(null);
                  }}
                >
                  <Play size={17} />
                  {sheet === 'restart' ? '确认重开' : '继续合成'}
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {hud.gameOver && (
        <MiniResult
          won={hud.bestLevel >= 9 || hud.grandReleases > 0}
          title={hud.grandReleases > 0 ? '满窝放飞 · 企鹅王现身' : '鸟窝已满'}
          score={hud.score}
          best={modeBest}
          coins={Math.max(10, Math.round(hud.score / 25)) * settings.cheats.multiplierBoost}
          summary={`最高 Lv.${hud.bestLevel} ${PLUMP_TIERS[hud.bestLevel - 1].name} · 合成 ${hud.merges} 次${hud.shiny ? ` · 闪光 ${hud.shiny}` : ''}`}
          onExit={onExitToLobby}
          onReplay={() => restart(mode)}
        />
      )}
    </div>
  );
}
export default PlumpTable;
