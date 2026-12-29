import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, ChevronRight, Lightbulb, RotateCcw, Star } from 'lucide-react';
import { soundEngine as sound } from '../../platform/soundEngine';
import { BirdIcon } from '../birds/BirdIcon';
import { XiangqiBoard } from '../xiangqi/ui/XiangqiBoard';
import { generateLegalMoves, isInCheck } from '../xiangqi/engine/rules';
import type { XqMove, XqPos } from '../xiangqi/engine/types';
import { tileLabel, tileShortGlyph, tileSuit } from '../mahjong/engine/tiles';
import { code, fromFen, longest, played, pos, type Ancient, type Proof } from './mates';
import { begin, face, makeEndgame, step, type Option } from './finish';
import { markStudy, readStudy, type Study } from './progress';
import source from './ancient.json';
import deals from './deals.json';
import listens from './listens.json';
import '../xiangqi/ui/xiangqi.css';
import './practice.css';

const books = { xiangqi: source as unknown as Ancient[], doudizhu: deals, mahjong: listens };
const titles = { xiangqi: '适情雅趣', doudizhu: '智斗鸟贼', mahjong: '听牌速练' };
const rules = {
  xiangqi: '执红先行，步步将军，在限定步数内将死黑方。选棋子后点落点。',
  doudizhu: '你先出，另外两家联手。找出对手怎么接都能赢的出法。不出不计手数。',
  mahjong: '手里有 13 张牌。从下方选出所有能让这手牌和牌的牌种，再点确认。',
};
function Stars({ n }: { n: number }) {
  return (
    <span className="pr-stars" aria-label={n + ' 星'}>
      {[1, 2, 3].map((i) => (
        <Star key={i} fill={i <= n ? 'currentColor' : 'none'} data-lit={i <= n} />
      ))}
    </span>
  );
}
type Props = {
  index: number;
  done: number;
  again: () => void;
  next: () => void;
  last: boolean;
  finish: (n: number) => void;
};
type Lesson = Props & {
  game: Study;
  tip: string;
  actions?: ReactNode;
  hint: () => void;
  children: ReactNode;
  disabled?: boolean;
  mark: number;
};
function Lesson({
  game,
  index,
  done,
  again,
  next,
  last,
  tip,
  actions,
  hint,
  children,
  disabled,
  mark,
}: Lesson) {
  return (
    <div className="pr-page">
      <div className="pr-board">{children}</div>
      <aside>
        <div className="pr-text">
          <small>
            第 {index + 1} 题　·　{titles[game]}
          </small>
          <h2>{books[game][index].name}</h2>
          <p>{rules[game]}</p>
          {game === 'xiangqi' && <small>明代棋谱 · 原书第 {books.xiangqi[index].id} 局</small>}
        </div>
        <div className="pr-answer" role="status">
          {done ? (
            <>
              <Stars n={done} /> 解题成功
            </>
          ) : (
            <Stars n={mark} />
          )}
          <strong>{tip}</strong>
        </div>
        <div className="pr-options">
          <button onClick={again}>
            <RotateCcw />
            重来
          </button>
          {!done && (
            <button onClick={hint} disabled={disabled}>
              <Lightbulb />
              提示
            </button>
          )}
        </div>
        {done ? (
          <button className="pr-ok" onClick={next}>
            {last ? '回到选关' : '下一题'}
            <ChevronRight />
          </button>
        ) : (
          actions
        )}
      </aside>
    </div>
  );
}
function useFeedback() {
  const [tip, tell] = useState('');
  const [mark, grade] = useState(3);
  const help = (t: string) => {
    tell(t);
    grade((n) => Math.max(1, n - 1));
    sound.playSelectTick();
  };
  return { tip, tell, help, mark };
}
function Mate(props: Props) {
  const puzzle = books.xiangqi[props.index];
  const [board, set] = useState(() => fromFen(puzzle.fen));
  const [tree, branch] = useState(puzzle.proof);
  const [selected, select] = useState<XqPos | null>(null);
  const [chosen, show] = useState<XqMove | null>(null);
  const [last, record] = useState<XqMove | null>(null);
  const [defence, delay] = useState<{ move: XqMove; tree: Proof } | null>(null);
  const [count, increment] = useState(0);
  const { tip, tell, help, mark } = useFeedback();
  const moves = useMemo(() => generateLegalMoves(board, 'red'), [board]);
  const choices = selected ? moves.filter((m) => pos(m.from) === pos(selected)) : [];
  useEffect(() => {
    if (!defence) return;
    const t = window.setTimeout(() => {
      set((b) => played(b, defence.move));
      branch(defence.tree);
      record(defence.move);
      delay(null);
      sound.playChessClack();
      tell('黑方 ' + defence.move.notation + ' · 红方走');
    }, 480);
    return () => clearTimeout(t);
  }, [defence]);
  function hint() {
    const best = moves.find((m) => tree[code(m)])!;
    select(best.from);
    show(best);
    help('试试 ' + best.notation);
  }
  function click(to: XqPos) {
    if (defence || props.done) return;
    show(null);
    if (board[to.r][to.c]?.side === 'red') {
      select(to);
      tell('');
      sound.playSelectTick();
      return;
    }
    const m = choices.find((m) => pos(m.to) === pos(to));
    select(null);
    if (!m) {
      if (selected) tell('此处不能落子');
      return;
    }
    const replies = tree[code(m)],
      after = played(board, m);
    if (!replies) {
      help(isInCheck(after, 'black') ? '黑方还有解围的办法，再想想' : '这一步没有将军');
      return;
    }
    set(after);
    increment((n) => n + 1);
    record(m);
    const hardest = Object.keys(replies).sort((a, b) => longest(replies[b]) - longest(replies[a]))[0];
    if (!hardest) {
      tell(m.notation + ' · 将死');
      props.finish(mark);
      return;
    }
    const reply = generateLegalMoves(after, 'black').find((r) => code(r) === hardest)!;
    tell(m.notation + ' · 将军');
    sound.playCheck();
    delay({ move: reply, tree: replies[hardest] });
  }
  return (
    <Lesson
      {...props}
      game="xiangqi"
      hint={hint}
      disabled={!!defence}
      mark={mark}
      tip={props.done ? tip : '剩 ' + (puzzle.n - count) + ' 步 · ' + (tip || '红先连将')}
    >
      <XiangqiBoard
        board={board}
        selectedPos={selected}
        lastMove={last}
        hintMove={chosen}
        legalTargets={choices.map((m) => m.to)}
        inCheckSide={defence || props.done ? 'black' : isInCheck(board, 'red') ? 'red' : null}
        onClickSquare={click}
        disabled={!!defence || !!props.done}
      />
    </Lesson>
  );
}
function Hand({ hand }: { hand: string }) {
  return (
    <span className="pr-hand">
      {[...hand].map((r, i) => (
        <b key={i} data-joker={r === 'y'}>
          {face(r)}
        </b>
      ))}
    </span>
  );
}
function Finish(props: Props) {
  const puzzle = books.doudizhu[props.index];
  const [state, set] = useState(() => begin(puzzle));
  const [solver] = useState(makeEndgame);
  const { tip, tell, help, mark } = useFeedback();
  const [recent, record] = useState(['', '', '']);
  const [picked, pick] = useState<number[]>([]);
  const busy = !!state.turn || !!props.done;
  const moves = useMemo(() => solver.moves(state), [solver, state]);
  const selected = [...state.hands[0]].filter((_, i) => picked.includes(i)).join('');
  useEffect(() => {
    if (!state.turn || props.done) return;
    const t = window.setTimeout(() => {
      const reply = solver.reply(state);
      if (reply.take) sound.playCardSnap(reply.take.length);
      else sound.playPass();
      const next = step(state, reply);
      record((log) => log.map((s, i) => (i === state.turn ? reply.take || '·' : s)));
      set(next);
    }, 480);
    return () => clearTimeout(t);
  }, [state, solver, props.done]);
  function play(take: string) {
    const option = moves.find((m) => m.take === take);
    if (!option) {
      tell('检查牌型和点数，需压过桌面');
      return;
    }
    const next = step(state, option);
    if (!solver.wins(next)) {
      help('这样对手可以破局，换个出法');
      pick([]);
      return;
    }
    if (option.combo?.type === 'bomb') sound.playBomb();
    else if (option.combo?.type === 'rocket') sound.playRocket();
    else if (take) sound.playCardSnap(take.length);
    else sound.playPass();
    pick([]);
    set(next);
    record([take || '·', '', '']);
    tell('');
    if (!next.hands[0]) {
      tell('用 ' + (puzzle.limit - next.left) + ' 手出完全部牌');
      props.finish(mark);
    }
  }
  function hint() {
    const m: Option = solver.winning(state)[0];
    let take = m.take;
    const list: number[] = [];
    [...state.hands[0]].forEach((c, i) => {
      if (take.includes(c)) {
        list.push(i);
        take = take.replace(c, '');
      }
    });
    pick(list);
    help(m.take ? '已选中推荐出牌' : '先不出，把牌权让给对手');
  }
  const leader = ['你', '下家', '上家'][state.lead];
  return (
    <Lesson
      {...props}
      game="doudizhu"
      mark={mark}
      hint={hint}
      disabled={busy}
      tip={
        tip ||
        '还可出 ' + state.left + ' 手 · ' + (busy ? '对方思考中' : state.target ? '轮到你接牌' : '你先出牌')
      }
      actions={
        <div className="pr-options">
          <button disabled={busy || !state.target} onClick={() => play('')}>
            不出
          </button>
          <button className="pr-ok" disabled={busy || !selected} onClick={() => play(selected)}>
            出牌
          </button>
        </div>
      }
    >
      <div className="pr-rivals">
        {[2, 1].map((i) => (
          <div key={i} data-turn={i === state.turn && !props.done}>
            <label>
              <BirdIcon id={(props.index * 3 + i) % 72} photoBadge={false} />
              {i === 1 ? '下家' : '上家'}
            </label>
            <Hand hand={state.hands[i]} />
            <small>{recent[i] === '·' ? '不出' : [...recent[i]].map(face).join(' ') || '　'}</small>
          </div>
        ))}
      </div>
      <div className="pr-pot">
        {state.target ? (
          <>
            {leader} · {state.target.label}
            <Hand hand={state.target.cards.map((c) => '3456789TJQKA2xy'[c.rank - 3]).join('')} />
          </>
        ) : props.done ? (
          '全部出完'
        ) : (
          '自由出牌'
        )}
      </div>
      <div className="pr-yours">
        {[...state.hands[0]].map((r, i) => (
          <button
            key={i}
            disabled={busy}
            data-joker={r === 'y'}
            aria-pressed={picked.includes(i)}
            onClick={() => {
              sound.playSelectTick();
              tell('');
              pick(picked.includes(i) ? picked.filter((k) => k !== i) : [...picked, i]);
            }}
          >
            {face(r)}
          </button>
        ))}
      </div>
    </Lesson>
  );
}
function Tile({ kind }: { kind: number }) {
  const glyph = tileShortGlyph(kind);
  return (
    <b data-suit={tileSuit(kind)}>
      {glyph.top}
      {glyph.bot && <small>{glyph.bot}</small>}
    </b>
  );
}
function Listen(props: Props) {
  const puzzle = books.mahjong[props.index];
  const [picked, pick] = useState<number[]>([]);
  const { tip, tell, help, mark } = useFeedback();
  const missing = puzzle.wait.filter((k) => !picked.includes(k));
  const wrong = picked.filter((k) => !puzzle.wait.includes(k));
  function check() {
    if (wrong.length || missing.length) {
      help(wrong.length ? '有 ' + wrong.length + ' 种不能和牌' : '还缺 ' + missing.length + ' 种听牌');
      return;
    }
    props.finish(mark);
    tell('一共听 ' + picked.length + ' 种牌');
  }
  function hint() {
    if (wrong.length) help(tileLabel(wrong[0]) + ' 不能和牌，取消它');
    else if (missing.length) help('再看看 ' + tileLabel(missing[0]));
    else tell('选对了，点确认交卷');
  }
  return (
    <Lesson
      {...props}
      game="mahjong"
      mark={mark}
      hint={hint}
      tip={tip || '已经选择 ' + picked.length + ' 种'}
      actions={
        <button className="pr-ok" disabled={!picked.length} onClick={check}>
          <Check />
          确认听牌
        </button>
      }
    >
      <div className="pr-tiles">
        {puzzle.kinds.map((kind, i) => (
          <Tile key={i} kind={kind} />
        ))}
      </div>
      <div className="pr-choose">
        {Array.from({ length: 34 }, (_, kind) => (
          <button
            key={kind}
            disabled={!!props.done}
            aria-label={tileLabel(kind)}
            aria-pressed={picked.includes(kind)}
            onClick={() => {
              sound.playTileClack();
              tell('');
              pick((current) =>
                current.includes(kind) ? current.filter((k) => k !== kind) : [...current, kind],
              );
            }}
          >
            <Tile kind={kind} />
          </button>
        ))}
      </div>
    </Lesson>
  );
}
export default function Practice({ game, close }: { game: Study; close: () => void }) {
  const [page, go] = useState(-1);
  const [score, report] = useState(0);
  const [attempt, retry] = useState(0);
  const [book, update] = useState(readStudy);
  const Level = game === 'doudizhu' ? Finish : game === 'xiangqi' ? Mate : Listen;
  function start(index: number) {
    go(index);
    retry((n) => n + 1);
    report(0);
    sound.playSelectTick();
  }
  const last = page === books[game].length - 1;
  return (
    <div className="pr-wrap" role="dialog" aria-label="残局练习" data-kind={game}>
      <header>
        <button data-dismiss onClick={() => (page < 0 ? close() : start(-1))}>
          <ArrowLeft />
          {page < 0 ? '大厅' : '选关'}
        </button>
        <strong>
          {titles[game]}　·　{page < 0 ? '残局练习' : page + 1 + ' / ' + books[game].length}
        </strong>
        <span>
          <Star />
          {book[game].reduce((a, b) => a + b, 0)} / {book[game].length * 3}
        </span>
      </header>
      {page < 0 ? (
        <div className="pr-levels">
          <p>答错或使用提示会减少本次星数，每题保留最高成绩。</p>
          <section>
            {books[game].map((puzzle, i) => (
              <button key={i} onClick={() => start(i)} data-cleared={!!book[game][i]}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                <strong>{puzzle.name}</strong>
                <Stars n={book[game][i]} />
              </button>
            ))}
          </section>
        </div>
      ) : (
        <Level
          key={attempt}
          index={page}
          done={score}
          last={last}
          again={() => start(page)}
          next={() => start(last ? -1 : page + 1)}
          finish={(n) => {
            report(n);
            sound.playWin();
            update(markStudy(game, page, n));
          }}
        />
      )}
    </div>
  );
}
