import { GameStreak } from '../../../ui/GameStreak';
import { Celebration } from '../../../ui/VfxOverlay';
import type { XqSettlement } from '../engine/types';

export interface XiangqiSettlementModalProps {
  settlement: XqSettlement;
  balance: number;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

const REASON_LABEL: Record<XqSettlement['reason'], string> = {
  checkmate: '绝杀',
  stalemate: '困毙',
  resign: '认输',
  draw_60: '60步无吃子和棋',
};

export function XiangqiSettlementModal({
  settlement,
  balance,
  onPlayAgain,
  onBackToLobby,
}: XiangqiSettlementModalProps) {
  const title =
    settlement.winner === 'red'
      ? `红方胜 · ${REASON_LABEL[settlement.reason]}`
      : settlement.winner === 'draw'
        ? `和棋 · ${REASON_LABEL[settlement.reason]}`
        : `黑方胜 · ${REASON_LABEL[settlement.reason]}`;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="象棋结算">
      <Celebration won={settlement.winner === 'red'}/>
      <div className="modal-card" style={{ width: 'min(480px, 94vw)' }}>
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <span className="hud-pill">
            当前积分 <strong>{balance}</strong>
          </span>
        </div>

        <div className="modal-body">
          <GameStreak />
          <table className="data-table">
            <tbody>
              <tr>
                <td>总步数</td>
                <td>{settlement.plies} 步</td>
              </tr>
              <tr>
                <td>底分局分</td>
                <td>{settlement.baseScore * 5} 分</td>
              </tr>
              <tr>
                <td>吃子奖励</td>
                <td>+{settlement.materialBonus} 分</td>
              </tr>
              {settlement.fastFactor > 1 && (
                <tr>
                  <td>速胜奖励（&lt;40步）</td>
                  <td className="delta-pos">×{settlement.fastFactor}</td>
                </tr>
              )}
              {settlement.cheatMultiplier > 1 && (
                <tr>
                  <td>修改器倍率</td>
                  <td className="delta-pos">×{settlement.cheatMultiplier}</td>
                </tr>
              )}
              <tr>
                <td><strong>本局盈亏</strong></td>
                <td className={settlement.netDelta >= 0 ? 'delta-pos' : 'delta-neg'}>
                  <strong>
                    {settlement.netDelta >= 0 ? `+${settlement.netDelta}` : settlement.netDelta}
                  </strong>
                </td>
              </tr>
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
