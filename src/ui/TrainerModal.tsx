import { useState } from 'react';
import { DEFAULT_CHEATS } from '../platform/storage';
import { isAnyCheatActive, type CheatSettings } from '../platform/types';

export interface TrainerModalProps {
  context: 'lobby' | 'doudizhu' | 'mahjong' | 'uno' | 'xiangqi';
  cheats: CheatSettings;
  balance: number;
  onUpdateCheats: (patch: Partial<CheatSettings>) => void;
  onSetBalance: (newBalance: number) => void;
  onForceDdzLead?: () => void;
  canForceDdzLead?: boolean;
  onClose: () => void;
}

const MULT_OPTIONS: Array<1 | 2 | 10 | 100> = [1, 2, 10, 100];

export function TrainerModal({
  context,
  cheats,
  balance,
  onUpdateCheats,
  onSetBalance,
  onForceDdzLead,
  canForceDdzLead = false,
  onClose,
}: TrainerModalProps) {
  const [customBalance, setCustomBalance] = useState(String(balance));
  const anyActive = isAnyCheatActive(cheats);

  const applyCustomBalance = () => {
    const num = Number(customBalance.trim());
    if (!Number.isFinite(num)) return;
    const rounded = Math.round(num);
    onSetBalance(rounded);
    setCustomBalance(String(rounded));
  };

  const quickAdd = (delta: number) => {
    const next = balance + delta;
    onSetBalance(next);
    setCustomBalance(String(next));
  };

  const resetAllCheats = () => {
    onUpdateCheats({ ...DEFAULT_CHEATS });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="作弊修改器">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            ⚡ 单机作弊修改器 {anyActive ? '（已启用）' : ''}
          </h2>
          <button type="button" className="btn-chip" onClick={onClose}>
            完成
          </button>
        </div>

        <div className="modal-body">
          {/* 1. 透视眼 */}
          <section className="trainer-section">
            <div className="trainer-section-title">1. 透视眼（X-Ray）</div>
            <div className="config-row">
              <span>透视所有 AI 手牌 + 底牌 / 牌墙后6张 / UNO牌堆前5张</span>
              <button
                type="button"
                className={`btn-chip ${cheats.xrayVision ? 'cheat-on' : ''}`}
                onClick={() =>
                  onUpdateCheats({ xrayVision: !cheats.xrayVision })
                }
              >
                {cheats.xrayVision ? '已开启透视' : '已关闭'}
              </button>
            </div>
          </section>

          {/* 2. 定身术 / 控局 */}
          <section className="trainer-section">
            <div className="trainer-section-title">2. 定身术 / 控局</div>

            {(context === 'lobby' || context === 'doudizhu') && (
              <>
                <div className="config-row">
                  <span>斗地主定身术（AI强制不出、不抢地主）</span>
                  <button
                    type="button"
                    className={`btn-chip ${cheats.ddzFreezeAi ? 'cheat-on' : ''}`}
                    onClick={() =>
                      onUpdateCheats({ ddzFreezeAi: !cheats.ddzFreezeAi })
                    }
                  >
                    {cheats.ddzFreezeAi ? '定身中' : '已关闭'}
                  </button>
                </div>
                {context === 'doudizhu' && onForceDdzLead && (
                  <div className="config-row">
                    <span>斗地主即时控权（清空当前牌墩立刻归我出牌）</span>
                    <button
                      type="button"
                      className="btn btn-amber"
                      style={{ padding: '4px 12px', fontSize: 11 }}
                      disabled={!canForceDdzLead}
                      onClick={() => {
                        onForceDdzLead();
                        onClose();
                      }}
                    >
                      立即接管牌权
                    </button>
                  </div>
                )}
              </>
            )}

            {(context === 'lobby' || context === 'mahjong') && (
              <>
                <div className="config-row">
                  <span>麻将定身术（禁 AI 吃/碰/杠/胡我打出的牌）</span>
                  <button
                    type="button"
                    className={`btn-chip ${cheats.mjFreezeAi ? 'cheat-on' : ''}`}
                    onClick={() =>
                      onUpdateCheats({ mjFreezeAi: !cheats.mjFreezeAi })
                    }
                  >
                    {cheats.mjFreezeAi ? '定身中' : '已关闭'}
                  </button>
                </div>
                <div className="config-row">
                  <span>麻将强制点炮（我听牌时，AI 若持胡牌张立即打出）</span>
                  <button
                    type="button"
                    className={`btn-chip ${cheats.mjForceFeedWin ? 'cheat-on' : ''}`}
                    onClick={() =>
                      onUpdateCheats({ mjForceFeedWin: !cheats.mjForceFeedWin })
                    }
                  >
                    {cheats.mjForceFeedWin ? '已开启喂胡' : '已关闭'}
                  </button>
                </div>
              </>
            )}

            {(context === 'lobby' || context === 'uno') && (
              <div className="config-row">
                <span>UNO 定身术（禁止 AI 打出 +2/+4/跳过/反转 攻击牌）</span>
                <button
                  type="button"
                  className={`btn-chip ${cheats.unoFreezeAi ? 'cheat-on' : ''}`}
                  onClick={() =>
                    onUpdateCheats({ unoFreezeAi: !cheats.unoFreezeAi })
                  }
                >
                  {cheats.unoFreezeAi ? '定身中' : '已关闭'}
                </button>
              </div>
            )}

            {(context === 'lobby' || context === 'xiangqi') && (
              <div className="config-row">
                <span>象棋定身术（AI 被动防守，不吃车马炮、不将军）</span>
                <button
                  type="button"
                  className={`btn-chip ${cheats.xqFreezeAi ? 'cheat-on' : ''}`}
                  onClick={() =>
                    onUpdateCheats({ xqFreezeAi: !cheats.xqFreezeAi })
                  }
                >
                  {cheats.xqFreezeAi ? '定身中' : '已关闭'}
                </button>
              </div>
            )}
          </section>

          {/* 3. 积分与倍率修改 */}
          <section className="trainer-section">
            <div className="trainer-section-title">3. 积分与倍率修改</div>
            <div className="config-row">
              <span>
                当前积分：<strong style={{ color: 'var(--gold-bright)' }}>{balance}</strong>
              </span>
              <div className="chip-group">
                <button
                  type="button"
                  className="btn-chip"
                  onClick={() => quickAdd(1000)}
                >
                  +1,000
                </button>
                <button
                  type="button"
                  className="btn-chip"
                  onClick={() => quickAdd(10000)}
                >
                  +10,000
                </button>
                <button
                  type="button"
                  className="btn-chip"
                  onClick={() => quickAdd(100000)}
                >
                  +100,000
                </button>
              </div>
            </div>

            <div className="config-row">
              <span>自定义积分</span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input
                  type="number"
                  className="trainer-input"
                  value={customBalance}
                  onChange={(e) => setCustomBalance(e.target.value)}
                  aria-label="自定义积分数值"
                />
                <button
                  type="button"
                  className="btn btn-gold"
                  style={{ padding: '4px 12px', fontSize: 11 }}
                  onClick={applyCustomBalance}
                >
                  立即修改
                </button>
              </div>
            </div>

            <div className="config-row">
              <span>结算倍率加成（四合一全部游戏通用）</span>
              <div className="chip-group">
                {MULT_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`btn-chip ${cheats.multiplierBoost === m ? (m > 1 ? 'cheat-on' : 'active') : ''}`}
                    onClick={() => onUpdateCheats({ multiplierBoost: m })}
                  >
                    ×{m}
                    {m === 1 ? ' 正常' : ''}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={resetAllCheats}
            disabled={!anyActive}
          >
            全部恢复正常
          </button>
          <button type="button" className="btn btn-gold" onClick={onClose}>
            保存并返回
          </button>
        </div>
      </div>
    </div>
  );
}
