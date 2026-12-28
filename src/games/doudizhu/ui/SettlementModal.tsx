import { GameStreak } from '../../../ui/GameStreak';
import { BirdIcon } from '../../birds/BirdIcon';
import { Celebration } from '../../../ui/VfxOverlay';
import { getRole, SEAT_NAMES, type MatchSettlement } from '../engine/types';

export interface SettlementModalProps {
  settlement: MatchSettlement;
  balance: number;
  cast: number[];
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export function SettlementModal({
  settlement,
  cast,
  balance,
  onPlayAgain,
  onBackToLobby,
}: SettlementModalProps) {
  const landlordSeat = settlement.seats.find((s) => s.role === 'landlord')?.seat ?? 0;
  const playerRole = getRole(0, landlordSeat);
  const playerWon = playerRole === settlement.winnerRole;
  const { breakdown } = settlement;

  const factorParts = [`底分 ${breakdown.baseScore}`, `叫分 ×${breakdown.bidScore}`];
  if (breakdown.bombCount > 0) factorParts.push(`炸弹(${breakdown.bombCount}) ×${2 ** breakdown.bombCount}`);
  if (breakdown.rocketCount > 0)
    factorParts.push(`王炸(${breakdown.rocketCount}) ×${2 ** breakdown.rocketCount}`);
  if (breakdown.isSpring) factorParts.push('春天 ×2');
  if (breakdown.isAntiSpring) factorParts.push('反春 ×2');
  if (breakdown.cheatMultiplier > 1) {
    factorParts.push(`修改器 ×${breakdown.cheatMultiplier}`);
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="本局结算">
      <Celebration won={playerWon} />
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            {playerWon ? '救援成功' : '本局惜败'} · {settlement.winnerRole === 'landlord' ? '领队' : '搭档'}
            先解围
            {breakdown.isSpring && ' · 春天'}
            {breakdown.isAntiSpring && ' · 反春'}
          </h2>
          <span className="hud-pill">
            当前积分 <strong>{balance}</strong>
          </span>
        </div>

        <div className="modal-body">
          <GameStreak />
          <div
            style={{
              background: 'var(--surface-soft)',
              borderRadius: 10,
              padding: '7px 10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <span>本局倍率　{factorParts.join(' · ')}</span>
            <strong style={{ color: 'var(--gold-bright)' }}>台面总倍率 ×{breakdown.tableMultiplier}</strong>
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>玩家</th>
                <th>身份 / 加倍</th>
                <th>经典结算</th>
                <th>牌型动作奖</th>
                <th>总盈亏</th>
              </tr>
            </thead>
            <tbody>
              {settlement.seats.map((seat) => (
                <tr key={seat.seat}>
                  <td>
                    <span className="ddz-final">
                      <BirdIcon id={cast[seat.seat]} />
                      {SEAT_NAMES[seat.seat].replace('AI', '')}
                    </span>
                  </td>
                  <td>
                    {seat.role === 'landlord' ? '领队' : '搭档'}
                    {seat.doubleChoice > 1 ? ` ×${seat.doubleChoice}` : ''}
                  </td>
                  <td className={seat.classicDelta >= 0 ? 'delta-pos' : 'delta-neg'}>
                    {seat.classicDelta >= 0 ? `+${seat.classicDelta}` : seat.classicDelta}
                  </td>
                  <td>{settlement.scoringMode === 'dual' ? `+${seat.comboBonusDelta}` : '关闭'}</td>
                  <td className={seat.netDelta >= 0 ? 'delta-pos' : 'delta-neg'}>
                    {seat.netDelta >= 0 ? `+${seat.netDelta}` : seat.netDelta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {settlement.scoringMode === 'dual' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <strong style={{ color: 'var(--gold-bright)' }}>牌型动作奖励明细</strong>
              {settlement.seats.every((s) => s.bonusEvents.length === 0) ? (
                <span style={{ color: 'var(--text-muted)' }}>本局未触发特殊牌型奖励</span>
              ) : (
                settlement.seats.map((seat) =>
                  seat.bonusEvents.length > 0 ? (
                    <div
                      key={seat.seat}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 5,
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ minWidth: 52, color: 'var(--text-muted)' }}>
                        {SEAT_NAMES[seat.seat]}：
                      </span>
                      {seat.bonusEvents.map((ev, idx) => (
                        <span key={`${ev.turnNumber}-${idx}`} className="btn-chip active">
                          {ev.label} +{ev.points}
                        </span>
                      ))}
                    </div>
                  ) : null,
                )
              )}
            </div>
          )}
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
