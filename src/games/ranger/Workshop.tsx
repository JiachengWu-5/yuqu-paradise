import { Explain } from './EffectHelp';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { BirdCard } from './Encounter';
import { empowered, keepsakes, plain, upgradeChanges, type Card, type Keepsake } from './cards';
import { RelicIcon } from './Relics';

export type InspectMode = 'train' | 'remove' | 'take' | 'deck' | 'inspect' | 'pile';
export interface Selection {
  mode: InspectMode;
  index: number;
  card: Card;
}
export function CompareCard({
  selection,
  gear,
  confirm,
  back,
}: {
  selection: Selection;
  gear: Keepsake[];
  confirm: () => void;
  back: () => void;
}) {
  const { mode, card } = selection;
  const basic = plain(card.bird);
  const upgrade = { ...card, plus: true };
  const base = empowered(basic, gear);
  const upgraded = empowered(upgrade, gear);
  const current = card.plus ? upgraded : base;
  const changes = card.twice
    ? [upgraded.desc]
    : card.bird >= 168
      ? [base.desc]
      : upgradeChanges(card.bird, gear);
  const action =
    mode === 'remove'
      ? '确认放归 ' + current.name
      : mode === 'take'
        ? '招募 ' + current.name + ' · 出牌 ' + current.cost + ' 费'
        : mode === 'train'
          ? '强化为 ' + upgraded.name
          : null;
  const link = [...new Set([...base.ids, ...upgraded.ids])];
  return (
    <>
      <div className="modal-body rg-compare">
        <div className="rg-pair">
          <section data-current={!card.plus}>
            <b>
              基础牌{!card.plus && mode !== 'inspect' ? (mode === 'take' ? ' · 本次奖励' : ' · 当前') : ''}
            </b>
            <BirdCard card={basic} gear={gear} index={0} mini />
          </section>
          <ArrowRight />
          <section data-current={card.plus}>
            <b>
              强化牌
              {card.plus
                ? mode === 'take'
                  ? ' · 本次奖励'
                  : ' · 已强化'
                : mode === 'take'
                  ? ' · 仅预览'
                  : ''}
            </b>
            <BirdCard card={upgrade} gear={gear} index={1} mini />
          </section>
        </div>
        <div className="rg-deltas">
          <h3>
            <Sparkles />
            {mode === 'remove' ? '放归前确认' : '强化变化'}
          </h3>
          <p>
            <Explain text={'出牌消耗 ' + current.cost + ' 点行动 · ' + current.desc} />
          </p>
          {changes.map((line) => (
            <strong key={line}>{line}</strong>
          ))}
          {card.bird === 2 && <p>模仿上一张非八哥鸟牌。没有可模仿对象时，获得 5 点护盾并抽 1 张。</p>}
          {mode === 'remove' && <p>从牌组移除 1 张{current.name}。</p>}
          {link.map((id) => (
            <div className="rg-comboline" key={id}>
              <RelicIcon id={id} />
              <div>
                <b>{keepsakes[id].name}</b>
                <p>{keepsakes[id].text}</p>
              </div>
            </div>
          ))}
          {!link.length && mode === 'train' && <p>只强化选中的这一张鸟牌。</p>}
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn" onClick={back}>
          {mode === 'take' ? '再想想' : '返回选牌'}
        </button>
        {action && (
          <button className="btn btn-gold" onClick={confirm}>
            <Check />
            {action}
          </button>
        )}
      </div>
    </>
  );
}
