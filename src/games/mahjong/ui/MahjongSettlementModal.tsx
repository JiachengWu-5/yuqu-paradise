import { GameStreak } from '../../../ui/GameStreak';
import { Celebration } from '../../../ui/VfxOverlay';
import {
  MJ_SEAT_NAMES,
  type MahjongSettlement,
  type Meld,
  type Tile,
} from '../engine/types';
import { MahjongTile } from './MahjongTile';

export interface MahjongSettlementModalProps {
  settlement: MahjongSettlement;
  melds: Meld[];
  winningHand: Tile[];
  balance: number;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export function MahjongSettlementModal({
  settlement,
  melds,
  winningHand,
  balance,
  onPlayAgain,
  onBackToLobby,
}: MahjongSettlementModalProps) {
  const isDraw = settlement.winType === 'draw';
  const playerWon = settlement.winnerSeat === 0;
  const winTypeLabel =
    settlement.winType === 'self_draw'
      ? '自摸'
      : settlement.winType === 'rob_kong'
        ? '抢杠胡'
        : settlement.winType === 'discard'
          ? '点炮胡'
          : '流局';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="麻将结算">
      <Celebration won={playerWon}/>
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            {isDraw
              ? '流局（荒庄）'
              : playerWon
                ? `恭喜胡牌 · ${winTypeLabel}`
                : `${MJ_SEAT_NAMES[settlement.winnerSeat!]} ${winTypeLabel}`}
          </h2>
          <span className="hud-pill">
            当前积分 <strong>{balance}</strong>
          </span>
        </div>

        <div className="modal-body">
          <GameStreak />
          {!isDraw && settlement.huResult && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
                {melds.map((m, i) => (
                  <div key={i} className="mj-meld-group" style={{ marginRight: 4 }}>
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
                {winningHand.map((t) => (
                  <MahjongTile
                    key={t.id}
                    tile={t}
                    size="tiny"
                    highlight={settlement.winningTile?.id === t.id}
                  />
                ))}
              </div>

              <div
                style={{
                  background: 'var(--surface-soft)',
                  borderRadius: 10,
                  padding: '7px 10px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  alignItems: 'center',
                }}
              >
                {settlement.huResult.fans.map((f, idx) => (
                  <span key={`${f.name}-${idx}`} className="btn-chip active">
                    {f.name} {f.fan}番
                  </span>
                ))}
                <strong style={{ marginLeft: 'auto', color: 'var(--gold-bright)' }}>
                  合计 {settlement.huResult.totalFan} 番
                  {settlement.cheatMultiplier > 1 ? ` × 修改器${settlement.cheatMultiplier}` : ''}
                </strong>
              </div>
            </>
          )}

          <table className="data-table">
            <thead>
              <tr>
                <th>玩家</th>
                <th>胡牌结算</th>
                <th>杠分</th>
                <th>总盈亏</th>
              </tr>
            </thead>
            <tbody>
              {settlement.seats.map((s) => (
                <tr key={s.seat}>
                  <td>{MJ_SEAT_NAMES[s.seat]}</td>
                  <td className={s.huDelta >= 0 ? 'delta-pos' : 'delta-neg'}>
                    {s.huDelta >= 0 ? `+${s.huDelta}` : s.huDelta}
                  </td>
                  <td className={s.kongDelta >= 0 ? 'delta-pos' : 'delta-neg'}>
                    {s.kongDelta >= 0 ? `+${s.kongDelta}` : s.kongDelta}
                  </td>
                  <td className={s.netDelta >= 0 ? 'delta-pos' : 'delta-neg'}>
                    {s.netDelta >= 0 ? `+${s.netDelta}` : s.netDelta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onBackToLobby}>
            返回大厅
          </button>
          <button type="button" className="btn btn-gold" onClick={onPlayAgain}>
            再来一局
          </button>
        </div>
      </div>
    </div>
  );
}
