export interface UnoRulesModalProps {
  onClose: () => void;
}

export function UnoRulesModal({ onClose }: UnoRulesModalProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="UNO规则说明">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">经典 UNO 规则 · 计分表</h2>
          <button type="button" className="btn-chip" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body" style={{ lineHeight: 1.55 }}>
          <div>• 共 <strong>108 张</strong> 官方牌：红黄绿蓝各 25 张（1×0、2×1~9、2×跳过/反转/+2）+ 4×万能变色 + 4×王牌+4。</div>
          <div>• <strong>出牌规则</strong>：出与桌面<strong>同色</strong>或<strong>同数字/同功能</strong>的牌，或随时打出万能牌 / 王牌+4。</div>
          <div>• <strong>叠加罚摸</strong>：遇到 +2 可再出 +2 或 +4 累加罚摸；遇到 +4 可继续出 +4 叠加！</div>
          <div>• <strong>喊 UNO!</strong>：手牌剩 1~2 张时记得点红色 <strong>UNO!</strong>；若有 AI 剩 1 张忘喊，可点 <strong>「抓漏喊+2」</strong> 罚它摸 2 张！</div>
          <div>• <strong>结算计分</strong>：数字牌按面值（0~9分），功能牌（禁/反转/+2）<strong>20 分</strong>，万能/+4 <strong>50 分</strong>。率先出完者赢得三家剩余手牌总分（×底分系数×修改器倍率）。</div>
        </div>
      </div>
    </div>
  );
}
