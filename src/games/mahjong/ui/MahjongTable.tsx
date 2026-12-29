import { useRestart } from '../../../ui/Restart';
import { TrainerModal } from '../../../ui/TrainerModal';
import { useCardGameSession, type SessionProps } from '../../../ui/CardGameSession';
import type { ReactNode } from 'react';
import { useMahjongGame } from '../hooks/useMahjongGame';
import type { MahjongState } from '../engine/types';
import { MahjongTutorialModal } from './MahjongTutorialModal';
import { useState } from 'react';
import { tileLabel } from '../engine/tiles';
import { MJ_SEAT_NAMES, MJ_SEAT_WINDS, type Meld, type MjSeat } from '../engine/types';
import type { UseMahjongGameReturn } from '../hooks/useMahjongGame';
import type { AppSettings } from '../../../platform/types';
import { Avatar, Coins, GameBar } from '../../../ui/Tools';
import { Bot, GraduationCap } from 'lucide-react';
import './mahjong.css';
import { MahjongSettlementModal } from './MahjongSettlementModal';
import { MahjongTile } from './MahjongTile';
import { VfxOverlay, vfxShakeClass } from '../../../ui/VfxOverlay';

export interface MahjongTableProps {
  game: UseMahjongGameReturn;
  restartButton: ReactNode;
  settings: AppSettings;
  balance: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenRules: () => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}

