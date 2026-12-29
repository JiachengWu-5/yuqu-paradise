import { useRestart } from '../../../ui/Restart';
import { TrainerModal } from '../../../ui/TrainerModal';
import { useCardGameSession, type SessionProps } from '../../../ui/CardGameSession';
import type { ReactNode } from 'react';
import { useUnoGame } from '../hooks/useUnoGame';
import type { UnoState } from '../engine/types';
import {
  UNO_COLOR_LABELS,
  UNO_COLORS,
  UNO_SEAT_NAMES,
  type UnoColor,
} from '../engine/types';
import type { UseUnoGameReturn } from '../hooks/useUnoGame';
import type { CSSProperties } from 'react';
import { Bot, RotateCcw, RotateCw } from 'lucide-react';
import type { AppSettings } from '../../../platform/types';
import { Avatar, Coins, GameBar } from '../../../ui/Tools';
import './colors.css';
import { UnoCard } from './UnoCard';
import { UnoSettlementModal } from './UnoSettlementModal';
import { VfxOverlay, vfxShakeClass } from '../../../ui/VfxOverlay';

export interface UnoTableProps {
  game: UseUnoGameReturn;
  restartButton: ReactNode;
  settings: AppSettings;
  balance: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}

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
  onOpenRules,
  restartButton,
  onOpenSettings,
  onOpenTrainer,
}: UnoTableProps) {
  const { state, playableIds } = game;
  const xray = settings.cheats.xrayVision;

  const topCard = state.discardPile[state.discardPile.length - 1];
  const isPlayerTurn =
    state.phase === 'playing' && state.currentSeat === 0 && !game.autoPlay;
  const hand = state.hands[0];

  const Direction = state.direction === 1 ? RotateCw : RotateCcw;
  const source = game.banner?.startsWith('左家') ? 3 : game.banner?.startsWith('右家') ? 1 : game.banner?.startsWith('对家') ? 2 : 0;
  const renderOpponent = (seat: 1 | 2 | 3) => {
    const cards = state.hands[seat];
    const isActive = state.currentSeat === seat && state.phase === 'playing';
    const forgotUno = cards.length === 1 && !state.unoCalled[seat];
    return (
      <div className={`mj-opp-card ${isActive ? 'active' : ''}`}>
        <div className="mj-opp-head">
          <Avatar seat={seat}/><strong>{UNO_SEAT_NAMES[seat].replace('AI','')}</strong>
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
        {!xray && <div className="color-backs" aria-hidden>{cards.slice(0,9).map(c => <i key={c.id}/>)}</div>}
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
    <div className="mj-table-layout safe-area colors" style={{'--active':COLOR_HEX[state.activeColor]} as CSSProperties}>
      <GameBar settings={settings} onExitToLobby={game.resetToLobby} onOpenRules={onOpenRules} onOpenSettings={onOpenSettings} onOpenTrainer={onOpenTrainer}>
        {restartButton}
        <b>经典 UNO</b>
        <span className="color-direction" key={state.direction}><Direction size={16}/>{state.direction===1?'顺时针':'逆时针'}</span>
        <Coins value={balance}/>
        <span className="color-note" aria-live="polite" key={game.banner}>{game.banner?.replace('AI','')}</span>
        <button className={'btn-chip' + (game.autoPlay?' active':'')} onClick={game.toggleAutoPlay}><Bot/>{game.autoPlay?'取消托管':'托管'}</button>
      </GameBar>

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
        <div className="color-orbit" key={state.direction}>
          <svg viewBox="0 0 400 160" preserveAspectRatio="none" style={{transform:'scaleX('+state.direction+')'}} aria-hidden>
            <path d="M32 110 C-30 45 88 6 149 8 M368 50 C430 115 312 154 251 152" fill="none" stroke="currentColor" strokeWidth="4"/>
            <path d="M150 0L170 8 148 18ZM250 160L230 152 252 142Z" fill="currentColor"/>
          </svg>
        </div>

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
                {state.pendingDraw > 0 ? `罚摸 +${state.pendingDraw}` : `摸牌 · ${state.drawPile.length}`}
              </span>
            </button>

            {/* Active Discard Pile with Color Ring */}
            <div
              className="uno-discard-ring"
              style={{ borderColor: COLOR_HEX[state.activeColor] }}
            >
              <div key={topCard?.id} className={`color-land from-${source}`}>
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
              罚摸 +{state.pendingDraw} 张 · 可叠加 +2 或 +4
            </span>
          )}
        </div>

        <div className="mj-opp-col">{renderOpponent(1)}</div>
      </main>

      {/* Row 4: Player Action Bar */}
      <section className="mj-action-bar">
        <div className="mj-status-left"><Avatar seat={0}/>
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
      <section className="uno-hand-row" style={{'--count':Math.max(1,hand.length-1)} as CSSProperties}>
        {hand.map((card, idx) => {
          const canPlay = isPlayerTurn && playableIds.has(card.id);
          return (
            <div
              key={card.id}
              style={{ zIndex: idx+1, animationDelay: Math.min(idx*20,140)+'ms' }}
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
              <h2 className="modal-title">下一张跟什么颜色？</h2>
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

export function UnoSession(props: SessionProps & { onMatchFinished: (s: UnoState) => void }) {
  const replay = useRestart();
  const game = useUnoGame(props.settings, props.onMatchFinished, props.paused || replay.asking);
  const handleReset = useCardGameSession(game.startMatch, game.resetToLobby, props.onExitToLobby);
  return (
    <>
      <UnoTable
        restartButton={replay.button}
        game={{ ...game, resetToLobby: handleReset }}
        settings={props.settings}
        balance={props.balance}
        onUpdateSettings={props.onUpdateSettings}
        onOpenRules={props.onOpenRules}
        onOpenSettings={props.onOpenSettings}
        onOpenTrainer={props.onOpenTrainer}
      />
      {props.trainerOpen && (
        <TrainerModal
          context="uno"
          cheats={props.settings.cheats}
          balance={props.balance}
          onUpdateCheats={props.onUpdateCheats}
          onSetBalance={props.onSetBalance}
          onClose={props.onCloseTrainer}
        />
      )}
      {replay.sheet(game.startMatch)}
    </>
  );
}
