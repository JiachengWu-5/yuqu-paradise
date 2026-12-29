import { useRestart } from '../../../ui/Restart';
import { badge,openingRng,recordDaily,type Challenge } from '../../../platform/daily';
import { GameStreak } from '../../../ui/GameStreak';
import { observe } from '../../birds/journal';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { ChevronDown, Layers, Lightbulb, RefreshCw, Undo2 } from 'lucide-react';
import {
  canDropRun,
  canPickRun,
  cheatCompleteSpiderRun,
  createSpiderState,
  dealSpiderStock,
  findSpiderHint,
  moveSpiderRun,
  SPIDER_RANK_LABELS,
  SPIDER_SUIT_SYMBOLS,
  undoSpiderMove,
  type SpiderHint,
  type SpiderState,
} from '../engine/spiderEngine';
import { speciesNames } from '../../birds/species';
import { BirdIcon } from '../../birds/BirdIcon';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { soundEngine } from '../../../platform/soundEngine';
import { Coins, GameBar, type NavProps } from '../../../ui/Tools';
import { Celebration, VfxOverlay, type VfxEvent } from '../../../ui/VfxOverlay';
import { spiderLayout } from './cardLayout';
import { SpiderFace } from './SpiderFace';
import './spider.css';

export interface SpiderTableProps extends NavProps {
  daily?:Challenge;
  balance: number;
  onGameReward: (won: boolean, score: number, deltaCoins: number) => void;
  cheatSignalRef?: React.MutableRefObject<(() => void) | null>;
}

type Pick = { col: number; startIndex: number };
type Gesture = Pick & { x: number; y: number; id: number; dragging: boolean };
type Motion = { kind: 'move' | 'deal' | 'undo'; positions: Map<string, DOMRect>; open: Set<string> };

