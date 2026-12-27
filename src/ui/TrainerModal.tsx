import { useState } from 'react';
import { DEFAULT_CHEATS } from '../platform/storage';
import { isAnyCheatActive, type CheatSettings, type GameId } from '../platform/types';

export interface TrainerModalProps {
  context: 'lobby' | GameId;
  cheats: CheatSettings;
  balance: number;
  onUpdateCheats: (patch: Partial<CheatSettings>) => void;
  onSetBalance: (newBalance: number) => void;
  onForceDdzLead?: () => void;
  canForceDdzLead?: boolean;
  onSpecialAction?: () => void;
  specialActionLabel?: string;
  onClose: () => void;
}

const MULT_OPTIONS: Array<1 | 2 | 10 | 100> = [1, 2, 10, 100];
const DICE_OPTIONS: Array<0 | 1 | 2 | 3 | 4 | 5 | 6> = [0, 1, 2, 3, 4, 5, 6];

export function TrainerModal({
  context,
  cheats,
  balance,
  onUpdateCheats,
  onSetBalance,
  onForceDdzLead,
  canForceDdzLead = false,
  onSpecialAction,
  specialActionLabel,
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

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="作弊修改器">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">⚡ 单机作弊修改器 {anyActive ? '（已启用）' : ''}</h2>
          <button type="button" className="btn-chip" onClick={onClose}>完成</button>
        </div>

        <div className="modal-body">
          {/* 1. 透视眼 */}
          <section className="trainer-section">
            <div className="trainer-section-title">1. 透视眼（X-Ray）</div>
            <div className="config-row">
              <span>透视 AI 手牌 / 牌墙后6张 / UNO牌堆 / 蜘蛛暗牌 / 连连看高亮一对</span>
              <button
                type="button"
                className={`btn-chip ${cheats.xrayVision ? 'cheat-on' : ''}`}
                onClick={() => onUpdateCheats({ xrayVision: !cheats.xrayVision })}
              >
                {cheats.xrayVision ? '已开启透视' : '已关闭'}
              </button>
            </div>
          </section>

          {/* 2. 游戏专属定身/特技 */}
          <section className="trainer-section">
            <div className="trainer-section-title">2. 游戏专属外挂与控局</div>

            {onSpecialAction && specialActionLabel && (
              <div className="config-row">
                <span>当前游戏即时特技</span>
                <button
                  type="button"
                  className="btn btn-amber"
                  style={{ padding: '4px 12px', fontSize: 11 }}
                  onClick={() => { onSpecialAction(); onClose(); }}
                >
                  {specialActionLabel}
                </button>
              </div>
            )}

            {(context === 'lobby' || context === 'doudizhu') && (
              <>
                <div className="config-row">
                  <span>斗地主定身术（AI不出且不抢地主）</span>
                  <button type="button" className={`btn-chip ${cheats.ddzFreezeAi ? 'cheat-on' : ''}`} onClick={() => onUpdateCheats({ ddzFreezeAi: !cheats.ddzFreezeAi })}>
                    {cheats.ddzFreezeAi ? '定身中' : '已关闭'}
                  </button>
                </div>
                {context === 'doudizhu' && onForceDdzLead && (
                  <div className="config-row">
                    <span>斗地主即时控权（清空牌墩立刻归我出）</span>
                    <button type="button" className="btn btn-amber" style={{ padding: '4px 12px', fontSize: 11 }} disabled={!canForceDdzLead} onClick={() => { onForceDdzLead(); onClose(); }}>
                      立即接管
                    </button>
                  </div>
                )}
              </>
            )}

            {(context === 'lobby' || context === 'mahjong') && (
              <>
                <div className="config-row">
                  <span>麻将定身术（禁 AI 吃/碰/杠/胡玩家牌）</span>
                  <button type="button" className={`btn-chip ${cheats.mjFreezeAi ? 'cheat-on' : ''}`} onClick={() => onUpdateCheats({ mjFreezeAi: !cheats.mjFreezeAi })}>
                    {cheats.mjFreezeAi ? '定身中' : '已关闭'}
                  </button>
                </div>
                <div className="config-row">
                  <span>麻将强制点炮（听牌时AI优先喂胡）</span>
                  <button type="button" className={`btn-chip ${cheats.mjForceFeedWin ? 'cheat-on' : ''}`} onClick={() => onUpdateCheats({ mjForceFeedWin: !cheats.mjForceFeedWin })}>
                    {cheats.mjForceFeedWin ? '喂胡中' : '已关闭'}
                  </button>
                </div>
              </>
            )}

            {(context === 'lobby' || context === 'uno') && (
              <div className="config-row">
                <span>UNO 定身术（禁 AI 打 +2/+4/跳过/反转）</span>
                <button type="button" className={`btn-chip ${cheats.unoFreezeAi ? 'cheat-on' : ''}`} onClick={() => onUpdateCheats({ unoFreezeAi: !cheats.unoFreezeAi })}>
                  {cheats.unoFreezeAi ? '定身中' : '已关闭'}
                </button>
              </div>
            )}

            {(context === 'lobby' || context === 'xiangqi') && (
              <div className="config-row">
                <span>象棋定身术（AI 被动防守不吃车马炮）</span>
                <button type="button" className={`btn-chip ${cheats.xqFreezeAi ? 'cheat-on' : ''}`} onClick={() => onUpdateCheats({ xqFreezeAi: !cheats.xqFreezeAi })}>
                  {cheats.xqFreezeAi ? '定身中' : '已关闭'}
                </button>
              </div>
            )}

            {(context === 'lobby' || context === 'ludo' || context === 'monopoly') && (
              <div className="config-row">
                <span>🎯 遥控骰子（飞行棋 &amp; 大富翁通用）</span>
                <div className="chip-group">
                  {DICE_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`btn-chip ${cheats.diceControl === n ? (n > 0 ? 'cheat-on' : 'active') : ''}`}
                      onClick={() => onUpdateCheats({ diceControl: n })}
                    >
                      {n === 0 ? '随机' : `${n}点`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(context === 'lobby' || context === 'monopoly') && (
              <div className="config-row">
                <span>💰 大富翁神豪模式（资金保底¥5万 + 全局免租）</span>
                <button type="button" className={`btn-chip ${cheats.monopolyGodMode ? 'cheat-on' : ''}`} onClick={() => onUpdateCheats({ monopolyGodMode: !cheats.monopolyGodMode })}>
                  {cheats.monopolyGodMode ? '神豪开启' : '已关闭'}
                </button>
              </div>
            )}

            {(context === 'lobby' || context === 'match3') && (
              <div className="config-row">
                <span>♾️ 对对碰无限步数</span>
                <button type="button" className={`btn-chip ${cheats.match3InfiniteMoves ? 'cheat-on' : ''}`} onClick={() => onUpdateCheats({ match3InfiniteMoves: !cheats.match3InfiniteMoves })}>
                  {cheats.match3InfiniteMoves ? '已开启' : '已关闭'}
                </button>
              </div>
            )}

            {(context === 'lobby' || context === 'dressup') && (
              <div className="config-row">
                <span>👑 换装评分必得 SSS 满星</span>
                <button type="button" className={`btn-chip ${cheats.dressupPerfectScore ? 'cheat-on' : ''}`} onClick={() => onUpdateCheats({ dressupPerfectScore: !cheats.dressupPerfectScore })}>
                  {cheats.dressupPerfectScore ? '必得SSS' : '已关闭'}
                </button>
              </div>
            )}
          </section>

          {/* 3. 积分与倍率修改 */}
          <section className="trainer-section">
            <div className="trainer-section-title">3. 共享积分与倍率修改</div>
            <div className="config-row">
              <span>当前积分：<strong style={{ color: 'var(--gold-bright)' }}>{balance}</strong></span>
              <div className="chip-group">
                <button type="button" className="btn-chip" onClick={() => quickAdd(1000)}>+1,000</button>
                <button type="button" className="btn-chip" onClick={() => quickAdd(10000)}>+10,000</button>
                <button type="button" className="btn-chip" onClick={() => quickAdd(100000)}>+100,000</button>
              </div>
            </div>
            <div className="config-row">
              <span>自定义积分</span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input type="number" className="trainer-input" value={customBalance} onChange={(e) => setCustomBalance(e.target.value)} />
                <button type="button" className="btn btn-gold" style={{ padding: '4px 12px', fontSize: 11 }} onClick={applyCustomBalance}>修改</button>
              </div>
            </div>
            <div className="config-row">
              <span>结算倍率加成（十合一通用）</span>
              <div className="chip-group">
                {MULT_OPTIONS.map((m) => (
                  <button key={m} type="button" className={`btn-chip ${cheats.multiplierBoost === m ? (m > 1 ? 'cheat-on' : 'active') : ''}`} onClick={() => onUpdateCheats({ multiplierBoost: m })}>
                    ×{m}{m === 1 ? '正常' : ''}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={() => onUpdateCheats({ ...DEFAULT_CHEATS })} disabled={!anyActive}>全部恢复正常</button>
          <button type="button" className="btn btn-gold" onClick={onClose}>保存并返回</button>
        </div>
      </div>
    </div>
  );
}
