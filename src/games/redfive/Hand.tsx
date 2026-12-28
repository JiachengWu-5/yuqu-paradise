import { SuitMark } from '../../ui/SuitMark';
import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import {
  colors,
  face,
  kind,
  levelName,
  mark,
  nameOf,
  obligations,
  rank,
  red,
  suit,
  suits,
  trump,
} from './rules';
import { bidOptions, type Table } from './game';
import { handRows } from './layout';

function paint(c: number) {
  return face(c) === 53 || suit(c) < 2 ? ' scarlet' : '';
}
function Face({ id }: { id: number }) {
  return face(id) >= 52 ? (
    <strong className="rf-wild">
      {face(id) === 53 ? '大' : '小'}
      <i>王</i>
    </strong>
  ) : (
    <strong>
      {levelName(rank(id))}
      <i>
        <SuitMark symbol={suits[suit(id)]} />
      </i>
    </strong>
  );
}
export function Spread({ cards, lead = false }: { cards: number[]; lead?: boolean }) {
  const columns = cards.length > 10 ? Math.ceil(cards.length / 2) : cards.length;
  return (
    <div
      className={
        'rf-spread' +
        (lead ? ' won' : '') +
        (cards.length > 5 ? ' crowded' : '') +
        (cards.length > 10 ? ' double' : '')
      }
      style={{ '--count': columns } as CSSProperties}
      aria-label={cards.map(nameOf).join(' ')}
    >
      {cards.map((id) => (
        <span className={'rf-face' + paint(id) + (red(id) ? ' ruby' : '')} key={id}>
          <Face id={id} />
        </span>
      ))}
    </div>
  );
}

