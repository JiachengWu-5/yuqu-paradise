import { removeKey, saveJson } from '../../platform/save';
import { useEffect, useMemo, useState, useRef } from 'react';
import { SQUARES, type Square } from 'chess.js';
import { RotateCcw, ArrowUpDown, Lightbulb, ChevronRight, Flag, X, Check, Swords } from 'lucide-react';
import type { NavProps } from '../../ui/Tools';
import { Back, Tool } from '../../ui/Tools';
import { Settings, BookOpen } from 'lucide-react';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { observe } from '../birds/journal';
import { Feather } from 'lucide-react';
import { guide } from '../../ui/gameGuide';
import {
  chessKey,
  birdPieces,
  pieceOrder,
  chessPerformance,
  chessLevels,
  chessResult,
  cn,
  initial,
  loadChess,
  replay,
  undoTurn,
  type ChessMode,
  type Ply,
  type Position,
} from './game';
import { PieceIcon } from './Piece';
import './chess.css';

const files = 'abcdefgh';
const colors = { w: '白', b: '黑' };
const modes = [
  ['w', '执白先手'],
  ['b', '执黑后手'],
  ['both', '同屏双人'],
] as const;
export function ChessTable(
  props: NavProps & {
    paused: boolean;
    onStyleChange: (classic: boolean) => void;
    reward: (won: boolean, draw: boolean, score: number, coins: number) => void;
  },
) {
  const { paused, settings, reward } = props;
  const classic = settings.classicChess === true;
  const [saved] = useState(loadChess);
  const [pos, set] = useState(
    () => saved ?? initial('w', settings.difficulty === 'easy' ? 0 : settings.difficulty === 'hard' ? 2 : 1),
  );
  const [options, edit] = useState<Position>(pos);
  const [flipped, flip] = useState(pos.mode === 'b');
  const [dialog, show] = useState<'start' | 'help' | 'end' | 'resign' | null>(saved ? null : 'start');
  const [pick, select] = useState<Square>();
  const [promote, promotion] = useState<Ply>();
  const [hint, suggest] = useState<Ply>();
  const [asking, ask] = useState(false);
  const [resigned, giveUp] = useState(false);
  const [award, pay] = useState({ coins: 0, score: 0 });
  const record = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; id: number; from: Square } | undefined>(undefined);
  const board = useMemo(() => replay(pos.moves), [pos]);
  const result = useMemo(
    () => (resigned ? colors[board.turn()] + '方认输' : chessResult(board)),
    [board, resigned],
  );
  const history = useMemo(() => board.history(), [board]);
  const turn = board.turn(),
    computer = pos.mode !== 'both' && turn !== pos.mode;
  const busy = !!(paused || dialog || promote || result);
  const moves = useMemo(() => (pick ? board.moves({ square: pick, verbose: true }) : []), [board, pick]);
  const last = pos.moves.at(-1);
  const squareList = flipped ? [...SQUARES].reverse() : SQUARES;
  const finished = useRef(false);
  useEffect(() => {
    const box = record.current;
    if (box) box.scrollTop = box.scrollHeight;
    if (result) {
      if (finished.current) return;
      finished.current = true;
      removeKey(chessKey);
      const draw = !resigned && !board.isCheckmate();
      const won = !draw && turn !== (pos.mode === 'both' ? 'w' : pos.mode);
      const coins = won ? (pos.mode === 'both' ? 100 : [140, 240, 400][pos.depth]) : 0;
      const score = chessPerformance(board, pos, won, draw);
      pay({ coins, score });
      reward(won, draw, score, coins);
      show('end');
      if (won) soundEngine.playWin();
      else if (!draw) soundEngine.playLose();
    } else if (pos.moves.length || !dialog) {
      saveJson(chessKey, pos);
    }
  }, [pos, result, board, turn, reward, dialog]);
  const clear = () => {
    select(undefined);
    suggest(undefined);
    ask(false);
    promotion(undefined);
  };
  const play = (move: Ply) => {
    const m = { from: move.from, to: move.to, promotion: move.promotion };
    const action = board
      .moves({ verbose: true, square: m.from })
      .find((candidate) => candidate.to === m.to && candidate.promotion === m.promotion);
    if (!action) return;
    if (!classic) observe('chess', birdPieces[action.promotion ?? action.piece].bird);
    const check = action?.san.endsWith('+') || action?.san.endsWith('#');
    if (check) soundEngine.playCheck();
    else if (action?.captured) soundEngine.playChiPong();
    else soundEngine.playChessClack();
    if (!classic && action.promotion) soundEngine.playPairCall(birdPieces[action.promotion].bird);
    triggerHapticPattern(
      check ? 'check' : action?.captured ? 'capture' : 'tap',
      settings.hapticsEnabled,
      settings.powerMode,
    );
    set({ ...pos, moves: [...pos.moves, m] });
    clear();
  };
  useEffect(() => {
    if (busy || (!asking && !computer)) return;
    let worker: Worker | undefined,
      live = true;
    const accept = (move?: Ply) => {
      if (!live) return;
      live = false;
      worker?.terminate();
      const choice = move || board.moves({ verbose: true })[0];
      if (!choice) return;
      if (computer) play(choice);
      else {
        select(choice.from);
        suggest(choice);
        ask(false);
      }
    };
    const timer = window.setTimeout(
      () => {
        try {
          worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
          worker.onmessage = (e) => accept(e.data);
          worker.onerror = () => accept();
          worker.postMessage({ fen: board.fen(), level: computer ? pos.depth : 2 });
        } catch {
          accept();
        }
      },
      computer ? 260 : 0,
    );
    const backup = window.setTimeout(() => accept(), 5000);
    return () => {
      live = false;
      clearTimeout(timer);
      clearTimeout(backup);
      worker?.terminate();
    };
  }, [busy, asking, computer, pos, board]);
  const tap = (to: Square, from = pick) => {
    if (busy || computer) return;
    ask(false);
    suggest(undefined);
    if (board.get(to)?.color === turn) {
      select(to === pick ? undefined : to);
      soundEngine.playSelectTick();
      return;
    }
    if (from) {
      const m = board.moves({ square: from, verbose: true }).find((c) => c.to === to);
      if (m?.promotion) {
        promotion({ from, to });
        return;
      }
      if (m) {
        play(m);
        return;
      }
    }
    select(undefined);
  };
  const newMatch = (mode: ChessMode = options.mode) => {
    clear();
    drag.current = undefined;
    giveUp(false);
    pay({ coins: 0, score: 0 });
    finished.current = false;
    flip(mode === 'b');
    set(initial(mode, options.depth));
    show(null);
  };
  const start = () => {
    edit(pos);
    show('start');
  };
  const info = hint
    ? hint.from + ' → ' + hint.to + (hint.promotion ? ' 升' + cn[hint.promotion] : '')
    : asking
      ? '分析中…'
      : result
        ? result
        : colors[turn] + '方' + (board.isCheck() ? '被将军' : computer ? '思考中…' : '走棋');
  const activePiece = pick ? board.get(pick) : undefined;
  const piece = activePiece ?? { type: 'k' as const, color: turn };
  const focus = birdPieces[piece.type];
  const switchStyle = (
    <button
      className="ch-style"
      type="button"
      aria-label="切换棋子样式"
      aria-pressed={!classic}
      onClick={() => {
        props.onStyleChange(!classic);
        soundEngine.playSelectTick();
      }}
    >
      <Feather />
      {classic ? '换鸟棋' : '换经典棋'}
    </button>
  );
  const lineup = (caption: boolean) => (
    <div className={'ch-guide-set' + (caption ? ' full' : '')}>
      {pieceOrder.map((type) => (
        <div key={type}>
          <PieceIcon
            type={type}
            color={type === 'q' || type === 'n' || type === 'p' ? 'b' : 'w'}
            classic={classic}
          />
          <b>
            {cn[type]}
            {!classic && <small>{birdPieces[type].name}</small>}
          </b>
        </div>
      ))}
    </div>
  );
  return (
    <main className="ch-shell safe-area" data-style={classic ? 'classic' : 'birds'}>
      <aside className="ch-left">
        <header>
          <Back onClick={props.onExitToLobby} />
          <Tool label="规则" icon={BookOpen} onClick={() => show('help')} />
          <Tool label="设置" icon={Settings} onClick={props.onOpenSettings} />
        </header>
        <div className="ch-heading">
          <h2>国际象棋</h2>
          <span>
            {pos.mode === 'both' ? '同屏双人' : chessLevels[pos.depth] + ' · 我执' + colors[pos.mode]}
          </span>
        </div>
        <section className="ch-turn" data-danger={board.isCheck()}>
          <PieceIcon {...piece} classic={classic} />
          <strong>{info}</strong>
          {activePiece && !result ? (
            <>
              <b>
                {colors[piece.color]}
                {cn[piece.type]}
                {!classic && ' · ' + focus.name}
              </b>
              <small>{focus.rule}</small>
            </>
          ) : (
            <small>{result ? '本局已结束' : '第 ' + (1 + Math.floor(pos.moves.length / 2)) + ' 回合'}</small>
          )}
        </section>
        {switchStyle}
        <div className="ch-left-tools">
          <button onClick={() => flip(!flipped)}>
            <ArrowUpDown />
            翻转
          </button>
          <button disabled={!!result || computer} onClick={() => show('resign')}>
            <Flag />
            认输
          </button>
        </div>
      </aside>
      <div className="ch-board" role="group" aria-label="国际象棋棋盘">
        {squareList.map((sq, i) => {
          const p = board.get(sq);
          const legal = moves.find((m) => m.to === sq);
          const check = p?.type === 'k' && p.color === turn && board.isCheck();
          return (
            <button
              key={sq}
              data-square={sq}
              data-dark={((i % 8) + Math.floor(i / 8)) % 2 === 1}
              data-selected={sq === pick}
              data-check={check}
              data-last={last?.from === sq || last?.to === sq}
              data-hint={hint?.to === sq}
              data-target={legal ? (legal.captured ? 'take' : 'go') : undefined}
              aria-label={
                sq +
                (p ? ' ' + colors[p.color] + cn[p.type] + (classic ? '' : ' ' + birdPieces[p.type].name) : '')
              }
              data-bird={p && !classic ? birdPieces[p.type].bird : undefined}
              onPointerDown={(e) => {
                if (!e.isPrimary || busy || computer || p?.color !== turn) return;
                drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, from: sq };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (
                  d &&
                  e.pointerId === d.id &&
                  Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 &&
                  pick !== d.from
                )
                  select(d.from);
              }}
              onPointerCancel={() => {
                drag.current = undefined;
              }}
              onPointerUp={(e) => {
                const d = drag.current;
                drag.current = undefined;
                const to = document.elementFromPoint(e.clientX, e.clientY)?.closest('button')?.dataset
                  .square as Square | undefined;
                if (d && to && d.from !== to) tap(to, d.from);
                else if (to === sq) tap(sq);
              }}
              onClick={(e) => {
                if (e.detail === 0) tap(sq);
              }}
            >
              {p && <PieceIcon {...p} classic={classic} mark />}
              {p && !classic && last?.to === sq && settings.powerMode === 'standard' && (
                <i key={pos.moves.length} aria-hidden className="ch-flourish">
                  <Feather />
                  <Feather />
                </i>
              )}
              {i % 8 === 0 && <span>{sq[1]}</span>}
              {i >= 56 && <em>{files[flipped ? 7 - (i % 8) : i % 8]}</em>}
            </button>
          );
        })}
      </div>
      <aside className="ch-right">
        <h3>
          棋谱 <small>{pos.moves.length ? '自动保存' : '白方先行'}</small>
        </h3>
        <div className="ch-history" ref={record}>
          {!history.length && (
            <>
              {lineup(false)}
              <p>
                点选或拖动棋子
                <br />
                绿点走 · 红圈吃
              </p>
            </>
          )}
          {history.map((m, i) =>
            i % 2 === 1 ? null : (
              <div key={i}>
                <em>{1 + i / 2}</em>
                <b>{m}</b>
                <b>{history[i + 1]}</b>
              </div>
            ),
          )}
        </div>
        <footer>
          <button
            onClick={() => {
              set(undoTurn(pos));
              clear();
            }}
            disabled={busy || computer || undoTurn(pos) === pos}
          >
            <RotateCcw />
            悔棋
          </button>
          <button disabled={busy || computer || asking} onClick={() => ask(true)}>
            <Lightbulb />
            提示
          </button>
          <button onClick={start}>
            <Swords />
            重开对局
          </button>
        </footer>
      </aside>
      {(promote || dialog) && (
        <div role="dialog" aria-modal className="modal-backdrop">
          <section className="ch-options">
            {!promote && (
              <button className="ch-close" data-dismiss aria-label="关闭" onClick={() => show(null)}>
                <X />
              </button>
            )}
            {promote ? (
              <>
                <h2>小兵升变</h2>
                <div className="ch-promo">
                  {(['q', 'r', 'b', 'n'] as const).map((type) => (
                    <button key={type} onClick={() => play({ ...promote, promotion: type })}>
                      <PieceIcon type={type} color={turn} classic={classic} />
                      {cn[type]}
                      {!classic && ' · ' + birdPieces[type].name}
                    </button>
                  ))}
                </div>
              </>
            ) : dialog === 'help' ? (
              <>
                <h2>国际象棋</h2>
                {lineup(true)}
                {guide.chess.rules.map((r) => (
                  <p key={r}>{r}</p>
                ))}
                <button data-dismiss onClick={() => show(null)}>
                  继续
                </button>
              </>
            ) : dialog === 'resign' ? (
              <>
                <h2>{colors[turn]}方确认认输？</h2>
                <p>本局会计入战绩。</p>
                <button onClick={() => giveUp(true)}>确认认输</button>
              </>
            ) : dialog === 'end' ? (
              <>
                <h2>{result}</h2>
                <p>
                  {pos.mode === 'both' ? '以白方记录战绩 · ' : ''}共 {pos.moves.length} 手 · +{award.coins}{' '}
                  积分
                </p>
                <strong>本局得分　{award.score}</strong>
                <div>
                  <button onClick={() => show(null)}>查看终局</button>
                  <button onClick={start}>再开一局</button>
                </div>
              </>
            ) : (
              <>
                <h2>{pos.moves.length && !result ? '重开对局？' : '国际象棋'}</h2>
                {lineup(true)}
                <div>
                  {modes.map(([m, label]) => (
                    <button
                      key={m}
                      aria-pressed={options.mode === m}
                      onClick={() => edit({ ...options, mode: m })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {options.mode === 'both' ? (
                  <p>轮流走棋，可手动翻转棋盘。白方的结果计入战绩。</p>
                ) : (
                  <div>
                    {chessLevels.map((l, i) => (
                      <button
                        aria-pressed={options.depth === i}
                        key={l}
                        onClick={() => edit({ ...options, depth: i })}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                )}
                <button className="ch-new" onClick={() => newMatch()}>
                  <Check />
                  {pos.moves.length && !result ? '确认重开，不结算本局' : '开始对局'}
                  <ChevronRight />
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
