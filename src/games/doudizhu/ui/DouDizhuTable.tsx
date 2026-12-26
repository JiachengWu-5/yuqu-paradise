import { getRole, SEAT_NAMES } from '../engine/types';
import type { UseDouDizhuGameReturn } from '../hooks/useDouDizhuGame';
import { isAnyCheatActive, type AppSettings, type PowerMode } from '../../../platform/types';
import { soundEngine } from '../../../platform/soundEngine';
import { ActionBar } from './ActionBar';
import { CardCounterBar } from './CardCounterBar';
import { OpponentSeat } from './OpponentSeat';
import { PlayerHand } from './PlayerHand';
import { PlayingCard } from './PlayingCard';
import { SettlementModal } from './SettlementModal';

export interface DouDizhuTableProps {
  game: UseDouDizhuGameReturn;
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

export function DouDizhuTable({
  game,
  settings,
  balance,
  onUpdateSettings,
  onOpenRules,
  onOpenSettings,
  onOpenTrainer,
}: DouDizhuTableProps) {
  const { state } = game;
  const landlordDecided = state.landlordSeat !== null;
  const xray = settings.cheats.xrayVision;
  const cheatActive = isAnyCheatActive(settings.cheats);
  const playerRole = landlordDecided ? getRole(0, state.landlordSeat) : null;
  const rightRole = landlordDecided ? getRole(1, state.landlordSeat) : null;
  const leftRole = landlordDecided ? getRole(2, state.landlordSeat) : null;

  const displayStatusText =
    state.lastPlay && state.lastPlaySeat !== null
      ? `${SEAT_NAMES[state.lastPlaySeat]} · ${state.lastPlay.label}`
      : state.phase === 'bidding'
        ? `叫分阶段 (最高 ${state.highestBid} 分)`
        : state.phase === 'doubling'
          ? `${SEAT_NAMES[state.landlordSeat ?? 0]}成为地主 · 加倍中`
          : state.currentSeat === 0
            ? '轮到你自由出牌'
            : `${SEAT_NAMES[state.currentSeat]}思考中…`;

  return (
    <div className="table-layout safe-area">
      {/* Row 1: Top HUD */}
      <header className="hud-bar">
        <div className="hud-left">
          <button
            type="button"
            className="btn-chip"
            onClick={game.resetToLobby}
          >
            ← 大厅
          </button>
          <div className="bottom-cards-strip" aria-label="底牌">
            {state.bottomCards.map((c, idx) => (
              <PlayingCard
                key={c.id ?? idx}
                card={c}
                faceDown={!landlordDecided && !xray}
                size="tiny"
              />
            ))}
          </div>
          <span className="hud-pill">
            底分 <strong>{settings.baseScore}</strong> · 倍率{' '}
            <strong>×{state.highestBid > 0 ? game.tableMultiplier.tableMultiplier : settings.cheats.multiplierBoost}</strong>
          </span>
          {settings.scoringMode === 'dual' && (
            <span className="hud-pill">
              牌型奖 <strong>+{game.playerAccumulatedBonus}</strong>
            </span>
          )}
        </div>

        <div className="hud-right">
          <button
            type="button"
            className={`btn-chip ${settings.showCardCounter ? 'active' : ''}`}
            onClick={() =>
              onUpdateSettings({ showCardCounter: !settings.showCardCounter })
            }
          >
            记牌器
          </button>
          <button
            type="button"
            className="btn-chip"
            onClick={() =>
              onUpdateSettings({
                sortMode: settings.sortMode === 'rank' ? 'group' : 'rank',
              })
            }
          >
            {settings.sortMode === 'rank' ? '理牌:点数' : '理牌:牌型'}
          </button>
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
            title="开关背景音乐"
          >
            {settings.bgmEnabled ? '🎵' : '🔇'}
          </button>
          <button
            type="button"
            className={`btn-chip ${settings.powerMode !== 'standard' ? 'active' : ''}`}
            onClick={() =>
              onUpdateSettings({ powerMode: POWER_NEXT[settings.powerMode] })
            }
            title="一键切换功耗模式"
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

      {/* Row 2: Card Counter Strip */}
      <div>
        {settings.showCardCounter && (
          <CardCounterBar
            myHand={state.hands[0]}
            playedCards={state.playedCards}
          />
        )}
      </div>

      {/* Row 3: Opponents + Center Trick Stage */}
      <main
        className={`table-stage ${
          game.banner &&
          (game.banner.text.includes('炸弹') || game.banner.text.includes('王炸'))
            ? 'table-shake'
            : ''
        }`}
      >
        {game.banner && (
          <div key={game.banner.id} className="effect-banner">
            {game.banner.text}
          </div>
        )}

        <OpponentSeat
          side="left"
          name="左家AI"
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
          <span className="center-status-pill">{displayStatusText}</span>
          <div
            key={state.lastPlay ? `trick-${state.turnNumber}` : 'trick-empty'}
            className={`trick-cards-row ${state.lastPlay ? 'card-slam' : ''}`}
          >
            {state.lastPlay ? (
              state.lastPlay.cards.map((c, idx) => (
                <div
                  key={c.id}
                  style={{ marginLeft: idx === 0 ? 0 : -20, zIndex: idx + 1 }}
                >
                  <PlayingCard card={c} size="compact" />
                </div>
              ))
            ) : (
              <span style={{ fontSize: 12, opacity: 0.55 }}>
                {state.phase === 'playing' ? '当前牌墩为空，可出任意合法牌型' : ''}
              </span>
            )}
          </div>
        </div>

        <OpponentSeat
          side="right"
          name="右家AI"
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
        <div className={`seat-badge ${game.isPlayerTurn && state.phase !== 'finished' ? 'active' : ''}`} style={{ padding: '4px 9px' }}>
          <div
            className={`seat-avatar ${playerRole === 'landlord' ? 'landlord' : playerRole === 'peasant' ? 'peasant' : ''}`}
            style={{ width: 26, height: 26, fontSize: 12 }}
          >
            {playerRole === 'landlord' ? '地' : playerRole === 'peasant' ? '农' : '我'}
          </div>
          <div className="seat-meta">
            <div className="seat-name-row" style={{ fontSize: 11 }}>
              <span>我</span>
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

        <div style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
          可滑动连选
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
          balance={balance}
          onPlayAgain={game.startMatch}
          onBackToLobby={game.resetToLobby}
        />
      )}
    </div>
  );
}
