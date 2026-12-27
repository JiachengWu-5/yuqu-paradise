import { useCallback, useEffect, useRef, useState } from 'react';
import {
  chooseLudoAiPlane,
  createLudoState,
  LUDO_COLORS,
  moveLudoPlane,
  rollLudoDice,
  type LudoColor,
  type LudoState,
} from '../engine/ludoEngine';
import { LudoBoard } from './LudoBoard';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { powerManager } from '../../../platform/powerManager';
import { soundEngine } from '../../../platform/soundEngine';
import { isAnyCheatActive, type AppSettings } from '../../../platform/types';
import { VfxOverlay, vfxShakeClass, type VfxEvent } from '../../../ui/VfxOverlay';

export interface LudoTableProps {
  settings: AppSettings;
  balance: number;
  onExitToLobby: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onGameReward: (won: boolean, score: number, deltaCoins: number) => void;
}

export function LudoTable({
  settings,
  balance,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
}: LudoTableProps) {
  const [state, setState] = useState<LudoState>(() => createLudoState(true, 1));
  const [isBg, setIsBg] = useState(() => powerManager.isBackgrounded());
  const [vfx, setVfx] = useState<VfxEvent | null>(null);
  const vfxId = useRef(0);
  const vfxTimer = useRef<number | null>(null);
  const rewardedMatch = useRef(-1);

  const emitVfx = useCallback((kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string) => {
    if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    vfxId.current++;
    setVfx({ id: vfxId.current, kind, title, subtitle, accent });
    vfxTimer.current = window.setTimeout(() => setVfx(null), 1000);
  }, []);

  useEffect(() => powerManager.subscribe(setIsBg), []);
  useEffect(() => {
    return () => {
      if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    };
  }, []);

  // Win settlement
  useEffect(() => {
    if (state.phase === 'finished' && state.winner !== null && rewardedMatch.current !== state.matchId) {
      rewardedMatch.current = state.matchId;
      const won = state.winner === 0;
      const delta = (won ? 350 : -100) * settings.cheats.multiplierBoost;
      if (won) {
        soundEngine.playHuFanfare();
        triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
        emitVfx('mj_hu', '冠军凯旋!', `+${delta} 积分`, '#fde047');
      } else {
        soundEngine.playLose();
      }
      onGameReward(won, won ? 1000 : 200, delta);
    }
  }, [state, settings.cheats.multiplierBoost, settings.hapticsEnabled, settings.powerMode, emitVfx, onGameReward]);

  // AI turn driver
  useEffect(() => {
    if (isBg || state.phase === 'finished' || state.currentSeat === 0) return;
    const timer = window.setTimeout(() => {
      if (state.phase === 'roll') {
        soundEngine.playDiceRoll();
        setState((prev) => rollLudoDice(prev));
      } else if (state.phase === 'choose_plane') {
        const pick = chooseLudoAiPlane(state);
        if (pick !== null) {
          const res = moveLudoPlane(state, pick);
          if (res.outcome.capturedCount > 0) {
            soundEngine.playBomb();
            triggerHapticPattern('capture', settings.hapticsEnabled, settings.powerMode);
            emitVfx('capture', '击落战机!', res.outcome.events.join(' '), '#ef4444');
          } else if (res.outcome.superFlight) {
            soundEngine.playAirplane();
            emitVfx('airplane', '超级飞越!', '+12格直达', '#fbbf24');
          } else {
            soundEngine.playStepTick();
          }
          setState(res.state);
        }
      }
    }, settings.powerMode === 'standard' ? 460 : 260);
    return () => window.clearTimeout(timer);
  }, [state, isBg, settings.powerMode, settings.hapticsEnabled, emitVfx]);

  const handleRoll = () => {
    if (state.phase !== 'roll' || state.currentSeat !== 0) return;
    soundEngine.playDiceRoll();
    triggerHapticPattern('dice_roll', settings.hapticsEnabled, settings.powerMode);
    setState((prev) => rollLudoDice(prev, settings.cheats.diceControl));
  };

  const handlePlaneClick = (planeId: number) => {
    if (state.phase !== 'choose_plane' || state.currentSeat !== 0) return;
    const res = moveLudoPlane(state, planeId);
    if (res.outcome.capturedCount > 0) {
      soundEngine.playBomb();
      triggerHapticPattern('capture', settings.hapticsEnabled, settings.powerMode);
      emitVfx('capture', '击落敌机!', `返航 ×${res.outcome.capturedCount}`, '#ef4444');
    } else if (res.outcome.superFlight) {
      soundEngine.playAirplane();
      triggerHapticPattern('airplane', settings.hapticsEnabled, settings.powerMode);
      emitVfx('airplane', '超级飞越!', '直跃12格', '#fbbf24');
    } else if (res.outcome.finishedNow) {
      soundEngine.playCoin();
      triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
      emitVfx('burst', '战机抵达!', '再接再厉', '#34d399');
    } else {
      soundEngine.playStepTick();
      triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    }
    setState(res.state);
  };

  const restart = (quick = state.quickTakeoff) => {
    soundEngine.playCardSnap(2);
    setState((prev) => createLudoState(quick, prev.matchId + 1));
  };

  const cheatActive = isAnyCheatActive(settings.cheats);
  const diceFaces = ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  return (
    <div className={`arc-layout safe-area ludo-bg ${vfxShakeClass(vfx)}`}>
      <VfxOverlay event={vfx} />
      <div className="ludo-layout">
        <aside className="ludo-side">
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <button type="button" className="btn-chip" onClick={onExitToLobby}>← 大厅</button>
            <button type="button" className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`} onClick={onOpenTrainer}>⚡</button>
            <button type="button" className="btn-chip" onClick={onOpenSettings}>设置</button>
          </div>
          <div className="panel-card" style={{ padding: '8px 10px', gap: 4 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: 'var(--gold-bright)' }}>经典飞行棋</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>共享积分：{balance}</div>
            <button
              type="button"
              className={`btn-chip ${state.quickTakeoff ? 'active' : ''}`}
              onClick={() => restart(!state.quickTakeoff)}
            >
              起飞：{state.quickTakeoff ? '5/6点快开' : '仅6点经典'}
            </button>
          </div>
          <div className="ludo-players-list">
            {([0, 1, 2, 3] as LudoColor[]).map((c) => {
              const done = state.planes[c].filter((p) => p.progress >= 56).length;
              return (
                <div key={c} className={`ludo-p-card ${state.currentSeat === c ? 'active' : ''}`} style={{ borderColor: LUDO_COLORS[c].hex }}>
                  <span style={{ color: LUDO_COLORS[c].hex, fontWeight: 800 }}>● {LUDO_COLORS[c].name}</span>
                  <strong>{done}/4 抵达</strong>
                </div>
              );
            })}
          </div>
        </aside>

        <main className="ludo-board-wrap">
          <LudoBoard state={state} onClickPlane={handlePlaneClick} />
        </main>

        <aside className="ludo-side">
          <div className="panel-card" style={{ padding: '10px', alignItems: 'center', gap: 8 }}>
            <div className="ludo-dice-big">{diceFaces[state.lastDice ?? 0]}</div>
            <div style={{ fontSize: 12, fontWeight: 700, textAlign: 'center', color: 'var(--gold-bright)' }}>
              {state.lastEvent}
            </div>
            {state.currentSeat === 0 && state.phase === 'roll' && (
              <button type="button" className="btn btn-gold btn-play-ready" style={{ width: '100%' }} onClick={handleRoll}>
                {settings.cheats.diceControl > 0 ? `🎲 遥控掷 ${settings.cheats.diceControl}` : '🎲 掷骰子'}
              </button>
            )}
            {state.currentSeat === 0 && state.phase === 'choose_plane' && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}>
                {state.movablePlaneIds.map((id) => (
                  <button key={id} type="button" className="btn btn-green" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => handlePlaneClick(id)}>
                    选机 #{id + 1}
                  </button>
                ))}
              </div>
            )}
            {state.currentSeat !== 0 && state.phase !== 'finished' && (
              <span className="center-status-pill">{LUDO_COLORS[state.currentSeat].name} 行动中…</span>
            )}
          </div>

          <div className="xq-log-box">
            <div style={{ fontSize: 10, color: 'var(--gold-bright)', fontWeight: 700, marginBottom: 3 }}>战况播报</div>
            {state.log.map((l, i) => (
              <div key={i} className="xq-log-line">{l}</div>
            ))}
          </div>
          <button type="button" className="btn btn-ghost" style={{ padding: '5px' }} onClick={() => restart()}>重新开局</button>
        </aside>
      </div>

      {state.phase === 'finished' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ width: 'min(340px, 90vw)', textAlign: 'center' }}>
            <div className="modal-header"><h2 className="modal-title">🏆 {LUDO_COLORS[state.winner ?? 0].name} 获胜!</h2></div>
            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-ghost" onClick={onExitToLobby}>返回大厅</button>
              <button type="button" className="btn btn-gold" onClick={() => restart()}>再来一局</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