export function selectLimit(t: Table) {
  if (t.phase === 'bury') return 8;
  if (t.phase === 'play' && t.trick.length) return t.trick[0].cards.length;
  return t.hands[0].length;
}
interface Swipe {
  pointer: number;
  row: number;
  from: number;
  to: number;
  prev: number[];
  add: boolean;
  rects: DOMRect[];
}
type Props = { t: Table; live: boolean; selected: number[]; change: (cards: number[]) => void };
export function Hand({ t, live, selected, change }: Props) {
  const gesture = useRef<Swipe | null>(null);
  const strip = useRef<HTMLElement>(null);
  // Pointer events already handle selection. Cancel the browser's synthetic
  // fling here or WebView can swallow the next tap on a table control.
  useEffect(() => {
    const el = strip.current!;
    const absorb = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchstart', absorb, { passive: false });
    return () => el.removeEventListener('touchstart', absorb);
  }, []);
  const lines = handRows(t.hands[0], t);
  const req = t.phase === 'play' && t.trick[0] ? obligations(t.hands[0], t.trick[0].cards, t) : null;
  const limit = selectLimit(t);
  const next = t.phase === 'deal' || t.phase === 'bid';
  const offers = t.phase === 'bid' && t.turn === 0 ? bidOptions(t) : [];
  const fresh = next && t.hands[0].at(-1);
  function permitted(id: number) {
    if (t.phase === 'bid') return offers.some((ids) => ids.some((c) => face(c) === face(id)));
    if (t.phase === 'bury') return true;
    if (t.phase !== 'play') return false;
    return !req || req.count < req.total || req.pool.includes(id);
  }
  function pick(s: Swipe) {
    const ids = lines[s.row].slice(Math.min(s.from, s.to), Math.max(s.from, s.to) + 1).filter(permitted);
    if (!ids.length) return;
    if (t.phase === 'bid') {
      // Tapping one of the paired ranks selects the complete counter,
      // so that a second tap is never needed to complete a mandatory pair.
      const target = ids.at(-1)!;
      const option = [...offers].reverse().find((cards) => cards.some((c) => face(c) === face(target)));
      if (option) change(option);
      return;
    }
    const oneSuit = t.phase === 'play' && !req;
    const selectedGroup = kind(lines[s.row][s.from], t);
    const union = [...new Set([...s.prev, ...ids])].filter((id) => !oneSuit || kind(id, t) === selectedGroup);
    const next = s.add ? union.slice(-limit) : s.prev.filter((c) => !ids.includes(c));
    if (next.join() != selected.join()) change(next);
  }
  function down(e: PointerEvent<HTMLButtonElement>, row: number, index: number) {
    if (!live || !e.isPrimary || e.button !== 0 || !permitted(lines[row][index])) return;
    const id = lines[row][index];
    const rects = Array.from(e.currentTarget.closest('.rf-line')!.querySelectorAll('[data-card]'), (c) =>
      c.getBoundingClientRect(),
    );
    e.currentTarget.setPointerCapture(e.pointerId);
    const s = {
      pointer: e.pointerId,
      row,
      from: index,
      to: index,
      add: !selected.includes(id),
      prev: selected,
      rects,
    };
    gesture.current = s;
    pick(s);
  }
  function drag(e: PointerEvent<HTMLButtonElement>) {
    const s = gesture.current;
    if (!s || s.pointer !== e.pointerId || !live) return;
    const next = s.rects.reduce((last, r, i) => (e.clientX >= r.left ? i : last), 0);
    if (next === s.to) return;
    s.to = next;
    pick(s);
  }
  return (
    <section ref={strip} className={'rf-hand' + (lines.length < 2 ? ' single' : '')} aria-label="我的手牌">
      {!lines.length && (
        <div className="rf-empty">
          {t.phase === 'review' || t.phase === 'end' ? '手牌已出完' : '等待第一张牌'}
        </div>
      )}
      {lines.map((row, i) => {
        const packs: { group: number; start: number; cards: number[] }[] = [];
        row.forEach((id, j) => {
          const group = kind(id, t);
          if (packs.at(-1)?.group !== group) packs.push({ group, start: j, cards: [] });
          packs.at(-1)!.cards.push(id);
        });
        return (
          <div
            className="rf-line"
            key={i}
            style={{ '--n': row.length, '--groups': packs.length } as CSSProperties}
          >
            {packs.map(({ group, start, cards }) => (
              <div
                key={group}
                className="rf-pack"
                data-suit={group}
                style={{ '--size': cards.length } as CSSProperties}
                role="group"
                aria-label={colors[group] + ' ' + cards.length + ' 张'}
              >
                <div className="rf-tab" aria-hidden="true">
                  <i>{group === trump ? '主' : <SuitMark symbol={suits[group]} />}</i>
                  <small>{cards.length}</small>
                </div>
                {cards.map((id, k) => {
                  const j = start + k;
                  const active = selected.includes(id),
                    off = !permitted(id);
                  const label = mark(id, t);
                  const tagged = !!label && label !== '王' && label !== '主';
                  const extra = t.phase === 'bury' && t.kitty.includes(id);
                  return (
                    <button
                      key={id}
                      data-card={id}
                      data-group={group}
                      aria-label={
                        nameOf(id) +
                        (label ? ' ' + label : '') +
                        (extra ? ' 新底牌' : '') +
                        (group === trump && !label.includes('主') ? ' 主牌' : '')
                      }
                      aria-pressed={active}
                      aria-disabled={!live || off}
                      className={
                        'rf-face' +
                        paint(id) +
                        (red(id) ? ' ruby' : '') +
                        (extra ? ' extra' : '') +
                        (tagged ? ' tagged' : '') +
                        (active ? ' raised' : '') +
                        (live && off ? ' dim' : '') +
                        (group === trump ? ' is-trump' : '') +
                        (id === fresh ? ' newest' : '')
                      }
                      onPointerDown={(e) => down(e, i, j)}
                      onPointerMove={drag}
                      onLostPointerCapture={() => {
                        gesture.current = null;
                      }}
                      onClick={(e) => {
                        if (!e.detail && live && !off)
                          pick({
                            pointer: -1,
                            row: i,
                            from: j,
                            to: j,
                            add: !active,
                            prev: selected,
                            rects: [],
                          });
                      }}
                    >
                      <Face id={id} />
                      <b aria-hidden>{face(id) >= 52 ? '✦' : <SuitMark symbol={suits[suit(id)]} />}</b>
                      {tagged && <em className="badge">{label}</em>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        );
      })}
    </section>
  );
}
