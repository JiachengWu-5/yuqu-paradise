import { useRestart } from '../../../ui/Restart';
import { TrainerModal } from '../../../ui/TrainerModal';
import { useCardGameSession, type SessionProps } from '../../../ui/CardGameSession';
import type { ReactNode } from 'react';
import { useDouDizhuGame } from '../hooks/useDouDizhuGame';
import type { GameState } from '../engine/types';
import { useState } from 'react';
import { castFor, portraitDeck } from '../../birds/seatPortraits';
import { getRole, SEAT_NAMES } from '../engine/types';
import type { UseDouDizhuGameReturn } from '../hooks/useDouDizhuGame';
import type { AppSettings } from '../../../platform/types';
import { Avatar, GameBar } from '../../../ui/Tools';
import { Bot, ChartNoAxesColumn, ArrowDownWideNarrow } from 'lucide-react';
import './poker.css';
import { ActionBar } from './ActionBar';
import { CardCounterBar } from './CardCounterBar';
import { OpponentSeat } from './OpponentSeat';
import { PlayerHand } from './PlayerHand';
import { PlayingCard } from './PlayingCard';
import { SettlementModal } from './SettlementModal';
import { VfxOverlay, vfxShakeClass } from '../../../ui/VfxOverlay';

export interface DouDizhuTableProps {
  game: UseDouDizhuGameReturn;
  restartButton: ReactNode;
  settings: AppSettings;
  balance: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}

