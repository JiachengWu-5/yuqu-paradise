import { useState } from 'react';
import { COMBO_BONUS_RULES } from '../engine/scoring';

export interface RulesModalProps {
  onClose: () => void;
}

type RulesTab = 'combos' | 'scoring' | 'tech';

const COMBO_LIST = [
  ['单牌', '任意 1 张牌，大小：3<4<…<A<2<小王<大王'],
  ['对子', '点数相同的 2 张牌（如 5-5）'],
  ['三张 / 三带一 / 三带二', '3 张同点，可单出或带 1 张单牌 / 1 对牌'],
  ['顺子', '5 张及以上连续单牌，仅限 3~A（不含 2 和王）'],
  ['连对', '3 对及以上连续对子，仅限 3~A'],
  ['飞机 / 飞机带翅膀', '2 组及以上连续三张（3~A），可带同数量单牌或对子'],
  ['四带二 / 四带两对', '4 张同点 + 2 张单牌 或 2 组对子（不是炸弹）'],
  ['炸弹', '4 张同点牌，压制所有非炸弹牌型，牌桌倍率 ×2'],
  ['王炸 (火箭)', '大王 + 小王，最大牌型，牌桌倍率 ×2'],
];

export function RulesModal({ onClose }: RulesModalProps) {
  const [tab, setTab] = useState<RulesTab>('combos');

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="规则说明">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">智斗鸟贼规则 · 积分 · 省电设计</h2>
          <button type="button" className="btn-chip" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body">
          <div className="tabs-row">
            <button
              type="button"
              className={`btn-chip ${tab === 'combos' ? 'active' : ''}`}
              onClick={() => setTab('combos')}
            >
              牌型与规则
            </button>
            <button
              type="button"
              className={`btn-chip ${tab === 'scoring' ? 'active' : ''}`}
              onClick={() => setTab('scoring')}
            >
              积分与倍率表
            </button>
            <button
              type="button"
              className={`btn-chip ${tab === 'tech' ? 'active' : ''}`}
              onClick={() => setTab('tech')}
            >
              AI 与省电说明
            </button>
          </div>

          {tab === 'combos' && (
            <>
              <div className="ddz-roles">
                <strong>三位护鸟员分头行动，比一比谁能先救出被困的鸟。</strong>
                沿用斗地主玩法。叫分最高者担任领队，拿到三张底牌并先出牌。另两人结为搭档。领队先出完牌则独胜，搭档中任意一人先出完牌则两人同胜。
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>牌型</th>
                    <th>规则说明</th>
                  </tr>
                </thead>
                <tbody>
                  {COMBO_LIST.map(([name, desc]) => (
                    <tr key={name}>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--gold-bright)', fontWeight: 700 }}>
                        {name}
                      </td>
                      <td>{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {tab === 'scoring' && (
            <>
              <div style={{ background: 'var(--surface-soft)', padding: '7px 10px', borderRadius: 8 }}>
                每位搭档的输赢单独计算。
                <strong>积分 = 底分 × 叫分 × 炸弹和王炸倍率 × 春天或反春倍率 × 领队加倍 × 该搭档加倍</strong>
                。每次炸弹、王炸、春天或反春都翻倍。领队的积分变动与两名搭档的总和等额反向。
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                开启「双轨积分」后，打出以下特殊牌型还会按动作额外发放奖励分（可在设置中切换回纯经典倍率）：
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>牌型</th>
                    <th>动作奖励分</th>
                    <th>倍率加成</th>
                    <th>示例</th>
                  </tr>
                </thead>
                <tbody>
                  {COMBO_BONUS_RULES.map((rule) => (
                    <tr key={rule.comboType}>
                      <td style={{ fontWeight: 700 }}>{rule.name}</td>
                      <td className="delta-pos">{rule.formulaText}</td>
                      <td>{rule.multiplierNote}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{rule.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {tab === 'tech' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, lineHeight: 1.55 }}>
              <div>
                <strong style={{ color: 'var(--gold-bright)' }}>
                  三档离线智能 AI（参考 DouZero / RLCard 牌型空间）
                </strong>
                <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                  <li>
                    <strong>新手</strong>：贪心最小压牌，适合轻松体验与练手。
                  </li>
                  <li>
                    <strong>进阶</strong>：基于最优手牌拆解评估得失，保护队友、警惕报单报双。
                  </li>
                  <li>
                    <strong>大师</strong>
                    ：绝不偷看暗牌，结合记牌器统计、必胜序列判断、顶牌拦截领队、配合队友出牌及限时 12ms 残局
                    Alpha-Beta 采样搜索。
                  </li>
                </ul>
              </div>
              <div>
                <strong style={{ color: 'var(--gold-bright)' }}>低功耗省电架构</strong>
                <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                  <li>事件驱动渲染：无 60fps 持续游戏主循环，静止时 CPU/GPU 帧率归零。</li>
                  <li>OLED 极省模式：纯黑底色（#000000）+ 零阴影零动画，显著降低屏幕功耗。</li>
                  <li>后台自动挂起：切后台立刻冻结 AI 计时器，音效引擎空闲 2.5 秒自动休眠。</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
