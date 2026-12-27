import { useCallback, useEffect, useRef, useState } from 'react';
import { MONOPOLY_ITEMS, MONOPOLY_TILES, type MonopolyItemType } from '../engine/boardData';
import {
  advanceTurn,
  airportFlyTo,
  buyCurrentProperty,
  buyShopItem,
  computeNetWorth,
  createMonopolyState,
  grantAllMonopolyItems,
  rollMonopolyTurn,
  upgradeCurrentProperty,
  useMonopolyItem,
  type MonopolyState,
} from '../engine/monopolyEngine';
import { MonopolyBoard } from './MonopolyBoard';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { powerManager } from '../../../platform/powerManager';
import { soundEngine } from '../../../platform/soundEngine';
import { isAnyCheatActive, type AppSettings } from '../../../platform/types';
import { VfxOverlay, vfxShakeClass, type VfxEvent } from '../../../ui/VfxOverlay';

export interface MonopolyTableProps {
  settings: AppSettings;
  balance: number;
  onExitToLobby: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onGameReward: (won: boolean, score: number, deltaCoins: number) => void;
  cheatSignalRef?: React.MutableRefObject<(() => void) | null>;
}

const ITEM_KEYS: MonopolyItemType[] = [
  'remote_dice',
  'roadblock',
  'rent_free',
  'demolish',
  'equalize',
  'double_dice',
];