export function DouDizhuTable({
  game,
  settings,
  balance,
  onUpdateSettings,
  onOpenRules,
  restartButton,
  onOpenSettings,
  onOpenTrainer,
}: DouDizhuTableProps) {
  const { state } = game;
  const [portraits] = useState(() => portraitDeck());
  const cast = castFor(portraits, state.matchId, 3);
  const landlordDecided = state.landlordSeat !== null;
  const xray = settings.cheats.xrayVision;

  const playerRole = landlordDecided ? getRole(0, state.landlordSeat) : null;
  const rightRole = landlordDecided ? getRole(1, state.landlordSeat) : null;
  const leftRole = landlordDecided ? getRole(2, state.landlordSeat) : null;

  const displayStatusText =
    state.lastPlay && state.lastPlaySeat !== null
      ? `${SEAT_NAMES[state.lastPlaySeat]} · ${state.lastPlay.label}`
      : state.phase === 'bidding'
        ? (state.currentSeat === 0 ? '轮到你叫分' : SEAT_NAMES[state.currentSeat] + '叫分中') +
          (state.highestBid ? ' · 最高 ' + state.highestBid + ' 分' : '')
        : state.phase === 'doubling'
          ? `${SEAT_NAMES[state.landlordSeat ?? 0]}担任领队 · 加倍中`
          : state.currentSeat === 0
            ? '轮到你自由出牌'
            : `${SEAT_NAMES[state.currentSeat]}思考中…`;

  return (
    <div className="table-layout safe-area poker">
      <GameBar
        settings={settings}
        onExitToLobby={game.resetToLobby}
        onOpenRules={onOpenRules}
        onOpenSettings={onOpenSettings}
        onOpenTrainer={onOpenTrainer}
      >
        {restartButton}
        <span className="poker-bets">
          底分 <b>{settings.baseScore}</b> 倍率{' '}
          <b key={game.tableMultiplier.tableMultiplier}>
            ×{state.highestBid > 0 ? game.tableMultiplier.tableMultiplier : settings.cheats.multiplierBoost}
          </b>
          {settings.scoringMode === 'dual' && (
            <span>
              牌型奖 <b>+{game.playerAccumulatedBonus}</b>
            </span>
          )}
        </span>
        {state.phase !== 'playing' && state.phase !== 'finished' ? (
          <strong className="poker-name">智斗鸟贼</strong>
        ) : (
          <div className="bottom-cards-strip" aria-label="底牌">
            {state.bottomCards.map((c) => (
              <PlayingCard key={c.id} card={c} faceDown={!landlordDecided && !xray} size="tiny" />
            ))}
          </div>
        )}
        <button
          className={'btn-chip' + (settings.showCardCounter ? ' active' : '')}
          aria-pressed={settings.showCardCounter}
          onClick={() => onUpdateSettings({ showCardCounter: !settings.showCardCounter })}
        >
          <ChartNoAxesColumn />
          记牌器
        </button>
        <button
          className="btn-chip"
          aria-label={'理牌 · 当前按' + (settings.sortMode === 'rank' ? '点数' : '牌型')}
          onClick={() => onUpdateSettings({ sortMode: settings.sortMode === 'rank' ? 'group' : 'rank' })}
        >
          <ArrowDownWideNarrow />
          {settings.sortMode === 'rank' ? '按点数' : '按牌型'}
        </button>
        <button className={'btn-chip' + (game.autoPlay ? ' active' : '')} onClick={game.toggleAutoPlay}>
          <Bot />
          {game.autoPlay ? '取消托管' : '托管'}
        </button>
      </GameBar>

      {/* Row 2: Card Counter Strip */}
      <div>
        {settings.showCardCounter && (
          <CardCounterBar myHand={state.hands[0]} playedCards={state.playedCards} />
        )}
      </div>

      {/* Row 3: Opponents + Center Trick Stage */}
      <main className={`table-stage ${vfxShakeClass(game.vfxEvent)}`}>
        <VfxOverlay event={game.vfxEvent} />
        {game.banner && !game.vfxEvent?.title && (
          <div key={game.banner.id} className="effect-banner">
            {game.banner.text}
          </div>
        )}

        <OpponentSeat
          side="left"
          name="左家"
          bird={cast[2]}
          role={leftRole}
          difficulty={state.difficulty}
          cardCount={state.hands[2].length}
          doubleChoice={state.doubleChoices[2]}
          isActive={state.phase !== 'finished' && state.currentSeat === 2}
          lastAction={state.seatLastAction[2]}
          peekCards={xray ? state.hands[2] : undefined}
          frozen={settings.cheats.ddzFreezeAi}
        />

        <div className="center-stage">
          <span
            className={'center-status-pill' + (game.isPlayerTurn ? ' your-turn' : '')}
            key={displayStatusText}
          >
            {displayStatusText}
          </span>
          <div
            key={state.lastPlay ? `trick-${state.turnNumber}` : 'trick-empty'}
            className={`trick-cards-row from-${state.lastPlaySeat} ${state.lastPlay ? 'card-slam' : ''}`}
          >
            {state.lastPlay ? (
              state.lastPlay.cards.map((c, idx) => (
                <div
                  key={c.id}
                  style={{
                    zIndex: idx + 1,
                    width:
                      idx === state.lastPlay!.cards.length - 1
                        ? undefined
                        : `min(3.3vw, ${52 / state.lastPlay!.cards.length}vw)`,
                  }}
                >
                  <PlayingCard card={c} size="compact" />
                </div>
              ))
            ) : state.phase === 'playing' ? (
              <span className="lead-note">新一轮 · 可出任意牌型</span>
            ) : (
              <div className="bid-fan">
                {state.bottomCards.map((c, i) => (
                  <div
                    key={c.id}
                    style={{
                      transform: 'rotate(' + (i - 1) * 11 + 'deg) translateY(' + (i === 1 ? -5 : 0) + 'px)',
                    }}
                  >
                    <PlayingCard card={c} size="compact" faceDown={!landlordDecided && !xray} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <OpponentSeat
          side="right"
          name="右家"
          bird={cast[1]}
          role={rightRole}
          difficulty={state.difficulty}
          cardCount={state.hands[1].length}
          doubleChoice={state.doubleChoices[1]}
          isActive={state.phase !== 'finished' && state.currentSeat === 1}
          lastAction={state.seatLastAction[1]}
          peekCards={xray ? state.hands[1] : undefined}
          frozen={settings.cheats.ddzFreezeAi}
        />
      </main>

      {/* Row 4: Player Info + Context Action Bar */}
      <section className="player-bar">
        <div
          className={`seat-badge ${game.isPlayerTurn && state.phase !== 'finished' ? 'active' : ''}`}
          style={{ padding: '4px 9px' }}
        >
          <Avatar seat={0} bird={cast[0]} lead={playerRole === 'landlord'} />
          <div className="seat-meta">
            <div className="seat-name-row" style={{ fontSize: 11 }}>
              <span>{playerRole === 'landlord' ? '我 · 领队' : playerRole ? '我 · 搭档' : '我'}</span>
              {state.doubleChoices[0] && state.doubleChoices[0] > 1 && (
                <span className="mult-tag">×{state.doubleChoices[0]}</span>
              )}
            </div>
            <div className="seat-sub-row" style={{ fontSize: 10 }}>
              <strong style={{ color: 'var(--gold-bright)' }}>{balance}</strong>
              <span>· {state.hands[0].length}张</span>
            </div>
          </div>
        </div>

        <ActionBar
          phase={state.phase}
          isPlayerTurn={game.isPlayerTurn}
          highestBid={state.highestBid}
          isPlayerLeading={game.isPlayerLeading}
          hasSelection={game.selectedIds.size > 0}
          selectedCombo={game.selectedCombo}
          selectedBonusPoints={game.selectedBonusPoints}
          scoringMode={settings.scoringMode}
          canPlaySelected={game.canPlaySelected}
          autoPlay={game.autoPlay}
          playerDoubleChosen={state.doubleChoices[0]}
          onBid={game.placePlayerBid}
          onDouble={game.choosePlayerDouble}
          onPass={game.passTurn}
          onHint={game.requestHint}
          onClear={game.clearSelection}
          onPlay={game.playSelected}
        />

        <div className="poker-instruction">
          {game.selectedIds.size
            ? '已选 ' + game.selectedIds.size + ' 张'
            : state.phase === 'playing'
              ? '滑动连选'
              : '共 ' + state.hands[0].length + ' 张'}
        </div>
      </section>

      {/* Row 5: Player Hand Strip */}
      <PlayerHand
        cards={game.playerHandSorted}
        selectedIds={game.selectedIds}
        onToggleCardIds={game.toggleCardIds}
        disabled={state.phase !== 'playing' || game.autoPlay}
      />

      {state.phase === 'finished' && state.settlement && (
        <SettlementModal
          settlement={state.settlement}
          cast={cast}
          balance={balance}
          onPlayAgain={game.startMatch}
          onBackToLobby={game.resetToLobby}
        />
      )}
    </div>
  );
}

export function DouDizhuSession(props: SessionProps & { onMatchFinished: (s: GameState) => void }) {
  const replay = useRestart();
  const game = useDouDizhuGame(props.settings, props.onMatchFinished, props.paused || replay.asking);
  const handleReset = useCardGameSession(game.startMatch, game.resetToLobby, props.onExitToLobby);
  return (
    <>
      <DouDizhuTable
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
          context="doudizhu"
          cheats={props.settings.cheats}
          balance={props.balance}
          onUpdateCheats={props.onUpdateCheats}
          onSetBalance={props.onSetBalance}
          onForceDdzLead={game.forcePlayerLead}
          canForceDdzLead={game.state.phase === 'playing'}
          onClose={props.onCloseTrainer}
        />
      )}
      {replay.sheet(game.startMatch)}
    </>
  );
}
