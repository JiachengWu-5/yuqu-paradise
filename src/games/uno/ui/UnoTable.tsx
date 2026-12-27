import {
  UNO_COLOR_LABELS,
  UNO_COLORS,
  UNO_SEAT_NAMES,
  type UnoColor,
} from '../engine/types';
import type { UseUnoGameReturn } from '../hooks/useUnoGame';
import { soundEngine } from '../../../platform/soundEngine';
import { isAnyCheatActive, type AppSettings, type PowerMode } from '../../../platform/types';
import { UnoCard } from './UnoCard';
import { UnoSettlementModal } from './UnoSettlementModal';
import { VfxOverlay, vfxShakeClass } from '../../../ui/VfxOverlay';

export interface UnoTableProps {
  game: UseUnoGameReturn;
  settings: AppSettings;
  balance: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}

const POWER_NEXT: Record<PowerMode, PowerMode> = {
  standard: 'eco',
  eco: 'oled-eco',
  'oled-eco': 'standard',
};
const POWER_SHORT: Record<PowerMode, string> = {
  standard: '标准',
  eco: '省电',
  'oled-eco': 'OLED',
};

const COLOR_HEX: Record<UnoColor, string> = {
  red: '#ef4444',
  yellow: '#eab308',
  green: '#22c55e',
  blue: '#3b82f6',
};

