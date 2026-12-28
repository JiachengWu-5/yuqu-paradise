import { createContext, useContext, useState, type ReactNode } from 'react';
import { CircleHelp, X } from 'lucide-react';
const help = {
  俯冲: '进入后，打击和受到的攻击都变为 1.5 倍。切换至盘旋或打出回旋就会退出。反击不受影响。',
  盘旋: '鸟牌提供的护盾变为 1.4 倍。退出或切换至俯冲时获得 1 行动并抽 1 张。',
  归巢: '这张牌本战离开循环，在牌堆中可查看。下场战斗恢复，不影响永久牌组。',
  留枝: '回合结束仍留在手中。金雕最多蓄力三次，黑水鸡每轮积累反击。打出后重置蓄力。',
  状态: '捕鸟网花1点拆除，留手少抽1张。毒饵每张失3血。噪音使首张牌贵1点，回合末归巢。可用理羽或解结清除。',
  标记: '每次普通打击消耗 1 层，伤害 +4。连击逐段消耗，剩余层数保留到下回合。例如两层标记遇到三段 3 点打击，会打出 7、7、3。反击不消耗标记。',
  虚弱: '敌人下次攻击的每一段伤害降低约 42%，最低 1 点。整轮攻击只消耗 1 层。敌人蓄力或藏匿时不消耗。',
  反击: '本回合敌人攻击后，若你仍有体力，就反击一次，直接扣除敌方体力。完全挡下也能反击。敌人不攻击时不会触发，回合结束后清空。',
  护盾: '每 1 点护盾抵消 1 点伤害，余下的伤害扣体力。护盾不会挡住投饵、干扰等效果。我方下回合开始时重置护盾。',
  破盾: '先清空敌人当前全部护盾，再结算本次打击。不会阻止对手之后重新获得护盾。',
  双重: '下一张牌只付一次费用，效果施放两次。可与八哥复调叠加。多次获得双重不会累积，未使用会在回合结束时消失。',
  每击: '每一段打击都会获得加成。“本回合”在回合结束后消失，“本场”持续到这场战斗结束。反击不享受加成。',
  攻势: '敌人的攻击力加成，会持续到这场战斗结束。头上的意图已经计入这项加成。',
  模仿: '八哥复制本场上一张非八哥牌的效果，只支付八哥的费用。没有目标时获得 5 点护盾并抽 1 张牌。',
  行动: '左上角的数字是打出这张牌要先支付的行动点。招募不花行动点。牌面写的行动加成在出牌后获得。每回合通常重新获得 3 点。',
  抽牌: '从抽牌堆补充手牌，手牌上限 7 张。抽牌堆用完会重洗弃牌堆。本回合打过的牌要等回合结束后才会进入弃牌堆。',
  打击: '先扣敌人护盾，再扣体力。乘号后的数字是段数。每一段单独计算标记、每击加成和半血加伤。',
};
type Term = keyof typeof help;
type Detail = { term: Term; value?: string };
const Show = createContext<(d: Detail) => void>(() => {});
export function HelpLayer({ children }: { children: ReactNode }) {
  const [detail, show] = useState<Detail | null>(null);
  return (
    <Show.Provider value={show}>
      {children}
      {detail && (
        <div
          className="modal-backdrop rg-help-layer"
          role="dialog"
          aria-modal
          aria-label={detail.term + '说明'}
          onClick={() => show(null)}
        >
          <article className="modal-card rg-help" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{detail.term}</h2>
              <button className="btn-chip" data-dismiss autoFocus onClick={() => show(null)}>
                <X />
                关闭
              </button>
            </div>
            <div className="modal-body">
              {detail.value && <strong>{detail.value}</strong>}
              <p>{help[detail.term]}</p>
            </div>
          </article>
        </div>
      )}
    </Show.Provider>
  );
}
export function Tip({ term, children, value }: { term: Term; children?: ReactNode; value?: string }) {
  const show = useContext(Show);
  return (
    <u
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          show({ term, value });
        }
      }}
      className="rg-tip"
      aria-label={'查看' + term + '说明'}
      onClick={(e) => {
        e.stopPropagation();
        show({ term, value });
      }}
    >
      {children ?? term}
    </u>
  );
}
const terms = new RegExp('(' + Object.keys(help).join('|') + '|下张牌打两次|抽 [0-9]+ 张牌)', 'g');
export function Explain({ text }: { text: string }) {
  return (
    <>
      {text.split(terms).map((word, i) =>
        i % 2 ? (
          <Tip
            key={i}
            term={word === '下张牌打两次' ? '双重' : word.startsWith('抽') ? '抽牌' : (word as Term)}
          >
            {word}
          </Tip>
        ) : (
          word
        ),
      )}
    </>
  );
}
export function Glossary() {
  return (
    <div className="rg-glossary">
      <CircleHelp />
      点词条查看说明
      {(Object.keys(help) as Term[]).map((term) => (
        <Tip key={term} term={term} />
      ))}
    </div>
  );
}