export function SpiderTable(props: SpiderTableProps) {
  const { daily, settings, balance, onGameReward, cheatSignalRef } = props;
  const [state, setState] = useState<SpiderState>(() => createSpiderState(1,1,openingRng('spider',daily)));
  const [selected, setSelected] = useState<Pick | null>(null);
  const [hint, setHint] = useState<SpiderHint | null>(null);
  const replay = useRestart();
  const [modePicker, setModePicker] = useState(false);
  const [message, setMessage] = useState('');
  const [shaking, setShaking] = useState(-1);
  const [vfx, setVfx] = useState<VfxEvent | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const board = useRef<HTMLElement>(null);
  const stock = useRef<HTMLButtonElement>(null);
  const pointer = useRef<Gesture | null>(null);
  const motion = useRef<Motion | null>(null);
  const rewardedMatchId = useRef(-1);
  const [view, setView] = useState({ width: 680, height: 296 });
  const layout = useMemo(() => spiderLayout(view.width, view.height, state.tableau), [view, state.tableau]);
  const { cardWidth, cardHeight, stacks } = layout;
  const { suitsMode, tableau, completedRuns, phase } = state;
  const mult = suitsMode === 4 ? 3 : suitsMode === 2 ? 2 : 1;
  const coins = (200 + Math.round(state.score * 0.4)) * mult * settings.cheats.multiplierBoost;
  const haptic = useCallback(
    (kind: Parameters<typeof triggerHapticPattern>[0]) =>
      triggerHapticPattern(kind, settings.hapticsEnabled, settings.powerMode),
    [settings.hapticsEnabled, settings.powerMode],
  );

  useLayoutEffect(() => {
    const el = board.current!;
    const measure = () => setView({ width: el.clientWidth, height: el.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);

  const snapshot = (kind: Motion['kind']) => {
    if (settings.powerMode !== 'standard' || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    const positions = new Map<string, DOMRect>(),
      open = new Set<string>();
    board.current?.querySelectorAll<HTMLElement>('[data-sp]').forEach((el) => {
      positions.set(el.dataset.sp!, el.getBoundingClientRect());
      if (el.classList.contains('up')) open.add(el.dataset.sp!);
    });
    motion.current = { kind, positions, open };
  };
  useLayoutEffect(() => {
    const prev = motion.current;
    motion.current = null;
    if (!prev || !stock.current) return;
    const origin = stock.current.getBoundingClientRect();
    const items = Array.from(board.current!.querySelectorAll<HTMLElement>('[data-sp]')).map((el) => ({
      el,
      id: el.dataset.sp!,
      to: el.getBoundingClientRect(),
      col: Number(el.parentElement!.dataset.col),
    }));
    items.forEach(({ el, id, to, col }) => {
      const dealing = !prev.positions.has(id) && prev.kind === 'deal';
      const from = prev.positions.get(id) ?? origin;
      const dx = from.left - to.left,
        dy = from.top - to.top;
      const flip = !dealing && !prev.open.has(id) && el.classList.contains('up');
      if (Math.abs(dx) + Math.abs(dy) < 1 && !flip) return;
      el.animate(
        [
          {
            transform:
              'translate(' +
              dx +
              'px,' +
              dy +
              'px) scale(' +
              (dealing ? 0.44 : 1) +
              ') rotateY(' +
              (flip ? 92 : 0) +
              'deg)',
            opacity: dealing ? 0.35 : 1,
          },
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
        ],
        {
          duration: dealing ? 250 : 200,
          delay: dealing ? col * 33 : 0,
          easing: 'cubic-bezier(.2,.72,.26,1)',
          fill: 'backwards',
        },
      );
    });
  }, [state]);

  useEffect(() => {
    if (!vfx) return;
    const t = window.setTimeout(() => setVfx(null), 1000);
    return () => window.clearTimeout(t);
  }, [vfx]);

  useEffect(() => {
    if (shaking === -1) return;
    const t = window.setTimeout(() => setShaking(-1), 360);
    return () => window.clearTimeout(t);
  }, [shaking]);

  useEffect(() => {
    if (phase !== 'won' || rewardedMatchId.current === state.matchId) return;
    rewardedMatchId.current = state.matchId;
    soundEngine.playHuFanfare();
    haptic('hu_win');
    recordDaily('spider',daily?.day,true,state.score);
    onGameReward(true, state.score, coins);
  }, [phase, state, coins, haptic, onGameReward]);

  const commit = useCallback(
    (next: SpiderState) => {
      if (next.lastCompletedSuit !== null) observe('spider', ...next.completedRuns.map((_, i) => i));
      if (next.lastCompletedSuit !== null && next.phase !== 'won') {
        soundEngine.playCombo();
        haptic('combo');
        setVfx({
          id: Date.now(),
          kind: 'burst',
          title: '放飞' + speciesNames[Math.max(0, next.completedRuns.length - 1)],
          subtitle: SPIDER_SUIT_SYMBOLS[next.lastCompletedSuit] + ' K → A   +100 分',
          accent: '#28d5b4',
        });
      }
      setState(next);
      setSelected(null);
      setMessage('');
      setHint(null);
    },
    [haptic],
  );

  useEffect(() => {
    if (cheatSignalRef) {
      cheatSignalRef.current = () => commit(cheatCompleteSpiderRun(state));
      return () => {
        cheatSignalRef.current = null;
      };
    }
  }, [cheatSignalRef, state, commit]);

  const newGame = (mode = suitsMode) => {
    soundEngine.playCardSnap(4);
    setVfx(null);
    commit(createSpiderState(mode, state.matchId + 1,openingRng('spider',daily)));
    setModePicker(false);
  };
  const reject = (col: number, msg: string) => {
    setMessage(msg);
    setShaking(col);
    soundEngine.playPass();
  };
  const move = (pick: Pick, dest: number) => {
    const next = moveSpiderRun(state, pick.col, pick.startIndex, dest);
    if (next === state) return false;
    snapshot('move');
    if (next.lastCompletedSuit === null) {
      soundEngine.playCardSnap();
      haptic('card_play');
    }
    commit(next);
    return true;
  };
  const pickCard = (col: number, startIndex: number) => {
    if (phase !== 'playing') return;
    setMessage('');
    setHint(null);
    if (selected) {
      if (selected.col === col && selected.startIndex === startIndex) {
        const run = tableau[col].slice(startIndex);
        const candidates = tableau
          .map((dst, i) => ({ i, score: dst.length ? (dst.at(-1)?.suit === run[0].suit ? 2 : 1) : 0 }))
          .filter((dst) => dst.i !== col && canDropRun(tableau[dst.i], run))
          .sort((a, b) => b.score - a.score);
        if (candidates.length) move(selected, candidates[0].i);
        else {
          setSelected(null);
          reject(col, '这串牌暂时没有落点');
        }
        return;
      }
      if (selected.col !== col && move(selected, col)) return;
    }
    if (canPickRun(tableau[col], startIndex)) {
      soundEngine.playSelectTick();
      haptic('tap');
      setSelected({ col, startIndex });
    } else {
      setSelected(null);
      reject(col, startIndex < 0 ? '请先选中要移动的牌' : '只能移动同花色的连续降序牌');
    }
  };

  const handleHint = () => {
    const h = findSpiderHint(state);
    setHint(h);
    setSelected(h && { col: h.fromCol, startIndex: h.startIndex });
    if (h) {
      setMessage('第 ' + (h.fromCol + 1) + ' 列移到第 ' + (h.toCol + 1) + ' 列');
      soundEngine.playSelectTick();
      haptic('tap');
    } else reject(-1, state.stock.length ? '暂无可接的牌，试试发牌' : '暂无可接的牌，试试撤销');
  };
  const handleDeal = () => {
    if (!state.stock.length) return;
    snapshot('deal');
    soundEngine.playCardSnap(5);
    haptic('card_play');
    commit(dealSpiderStock(state));
  };
  const handleUndo = () => {
    snapshot('undo');
    soundEngine.playPass();
    haptic('tap');
    commit(undoSpiderMove(state));
  };
  const targetColumn = (x: number, y: number) => {
    const rect = board.current!.getBoundingClientRect();
    if (x < rect.left || x >= rect.right || y < rect.top || y > rect.bottom) return -1;
    return Math.min(9, Math.floor((x - rect.left) / (rect.width / 10)));
  };
  const down = (e: PointerEvent<HTMLElement>) => {
    if (pointer.current || e.button !== 0 || phase !== 'playing') return;
    const target = e.target as HTMLElement;
    const col = targetColumn(e.clientX, e.clientY);
    if (col < 0) return;
    const startIndex = Number(target.closest<HTMLElement>('[data-idx]')?.dataset.idx ?? -1);
    pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY, col, startIndex, dragging: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const drag = (e: PointerEvent<HTMLElement>) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (!p.dragging) {
      if (Math.hypot(dx, dy) < 6 || !canPickRun(tableau[p.col], p.startIndex)) return;
      p.dragging = true;
      setSelected({ col: p.col, startIndex: p.startIndex });
      setHint(null);
      setMessage('');
      haptic('tap');
      soundEngine.playSelectTick();
    }
    // Only the picked cards follow the pointer. No animation loop runs at rest.
    const source = e.currentTarget.children[p.col] as HTMLElement;
    source.style.setProperty('--dx', dx + 'px');
    source.style.setProperty('--dy', dy + 'px');
    setHover(targetColumn(e.clientX, e.clientY));
  };
  const end = (e: PointerEvent<HTMLElement>) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    pointer.current = null;
    setHover(null);
    if (e.type !== 'pointerup') {
      setSelected(null);
      return;
    }
    const col = targetColumn(e.clientX, e.clientY);
    if (p.dragging || col !== p.col) {
      if (col < 0 || col === p.col) {
        setSelected(null);
        return;
      }
      if (!move(p, col)) {
        reject(col, '请接到大一点的牌下方，或移到空列');
        setSelected(null);
      }
    } else if (p.startIndex >= 0 || selected) pickCard(p.col, p.startIndex);
  };
  const run = selected ? tableau[selected.col].slice(selected.startIndex) : [];
  const info = message || (selected ? '已选 ' + run.length + ' 张 · 点亮的列可接牌' : state.lastBanner);
  const vars = { '--sw': cardWidth + 'px', '--sh': cardHeight + 'px' } as CSSProperties;
  return (
    <div className="arc-layout safe-area spider-bg" style={vars}>
      <VfxOverlay event={vfx} />
      {replay.sheet(() => newGame(), daily ? '回到今天相同的开局，今日最佳成绩会保留。' : '保留所选花色难度，重新发牌。本局不计胜负。')}
      <GameBar {...props}>
        {replay.button}
        <b className="sp-title">
          <img alt="" src="./art/spider.webp" />
          {daily?badge(daily):'蜘蛛纸牌'}
        </b>
        <button className="btn-chip" onClick={() => setModePicker(true)}>
          {suitsMode} 花色 <ChevronDown />
        </button>
        <div className="sp-stat">
          得分 <b>{state.score}</b> 步数 <b>{state.moves}</b>
        </div>
        <Coins value={balance} />
      </GameBar>
      <main
        className="spider-board"
        ref={board}
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      >
        {tableau.map((col, i) => {
          const legal = selected && selected.col !== i && canDropRun(col, run);
          const active = hover === i && legal;
          const current = selected?.col === i;
          const { offsets, face, back } = stacks[i];
          return (
            <div
              key={i}
              data-col={i}
              className={[
                'spider-col',
                legal && 'legal',
                current && hover !== null && 'moving',
                active && 'drop',
                hint?.toCol === i && 'hint-col',
                shaking === i && 'reject',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="slot-ghost" style={{ top: col.length ? offsets.at(-1) : 0 }}>
                {!col.length && '♤'}
              </div>
              {col.map((card, j) => {
                const picked = selected && current && j >= selected.startIndex;
                const red = card.suit === 1 || card.suit === 3;
                const exposed = j === col.length - 1 ? cardHeight : card.faceUp ? face : back;
                return (
                  <button
                    key={card.id}
                    data-sp={card.id}
                    data-idx={j}
                    className={[
                      'spider-card',
                      card.faceUp ? 'up' : 'down',
                      red && 'red',
                      picked && 'selected',
                      picked && hint && 'hint-src',
                      j === col.length - 1 && 'last',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={
                      {
                        top: offsets[j],
                        zIndex: j + 1,
                        '--index-size': Math.max(8, Math.min(cardWidth * 0.278, exposed * 0.84)) + 'px',
                        '--order': i,
                      } as CSSProperties
                    }
                    aria-label={
                      '第' +
                      (i + 1) +
                      '列 ' +
                      (card.faceUp || settings.cheats.xrayVision
                        ? SPIDER_RANK_LABELS[card.rank] + SPIDER_SUIT_SYMBOLS[card.suit]
                        : '暗牌')
                    }
                    aria-pressed={Boolean(picked)}
                    onClick={(e) => {
                      if (e.detail === 0) pickCard(i, j);
                    }}
                  >
                    <SpiderFace card={card} peek={settings.cheats.xrayVision} />
                  </button>
                );
              })}
            </div>
          );
        })}
      </main>
      <footer className="sp-tray">
        <div className="sp-runs" aria-label="已收齐的牌组">
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} className={completedRuns[i] !== undefined ? 'full' : ''}>
              {completedRuns[i] !== undefined ? (
                <>
                  <BirdIcon id={i} />
                  <small>{SPIDER_SUIT_SYMBOLS[completedRuns[i]]}</small>
                </>
              ) : (
                ''
              )}
            </i>
          ))}
          <b>{completedRuns.length}/8 组</b>
        </div>
        <span role="status" className={info ? 'has-info' : ''}>
          {info || '拖动同花顺 · 双击自动接牌'}
        </span>
        <button className="btn btn-ghost" onClick={handleHint}>
          <Lightbulb />
          提示
        </button>
        <button className="btn btn-ghost" onClick={handleUndo} disabled={!state.history.length}>
          <Undo2 />
          撤销
        </button>
        <button ref={stock} className="btn btn-gold" onClick={handleDeal} disabled={!state.stock.length}>
          <Layers />
          发牌 {state.stock.length}
        </button>
      </footer>
      {modePicker && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card sp-picker">
            <div className="modal-header">
              <h2 className="modal-title">蜘蛛纸牌</h2>
              <button className="btn-chip" data-dismiss onClick={() => setModePicker(false)}>
                继续本局
              </button>
            </div>
            <div className="modal-body">
              <p>
                将牌接到点数大一的明牌下，空列可放任意牌。连续的同花降序牌可一起拖动，集齐同花色 K 到 A
                自动收走。每收齐一组就放飞一只鸟，集满 8 组获胜。
              </p>
              <p>选中一张牌后，再点一次可自动接牌。也可点亮起的目标列。</p>
              <b>选择花色后重新发牌</b>
              <div>
                {([1, 2, 4] as const).map((n) => (
                  <button
                    key={n}
                    className={n === suitsMode ? 'btn btn-gold' : 'btn btn-ghost'}
                    disabled={!!daily&&n!==1} onClick={() => newGame(n)}
                  >
                    {n === suitsMode && <RefreshCw />}
                    {n} 花色
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {phase === 'won' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <Celebration won />
          <div className="modal-card sp-picker">
            <div className="modal-header">
              <h2 className="modal-title">八组收齐，群鸟归林！</h2>
              <strong className="delta-pos">+{coins} 积分</strong>
            </div>
            <div className="modal-body">
              <GameStreak />
              本局得分 {state.score} · 移动 {state.moves} 步
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={props.onExitToLobby}>
                返回大厅
              </button>
              <button className="btn btn-gold" onClick={() => newGame()}>
                再来一局
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