export function UnoTable({
  game,
  settings,
  balance,
  onUpdateSettings,
  onOpenRules,
  onOpenSettings,
  onOpenTrainer,
}: UnoTableProps) {
  const { state, playableIds } = game;
  const xray = settings.cheats.xrayVision;
  const cheatActive = isAnyCheatActive(settings.cheats);
  const topCard = state.discardPile[state.discardPile.length - 1];
  const isPlayerTurn =
    state.phase === 'playing' && state.currentSeat === 0 && !game.autoPlay;
  const hand = state.hands[0];

  // Dynamic overlap so even 16+ cards fit cleanly inside 844px
  const cardOverlap = hand.length <= 9 ? 2 : hand.length <= 13 ? -12 : -24;

  const renderOpponent = (seat: 1 | 2 | 3) => {
    const cards = state.hands[seat];
    const isActive = state.currentSeat === seat && state.phase === 'playing';
    const forgotUno = cards.length === 1 && !state.unoCalled[seat];
    return (
      <div className={`mj-opp-card ${isActive ? 'active' : ''}`}>
        <div className="mj-opp-head">
          <strong>{UNO_SEAT_NAMES[seat]}</strong>
          <span className={`count-pill ${cards.length <= 2 ? 'warn' : ''}`}>
            {cards.length}张
          </span>
          {cards.length === 1 && state.unoCalled[seat] && (
            <span className="mult-tag">UNO!</span>
          )}
          {forgotUno && (
            <button
              type="button"
              className="btn-chip cheat-on"
              style={{ padding: '0 6px', fontSize: 10 }}
              onClick={() => game.catchUno(seat)}
            >
              抓漏喊+2
            </button>
          )}
          {settings.cheats.unoFreezeAi && <span className="cheat-mini-tag">定</span>}
        </div>
        {xray && (
          <div className="mj-xray-hand" aria-label={`${UNO_SEAT_NAMES[seat]}透视手牌`}>
            {cards.slice(0, 12).map((c) => (
              <UnoCard key={c.id} card={c} size="tiny" />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mj-table-layout safe-area">
      {/* Row 1: HUD */}
      <header className="hud-bar">
        <div className="hud-left">
          <button type="button" className="btn-chip" onClick={game.resetToLobby}>
            ← 大厅
          </button>
          <span className="hud-pill">
            牌堆 <strong>{state.drawPile.length}</strong> · 方向{' '}
            <strong>{state.direction === 1 ? '↻ 顺时针' : '↺ 逆时针'}</strong>
          </span>
          <span className="hud-pill">
            积分 <strong>{balance}</strong>
            {state.cheatMultiplier > 1 && (
              <strong style={{ color: '#fda4af' }}> · ×{state.cheatMultiplier}</strong>
            )}
          </span>
        </div>

        <div className="hud-right">
          <button
            type="button"
            className={`btn-chip ${game.autoPlay ? 'active' : ''}`}
            onClick={game.toggleAutoPlay}
          >
            托管
          </button>
          <button
            type="button"
            className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`}
            onClick={onOpenTrainer}
          >
            ⚡修改器
          </button>
          <button
            type="button"
            className={`btn-chip ${settings.bgmEnabled ? 'active' : ''}`}
            onClick={() => {
              const next = !settings.bgmEnabled;
              onUpdateSettings({ bgmEnabled: next });
              if (next) soundEngine.resumeIfNeeded();
            }}
          >
            {settings.bgmEnabled ? '🎵' : '🔇'}
          </button>
          <button
            type="button"
            className={`btn-chip ${settings.powerMode !== 'standard' ? 'active' : ''}`}
            onClick={() =>
              onUpdateSettings({ powerMode: POWER_NEXT[settings.powerMode] })
            }
          >
            🔋{POWER_SHORT[settings.powerMode]}
          </button>
          <button type="button" className="btn-chip" onClick={onOpenRules}>
            规则
          </button>
          <button type="button" className="btn-chip" onClick={onOpenSettings}>
            设置
          </button>
        </div>
      </header>

      {/* Row 2: Optional X-Ray Draw Pile Strip */}
      <div className="mj-sub-strip">
        {xray && state.drawPile.length > 0 && (
          <div className="mj-wall-peek" aria-label="UNO牌堆透视">
            <span className="cheat-mini-tag">透视牌堆</span>
            {state.drawPile.slice(0, 5).map((c) => (
              <UnoCard key={c.id} card={c} size="tiny" />
            ))}
          </div>
        )}
      </div>

      {/* Row 3: 4-Player UNO Arena */}
      <main className={`uno-arena ${vfxShakeClass(game.vfxEvent)}`}>
        <VfxOverlay event={game.vfxEvent} />
        {game.banner && !game.vfxEvent?.title && (
          <div key={game.banner} className="effect-banner">
            {game.banner}
          </div>
        )}

        <div className="mj-opp-col">{renderOpponent(3)}</div>

        <div className="uno-center-col">
          <div className="mj-top-opp">{renderOpponent(2)}</div>

          <div className="uno-piles-row">
            {/* Draw pile button */}
            <button
              type="button"
              className={`uno-draw-btn ${isPlayerTurn && playableIds.size === 0 ? 'btn-play-ready' : ''}`}
              disabled={!isPlayerTurn || Boolean(state.drawnPlayableId)}
              onClick={game.drawCard}
            >
              <UnoCard faceDown size="compact" />
              <span className="uno-draw-caption">
                {state.pendingDraw > 0 ? `罚摸 +${state.pendingDraw}` : '摸牌'}
              </span>
            </button>

            {/* Active Discard Pile with Color Ring */}
            <div
              className="uno-discard-ring"
              style={{ borderColor: COLOR_HEX[state.activeColor] }}
            >
              <div key={topCard?.id} className="card-slam">
                <UnoCard card={topCard} size="compact" />
              </div>
              <span
                className="uno-color-badge"
                style={{ background: COLOR_HEX[state.activeColor] }}
              >
                {UNO_COLOR_LABELS[state.activeColor]}
              </span>
            </div>
          </div>

          {state.pendingDraw > 0 && (
            <span className="combo-preview-pill invalid">
              叠加罚摸中：+{state.pendingDraw} 张（可继续出 +2 / +4 叠加）
            </span>
          )}
        </div>

        <div className="mj-opp-col">{renderOpponent(1)}</div>
      </main>

      {/* Row 4: Player Action Bar */}
      <section className="mj-action-bar">
        <div className="mj-status-left">
          <span className={`count-pill ${hand.length <= 2 ? 'warn' : ''}`}>
            我 · {hand.length}张
          </span>
          {state.unoCalled[0] && hand.length <= 2 && (
            <span className="mult-tag">已喊 UNO!</span>
          )}
        </div>

        <div className="action-controls">
          {hand.length <= 2 && !state.unoCalled[0] && state.phase === 'playing' && (
            <button
              type="button"
              className="btn btn-danger btn-play-ready"
              onClick={game.callUno}
            >
              喊 UNO!
            </button>
          )}
          {isPlayerTurn && state.drawnPlayableId && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={game.passAfterDraw}
            >
              不出（过）
            </button>
          )}
          {isPlayerTurn && !state.drawnPlayableId && (
            <button
              type="button"
              className="btn btn-amber"
              onClick={game.drawCard}
            >
              {state.pendingDraw > 0 ? `罚摸 +${state.pendingDraw} 张` : '摸牌'}
            </button>
          )}
          {!isPlayerTurn && state.phase === 'playing' && (
            <span className="center-status-pill">
              {game.autoPlay
                ? '托管出牌中…'
                : `${UNO_SEAT_NAMES[state.currentSeat]}思考中…`}
            </span>
          )}
          {isPlayerTurn && playableIds.size > 0 && (
            <span className="combo-preview-pill valid">
              有 {playableIds.size} 张可出
            </span>
          )}
        </div>
      </section>

      {/* Row 5: Player Hand */}
      <section className="uno-hand-row">
        {hand.map((card, idx) => {
          const canPlay = isPlayerTurn && playableIds.has(card.id);
          return (
            <div
              key={card.id}
              style={{
                marginLeft: idx === 0 ? 0 : `${cardOverlap}px`,
                zIndex: idx + 1,
              }}
            >
              <UnoCard
                card={card}
                size="normal"
                playable={canPlay}
                dimmed={isPlayerTurn && !canPlay}
                onClick={canPlay ? () => game.playCard(card.id) : undefined}
              />
            </div>
          );
        })}
      </section>

      {/* Wild Color Picker Modal */}
      {state.phase === 'choosing_color' && state.currentSeat === 0 && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="选择颜色">
          <div className="modal-card" style={{ width: 'min(360px, 92vw)' }}>
            <div className="modal-header">
              <h2 className="modal-title">🌈 选择接下来的颜色</h2>
            </div>
            <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {UNO_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className="btn"
                  style={{
                    background: COLOR_HEX[color],
                    color: color === 'yellow' ? '#1f1000' : '#ffffff',
                    padding: '16px 12px',
                    fontSize: 16,
                    borderRadius: 12,
                  }}
                  onClick={() => game.chooseWildColor(color)}
                >
                  {UNO_COLOR_LABELS[color]}色
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {state.phase === 'finished' && state.settlement && (
        <UnoSettlementModal
          settlement={state.settlement}
          balance={balance}
          onPlayAgain={game.startMatch}
          onBackToLobby={game.resetToLobby}
        />
      )}
    </div>
  );
}
