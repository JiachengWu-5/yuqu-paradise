import { useCallback, useEffect, useRef, useState } from 'react';
import {
  canDropRun,
  canPickRun,
  cheatCompleteSpiderRun,
  createSpiderState,
  dealSpiderStock,
  findSpiderHint,
  moveSpiderRun,
  SPIDER_RANK_LABELS,
  SPIDER_SUIT_SYMBOLS,
  undoSpiderMove,
  type SpiderHint,
  type SpiderState,
  type SpiderSuitsMode,
} from '../engine/spiderEngine';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { soundEngine } from '../../../platform/soundEngine';
import { isAnyCheatActive, type AppSettings } from '../../../platform/types';
import { VfxOverlay, type VfxEvent } from '../../../ui/VfxOverlay';

export interface SpiderTableProps {
  settings: AppSettings;
  balance: number;
  onExitToLobby: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onGameReward: (won: boolean, score: number, deltaCoins: number) => void;
  cheatSignalRef?: React.MutableRefObject<(() => void) | null>;
}

export function SpiderTable({
  settings,
  balance,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
  cheatSignalRef,
}: SpiderTableProps) {
  const [state, setState] = useState<SpiderState>(() => createSpiderState(1, 1));
  const [selected, setSelected] = useState<{ col: number; startIndex: number } | null>(null);
  const [hint, setHint] = useState<SpiderHint | null>(null);
  const [vfx, setVfx] = useState<VfxEvent | null>(null);
  const vfxId = useRef(0);
  const vfxTimer = useRef<number | null>(null);
  const rewardedMatchId = useRef(-1);

  const emitVfx = useCallback((kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string) => {
    if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    vfxId.current++;
    setVfx({ id: vfxId.current, kind, title, subtitle, accent });
    vfxTimer.current = window.setTimeout(() => setVfx(null), 1100);
  }, []);

  useEffect(() => {
    return () => {
      if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    };
  }, []);

  useEffect(() => {
    if (state.phase === 'won' && rewardedMatchId.current !== state.matchId) {
      rewardedMatchId.current = state.matchId;
      const mult = state.suitsMode === 4 ? 3 : state.suitsMode === 2 ? 2 : 1;
      const coins = (200 + Math.round(state.score * 0.4)) * mult * settings.cheats.multiplierBoost;
      soundEngine.playHuFanfare();
      triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
      emitVfx('mj_hu', '通关大捷!', `+${coins} 积分`, '#fde047');
      onGameReward(true, state.score, coins);
    }
  }, [state, settings.cheats.multiplierBoost, settings.hapticsEnabled, settings.powerMode, emitVfx, onGameReward]);

  const applyCheatComplete = useCallback(() => {
    setState((prev) => {
      const next = cheatCompleteSpiderRun(prev);
      if (next.lastCompletedSuit !== null) {
        soundEngine.playCombo();
        triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
        emitVfx('burst', '收齐一组!', `${SPIDER_SUIT_SYMBOLS[next.lastCompletedSuit]} K→A`, '#fbbf24');
      }
      return next;
    });
    setSelected(null);
    setHint(null);
  }, [settings.hapticsEnabled, settings.powerMode, emitVfx]);

  useEffect(() => {
    if (cheatSignalRef) {
      cheatSignalRef.current = applyCheatComplete;
      return () => {
        cheatSignalRef.current = null;
      };
    }
  }, [cheatSignalRef, applyCheatComplete]);

  const newGame = (mode: SpiderSuitsMode = state.suitsMode) => {
    soundEngine.playCardSnap(4);
    setState((prev) => createSpiderState(mode, prev.matchId + 1));
    setSelected(null);
    setHint(null);
  };

  const handleMove = (fromCol: number, startIndex: number, toCol: number) => {
    const next = moveSpiderRun(state, fromCol, startIndex, toCol);
    if (next === state) return false;
    if (next.lastCompletedSuit !== null && next.phase !== 'won') {
      soundEngine.playCombo();
      triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
      emitVfx('burst', '收齐一组!', `${SPIDER_SUIT_SYMBOLS[next.lastCompletedSuit]} K→A`, '#34d399');
    } else {
      soundEngine.playCardSnap(1);
      triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    }
    setState(next);
    setSelected(null);
    setHint(null);
    return true;
  };

  const handleCardClick = (colIdx: number, cardIdx: number) => {
    if (state.phase !== 'playing') return;
    const col = state.tableau[colIdx];
    const card = col[cardIdx];

    if (selected) {
      if (selected.col === colIdx && selected.startIndex === cardIdx) {
        // Smart quick-move on second tap: prioritize same-suit target
        const moving = col.slice(selected.startIndex);
        let bestCol = -1;
        let bestScore = -1;
        for (let tc = 0; tc < 10; tc++) {
          if (tc === colIdx) continue;
          const dst = state.tableau[tc];
          if (!canDropRun(dst, moving)) continue;
          const score =
            dst.length > 0 && dst[dst.length - 1].suit === moving[0].suit
              ? 100
              : dst.length > 0
                ? 50
                : 10;
          if (score > bestScore) {
            bestScore = score;
            bestCol = tc;
          }
        }
        if (bestCol >= 0) {
          handleMove(selected.col, selected.startIndex, bestCol);
          return;
        }
        setSelected(null);
        return;
      }

      if (selected.col !== colIdx) {
        const moved = handleMove(selected.col, selected.startIndex, colIdx);
        if (moved) return;
      }
    }

    if (card.faceUp && canPickRun(col, cardIdx)) {
      soundEngine.playSelectTick();
      setSelected({ col: colIdx, startIndex: cardIdx });
    } else {
      setSelected(null);
    }
  };

  const handleEmptyColClick = (colIdx: number) => {
    if (!selected || state.phase !== 'playing') return;
    handleMove(selected.col, selected.startIndex, colIdx);
  };

  const handleDeal = () => {
    if (state.stock.length === 0 || state.phase !== 'playing') return;
    soundEngine.playCardSnap(5);
    triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
    setState((prev) => dealSpiderStock(prev));
    setSelected(null);
    setHint(null);
  };

  const handleUndo = () => {
    soundEngine.playPass();
    setState((prev) => undoSpiderMove(prev));
    setSelected(null);
    setHint(null);
  };

  const handleHint = () => {
    const h = findSpiderHint(state);
    setHint(h);
    if (h) {
      soundEngine.playSelectTick();
      setSelected({ col: h.fromCol, startIndex: h.startIndex });
    } else {
      soundEngine.playPass();
    }
  };

  const cheatActive = isAnyCheatActive(settings.cheats);
  const xray = settings.cheats.xrayVision;

  return (
    <div className="arc-layout safe-area spider-bg">
      <VfxOverlay event={vfx} />
      <header className="hud-bar">
        <div className="hud-left">
          <button type="button" className="btn-chip" onClick={onExitToLobby}>← 大厅</button>
          <span className="hud-pill">蜘蛛纸牌 · <strong>{state.completedRuns.length}/8组</strong></span>
          <span className="hud-pill">得分 <strong>{state.score}</strong> · 步 <strong>{state.moves}</strong></span>
          <span className="hud-pill">积分 <strong>{balance}</strong></span>
        </div>
        <div className="hud-right">
          {([1, 2, 4] as SpiderSuitsMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={`btn-chip ${state.suitsMode === m ? 'active' : ''}`}
              onClick={() => newGame(m)}
            >
              {m}花色
            </button>
          ))}
          <button type="button" className="btn-chip" onClick={handleHint}>提示</button>
          <button type="button" className="btn-chip" onClick={handleUndo} disabled={state.history.length === 0}>撤销</button>
          <button type="button" className="btn-chip" onClick={handleDeal} disabled={state.stock.length === 0}>
            发牌({state.stock.length})
          </button>
          <button type="button" className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`} onClick={onOpenTrainer}>⚡</button>
          <button type="button" className="btn-chip" onClick={onOpenSettings}>设置</button>
        </div>
      </header>

      <main className="spider-board">
        {state.tableau.map((col, colIdx) => {
          const isHintDst = hint?.toCol === colIdx;
          const hiddenStep = col.length > 12 ? 7 : 10;
          const faceStep = col.length > 14 ? 14 : col.length > 10 ? 17 : 21;
          let y = 0;

          return (
            <div
              key={colIdx}
              className={`spider-col ${isHintDst ? 'hint-col' : ''}`}
              onClick={() => {
                if (col.length === 0) handleEmptyColClick(colIdx);
              }}
            >
              {col.length === 0 && <div className="spider-empty-slot">空</div>}
              {col.map((card, cardIdx) => {
                const topPx = y;
                y += card.faceUp ? faceStep : hiddenStep;
                const isRed = card.suit === 1 || card.suit === 3;
                const isSelected =
                  selected?.col === colIdx && cardIdx >= selected.startIndex;
                const isHintSrc =
                  hint?.fromCol === colIdx && cardIdx >= hint.startIndex;
                const movable = card.faceUp && canPickRun(col, cardIdx);

                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`spider-card ${card.faceUp ? 'up' : 'down'} ${isRed ? 'red' : 'black'} ${isSelected ? 'selected' : ''} ${isHintSrc ? 'hint-src' : ''} ${!movable && card.faceUp ? 'dim' : ''}`}
                    style={{ top: `${topPx}px`, zIndex: cardIdx + 1 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCardClick(colIdx, cardIdx);
                    }}
                  >
                    {card.faceUp ? (
                      <div className="sp-face">
                        <span className="sp-rank">{SPIDER_RANK_LABELS[card.rank]}</span>
                        <span className="sp-suit">{SPIDER_SUIT_SYMBOLS[card.suit]}</span>
                      </div>
                    ) : xray ? (
                      <div className="sp-xray">
                        {SPIDER_RANK_LABELS[card.rank]}
                        {SPIDER_SUIT_SYMBOLS[card.suit]}
                      </div>
                    ) : (
                      <div className="sp-back" />
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </main>

      <footer className="arc-footer">
        <span>已完成：{state.completedRuns.length > 0 ? state.completedRuns.map((s) => `${SPIDER_SUIT_SYMBOLS[s]}K-A`).join(' ') : '点击同花色降序牌可连拖，双击智能归位'}</span>
        <span>{state.lastBanner ?? ''}</span>
      </footer>

      {state.phase === 'won' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ width: 'min(340px, 90vw)', textAlign: 'center' }}>
            <div className="modal-header"><h2 className="modal-title">🎉 蜘蛛纸牌通关</h2></div>
            <div className="modal-body">
              <p style={{ fontSize: 16, color: 'var(--gold-bright)', fontWeight: 800 }}>
                得分 {state.score} · 步数 {state.moves}
              </p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                已完成全部 8 组同花色 K→A！
              </p>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-ghost" onClick={onExitToLobby}>返回大厅</button>
              <button type="button" className="btn btn-gold" onClick={() => newGame()}>再来一局</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
