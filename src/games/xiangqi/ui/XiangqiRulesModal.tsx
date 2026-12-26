export interface XiangqiRulesModalProps {
  onClose: () => void;
}

export function XiangqiRulesModal({ onClose }: XiangqiRulesModalProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="中国象棋规则">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">中国象棋规则 · 计分说明</h2>
          <button type="button" className="btn-chip" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body" style={{ lineHeight: 1.55 }}>
          <div>• <strong>帅 / 将</strong>：九宫格内直走 1 格；<strong>将帅不可照面</strong>（同列之间无子相隔）。</div>
          <div>• <strong>仕 / 士</strong>：九宫格内斜走 1 格。</div>
          <div>• <strong>相 / 象</strong>：走“田”字且<strong>不能过河</strong>，田心有子则被<strong>塞象眼</strong>。</div>
          <div>• <strong>马 / 馬</strong>：走“日”字，邻格有子则被<strong>蹩马腿</strong>。</div>
          <div>• <strong>车 / 車</strong>：横竖直走不限格，遇子即止。</div>
          <div>• <strong>炮 / 砲</strong>：平时直走，吃子必须<strong>翻过恰好 1 个棋子（炮架）</strong>。</div>
          <div>• <strong>兵 / 卒</strong>：过河前只能向前 1 格；过河后可前、左、右 1 格（不可后退）。</div>
          <div>• <strong>结算</strong>：胜方获 <code>(底分×5 + 吃子奖励) × 速胜(&lt;40步×2) × 修改器倍率</code>；困毙与绝杀均判负。</div>
        </div>
      </div>
    </div>
  );
}