export function MonopolyTable({
  settings,
  balance,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
  cheatSignalRef,
}: MonopolyTableProps) {
  const [state, setState] = useState<MonopolyState>(() => createMonopolyState(40, 1));
  const [remotePickerOpen, setRemotePickerOpen] = useState(false);
  const [isBg, setIsBg] = useState(() => powerManager.isBackgrounded());
  const [vfx, setVfx] = useState<VfxEvent | null>(null);
  const vfxId = useRef(0);
  const vfxTimer = useRef<number | null>(null);
  const rewardedMatch = useRef(-1);
  const lastVfxRef = useRef<MonopolyState['lastVfx']>(null);

  const emitVfx = useCallback((kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string) => {
    if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    vfxId.current++;
    setVfx({ id: vfxId.current, kind, title, subtitle, accent });
    vfxTimer.current = window.setTimeout(() => setVfx(null), 1050);
  }, []);

  useEffect(() => powerManager.subscribe(setIsBg), []);
  useEffect(() => {
    return () => {
      if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    };
  }, []);

  useEffect(() => {
    if (state.lastVfx && state.lastVfx !== lastVfxRef.current) {
      lastVfxRef.current = state.lastVfx;
      if (state.lastVfx.kind === 'jackpot') {
        soundEngine.playHuFanfare();
        triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
      } else if (state.lastVfx.kind === 'bomb') {
        soundEngine.playBomb();
        triggerHapticPattern('bomb', settings.hapticsEnabled, settings.powerMode);
      } else if (state.lastVfx.kind === 'capture') {
        triggerHapticPattern('capture', settings.hapticsEnabled, settings.powerMode);
      }
      emitVfx(state.lastVfx.kind, state.lastVfx.title, state.lastVfx.sub, '#fbbf24');
    }
  }, [state.lastVfx, settings.hapticsEnabled, settings.powerMode, emitVfx]);

  useEffect(() => {
    if (cheatSignalRef) {
      cheatSignalRef.current = () => {
        setState((prev) => grantAllMonopolyItems(prev));
        soundEngine.playCoin();
        emitVfx('jackpot', '道具满仓!', '+¥10,000', '#34d399');
      };
      return () => {
        cheatSignalRef.current = null;
      };
    }
  }, [cheatSignalRef, emitVfx]);

  // Finish reward
  useEffect(() => {
    if (state.turnPhase === 'finished' && state.winnerId !== null && rewardedMatch.current !== state.matchId) {
      rewardedMatch.current = state.matchId;
      const won = state.winnerId === 0;
      const nw = computeNetWorth(state, 0);
      const delta = (won ? 800 + Math.round(nw * 0.02) : -150) * settings.cheats.multiplierBoost;
      if (won) {
        soundEngine.playHuFanfare();
        triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
        emitVfx('mj_hu', '富豪夺冠!', `+${delta} 积分`, '#fde047');
      } else {
        soundEngine.playLose();
      }
      onGameReward(won, nw, delta);
    }
  }, [state, settings.cheats.multiplierBoost, settings.hapticsEnabled, settings.powerMode, emitVfx, onGameReward]);

  // AI turn automation
  useEffect(() => {
    if (isBg || state.turnPhase === 'finished' || state.currentPlayer === 0) return;
    const timer = window.setTimeout(() => {
      soundEngine.playDiceRoll();
      setState((prev) =>
        rollMonopolyTurn(prev, { godMode: settings.cheats.monopolyGodMode }),
      );
    }, settings.powerMode === 'standard' ? 560 : 300);
    return () => window.clearTimeout(timer);
  }, [state.currentPlayer, state.turnPhase, isBg, settings.powerMode, settings.cheats.monopolyGodMode]);

  const human = state.players[0];
  const humanTile = MONOPOLY_TILES[human.position];
  const humanProp = state.properties[human.position];
  const isHumanTurn = state.currentPlayer === 0 && state.turnPhase !== 'finished';
  const cheatActive = isAnyCheatActive(settings.cheats);

  const handleRoll = () => {
    soundEngine.playDiceRoll();
    triggerHapticPattern('dice_roll', settings.hapticsEnabled, settings.powerMode);
    setState((prev) =>
      rollMonopolyTurn(prev, {
        forcedDice: settings.cheats.diceControl,
        godMode: settings.cheats.monopolyGodMode,
      }),
    );
  };

  const handleTileClick = (tileIdx: number) => {
    if (state.turnPhase === 'await_airport') {
      soundEngine.playAirplane();
      setState((prev) => airportFlyTo(prev, tileIdx, settings.cheats.monopolyGodMode));
    } else if (state.turnPhase === 'await_roadblock_target') {
      soundEngine.playSelectTick();
      setState((prev) => useMonopolyItem(prev, 'roadblock', tileIdx));
    } else if (state.turnPhase === 'await_demolish_target') {
      soundEngine.playBomb();
      setState((prev) => useMonopolyItem(prev, 'demolish', tileIdx));
    }
  };

  const handleItemBtn = (item: MonopolyItemType) => {
    if (human.items[item] <= 0 || state.turnPhase !== 'pre_roll' || !isHumanTurn) return;
    if (item === 'remote_dice') {
      setRemotePickerOpen((v) => !v);
      return;
    }
    soundEngine.playCombo();
    triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    setState((prev) => useMonopolyItem(prev, item));
  };

  const restart = () => {
    soundEngine.playCardSnap(3);
    lastVfxRef.current = null;
    setState((prev) => createMonopolyState(40, prev.matchId + 1));
    setRemotePickerOpen(false);
  };

  return (
    <div className={`arc-layout safe-area mp-bg ${vfxShakeClass(vfx)}`}>
      <VfxOverlay event={vfx} />
      <div className="mp-layout">
        {/* Left: Crisp 9x9 Perimeter Board */}
        <main className="mp-board-col">
          <MonopolyBoard state={state} onClickTile={handleTileClick} />
        </main>

        {/* Right: Players + Actions + Items + Event Log */}
        <aside className="mp-side-col">
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn-chip" onClick={onExitToLobby}>← 大厅</button>
            <button type="button" className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`} onClick={onOpenTrainer}>⚡修改器</button>
            <button type="button" className="btn-chip" onClick={onOpenSettings}>设置</button>
            <span className="hud-pill" style={{ marginLeft: 'auto', fontSize: 10 }}>大厅积分 <strong>{balance}</strong></span>
          </div>

          {/* 4-Player Net Worth Grid */}
          <div className="mp-players-grid">
            {state.players.map((p) => {
              const nw = computeNetWorth(state, p.id);
              const ownedCount = Object.values(state.properties).filter((pr) => pr.owner === p.id).length;
              return (
                <div
                  key={p.id}
                  className={`mp-p-card ${state.currentPlayer === p.id ? 'active' : ''} ${p.bankrupt ? 'bankrupt' : ''}`}
                  style={{ borderLeftColor: p.color }}
                >
                  <div className="mp-p-head">
                    <span>{p.avatar} {p.name}</span>
                    {p.rentFreeShield && <span title="免租护盾">🛡️</span>}
                    {p.jailTurns > 0 && <span title="休养中">♨️</span>}
                  </div>
                  <div className="mp-p-cash">¥{p.cash.toLocaleString()}</div>
                  <div className="mp-p-meta">总产 ¥{nw.toLocaleString()} · {ownedCount}地</div>
                </div>
              );
            })}
          </div>

          {/* Context Action Box */}
          <div className="mp-action-card">
            {state.turnPhase === 'pre_roll' && isHumanTurn && (
              <>
                <button type="button" className="btn btn-gold btn-play-ready" style={{ width: '100%' }} onClick={handleRoll}>
                  {human.pendingRemoteDice > 0
                    ? `🎯 遥控出发 (${human.pendingRemoteDice}点)`
                    : settings.cheats.diceControl > 0
                      ? `🎲 遥控掷 ${settings.cheats.diceControl}`
                      : human.doubleDiceReady
                        ? '⚡ 双倍骰子出发!'
                        : '🎲 掷骰子前进'}
                </button>
                <div className="mp-item-belt">
                  {ITEM_KEYS.map((k) => {
                    const cnt = human.items[k];
                    return (
                      <button
                        key={k}
                        type="button"
                        className={`mp-item-btn ${cnt > 0 ? 'has' : ''}`}
                        disabled={cnt <= 0}
                        title={`${MONOPOLY_ITEMS[k].name}: ${MONOPOLY_ITEMS[k].desc}`}
                        onClick={() => handleItemBtn(k)}
                      >
                        <span>{MONOPOLY_ITEMS[k].icon}</span>
                        <small>{MONOPOLY_ITEMS[k].name}</small>
                        {cnt > 0 && <em>×{cnt}</em>}
                      </button>
                    );
                  })}
                </div>
                {remotePickerOpen && (
                  <div className="mp-remote-row">
                    <span>锁定点数：</span>
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className="btn-chip active"
                        onClick={() => {
                          setState((prev) => useMonopolyItem(prev, 'remote_dice', n));
                          setRemotePickerOpen(false);
                        }}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {state.turnPhase === 'await_buy' && isHumanTurn && (
              <div className="mp-prompt-row">
                <div style={{ fontSize: 12 }}>
                  购入 <strong>【{humanTile.name}】</strong>？售价 <strong style={{ color: '#fde047' }}>¥{humanTile.price}</strong>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-gold" style={{ flex: 1, padding: '6px' }} onClick={() => { soundEngine.playCoin(); setState(buyCurrentProperty); }}>购买地皮</button>
                  <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={() => setState(advanceTurn)}>放弃</button>
                </div>
              </div>
            )}

            {state.turnPhase === 'await_upgrade' && isHumanTurn && (
              <div className="mp-prompt-row">
                <div style={{ fontSize: 12 }}>
                  升级 <strong>【{humanTile.name}】</strong> Lv.{humanProp.level} → Lv.{humanProp.level + 1}（¥{humanTile.upgradeCost}）
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-green" style={{ flex: 1, padding: '6px' }} onClick={() => { soundEngine.playCoin(); setState(upgradeCurrentProperty); }}>升级建筑</button>
                  <button type="button" className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={() => setState(advanceTurn)}>跳过</button>
                </div>
              </div>
            )}

            {state.turnPhase === 'await_card_ack' && isHumanTurn && (
              <button type="button" className="btn btn-gold" style={{ width: '100%' }} onClick={() => setState(advanceTurn)}>
                收下事件结果，继续
              </button>
            )}

            {state.turnPhase === 'await_shop' && isHumanTurn && (
              <div className="mp-prompt-row">
                <div className="mp-item-belt">
                  {ITEM_KEYS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      className="mp-item-btn has"
                      disabled={human.cash < MONOPOLY_ITEMS[k].price}
                      onClick={() => { soundEngine.playCoin(); setState((prev) => buyShopItem(prev, k)); }}
                    >
                      <span>{MONOPOLY_ITEMS[k].icon}</span>
                      <small>¥{MONOPOLY_ITEMS[k].price}</small>
                    </button>
                  ))}
                </div>
                <button type="button" className="btn btn-ghost" style={{ padding: '5px' }} onClick={() => setState(advanceTurn)}>离开商店</button>
              </div>
            )}

            {(state.turnPhase === 'await_airport' ||
              state.turnPhase === 'await_roadblock_target' ||
              state.turnPhase === 'await_demolish_target') && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                <span style={{ color: '#fde047', fontWeight: 700 }}>
                  {state.turnPhase === 'await_airport'
                    ? '✈️ 请点击左侧棋盘任意格子飞跃'
                    : state.turnPhase === 'await_roadblock_target'
                      ? '🚧 请点击左侧格子放置路障'
                      : '💣 请点击左侧对手地产爆破'}
                </span>
                {state.turnPhase !== 'await_airport' && (
                  <button type="button" className="btn-chip" onClick={() => setState((prev) => ({ ...prev, turnPhase: 'pre_roll' }))}>取消</button>
                )}
              </div>
            )}

            {!isHumanTurn && state.turnPhase !== 'finished' && (
              <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                {state.players[state.currentPlayer].avatar} {state.players[state.currentPlayer].name} 正在思考决策…
              </div>
            )}
          </div>

          {/* Concise Event Log */}
          <div className="xq-log-box">
            <div style={{ fontSize: 10, color: 'var(--gold-bright)', fontWeight: 700, marginBottom: 2 }}>商业播报</div>
            {state.log.map((l, i) => (
              <div key={i} className="xq-log-line">{l}</div>
            ))}
          </div>
          <button type="button" className="btn btn-ghost" style={{ padding: '4px' }} onClick={restart}>新开一局</button>
        </aside>
      </div>

      {state.turnPhase === 'finished' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ width: 'min(360px, 92vw)' }}>
            <div className="modal-header">
              <h2 className="modal-title">🏆 富豪榜最终排名</h2>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {state.players
                .slice()
                .sort((a, b) => computeNetWorth(state, b.id) - computeNetWorth(state, a.id))
                .map((p, idx) => (
                  <div key={p.id} className="hud-pill" style={{ justifyContent: 'space-between' }}>
                    <span>#{idx + 1} {p.avatar} {p.name}</span>
                    <strong style={{ color: idx === 0 ? '#fde047' : '#e2e8f0' }}>
                      {p.bankrupt ? '破产' : `¥${computeNetWorth(state, p.id).toLocaleString()}`}
                    </strong>
                  </div>
                ))}
            </div>
            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-ghost" onClick={onExitToLobby}>返回大厅</button>
              <button type="button" className="btn btn-gold" onClick={restart}>再来一局</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