function MeldRow({ melds }: { melds: Meld[] }) {
  if (melds.length === 0) return null;
  return (
    <div className="mj-melds-row">
      {melds.map((m, i) => (
        <div key={i} className="mj-meld-group">
          {m.tiles.map((t, j) => (
            <MahjongTile
              key={t.id}
              tile={t}
              size="tiny"
              faceDown={m.type === 'concealed_kong' && (j === 1 || j === 2)}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function MahjongTable({
  game,
  settings,
  balance,
  onOpenRules,
  onOpenTutorial,
  restartButton,
  onOpenSettings,
  onOpenTrainer,
}: MahjongTableProps) {
  const { state, coachAdvice } = game;
  const xray = settings.cheats.xrayVision;

  const selectedTile = game.selectedTileId
    ? state.hands[0].find((t) => t.id === game.selectedTileId)
    : undefined;
  const selectedTenpaiWaits = selectedTile
    ? game.tenpaiDiscards.get(selectedTile.kind)
    : undefined;

  const isPlayerDiscardTurn =
    state.phase === 'playing_discard' && state.currentSeat === 0 && !game.autoPlay;

  // A freshly drawn tile belongs at the right edge, even though the engine stores a sorted hand.
  const hand = isPlayerDiscardTurn && state.lastDrawTileId ?
    [...state.hands[0].filter(t => t.id !== state.lastDrawTileId), ...state.hands[0].filter(t => t.id === state.lastDrawTileId)] : state.hands[0];
  const latestDiscardId = state.lastDiscard?.tile.id ?? null;
  const peekWall = xray ? state.wall.slice(0, 6) : [];

  const renderRiver = (seat: MjSeat, cls: string) => {
    const tiles = state.discards[seat];
    return (
      <div className={`mj-dir-river ${cls}`}>
        {tiles.slice(-12).map((tile) => (
          <div
            key={tile.id}
            className={tile.id === latestDiscardId ? 'tile-slap' : undefined}
          >
            <MahjongTile
              tile={tile}
              size="tiny"
              highlight={tile.id === latestDiscardId}
            />
          </div>
        ))}
      </div>
    );
  };

  const renderBackStack = (count: number) => {
    const shown = count;
    return (
      <div className="mj-back-rack" aria-hidden="true">
        {Array.from({ length: shown }).map((_, i) => (
          <div key={i} className="mj-back-slit" />
        ))}
      </div>
    );
  };

  const renderOpponent = (seat: 1 | 2 | 3) => {
    const isActive = state.phase === 'playing_discard' && state.currentSeat === seat;
    const isDealer = state.dealerSeat === seat;
    return (
      <div className={`mj-opp-card ${isActive ? 'active' : ''}`}>
        <div className="mj-opp-head">
          <Avatar seat={seat}/>
          <span className="mj-wind-dot">{MJ_SEAT_WINDS[seat]}</span>
          <strong>{MJ_SEAT_NAMES[seat].replace('AI','')}</strong>
          {isDealer && <span className="mult-tag">庄</span>}
          <span className="count-pill">{state.hands[seat].length}张</span>
          {settings.cheats.mjFreezeAi && <span className="cheat-mini-tag">定</span>}
        </div>
        <MeldRow melds={state.melds[seat]} />
        {xray ? (
          <div className="mj-xray-hand" aria-label={`${MJ_SEAT_NAMES[seat]}透视手牌`}>
            {state.hands[seat].map((t) => (
              <MahjongTile key={t.id} tile={t} size="tiny" />
            ))}
          </div>
        ) : (
          renderBackStack(state.hands[seat].length)
        )}
      </div>
    );
  };

  const recKind = game.tutorialMode && isPlayerDiscardTurn
    ? coachAdvice?.recommendedDiscardKind ?? null
    : null;

  return (
    <div className="mj-table-layout safe-area jade">
      <GameBar settings={settings} onExitToLobby={game.resetToLobby} onOpenRules={onOpenRules} onOpenSettings={onOpenSettings} onOpenTrainer={onOpenTrainer}>
        {restartButton}
        <b className="mj-brand">经典麻将</b>
        <span className="mj-base">底分 <b>{state.baseScore}</b>{state.cheatMultiplier > 1 && ' ×' + state.cheatMultiplier}</span>
        <Coins value={balance}/>
        <button className={'btn-chip' + (game.tutorialMode ? ' active' : '')} onClick={game.toggleTutorialMode} aria-pressed={game.tutorialMode}><GraduationCap/>{game.tutorialMode ? '教学中' : '教学'}</button>
        <button className="btn-chip" onClick={onOpenTutorial}>入门课</button>
        <button className={'btn-chip' + (game.autoPlay ? ' active' : '')} onClick={game.toggleAutoPlay}><Bot/>{game.autoPlay ? '取消托管' : '托管'}</button>
      </GameBar>

      {/* Row 2: Optional X-Ray Wall Peek + Coach Banner */}
      <div className="mj-sub-strip">
        {xray && peekWall.length > 0 && (
          <div className="mj-wall-peek" aria-label="牌墙透视">
            <span className="cheat-mini-tag">透视牌墙</span>
            {peekWall.map((t) => (
              <MahjongTile key={t.id} tile={t} size="tiny" />
            ))}
          </div>
        )}
        {game.tutorialMode && coachAdvice && (
          <div className="mj-coach-banner" role="status">
            <span className="mj-coach-pill">{coachAdvice.progressLabel}</span>
            <span className="mj-coach-text">{coachAdvice.message}</span>
          </div>
        )}
      </div>

      {/* Row 3: Rosewood & Jade 4-Player Table Frame */}
      <main className={`mj-wood-frame ${vfxShakeClass(game.vfxEvent)}`}>
        <div className="mj-jade-felt">
          <VfxOverlay event={game.vfxEvent} />
          {game.banner && !game.vfxEvent?.title && (
            <div key={game.banner} className="effect-banner">
              {game.banner}
            </div>
          )}

          {/* Left Opponent (West) */}
          <div className="mj-opp-col">{renderOpponent(3)}</div>

          {/* Center 4-Directional Table with Compass Turntable */}
          <div className="mj-center-arena">
            <div className="mj-top-opp">{renderOpponent(2)}</div>

            <div className="mj-compass-grid">
              <div className="mj-grid-n">{renderRiver(2, 'row')}</div>
              <div className="mj-grid-w">{renderRiver(3, 'side')}</div>
              <div className="mj-compass" aria-label="风向与余牌">
                <span className={`mj-c-wind n ${state.currentSeat === 2 ? 'lit' : ''}`}>北</span>
                <span className={`mj-c-wind w ${state.currentSeat === 3 ? 'lit' : ''}`}>西</span>
                <div className="mj-c-core">
                  <span className="mj-c-label">余牌</span>
                  <span key={state.wall.length} className="mj-c-num">{state.wall.length}</span>
                </div>
                <span className={`mj-c-wind e ${state.currentSeat === 1 ? 'lit' : ''}`}>东</span>
                <span className={`mj-c-wind s ${state.currentSeat === 0 ? 'lit' : ''}`}>南</span>
              </div>
              <div className="mj-grid-e">{renderRiver(1, 'side')}</div>
              <div className="mj-grid-s">{renderRiver(0, 'row')}</div>
            </div>
          </div>

          {/* Right Opponent (East) */}
          <div className="mj-opp-col">{renderOpponent(1)}</div>
        </div>
      </main>

      {/* Row 4: Action & Tenpai Bar */}
      <section className="mj-action-bar">
        <div className="mj-status-left">
          <span className="mj-wind-dot">{MJ_SEAT_WINDS[0]}</span>
          {state.dealerSeat === 0 && <span className="mult-tag">庄</span>}
          {game.currentWaits.length > 0 ? (
            <span className="combo-preview-pill valid">
              听：{game.currentWaits.map((w) => `${tileLabel(w.kind)}(${w.maxFan}番)`).join(' ')}
            </span>
          ) : selectedTenpaiWaits && selectedTenpaiWaits.length > 0 ? (
            <span className="combo-preview-pill valid">
              打{tileLabel(selectedTile!.kind)} → 听{' '}
              {selectedTenpaiWaits.slice(0, 4).map((w) => tileLabel(w.kind)).join('/')}
            </span>
          ) : null}
        </div>

        <div className="action-controls">
          {state.phase === 'claim_window' && state.lastDiscard && game.playerClaims.length > 0 && !game.autoPlay && <span className="mj-guide">{MJ_SEAT_NAMES[state.lastDiscard.seat].replace('AI','')}打出 <b>{tileLabel(state.lastDiscard.tile.kind)}</b></span>}
          {state.phase === 'claim_window' && game.playerClaims.length > 0 && !game.autoPlay ? (
            <>
              {game.playerClaims.map((opt, idx) => {
                const isRec = coachAdvice?.recommendedClaimType === opt.type &&
                  coachAdvice?.recommendedClaimLabel === opt.label;
                return (
                  <button
                    key={`${opt.type}-${opt.tileKind}-${idx}`}
                    type="button"
                    className={`btn ${
                      opt.type === 'hu'
                        ? 'btn-gold btn-play-ready'
                        : opt.type === 'kong'
                          ? 'btn-danger'
                          : 'btn-green'
                    } ${isRec ? 'btn-coach-glow' : ''}`}
                    onClick={() => game.submitPlayerClaim(opt)}
                  >
                    {isRec ? '荐 ' : ''}{opt.label}
                  </button>
                );
              })}
              <button
                type="button"
                className={`btn btn-ghost ${coachAdvice?.recommendedClaimType === 'pass' ? 'btn-coach-glow' : ''}`}
                onClick={() => game.submitPlayerClaim('pass')}
              >
                {coachAdvice?.recommendedClaimType === 'pass' ? '荐 ' : ''}过
              </button>
            </>
          ) : isPlayerDiscardTurn ? (
            <>
              {!game.canSelfHu && !selectedTenpaiWaits && !game.currentWaits.length && <span className="mj-guide">{selectedTile ?
                <>再点一次打出 <b>{tileLabel(selectedTile.kind)}</b></> : '轮到你了 · 请选择一张牌'}</span>}
              {game.canSelfHu && (
                <button
                  type="button"
                  className="btn btn-gold btn-play-ready"
                  onClick={game.declareSelfHu}
                >
                  自摸胡 ({game.canSelfHu.totalFan}番)
                </button>
              )}
              {game.concealedKongKinds.map((k) => (
                <button
                  key={`ck-${k}`}
                  type="button"
                  className="btn btn-danger"
                  onClick={() => game.declareConcealedKong(k)}
                >
                  暗杠 {tileLabel(k)}
                </button>
              ))}
              {game.addedKongKinds.map((k) => (
                <button
                  key={`ak-${k}`}
                  type="button"
                  className="btn btn-amber"
                  onClick={() => game.declareAddedKong(k)}
                >
                  加杠 {tileLabel(k)}
                </button>
              ))}
              <button
                type="button"
                className={`btn btn-green ${game.selectedTileId ? 'btn-play-ready' : ''}`}
                disabled={!game.selectedTileId}
                onClick={game.discardSelected}
              >
                打出
              </button>
            </>
          ) : (
            <span className="center-status-pill">
              {game.autoPlay
                ? '托管打牌中…'
                : state.phase === 'claim_window'
                  ? '等待响应…'
                  : `${MJ_SEAT_NAMES[state.currentSeat]}思考中…`}
            </span>
          )}
        </div>
      </section>

      {/* Row 5: Player Melds + Rosewood Tile Rail */}
      <section className="mj-player-rail">
        <MeldRow melds={state.melds[0]} />
        <div className="mj-hand-tiles">
          {hand.map((t, idx) => {
            const isFirstRecMatch =
              recKind !== null &&
              t.kind === recKind &&
              hand.findIndex((x) => x.kind === recKind) === idx;
            return (
              <MahjongTile
                key={t.id}
                tile={t}
                size="normal"
                selected={game.selectedTileId === t.id}
                isLastDraw={t.id === state.lastDrawTileId && isPlayerDiscardTurn}
                tenpaiHint={isPlayerDiscardTurn && game.tenpaiDiscards.has(t.kind)}
                coachRecommend={isFirstRecMatch}
                onClick={
                  isPlayerDiscardTurn ? () => game.selectOrDiscardTile(t.id) : undefined
                }
              />
            );
          })}
        </div>
      </section>

      {state.phase === 'finished' && state.settlement && (
        <MahjongSettlementModal
          settlement={state.settlement}
          melds={state.settlement.winnerSeat !== null ? state.melds[state.settlement.winnerSeat] : []}
          winningHand={state.settlement.winnerSeat !== null ? state.hands[state.settlement.winnerSeat] : []}
          balance={balance}
          onPlayAgain={game.startMatch}
          onBackToLobby={game.resetToLobby}
        />
      )}
    </div>
  );
}

export function MahjongSession(
  props: SessionProps & {
    initialTutorial: boolean;
    initialCoachOnly?: boolean;
    onMatchFinished: (s: MahjongState) => void;
  },
) {
  const [tutorialModalOpen, setTutorialModalOpen] = useState(
    props.initialTutorial && !props.initialCoachOnly,
  );
  const replay = useRestart();
  const game = useMahjongGame(
    props.settings,
    props.onMatchFinished,
    props.initialTutorial || Boolean(props.initialCoachOnly),
    props.paused || replay.asking || tutorialModalOpen,
  );
  const handleReset = useCardGameSession(game.startMatch, game.resetToLobby, props.onExitToLobby);
  return (
    <>
      <MahjongTable
        restartButton={replay.button}
        game={{ ...game, resetToLobby: handleReset }}
        settings={props.settings}
        balance={props.balance}
        onUpdateSettings={props.onUpdateSettings}
        onOpenRules={props.onOpenRules}
        onOpenTutorial={() => setTutorialModalOpen(true)}
        onOpenSettings={props.onOpenSettings}
        onOpenTrainer={props.onOpenTrainer}
      />
      {tutorialModalOpen && (
        <MahjongTutorialModal
          onStartCoachGame={() => {
            game.setTutorialMode(true);
            setTutorialModalOpen(false);
          }}
          onClose={() => setTutorialModalOpen(false)}
        />
      )}
      {props.trainerOpen && (
        <TrainerModal
          context="mahjong"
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
