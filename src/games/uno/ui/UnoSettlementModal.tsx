import { GameStreak } from '../../../ui/GameStreak';
import { Celebration } from '../../../ui/VfxOverlay';
import { UNO_SEAT_NAMES, type UnoSettlement } from '../engine/types';

export interface UnoSettlementModalProps {
  settlement: UnoSettlement;
  balance: number;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export function UnoSettlementModal({
  settlement,
  balance,
  onPlayAgain,
  onBackToLobby,
}: UnoSettlementModalProps) {
  const playerWon = settlement.winnerSeat === 0;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="UNO结算">
      <Celebration won={playerWon}/>
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            {playerWon ? '恭喜 UNO 获胜！' : `${UNO_SEAT_NAMES[settlement.winnerSeat]} 获胜`}
          </h2>
          <span className="hud-pill">
            当前积分 <strong>{balance}</strong>
          </span>
        </div>

        <div className="modal-body">
          <GameStreak />
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            计分公式：负方支付 <code>剩余牌面总分 × {settlement.scale}</code>
            {settlement.cheatMultiplier > 1 ? ` × 修改器${settlement.cheatMultiplier}` : ''}，赢家独得三家总和（严格零和）。
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>玩家</th>
                <th>剩余张数</th>
                <th>剩余牌面分</th>
                <th>总盈亏</th>
              </tr>
            </thead>
            <tbody>
              {settlement.seats.map((s) => (
                <tr key={s.seat}>
                  <td>{UNO_SEAT_NAMES[s.seat]}</td>
                  <td>{s.remainingCards} 张</td>
                  <td>{s.handPoints} 分</td>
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
