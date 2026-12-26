import { tileLabel } from '../engine/tiles';
import { MJ_SEAT_NAMES, MJ_SEAT_WINDS, type Meld, type MjSeat } from '../engine/types';
import type { UseMahjongGameReturn } from '../hooks/useMahjongGame';
import { isAnyCheatActive, type AppSettings, type PowerMode } from '../../../platform/types';
import { soundEngine } from '../../../platform/soundEngine';
import { MahjongSettlementModal } from './MahjongSettlementModal';
import { MahjongTile } from './MahjongTile';

export interface MahjongTableProps {
  game: UseMahjongGameReturn;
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
  onUpdateSettings,
  onOpenRules,
  onOpenSettings,
  onOpenTrainer,
}: MahjongTableProps) {
  const { state } = game;
  const xray = settings.cheats.xrayVision;
  const cheatActive = isAnyCheatActive(settings.cheats);
  const selectedTile = game.selectedTileId
    ? state.hands[0].find((t) => t.id === game.selectedTileId)
    : undefined;
  const selectedTenpaiWaits = selectedTile
    ? game.tenpaiDiscards.get(selectedTile.kind)
    : undefined;

  const isPlayerDiscardTurn =
    state.phase === 'playing_discard' && state.currentSeat === 0 && !game.autoPlay;

  // Combined discard river (last 36 tiles shown neatly)
  const riverTiles: Array<{ id: string; tile: (typeof state.discards)[0][0]; seat: MjSeat }> = [];
  for (const s of [0, 1, 2, 3] as const) {
    for (const t of state.discards[s]) {
      riverTiles.push({ id: t.id, tile: t, seat: s });
    }
  }
  const latestDiscardId = state.lastDiscard?.tile.id ?? null;
  const peekWall = xray ? state.wall.slice(0, 6) : [];

  const renderOpponent = (seat: 1 | 2 | 3) => {
    const isActive = state.phase === 'playing_discard' && state.currentSeat === seat;
    const isDealer = state.dealerSeat === seat;
    return (
      <div className={`mj-opp-card ${isActive ? 'active' : ''}`}>
        <div className="mj-opp-head">
          <span className="mj-wind-dot">{MJ_SEAT_WINDS[seat]}</span>
          <strong>{MJ_SEAT_NAMES[seat]}</strong>
          {isDealer && <span className="mult-tag">庄</span>}
          <span className="count-pill">{state.hands[seat].length}张</span>
          {settings.cheats.mjFreezeAi && <span className="cheat-mini-tag">定</span>}
        </div>
        <MeldRow melds={state.melds[seat]} />
        {xray && (
          <div className="mj-xray-hand" aria-label={`${MJ_SEAT_NAMES[seat]}透视手牌`}>
            {state.hands[seat].map((t) => (
              <MahjongTile key={t.id} tile={t} size="tiny" />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mj-table-layout safe-area">
      {/* Row 1: Top HUD */}
      <header className="hud-bar">
        <div className="hud-left">
          <button type="button" className="btn-chip" onClick={game.resetToLobby}>
            ← 大厅
          </button>
          <span className="hud-pill">
            余牌 <strong>{state.wall.length}</strong>
          </span>
          <span className="hud-pill">
            底分 <strong>{state.baseScore}</strong>
            {state.cheatMultiplier > 1 && (
              <strong style={{ color: '#fda4af' }}> · ×{state.cheatMultiplier}</strong>
            )}
          </span>
          <span className="hud-pill">
            积分 <strong>{balance}</strong>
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

      {/* Row 2: X-Ray Wall Peek Strip (only when cheat ON) */}
      <div>
        {xray && peekWall.length > 0 && (
          <div className="mj-wall-peek" aria-label="牌墙透视">
            <span className="cheat-mini-tag">透视牌墙</span>
            {peekWall.map((t) => (
              <MahjongTile key={t.id} tile={t} size="tiny" />
            ))}
          </div>
        )}
      </div>

      {/* Row 3: 4-Player Table Stage */}
      <main
        className={`mj-stage ${
          game.banner &&
          (game.banner.includes('杠') ||
            game.banner.includes('胡') ||
            game.banner.includes('自摸'))
            ? 'table-shake'
            : ''
        }`}
      >
        {game.banner && (
          <div key={game.banner} className="effect-banner">
            {game.banner}
          </div>
        )}

        <div className="mj-opp-col">{renderOpponent(3)}</div>

        <div className="mj-center-col">
          <div className="mj-top-opp">{renderOpponent(2)}</div>
          <div className="mj-river-box">
            {riverTiles.length === 0 ? (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {state.currentSeat === 0 ? '请点击手牌打出' : `${MJ_SEAT_NAMES[state.currentSeat]}思考中…`}
              </span>
            ) : (
              riverTiles.slice(-36).map(({ id, tile }) => (
                <div
                  key={id}
                  className={id === latestDiscardId ? 'tile-slap' : undefined}
                >
                  <MahjongTile
                    tile={tile}
                    size="compact"
                    highlight={id === latestDiscardId}
                  />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mj-opp-col">{renderOpponent(1)}</div>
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
          {state.phase === 'claim_window' && game.playerClaims.length > 0 && !game.autoPlay ? (
            <>
              {game.playerClaims.map((opt, idx) => (
                <button
                  key={`${opt.type}-${opt.tileKind}-${idx}`}
                  type="button"
                  className={`btn ${opt.type === 'hu' ? 'btn-gold' : opt.type === 'kong' ? 'btn-danger' : 'btn-green'}`}
                  onClick={() => game.submitPlayerClaim(opt)}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => game.submitPlayerClaim('pass')}
              >
                过
              </button>
            </>
          ) : isPlayerDiscardTurn ? (
            <>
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
                className="btn btn-green"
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

      {/* Row 5: Player Melds + Hand */}
      <section className="mj-player-hand-row">
        <MeldRow melds={state.melds[0]} />
        <div className="mj-hand-tiles">
          {state.hands[0].map((t) => (
            <MahjongTile
              key={t.id}
              tile={t}
              size="normal"
              selected={game.selectedTileId === t.id}
              isLastDraw={t.id === state.lastDrawTileId && isPlayerDiscardTurn}
              tenpaiHint={isPlayerDiscardTurn && game.tenpaiDiscards.has(t.kind)}
              onClick={
                isPlayerDiscardTurn ? () => game.selectOrDiscardTile(t.id) : undefined
              }
            />
          ))}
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
