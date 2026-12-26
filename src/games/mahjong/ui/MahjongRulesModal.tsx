import { useState } from 'react';
import { MAHJONG_FAN_TABLE } from '../engine/hu';

export interface MahjongRulesModalProps {
  onClose: () => void;
}

export function MahjongRulesModal({ onClose }: MahjongRulesModalProps) {
  const [tab, setTab] = useState<'basic' | 'fans' | 'trainer'>('fans');

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="麻将规则说明">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">经典大众麻将规则 · 番型积分表</h2>
          <button type="button" className="btn-chip" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body">
          <div className="tabs-row">
            <button
              type="button"
              className={`btn-chip ${tab === 'basic' ? 'active' : ''}`}
              onClick={() => setTab('basic')}
            >
              基本规则
            </button>
            <button
              type="button"
              className={`btn-chip ${tab === 'fans' ? 'active' : ''}`}
              onClick={() => setTab('fans')}
            >
              番型积分表
            </button>
            <button
              type="button"
              className={`btn-chip ${tab === 'trainer' ? 'active' : ''}`}
              onClick={() => setTab('trainer')}
            >
              AI 与修改器
            </button>
          </div>

          {tab === 'basic' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, lineHeight: 1.55 }}>
              <div>• 共 136 张牌：万 / 筒 / 条（1~9 各 4 张）+ 东南西北 + 中發白。</div>
              <div>• 操作优先级：<strong>胡 ＞ 杠 ＞ 碰 ＞ 吃</strong>（仅可吃上家打出的序数牌）。</div>
              <div>• 点击一次手牌抬起预览（若打出后可听牌会显示绿色「听」角标与听牌列表），再点一次或点「打出」出牌。</div>
              <div>• 结算规则：<strong>自摸</strong>三家各付 1 份（<code>底分 × 总番 × 修改器倍率</code>）；<strong>点炮/抢杠胡</strong>放炮者付 2 份。</div>
              <div>• 杠分实时累计：<strong>暗杠</strong>三家各付 <code>2 × 底分</code>，<strong>明杠/加杠</strong>三家各付 <code>1 × 底分</code>（严格零和）。</div>
            </div>
          )}

          {tab === 'fans' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>番型</th>
                  <th>番数</th>
                  <th>说明</th>
                </tr>
              </thead>
              <tbody>
                {MAHJONG_FAN_TABLE.map((f) => (
                  <tr key={f.name}>
                    <td style={{ whiteSpace: 'nowrap', fontWeight: 700, color: 'var(--gold-bright)' }}>
                      {f.name}
                    </td>
                    <td className="delta-pos">{f.fan} 番</td>
                    <td>{f.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'trainer' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, lineHeight: 1.55 }}>
              <div>
                <strong style={{ color: 'var(--gold-bright)' }}>向听数 + 进张数 AI</strong>：实时计算标准型 / 七小对 / 十三幺最小向听数与有效进张（Ukeire），并自动评估听牌、暗杠、加杠与抢杠胡。
              </div>
              <div>
                <strong style={{ color: 'var(--gold-bright)' }}>单机修改器功能</strong>：
                <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                  <li><strong>透视眼</strong>：直接看到三家 AI 暗手与牌墙接下来 6 张牌。</li>
                  <li><strong>定身术</strong>：禁止 AI 吃、碰、杠、胡你打出的牌。</li>
                  <li><strong>强制点炮</strong>：你进入听牌后，只要 AI 手里握有你的胡牌张，就会立刻打给你点炮！</li>
                  <li><strong>积分/倍率修改</strong>：随时修改余额与 <code>×2 / ×10 / ×100</code> 倍率加成。</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
