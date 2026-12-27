import { MONOPOLY_TILES, tileToGridPos } from '../engine/boardData';
import { computeTileRent, type MonopolyState } from '../engine/monopolyEngine';
import { DiceSvg } from '../../../ui/DiceSvg';

export interface MonopolyBoardProps {
  state: MonopolyState;
  onClickTile: (tileIndex: number) => void;
}

const LEVEL_BADGE = ['', '🏠', '🏬', '🏙️'];
const PAWN_SHORT: Record<number, string> = {
  0: '我',
  1: '沈',
  2: '林',
  3: '唐',
};

export function MonopolyBoard({ state, onClickTile }: MonopolyBoardProps) {
  const isPickingTile =
    state.turnPhase === 'await_airport' ||
    state.turnPhase === 'await_roadblock_target' ||
    state.turnPhase === 'await_demolish_target';

  const human = state.players[0];
  const activePlayer = state.players[state.currentPlayer];

  return (
    <div className="mp-board-grid" aria-label="大富翁32格中国地标棋盘">
      {MONOPOLY_TILES.map((tile) => {
        const pos = tileToGridPos(tile.index);
        const prop = state.properties[tile.index];
        const owner = prop?.owner !== null && prop?.owner !== undefined ? state.players[prop.owner] : null;
        const hasBlock = state.roadblocks.includes(tile.index);
        const tokensHere = state.players.filter((p) => !p.bankrupt && p.position === tile.index);
        const rent = prop?.owner !== null && prop?.owner !== undefined ? computeTileRent(state, tile.index) : 0;

        const isActiveTile = activePlayer && !activePlayer.bankrupt && activePlayer.position === tile.index;
        const hasHuman = !human.bankrupt && human.position === tile.index;

        const isTargetable =
          state.turnPhase === 'await_airport' ||
          state.turnPhase === 'await_roadblock_target' ||
          (state.turnPhase === 'await_demolish_target' && prop?.owner !== null && prop?.owner !== undefined && prop.owner !== 0);

        return (
          <button
            key={tile.index}
            type="button"
            style={{ gridRow: pos.row, gridColumn: pos.col }}
            className={`mp-tile ${tile.kind} ${isTargetable ? 'targetable' : ''} ${prop?.mortgaged ? 'mortgaged' : ''} ${isActiveTile ? 'is-active-tile' : ''} ${hasHuman ? 'has-human' : ''}`}
            onClick={() => isPickingTile && isTargetable && onClickTile(tile.index)}
            title={tile.name}
          >
            {tile.kind === 'property' && (
              <span className="mp-tile-bar" style={{ background: tile.color }} />
            )}
            <span className="mp-tile-name">{tile.shortName}</span>
            {tile.kind === 'property' && (
              <span className="mp-tile-sub">
                {owner ? (
                  <>
                    <span className="mp-owner-dot" style={{ background: owner.color }} />
                    {LEVEL_BADGE[prop!.level] || ''}¥{rent}
                  </>
                ) : (
                  `¥${tile.price}`
                )}
              </span>
            )}
            {tile.kind === 'start' && <span className="mp-tile-sub" style={{ color: '#fde047' }}>+2000</span>}
            {tile.kind === 'jackpot' && <span className="mp-tile-sub" style={{ color: '#fbbf24' }}>彩池</span>}
            {tile.kind === 'airport' && <span className="mp-tile-sub">✈️</span>}
            {tile.kind === 'shop' && <span className="mp-tile-sub">🛍️</span>}
            {tile.kind === 'jail' && <span className="mp-tile-sub">♨️</span>}
            {tile.kind === 'chance' && <span className="mp-tile-sub" style={{ color: '#38bdf8' }}>？</span>}
            {tile.kind === 'destiny' && <span className="mp-tile-sub" style={{ color: '#c084fc' }}>★</span>}
            {tile.kind === 'tax' && <span className="mp-tile-sub" style={{ color: '#fca5a5' }}>-{tile.taxAmount}</span>}

            {hasBlock && <span className="mp-roadblock">🚧</span>}

            {tokensHere.length > 0 && (
              <div className={`mp-tokens-wrap ${tokensHere.length === 1 ? 'single' : 'cluster'}`}>
                {tokensHere.map((p) => (
                  <span
                    key={p.id}
                    className={`mp-token ${state.currentPlayer === p.id ? 'active' : ''} ${p.id === 0 ? 'is-me' : ''}`}
                    style={{ background: p.color }}
                    title={`${p.name}（${tile.name}）`}
                  >
                    {PAWN_SHORT[p.id] ?? p.avatar}
                  </span>
                ))}
              </div>
            )}
          </button>
        );
      })}

      {/* Center Hub (rows 2..8, cols 2..8) */}
      <div className="mp-center-hub">
        <div className="mp-jackpot-box">
          <span className="mp-jackpot-label">🎰 股神彩池</span>
          <span className="mp-jackpot-val">¥{state.jackpot.toLocaleString()}</span>
        </div>

        <div className="mp-my-loc-pill">
          📍 我的位置：<strong>{MONOPOLY_TILES[human.position].name}</strong>
        </div>

        <div className="mp-turn-badge">
          回合 <strong>{state.turnNumber}/{state.maxTurns}</strong> ·{' '}
          <span style={{ color: activePlayer.color, fontWeight: 800 }}>
            ● {activePlayer.name}
          </span>
        </div>

        <div className="mp-center-event">
          {state.activeCard ? (
            <div className="mp-card-popup">
              <div className="mp-card-kind">{state.activeCard.kind === 'chance' ? '机会卡' : '命运卡'}</div>
              <strong>{state.activeCard.card.title}</strong>
              <span>{state.activeCard.card.desc}</span>
            </div>
          ) : (
            <div className="mp-event-text">{state.lastEvent}</div>
          )}
        </div>

        <div className="mp-dice-strip">
          {state.lastDice.length > 0 ? (
            state.lastDice.map((d, i) => <DiceSvg key={i} value={d} size={34} />)
          ) : (
            <DiceSvg value={null} size={32} />
          )}
        </div>
      </div>
    </div>
  );
}
