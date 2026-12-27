import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cheatClearLlkPairs,
  countRemainingTiles,
  createLlkGrid,
  findAnyLlkPair,
  findLinkPath,
  LLK_CONFIGS,
  removeLlkPair,
  shuffleLlkGrid,
  type LlkDifficulty,
  type LlkGravity,
  type LlkGrid,
  type LlkPair,
  type LlkPos,
} from '../engine/llkEngine';
import { LlkTileFace } from './LlkTileIcon';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { powerManager } from '../../../platform/powerManager';
import { soundEngine } from '../../../platform/soundEngine';
import { isAnyCheatActive, type AppSettings } from '../../../platform/types';
import { VfxOverlay, type VfxEvent } from '../../../ui/VfxOverlay';

export interface LianliankanTableProps {
  settings: AppSettings;
  balance: number;
  onExitToLobby: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onGameReward: (won: boolean, score: number, deltaCoins: number) => void;
  cheatSignalRef?: React.MutableRefObject<(() => void) | null>;
}

export function LianliankanTable({
  settings,
  balance,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
  cheatSignalRef,
}: LianliankanTableProps) {
  const [diff, setDiff] = useState<LlkDifficulty>('medium');
  const [gravity, setGravity] = useState<LlkGravity>('static');
  const [timedMode, setTimedMode] = useState(true);
  const [grid, setGrid] = useState<LlkGrid>(() => createLlkGrid('medium'));
  const [selected, setSelected] = useState<LlkPos | null>(null);
  const [activePath, setActivePath] = useState<LlkPos[] | null>(null);
  const [hintPair, setHintPair] = useState<LlkPair | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(LLK_CONFIGS.medium.seconds);
  const [phase, setPhase] = useState<'playing' | 'won' | 'timeout'>('playing');
  const [isBg, setIsBg] = useState(() => powerManager.isBackgrounded());
  const [vfx, setVfx] = useState<VfxEvent | null>(null);
  const lastMatchAt = useRef(0);
  const pathTimer = useRef<number | null>(null);
  const vfxTimer = useRef<number | null>(null);
  const vfxId = useRef(0);

  const emitVfx = useCallback((kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string) => {
    if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    vfxId.current++;
    setVfx({ id: vfxId.current, kind, title, subtitle, accent });
    vfxTimer.current = window.setTimeout(() => setVfx(null), 950);
  }, []);

  useEffect(() => {
    return powerManager.subscribe(setIsBg);
  }, []);

  useEffect(() => {
    return () => {
      if (pathTimer.current !== null) window.clearTimeout(pathTimer.current);
      if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    };
  }, []);

  // Countdown timer (only when timed & foreground)
  useEffect(() => {
    if (!timedMode || isBg || phase !== 'playing') return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPhase('timeout');
          soundEngine.playLose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [timedMode, isBg, phase]);

  // X-Ray auto-highlight a valid pair
  useEffect(() => {
    if (settings.cheats.xrayVision && phase === 'playing') {
      setHintPair(findAnyLlkPair(grid));
    } else if (!settings.cheats.xrayVision) {
      setHintPair(null);
    }
  }, [settings.cheats.xrayVision, grid, phase]);

  const finishIfCleared = useCallback(
    (nextGrid: LlkGrid, nextScore: number) => {
      if (countRemainingTiles(nextGrid) === 0) {
        setPhase('won');
        const diffMult = diff === 'hard' ? 2.5 : diff === 'medium' ? 1.5 : 1;
        const coins = Math.round((150 + timeLeft * 2 + nextScore * 0.15) * diffMult) * settings.cheats.multiplierBoost;
        soundEngine.playHuFanfare();
        triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
        emitVfx('mj_hu', '全部消除!', `+${coins} 积分`, '#34d399');
        onGameReward(true, nextScore, coins);
      }
    },
    [diff, timeLeft, settings.cheats.multiplierBoost, settings.hapticsEnabled, settings.powerMode, emitVfx, onGameReward],
  );

  useEffect(() => {
    if (cheatSignalRef) {
      cheatSignalRef.current = () => {
        setGrid((prev) => {
          const res = cheatClearLlkPairs(prev, 3, gravity);
          if (res.cleared > 0) {
            soundEngine.playLinkZap();
            triggerHapticPattern('link_zap', settings.hapticsEnabled, settings.powerMode);
            setScore((s) => {
              const ns = s + res.cleared * 80;
              finishIfCleared(res.grid, ns);
              return ns;
            });
          }
          return res.grid;
        });
      };
      return () => {
        cheatSignalRef.current = null;
      };
    }
  }, [cheatSignalRef, gravity, settings.hapticsEnabled, settings.powerMode, finishIfCleared]);

  const startNew = (nextDiff: LlkDifficulty = diff, nextGrav: LlkGravity = gravity) => {
    soundEngine.playCardSnap(3);
    setDiff(nextDiff);
    setGravity(nextGrav);
    setGrid(createLlkGrid(nextDiff));
    setSelected(null);
    setActivePath(null);
    setHintPair(null);
    setScore(0);
    setCombo(0);
    setTimeLeft(LLK_CONFIGS[nextDiff].seconds);
    setPhase('playing');
  };

  const handleTileClick = (r: number, c: number) => {
    if (phase !== 'playing' || grid[r][c] === 0) return;
    if (!selected) {
      soundEngine.playSelectTick();
      setSelected({ r, c });
      return;
    }
    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }
    const path = findLinkPath(grid, selected, { r, c });
    if (!path) {
      soundEngine.playSelectTick();
      setSelected({ r, c });
      return;
    }

    // Valid match!
    const now = Date.now();
    const nextCombo = now - lastMatchAt.current < 3200 ? combo + 1 : 1;
    lastMatchAt.current = now;
    setCombo(nextCombo);
    const pts = 50 + (nextCombo - 1) * 20;
    const nextScore = score + pts;
    setScore(nextScore);

    soundEngine.playLinkZap();
    triggerHapticPattern('link_zap', settings.hapticsEnabled, settings.powerMode);

    setActivePath(path);
    if (pathTimer.current !== null) window.clearTimeout(pathTimer.current);
    pathTimer.current = window.setTimeout(() => setActivePath(null), 260);

    let nextGrid = removeLlkPair(grid, selected, { r, c }, gravity);
    if (countRemainingTiles(nextGrid) > 0 && !findAnyLlkPair(nextGrid)) {
      nextGrid = shuffleLlkGrid(nextGrid);
    }
    setGrid(nextGrid);
    setSelected(null);
    setHintPair(null);
    if (timedMode) setTimeLeft((t) => Math.min(LLK_CONFIGS[diff].seconds, t + 2));
    finishIfCleared(nextGrid, nextScore);
  };

  const rows = grid.length;
  const cols = grid[0].length;
  const rem = countRemainingTiles(grid);
  const cheatActive = isAnyCheatActive(settings.cheats);

  // Convert padded polyline waypoints to SVG percentage coordinates
  const toSvgPt = (p: LlkPos) => {
    const x = ((p.c + 1.5) / (cols + 2)) * 1000;
    const y = ((p.r + 1.5) / (rows + 2)) * 600;
    return `${x},${y}`;
  };

  return (
    <div className="arc-layout safe-area llk-bg">
      <VfxOverlay event={vfx} />
      <header className="hud-bar">
        <div className="hud-left">
          <button type="button" className="btn-chip" onClick={onExitToLobby}>← 大厅</button>
          <span className="hud-pill">余牌 <strong>{rem}</strong></span>
          <span className="hud-pill">得分 <strong>{score}</strong>{combo >= 2 ? ` · ${combo}连!` : ''}</span>
          <span className="hud-pill">
            {timedMode ? <>倒计时 <strong style={{ color: timeLeft <= 20 ? '#fca5a5' : '#fde047' }}>{timeLeft}s</strong></> : '休闲不限时'}
          </span>
          <span className="hud-pill">积分 <strong>{balance}</strong></span>
        </div>
        <div className="hud-right">
          {(['easy', 'medium', 'hard'] as LlkDifficulty[]).map((d) => (
            <button key={d} type="button" className={`btn-chip ${diff === d ? 'active' : ''}`} onClick={() => startNew(d, gravity)}>
              {d === 'easy' ? '6×10' : d === 'medium' ? '8×12' : '8×14'}
            </button>
          ))}
          <button type="button" className={`btn-chip ${timedMode ? 'active' : ''}`} onClick={() => setTimedMode((t) => !t)}>
            {timedMode ? '计时' : '放松'}
          </button>
          <button type="button" className="btn-chip" onClick={() => setHintPair(findAnyLlkPair(grid))}>提示</button>
          <button type="button" className="btn-chip" onClick={() => setGrid((g) => shuffleLlkGrid(g))}>重排</button>
          <button type="button" className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`} onClick={onOpenTrainer}>⚡</button>
          <button type="button" className="btn-chip" onClick={onOpenSettings}>设置</button>
        </div>
      </header>

      <main className="llk-stage">
        <div className="llk-board-frame" style={{ gridTemplateColumns: `repeat(${cols + 2}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows + 2}, minmax(0, 1fr))` }}>
          {/* Active SVG lightning connection overlay */}
          {activePath && (
            <svg className="llk-link-svg" viewBox="0 0 1000 600" preserveAspectRatio="none">
              <polyline
                points={activePath.map(toSvgPt).join(' ')}
                fill="none"
                stroke="#fde047"
                strokeWidth="12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={activePath.map(toSvgPt).join(' ')}
                fill="none"
                stroke="#ffffff"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}

          {grid.map((row, r) =>
            row.map((val, c) => {
              const isSel = selected?.r === r && selected?.c === c;
              const isHint =
                (hintPair?.a.r === r && hintPair?.a.c === c) ||
                (hintPair?.b.r === r && hintPair?.b.c === c);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  style={{ gridRow: r + 2, gridColumn: c + 2 }}
                  className={`llk-cell ${val === 0 ? 'empty' : ''} ${isSel ? 'selected' : ''} ${isHint ? 'hint' : ''}`}
                  onClick={() => handleTileClick(r, c)}
                  disabled={val === 0}
                >
                  {val > 0 && <LlkTileFace kind={val} />}
                </button>
              );
            }),
          )}
        </div>
      </main>

      <footer className="arc-footer">
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span>重力：</span>
          {(['static', 'down', 'left'] as LlkGravity[]).map((g) => (
            <button key={g} type="button" className={`btn-chip ${gravity === g ? 'active' : ''}`} style={{ padding: '1px 7px', fontSize: 10 }} onClick={() => startNew(diff, g)}>
              {g === 'static' ? '静止' : g === 'down' ? '下落' : '左靠'}
            </button>
          ))}
        </div>
        <span>≤2个拐角即可相连消除 · 连击加分+延时</span>
      </footer>

      {phase !== 'playing' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ width: 'min(340px, 90vw)', textAlign: 'center' }}>
            <div className="modal-header">
              <h2 className="modal-title">{phase === 'won' ? '🎉 恭喜通关连连看!' : '时间到了'}</h2>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 16, color: 'var(--gold-bright)', fontWeight: 800 }}>
                得分：{score} · 剩余 {rem} 张
              </p>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-ghost" onClick={onExitToLobby}>返回大厅</button>
              <button type="button" className="btn btn-gold" onClick={() => startNew(diff, gravity)}>再来一局</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
