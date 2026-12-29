import { useRef, useState, type CSSProperties } from 'react';
import { Check, ChevronsUp, Crown, Layers3, Move, Undo2, UnfoldHorizontal, X } from 'lucide-react';
import { soundEngine } from '../../platform/soundEngine';
import { BirdIcon } from '../birds/BirdIcon';
import { appoint, capacity, commands, coreIndex, flock, jobs, links, swap, type Rookery } from './game';
import {
  COLS,
  arrange,
  bench,
  canStack,
  cellOf,
  cells,
  copyTeam,
  deployedIds,
  formationNames,
  formationText,
  isBench,
  locationOf,
  onField,
  pileAt,
  readFormation,
  setRole,
  shapeHint,
  shapes,
  splitBird,
  stackBird,
  stackText,
  type Layout,
  type Role,
  type Shape,
} from './board';
import './formation.css';

export function FormationLines({ layout: p }: { layout: Layout }) {
  if (!p.tier) return null;
  const center = (i: number) => [(i % COLS) * 100 + 50, Math.floor(i / COLS) * 100 + 50];
  const edges = p.cells
    .slice(1)
    .map((to, n) => [p.cells[Math.max(0, n + 1 - (p.kind === 'file' ? 1 : 2))], to]);
  return (
    <svg className="rfm-lines" viewBox="0 0 700 300" preserveAspectRatio="none" aria-hidden>
      {edges.map(([a, b]) => {
        const [x1, y1] = center(a),
          [x2, y2] = center(b);
        const line = { x1, y1, x2, y2 };
        return (
          <g key={b}>
            <line {...line} stroke="#0c604c" strokeWidth="11" />
            <line {...line} stroke="#fef197" strokeWidth="5" strokeDasharray="14 5" />
          </g>
        );
      })}
    </svg>
  );
}
export function FlockPile({
  s,
  slots,
  layout,
  active = -1,
}: {
  s: Rookery;
  slots: number[];
  layout: Layout;
  active?: number;
}) {
  const main = slots.includes(active) ? active : slots.includes(s.core ?? -1) ? s.core! : slots[0];
  const unit = s.slots[main]!;
  const crew = slots.filter((i) => i !== main).concat(main);
  return (
    <span className="rfm-pile" data-count={slots.length} aria-hidden>
      {crew.map((i, n) => (
        <span
          className="rfm-person"
          key={i}
          data-main={i === main}
          style={{ '--offset': n - (crew.length - 1) / 2 } as CSSProperties}
        >
          <BirdIcon id={s.slots[i]!.bird} photoBadge={false} />
        </span>
      ))}
      <span className="rfm-rank">{'★'.repeat(unit.rank)}</span>
      <span className="rfm-symbols">
        {slots.includes(s.core ?? -1) && <Crown className="rfm-crown" />}
        {layout.tier > 0 && slots.includes(layout.leader) && <ChevronsUp className="rfm-v" />}
      </span>
      {crew.length > 1 ? (
        <b data-chief={slots.includes(layout.stackLead)}>×{crew.length}</b>
      ) : (
        <i style={{ background: links[flock[unit.bird].habitat][2] }}>{jobs[flock[unit.bird].job].icon}</i>
      )}
    </span>
  );
}
const roleNames = { core: '盟约核心', flight: '组阵核心', stackCore: '叠层核心' };
const roleIcons = { core: Crown, flight: ChevronsUp, stackCore: Layers3 };
const dots = { vee: '3,16 12,6 21,16', line: '3,11 12,11 21,11', file: '12,2 12,11 12,20' };
function ShapeIcon({ kind }: { kind: Shape }) {
  const points = dots[kind];
  return (
    <svg viewBox="0 0 24 22" aria-hidden>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={2.2} />
      {points.split(' ').map((t, i) => (
        <circle
          key={i}
          cx={t.split(',')[0]}
          cy={t.split(',')[1]}
          r={i === 1 ? 3.6 : 2.85}
          fill="currentColor"
        />
      ))}
    </svg>
  );
}
type Props = {
  s: Rookery;
  initial: number;
  close: () => void;
  save: (next: Rookery) => void;
  tick: () => void;
};
export function FormationDesk({ s, initial, close, save, tick }: Props) {
  const [draft, edit] = useState(() => copyTeam(s));
  const [history, record] = useState<Rookery[]>([]);
  const [mode, method] = useState<'move' | 'stack'>('move');
  const [pick, select] = useState(s.slots[initial] ? initial : -1);
  const [note, tell] = useState('');
  const contact = useRef<{ id: number; i: number; x: number; y: number; moved: boolean } | null>(null);
  const [ghost, drag] = useState<{ x: number; y: number; to: number; bird: number } | null>(null);
  const p = readFormation(draft);
  const at = draft.slots[pick] ? pick : -1;
  const n = deployedIds(draft).length;
  const selected = draft.slots[at];
  const lead = coreIndex(draft);
  const cell = cellOf(at);
  const members = cell >= 0 ? pileAt(draft, cell) : selected ? [at] : [];
  const ready = p.cells.length > 0 || p.group.length > 1;
  const noTeam = n === 0;
  const onBoard = onField(at);
  const undo = () => {
    if (!history.length) return;
    edit(history[history.length - 1]);
    record(history.slice(0, -1));
    tell('已撤销上一步');
    select(-1);
    soundEngine.playSelectTick();
  };
  const keep = (next: Rookery, to: number, message: string) => {
    record((h) => h.concat(draft).slice(-40));
    edit(next);
    select(to);
    tell(message);
    soundEngine.playCardSnap();
    tick();
  };
  const label = (i: number) => (draft.slots[i] ? flock[draft.slots[i]!.bird].name : '待任命');
  const groupAt = (i: number) => (isBench(i) ? (draft.slots[i] ? [i] : []) : pileAt(draft, i));
  function changeMode(next: 'move' | 'stack') {
    method(next);
    tell('');
    if (isBench(pick) && next === 'stack') select(-1);
    soundEngine.playSelectTick();
  }
  function choose(i: number) {
    select(i);
    tell('');
    soundEngine.playSelectTick();
  }
  function designate(role: Role) {
    if (!onBoard) return tell('请先点选一只已上阵的鸟');
    const next = copyTeam(draft);
    if (role === 'core') appoint(next, at);
    else if (draft[role] === at) {
      setRole(next, role, -1);
      keep(next, at, roleNames[role] + '已恢复自动选择');
      return;
    } else setRole(next, role, at);
    keep(next, at, label(at) + ' · ' + roleNames[role]);
  }
  function preset(kind: Shape) {
    const next = copyTeam(draft);
    if (!arrange(next, kind, onBoard ? at : p.leader)) {
      tell((kind === 'file' ? '护航阵需 2 格' : '此阵需 3 格') + '，请先上阵或拆开叠放的鸟');
      return;
    }
    method('move');
    keep(next, -1, formationNames[kind] + ' · ' + shapeHint[kind].split('。')[0]);
  }
  function split() {
    const next = copyTeam(draft);
    const to = splitBird(next, at);
    if (to < 0) return tell('先选择叠放的鸟');
    keep(next, -1, label(at) + ' 已移至' + locationOf(to));
    method('move');
  }
  function transfer(from: number, to: number) {
    if (!draft.slots[from] || to < 0 || to === from) return;
    const next = copyTeam(draft);
    if (mode === 'stack') {
      if (isBench(from) || isBench(to)) return tell('候补需先上阵。切到「换位」拖入场内');
      if (!draft.slots[to]) return tell('请点另一只已上阵的鸟，两只共用一格');
      const slot = stackBird(next, from, to);
      if (slot < 0) return tell('每格最多叠 3 只，且各占一个上阵名额');
      const count = pileAt(next, to).length;
      keep(next, -1, (count === 2 ? '双羽齐射' : '三羽齐射') + ' · 同格攻击 +' + (count - 1) * 8 + '%');
      soundEngine.playSkirmish('pact', flock[draft.slots[from]!.bird].habitat);
      return;
    }
    if (!swap(next, from, to)) return tell('上阵名额已满，请与场上鸟换位或先扩编');
    keep(next, -1, '已调整站位 · ' + formationText(readFormation(next)));
  }
  function tap(i: number) {
    const slots = groupAt(i);
    if (slots.includes(at)) {
      const next = members.indexOf(at) + 1;
      choose(next < slots.length ? slots[next] : -1);
    } else if (selected) transfer(at, i);
    else if (slots.length) {
      if (mode === 'stack' && isBench(i)) return tell('叠放需要两只都在场上');
      choose(slots[0]);
    } else tell(n ? '先选一只鸟，再点目标格' : '先回商店招募一只鸟');
  }
  function tile(i: number) {
    const ids = groupAt(i);
    const from = ids.includes(at) ? at : ids[0];
    const unit = draft.slots[from];
    const names = ids.map(label).join('、');
    const eligible = mode === 'stack' && canStack(draft, at, i);
    return (
      <button
        type="button"
        key={i}
        className="rfm-cell"
        data-square-id={i}
        data-mark={
          ids.includes(at)
            ? 'chosen'
            : ghost?.to === i
              ? 'target'
              : eligible
                ? 'stack'
                : p.cells.includes(i)
                  ? 'link'
                  : ''
        }
        data-occupied={!!unit}
        aria-pressed={ids.includes(at)}
        aria-label={locationOf(i) + ' ' + (names || '空格')}
        onPointerDown={(e) => {
          if (!e.isPrimary || !unit || e.button !== 0) return;
          contact.current = { id: e.pointerId, i: from, x: e.clientX, y: e.clientY, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const c = contact.current;
          if (!c || e.pointerId !== c.id || !unit) return;
          if (Math.hypot(c.x - e.clientX, c.y - e.clientY) > 7) c.moved = true;
          if (c.moved)
            drag({ x: e.clientX, y: e.clientY, to: target(e.clientX, e.clientY), bird: unit.bird });
        }}
        onPointerCancel={() => {
          contact.current = null;
          drag(null);
        }}
        onPointerUp={(e) => {
          if (!e.isPrimary) return;
          const c = contact.current;
          contact.current = null;
          drag(null);
          if (!c?.moved) tap(i);
          else {
            const to = target(e.clientX, e.clientY);
            if (to >= 0 && to !== i) transfer(c.i, to);
            else choose(c.i);
          }
        }}
        onClick={(e) => {
          if (!e.detail) tap(i);
        }}
      >
        {!!unit ? (
          <FlockPile s={draft} layout={p} slots={ids} active={at} />
        ) : (
          <span>{isBench(i) ? '＋' : i % COLS === 0 ? locationOf(i).slice(0, 2) : '·'}</span>
        )}
      </button>
    );
  }
  function target(x: number, y: number) {
    const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-square-id]');
    return cell ? Number(cell.dataset.squareId) : -1;
  }
  function roleButton(role: Role, i: number, hint: string) {
    const Mark = roleIcons[role],
      t = draft.slots[i],
      current = i === at && onBoard && draft[role] === at;
    return (
      <button
        type="button"
        className="rfm-role"
        data-role={role}
        key={role}
        aria-label={current && role !== 'core' ? '自动选择' + roleNames[role] : '设为' + roleNames[role]}
        aria-pressed={current}
        onClick={() => designate(role)}
        disabled={!onBoard || (current && role === 'core')}
      >
        <span className="rfm-role-name">
          <Mark />
          {roleNames[role]}
        </span>
        <b>
          {t && <BirdIcon id={t.bird} photoBadge={false} />}
          {label(i)}
        </b>
        <small>{hint}</small>
        <i>
          {current
            ? role === 'core'
              ? '在任'
              : '取消'
            : onBoard
              ? '任命'
              : role === 'core'
                ? '带队'
                : (draft[role] ?? -1) >= 0
                  ? '指定'
                  : '自动'}
        </i>
      </button>
    );
  }
  const message =
    note ||
    (noTeam
      ? '先招募飞鸟，再回这里排阵。'
      : mode === 'stack'
        ? selected
          ? '点另一只鸟同格协击，每格最多 3 只。'
          : '拖一只鸟到另一只身上，每只都占上阵名额。'
        : selected
          ? '点下方任命，或点另一格换位。'
          : '选鸟任命三种核心，也可直接拖动换位。');
  return (
    <div className="rfm-cover safe-area" role="dialog" aria-label="组阵与叠放" aria-modal>
      <section className="rfm-page">
        <header>
          <button type="button" className="rfm-close" aria-label="取消布阵" data-dismiss onClick={close}>
            <X />
          </button>
          <h2>组阵与叠放</h2>
          <span>
            上阵 {n}/{capacity(s)}
          </span>
          <div />
          <button type="button" disabled={!history.length} onClick={undo}>
            <Undo2 />
            撤销
          </button>
          <button type="button" className="rfm-apply" disabled={!n} onClick={() => save(draft)}>
            <Check />
            应用布阵
          </button>
        </header>
        <div className="rfm-arena">
          <nav className="rfm-presets">
            {shapes.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={p.kind === k}
                aria-label={'排成' + formationNames[k]}
                onClick={() => preset(k)}
              >
                <ShapeIcon kind={k} />
                {formationNames[k]}
                <small>{k === 'vee' ? '追击' : k === 'line' ? '加速' : '护盾'}</small>
              </button>
            ))}
          </nav>
          <main className="rfm-squares">
            <FormationLines layout={p} />
            {cells.map(tile)}
          </main>
          <footer className="rfm-bench">
            <span>候补</span>
            {bench.map(tile)}
          </footer>
          <nav className="rfm-modes">
            <button type="button" aria-pressed={mode === 'move'} onClick={() => changeMode('move')}>
              <Move />
              换位
            </button>
            <button type="button" aria-pressed={mode === 'stack'} onClick={() => changeMode('stack')}>
              <Layers3 />
              叠放
            </button>
            <button type="button" disabled={members.length < 2} onClick={split}>
              <UnfoldHorizontal />
              拆开
            </button>
            <span>
              {onBoard
                ? locationOf(at)
                : ready
                  ? (p.kind === 'none' ? '' : formationNames[p.kind]) +
                    (p.group.length ? ' ×' + p.group.length : '')
                  : '试摆'}
            </span>
          </nav>
        </div>
        <aside className="rfm-duty">
          <div className="rfm-who">
            {members.length > 1 ? (
              members.map((i) => (
                <button
                  className="rfm-select"
                  key={i}
                  aria-pressed={i === at}
                  aria-label={'选中' + label(i)}
                  onClick={() => choose(i)}
                >
                  <BirdIcon id={draft.slots[i]!.bird} photoBadge={false} />
                  <span>{label(i)}</span>
                </button>
              ))
            ) : selected ? (
              <>
                <BirdIcon id={selected.bird} photoBadge={false} />
                <b>{label(at)}</b>
                <small>{'★'.repeat(selected.rank)}</small>
              </>
            ) : (
              <b>选择棋子 · 分配核心</b>
            )}
            {selected && (
              <button type="button" aria-label="取消选中" onClick={() => choose(-1)}>
                <X />
              </button>
            )}
          </div>
          <div className="rfm-tip" role="status">
            {message}
          </div>
          {roleButton(
            'core',
            lead,
            draft.slots[lead]
              ? commands[flock[draft.slots[lead]!.bird].habitat].name + ' · 满能量释放'
              : '首只上阵自动领队',
          )}
          {roleButton(
            'flight',
            p.leader,
            p.tier
              ? formationNames[p.kind] + (p.tier === 2 ? '⁺' : '') + ' · ' + formationText(p)
              : '选阵型或拖出阵形',
          )}
          {roleButton(
            'stackCore',
            p.stackLead,
            p.group.length ? stackText(p.group.length) + ' · 每 3 击' : '同格叠放 2–3 只触发齐射',
          )}
        </aside>
        {ghost && (
          <span className="rk-drag" style={{ left: ghost.x, top: ghost.y }}>
            <BirdIcon id={ghost.bird} photoBadge={false} />
          </span>
        )}
      </section>
    </div>
  );
}
