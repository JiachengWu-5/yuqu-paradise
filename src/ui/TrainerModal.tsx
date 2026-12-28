import { useState } from 'react';
import { Coins, Dices, Eye, RotateCcw, SlidersHorizontal, Sparkles, Zap } from 'lucide-react';
import { DEFAULT_CHEATS } from '../platform/storage';
import { isAnyCheatActive, type CheatSettings, type GameId } from '../platform/types';
import { soundEngine } from '../platform/soundEngine';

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

const perGame = [
  ['doudizhu', 'ddzFreezeAi', '智斗鸟贼 · 对手停手', '对手不叫分，也不出牌'],
  ['mahjong', 'mjFreezeAi', '麻将 · 对手不抢牌', '对手不吃、碰、杠或胡你出的牌'],
  ['mahjong', 'mjForceFeedWin', '麻将 · 助攻', '听牌后，对手优先打出你需要的牌'],
  ['uno', 'unoFreezeAi', 'UNO · 免受攻击', '对手不出加牌、跳过或反转牌'],
  ['xiangqi', 'xqFreezeAi', '象棋 · 让子', '对手不吃车马炮，也不主动将军'],
  ['match3', 'match3InfiniteMoves', '翠鸟寻宝 · 无限步数', '交换宝石不扣步数'],
  ['monopoly', 'monopolyGodMode', '湿地大亨 · 资金保障', '掷骰时至少有五万元，免付协作费'],
] as const;
const xray: Partial<Record<TrainerModalProps['context'], string>> = {
  lobby: '显示对手手牌、隐藏牌或可配对图案',
  doudizhu: '显示对手手牌和底牌',
  mahjong: '显示对手手牌和牌墙末尾六张牌',
  uno: '显示对手手牌和牌堆',
  spider: '显示背面朝上的牌',
  lianliankan: '持续标出可连的一对图案',
};
function limit(value: number) {
  return Math.max(-99999999, Math.min(999999999, Math.round(value)));
}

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
  const [custom, setCustom] = useState(String(balance));
  const [money, setMoney] = useState(false);
  const isLobby = context === 'lobby';
  const dice = isLobby || context === 'ludo' || context === 'monopoly';
  const change = (v: number) => {
    const next = limit(v);
    onSetBalance(next);
    setCustom(String(next));
    soundEngine.playCoin();
  };
  const toggle = (key: keyof Omit<CheatSettings, 'diceControl' | 'multiplierBoost'>) => (
    <button
      type="button"
      className={'btn-chip' + (cheats[key] ? ' active' : '')}
      aria-pressed={cheats[key]}
      onClick={() => {
        soundEngine.playSelectTick();
        onUpdateCheats({ [key]: !cheats[key] });
      }}
    >
      {cheats[key] ? '已开启' : '已关闭'}
    </button>
  );
  const numeric = Number(custom);
  return (
    <div className="modal-backdrop" role="dialog" aria-modal aria-label="单机修改器">
      <div className="modal-card prefs trainer">
        <div className="modal-header">
          <h2 className="modal-title">
            <Zap />
            单机修改器
          </h2>
          <div className="pref-switch">
            <button type="button" aria-pressed={!money} onClick={() => setMoney(false)}>
              <SlidersHorizontal />
              玩法
            </button>
            <button type="button" aria-pressed={money} onClick={() => setMoney(true)}>
              <Coins />
              积分
            </button>
          </div>
          <button type="button" data-dismiss className="btn-chip" onClick={onClose}>
            完成
          </button>
        </div>
        <div className="modal-body" key={String(money)}>
          {!money ? (
            <div className="prefs-list">
              {onSpecialAction && specialActionLabel && (
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => {
                    onSpecialAction();
                    onClose();
                  }}
                >
                  <Sparkles />
                  {specialActionLabel.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim()}
                </button>
              )}
              {xray[context] && (
                <div className="config-row">
                  <span>
                    <b>
                      <Eye />
                      透视提示
                    </b>
                    <small>{xray[context]}</small>
                  </span>
                  {toggle('xrayVision')}
                </div>
              )}
              {dice && (
                <div className="config-row prefs-dice">
                  <span>
                    <b>
                      <Dices />
                      遥控骰子
                    </b>
                    <small>飞行棋和湿地大亨通用</small>
                  </span>
                  <div className="chip-group">
                    {([0, 1, 2, 3, 4, 5, 6] as const).map((n) => (
                      <button
                        type="button"
                        key={n}
                        aria-pressed={cheats.diceControl === n}
                        className={'btn-chip' + (cheats.diceControl === n ? ' active' : '')}
                        onClick={() => onUpdateCheats({ diceControl: n })}
                      >
                        {n === 0 ? '随机' : n + '点'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {perGame.map(
                ([game, key, title, description]) =>
                  (isLobby || game === context) && (
                    <div className="config-row" key={key}>
                      <span>
                        <b>{title}</b>
                        <small>{description}</small>
                      </span>
                      {toggle(key)}
                    </div>
                  ),
              )}
              {context === 'doudizhu' && onForceDdzLead && (
                <div className="config-row">
                  <span>
                    <b>接管出牌权</b>
                    <small>清空牌墩，立即轮到你出牌</small>
                  </span>
                  <button
                    type="button"
                    className="btn-chip active"
                    disabled={!canForceDdzLead}
                    onClick={() => {
                      onForceDdzLead();
                      onClose();
                    }}
                  >
                    立即接管
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="prefs-list">
              <div className="config-row">
                <span>
                  <b>大厅积分 {balance.toLocaleString('en-US')}</b>
                </span>
                <div className="chip-group">
                  {[1000, 10000, 100000].map((n) => (
                    <button type="button" className="btn-chip" key={n} onClick={() => change(balance + n)}>
                      +{n.toLocaleString('en-US')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="config-row">
                <span>
                  <b>自定义积分</b>
                </span>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (custom && Number.isFinite(numeric)) change(numeric);
                  }}
                >
                  <input
                    type="number"
                    inputMode="numeric"
                    className="trainer-input"
                    aria-label="自定义积分"
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn-chip active"
                    disabled={!custom || !Number.isFinite(numeric) || numeric === balance}
                  >
                    修改
                  </button>
                </form>
              </div>
              <div className="config-row">
                <span>
                  <b>结算倍率</b>
                  <small>提高积分奖励和扣分数额</small>
                </span>
                <div className="chip-group">
                  {([1, 2, 10, 100] as const).map((n) => (
                    <button
                      type="button"
                      key={n}
                      aria-pressed={cheats.multiplierBoost === n}
                      className={'btn-chip' + (cheats.multiplierBoost === n ? ' active' : '')}
                      onClick={() => onUpdateCheats({ multiplierBoost: n })}
                    >
                      ×{n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="modal-footer prefs-footer">
          <span>{isAnyCheatActive(cheats) ? '修改已生效' : '使用原始规则'}</span>
          <button
            type="button"
            className="btn-chip"
            onClick={() => onUpdateCheats({ ...DEFAULT_CHEATS })}
            disabled={!isAnyCheatActive(cheats)}
          >
            <RotateCcw />
            恢复全部规则
          </button>
        </div>
      </div>
    </div>
  );
}
