import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cheatSpawnRainbowPair,
  createMatch3Board,
  findValidMoves,
  resolveMatch3Swap,
  shuffleMatch3Board,
  type M3Cell,
  type M3Pos,
} from '../engine/match3Engine';
import { GemIcon } from './GemIcon';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { soundEngine } from '../../../platform/soundEngine';
import { isAnyCheatActive, type AppSettings } from '../../../platform/types';
import { VfxOverlay, vfxShakeClass, type VfxEvent } from '../../../ui/VfxOverlay';

export interface Match3TableProps {
  settings: AppSettings;
  balance: number;
  onExitToLobby: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onGameReward: (won: boolean, score: number, deltaCoins: number) => void;
  cheatSignalRef?: React.MutableRefObject<(() => void) | null>;
}

export function Match3Table({
  settings,
  balance,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
  cheatSignalRef,
}: Match3TableProps) {
  const [level, setLevel] = useState(1);
  const [board, setBoard] = useState<M3Cell[][]>(() => createMatch3Board());
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(22);
  const [selected, setSelected] = useState<M3Pos | null>(null);
  const [hintMove, setHintMove] = useState<{ a: M3Pos; b: M3Pos } | null>(null);
  const [phase, setPhase] = useState<'playing' | 'cleared' | 'failed'>('playing');
  const [comboText, setComboText] = useState<string>('');
  const [vfx, setVfx] = useState<VfxEvent | null>(null);
  const dragStartRef = useRef<M3Pos | null>(null);
  const vfxId = useRef(0);
  const vfxTimer = useRef<number | null>(null);

  const targetScore = 1500 + (level - 1) * 750;
  const infMoves = settings.cheats.match3InfiniteMoves;

  const emitVfx = useCallback((kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string) => {
    if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    vfxId.current++;
    setVfx({ id: vfxId.current, kind, title, subtitle, accent });
    vfxTimer.current = window.setTimeout(() => setVfx(null), 950);
  }, []);

  useEffect(() => {
    return () => {
      if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    };
  }, []);

  useEffect(() => {
    if (cheatSignalRef) {
      cheatSignalRef.current = () => {
        setBoard((prev) => cheatSpawnRainbowPair(prev));
        soundEngine.playCombo();
        emitVfx('burst', '双彩球就绪!', '交换两颗彩虹球清屏', '#f472b6');
      };
      return () => {
        cheatSignalRef.current = null;
      };
    }
  }, [cheatSignalRef, emitVfx]);

  const startLevel = (nextLv: number) => {
    soundEngine.playCardSnap(3);
    setLevel(nextLv);
    setBoard(createMatch3Board());
    setScore(0);
    setMovesLeft(22 + Math.min(8, Math.floor((nextLv - 1) / 2)));
    setSelected(null);
    setHintMove(null);
    setComboText('');
    setPhase('playing');
  };

  const trySwap = (a: M3Pos, b: M3Pos) => {
    if (phase !== 'playing') return;
    const res = resolveMatch3Swap(board, a, b);
    if (!res.valid) {
      soundEngine.playPass();
      setSelected(null);
      return;
    }

    setBoard(res.board);
    setSelected(null);
    setHintMove(null);
    const nextScore = score + res.totalPoints;
    setScore(nextScore);
    const nextMoves = infMoves ? movesLeft : Math.max(0, movesLeft - 1);
    setMovesLeft(nextMoves);

    soundEngine.playMatchPop(res.maxCombo);
    if (res.specialsTriggered > 0 || res.maxCombo >= 3) {
      triggerHapticPattern('match_burst', settings.hapticsEnabled, settings.powerMode);
      emitVfx(
        res.specialsTriggered >= 2 ? 'bomb' : 'burst',
        res.maxCombo >= 3 ? `${res.maxCombo}连消!` : '特效爆破!',
        `+${res.totalPoints} 分`,
        '#fde047',
      );
    } else {
      triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    }
    setComboText(`+${res.totalPoints} (${res.maxCombo}连)`);

    if (nextScore >= targetScore) {
      const coins = (120 + level * 40 + nextMoves * 15) * settings.cheats.multiplierBoost;
      setPhase('cleared');
      soundEngine.playHuFanfare();
      triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
      emitVfx('jackpot', `第 ${level} 关通关!`, `+${coins} 积分`, '#34d399');
      onGameReward(true, nextScore, coins);
    } else if (nextMoves <= 0 && !infMoves) {
      setPhase('failed');
      soundEngine.playLose();
      onGameReward(false, nextScore, 0);
    }
  };

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'playing') return;
    const pos = { r, c };
    if (!selected) {
      soundEngine.playSelectTick();
      setSelected(pos);
      return;
    }
    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }
    const dist = Math.abs(selected.r - r) + Math.abs(selected.c - c);
    if (dist === 1) {
      trySwap(selected, pos);
    } else {
      soundEngine.playSelectTick();
      setSelected(pos);
    }
  };

  const handleHint = () => {
    const moves = findValidMoves(board);
    if (moves.length > 0) {
      setHintMove(moves[0]);
      soundEngine.playSelectTick();
    }
  };

  const handleShuffle = () => {
    setBoard((prev) => shuffleMatch3Board(prev));
    setHintMove(null);
    setSelected(null);
    soundEngine.playCardSnap(3);
  };

  const pct = Math.min(100, Math.round((score / targetScore) * 100));
  const cheatActive = isAnyCheatActive(settings.cheats);

  return (
    <div className="arc-layout safe-area match3-bg">
      <div className={`m3-shell ${vfxShakeClass(vfx)}`}>
        <VfxOverlay event={vfx} />

        {/* Left Info Panel */}
        <aside className="m3-side">
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <button type="button" className="btn-chip" onClick={onExitToLobby}>← 大厅</button>
            <button type="button" className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`} onClick={onOpenTrainer}>⚡修改器</button>
            <button type="button" className="btn-chip" onClick={onOpenSettings}>设置</button>
          </div>

          <div className="panel-card" style={{ padding: '10px 12px', gap: 6 }}>
            <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--gold-bright)' }}>
              宝石对对碰 · 第 {level} 关
            </div>
            <div className="hud-pill" style={{ justifyContent: 'space-between' }}>
              <span>分数</span><strong>{score} / {targetScore}</strong>
            </div>
            <div className="m3-progress-track">
              <div className="m3-progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="hud-pill" style={{ justifyContent: 'space-between' }}>
              <span>剩余步数</span>
              <strong style={{ color: !infMoves && movesLeft <= 5 ? '#fca5a5' : '#fde047' }}>
                {infMoves ? '∞' : movesLeft}
              </strong>
            </div>
            <div className="hud-pill" style={{ justifyContent: 'space-between' }}>
              <span>共享积分</span><strong>{balance}</strong>
            </div>
            {comboText && (
              <div style={{ fontSize: 12, color: '#6ee7b7', fontWeight: 700, textAlign: 'center' }}>
                {comboText}
              </div>
            )}
          </div>

          <div className="panel-card" style={{ padding: '8px 10px', gap: 5, fontSize: 11, color: 'var(--text-muted)' }}>
            <div>• 4连生成横/纵激光宝石</div>
            <div>• L/T型生成 3×3 炸弹</div>
            <div>• 5连生成彩虹清屏球</div>
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              <button type="button" className="btn btn-amber" style={{ flex: 1, padding: '6px' }} onClick={handleHint}>提示</button>
              <button type="button" className="btn btn-ghost" style={{ flex: 1, padding: '6px' }} onClick={handleShuffle}>重排</button>
            </div>
            <button type="button" className="btn btn-ghost" style={{ padding: '5px' }} onClick={() => startLevel(level)}>重玩本关</button>
          </div>
        </aside>

        {/* Center 8x8 Grid */}
        <main className="m3-board-wrap">
          <div className="m3-grid">
            {board.map((row, r) =>
              row.map((cell, c) => {
                const isSel = selected?.r === r && selected?.c === c;
                const isHint =
                  (hintMove?.a.r === r && hintMove?.a.c === c) ||
                  (hintMove?.b.r === r && hintMove?.b.c === c);
                return (
                  <button
                    key={cell.id}
                    type="button"
                    className={`m3-cell ${isSel ? 'selected' : ''} ${isHint ? 'hint' : ''} ${cell.special !== 'none' ? 'special' : ''}`}
                    onClick={() => handleCellClick(r, c)}
                    onPointerDown={() => {
                      dragStartRef.current = { r, c };
                    }}
                    onPointerEnter={(e) => {
                      if (e.buttons === 1 && dragStartRef.current) {
                        const s = dragStartRef.current;
                        if (Math.abs(s.r - r) + Math.abs(s.c - c) === 1) {
                          dragStartRef.current = null;
                          trySwap(s, { r, c });
                        }
                      }
                    }}
                  >
                    <GemIcon kind={cell.kind} special={cell.special} />
                  </button>
                );
              }),
            )}
          </div>
        </main>
      </div>

      {phase !== 'playing' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ width: 'min(340px, 90vw)', textAlign: 'center' }}>
            <div className="modal-header">
              <h2 className="modal-title">{phase === 'cleared' ? `🎉 第 ${level} 关过关!` : '步数用尽'}</h2>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 16, color: 'var(--gold-bright)', fontWeight: 800 }}>
                最终得分：{score} / {targetScore}
              </p>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-ghost" onClick={onExitToLobby}>返回大厅</button>
              {phase === 'cleared' ? (
                <button type="button" className="btn btn-gold" onClick={() => startLevel(level + 1)}>下一关</button>
              ) : (
                <button type="button" className="btn btn-gold" onClick={() => startLevel(level)}>再挑战</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
