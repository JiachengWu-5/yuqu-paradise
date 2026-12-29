import { badge,withDailyDraw,recordDaily } from '../../platform/daily';
import { observe } from '../birds/journal';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  Bird,
  BookOpen,
  Check,
  Feather,
  Lightbulb,
  RefreshCw,
  ShieldCheck,
  Shuffle,
  Undo2,
  X,
} from 'lucide-react';
import { soundEngine } from '../../platform/soundEngine';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { GameBar, Tool } from '../../ui/Tools';
import type { MiniGameProps } from '../../ui/MiniGame';
import { MiniResult } from '../../ui/MiniResult';
import { BirdIcon } from '../birds/BirdIcon';
import { speciesNames } from '../birds/species';
import { capacity, deal, exposed, fields, pick, shuffleRemaining, type Board } from './engine';
import './trio.css';

type Level = keyof typeof fields;
const levels = Object.keys(fields) as Level[];
type Flight = { key: number; id: number; triple: boolean; style: CSSProperties };
const tips = ['选无遮挡的亮牌', '相同的三只一起放飞', '槽里最多暂留六只'];
export function TrioTable(props: MiniGameProps & { best: number }) {
  const { daily,settings, best, onGameReward, onExitToLobby } = props;
  const startBoard = (level: Level) => withDailyDraw('trio',daily,rng=>deal(level,rng));
  const [board,setBoard] = useState(()=>startBoard(daily?(daily.hard?'hard':'easy'):settings.difficulty));
  const [note, notify] = useState('点击亮牌，集齐三只');
  const [shine, light] = useState(-1);
  const [denied, deny] = useState(-1);
  const [info, show] = useState(false);
  const [change, confirm] = useState<Level | null>(null);
  const [flights, animate] = useState<Flight[]>([]);
  const [flash, setFlash] = useState<{ at: number; id: number; points: number } | null>(null);
  const [settled, settle] = useState(false);
  const [cell, setCell] = useState(44);
  const [game, setGame] = useState(0);
  const slots = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const history = useRef<Board[]>([]);
  const nextId = useRef(0);
  const paid = useRef(false);
  const level = board.level;
  const field = fields[level];
  const total = board.tiles.length / 3;
  const done = board.matches === total;
  const coins = ((board.score / 11) | 0) * settings.cheats.multiplierBoost;
  const tier = levels.indexOf(level);
  const calm = settings.powerMode !== 'standard';
  useEffect(() => {
    const resize = () => {
      const node = stage.current!;
      setCell(
        Math.max(1, Math.min(node.clientWidth / field.columns, (node.clientHeight - 6) / field.rows)),
      );
    };
    const observer = new ResizeObserver(resize);
    observer.observe(stage.current!);
    resize();
    return () => observer.disconnect();
  }, [field]);
  useEffect(() => {
    if (!done) return;
    if (!paid.current) {
      paid.current = true;
      recordDaily('trio',daily?.day,true,board.score, level==='hard');
      onGameReward(true, board.score, coins);
      soundEngine.playWin();
      triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
    }
    const t = window.setTimeout(() => settle(true), calm ? 180 : 770);
    return () => window.clearTimeout(t);
  }, [done, board.score, onGameReward, coins, settings, calm, level, daily?.day]);
  function reset(d: Level) {
    history.current = [];
    paid.current = false;
    notify('点击亮牌，集齐三只');
    setBoard(startBoard(d));
    setFlash(null);
    deny(-1);
    light(-1);
    animate([]);
    confirm(null);
    settle(false);
    setGame((n) => n + 1);
    soundEngine.playCardSnap(3);
  }
  function request(d: Level) {
    if (board.moves || board.shuffles !== 2) confirm(d);
    else reset(d);
  }
  function suggest(message = '下一步选发光的鸟') {
    light(board.route[0]);
    notify(message);
    soundEngine.playSelectTick();
  }
  function take(i: number, source: HTMLButtonElement) {
    if (done || info || change) return;
    const outcome = pick(board, i);
    const id = board.birds[i];
    if (!outcome.ok) {
      deny(i);
      suggest(
        outcome.reason === 'full'
          ? '别填满第七格，先凑一组'
          : outcome.reason === 'covered'
            ? '先拿上面的亮牌'
            : '已保留活局，试试亮框这张',
      );
      triggerHapticPattern('capture', settings.hapticsEnabled, settings.powerMode);
      return;
    }
    const { next, triple, points, slot } = outcome;
    history.current.push(board);
    setBoard(next);
    light(-1);
    deny(-1);
    const key = ++nextId.current;
    if (!calm && slots.current) {
      const end = slots.current.children[slot].getBoundingClientRect();
      const from = source.getBoundingClientRect();
      const style = {
        width: from.width,
        height: from.height,
        left: from.left,
        top: from.top,
        '--dx': end.left - from.left + (end.width - from.width) / 2 + 'px',
        '--dy': end.top - from.top + (end.height - from.height) / 2 + 'px',
        '--scale': end.width / from.width,
      } as CSSProperties;
      animate((prev) => [...prev.slice(-6), { id, key, triple, style }]);
    }
    if (triple) {
      observe('trio', id);
      soundEngine.playMatchPop(1 + (next.matches % 7));
      soundEngine.playArcadeEffect('bird', id);
      notify('放飞了三只' + speciesNames[id]);
      setFlash({ at: key, id, points });
    } else {
      soundEngine.playCardSnap();
      notify(
        next.tray.length >= 5
          ? '槽位紧张，优先凑三只'
          : speciesNames[id] + ' · 还差 ' + (3 - next.tray.filter((b) => b === id).length) + ' 只',
      );
    }
    triggerHapticPattern(triple ? 'match_burst' : 'tap', settings.hapticsEnabled, settings.powerMode);
  }
  function undo() {
    const prev = history.current.pop();
    if (!prev) return;
    setBoard(prev);
    notify('已撤回上一步');
    light(-1);
    deny(-1);
    animate([]);
    setFlash(null);
    soundEngine.playSelectTick();
  }
  function remix() {
    if (!board.shuffles) return;
    history.current.push(board);
    setBoard(withDailyDraw('trio',daily,rng=>shuffleRemaining(board,rng),board.dailyCursor));
    light(-1);
    deny(-1);
    notify('重排后仍有解');
    animate([]);
    setGame((n) => n + 1);
    soundEngine.playCardSnap(4);
  }
  const panel = info || change || done;
  const close = () => {
    show(false);
    confirm(null);
  };
  return (
    <div className={'trio safe-area tr-' + level} style={{ '--cell': cell + 'px' } as CSSProperties}>
      <div className="tr-shell" inert={!!panel}>
        <GameBar {...props}>
          <strong>
            <Bird />
            {daily?badge(daily):'鸟了个鸟'}
          </strong>
          <span className="tr-score" key={board.score}>
            {board.score.toLocaleString()} 分
          </span>
          <span className="tr-left">
            放飞 {board.matches} / {total} 组
          </span>
          <Tool icon={BookOpen} label="玩法" onClick={() => show(true)} />
        </GameBar>
        <main>
          <aside className="tr-status">
            <img alt="" src="./art/trio.webp" />
            <b>{field.name}</b>
            <div className="tr-meter">
              <i style={{ width: (board.matches / total) * 100 + '%' }} />
            </div>
            <div className="tr-levels">
              {levels.map((key, index) => (
                <button
                  key={key}
                  disabled={!!daily && key!==level} aria-pressed={key === level}
                  onClick={() => {
                    if (key !== level) request(key);
                  }}
                >
                  {['新手', '进阶', '大师'][index]} <small>{[54, 81, 120][index]} 张</small>
                </button>
              ))}
            </div>
          </aside>
          <div className="tr-center">
            <div ref={stage} className="tr-stage">
              <div
                className="tr-stack"
                key={game}
                style={{ width: cell * field.columns, height: cell * field.rows }}
              >
                {board.tiles.map(({ id: i, x, y, layer }) => {
                  if (board.removed[i]) return null;
                  const open = exposed(board, i);
                  const bird = board.birds[i];
                  return (
                    <button
                      type="button"
                      data-tile={i}
                      data-open={open}
                      data-hint={shine === i || undefined}
                      data-bird={bird}
                      disabled={!open}
                      key={i}
                      aria-label={speciesNames[bird] + (open ? '' : ' · 遮挡')}
                      className={'tr-piece' + (denied === i ? ' denied' : '')}
                      onClick={(e) => take(i, e.currentTarget)}
                      style={{ left: x * cell, top: y * cell - layer * 1.3, zIndex: layer + 1 }}
                    >
                      <BirdIcon id={bird} />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="tr-slots" data-alert={board.tray.length >= 5} ref={slots} aria-label="七格鸟巢">
              {Array.from({ length: capacity }, (_, i) => (
                <div key={i}>
                  {i < board.tray.length ? (
                    <div className="tr-piece" key={board.tray[i]} aria-label={speciesNames[board.tray[i]]}>
                      <BirdIcon id={board.tray[i]} />
                    </div>
                  ) : (
                    <Feather />
                  )}
                </div>
              ))}
            </div>
            {flash && !calm && (
              <div key={flash.at} className="tr-release">
                {[0, 1, 2].map((i) => (
                  <BirdIcon key={i} id={flash.id} />
                ))}
                <b>+{flash.points}</b>
              </div>
            )}
          </div>
          <aside className="tr-controls">
            <div className="tr-note">
              <b>
                <ShieldCheck />
                活局保护
              </b>
              <span role="status">{note}</span>
            </div>
            <button className="btn btn-gold" onClick={() => suggest()}>
              <Lightbulb />
              提示
            </button>
            <button className="btn" disabled={!history.current.length} onClick={undo}>
              <Undo2 />
              撤销
            </button>
            <button className="btn" disabled={!board.shuffles} onClick={remix}>
              <Shuffle />
              洗牌 ×{board.shuffles}
            </button>
            <button className="btn" data-restart onClick={() => confirm(level)}>
              <RefreshCw />
              重开
            </button>
          </aside>
        </main>
      </div>
      {flights.map((f) => (
        <div
          key={f.key}
          style={f.style}
          className="tr-piece tr-fly"
          aria-hidden
          onAnimationEnd={() => animate((arr) => arr.filter((a) => a.key !== f.key))}
        >
          <BirdIcon id={f.id} />
        </div>
      ))}
      {(info || change) && (
        <div className="modal-backdrop" role="dialog" aria-modal aria-label={info ? '玩法' : '重开'}>
          <section className="modal-card tr-guide">
            <div className="modal-header">
              <h2 className="modal-title">{info ? '鸟了个鸟 · 七格放飞' : '重新发牌？'}</h2>
              <button className="btn-chip" data-dismiss onClick={close}>
                <X />
                关闭
              </button>
            </div>
            <div className="modal-body">
              {info ? (
                <>
                  {tips.map((tip, i) => (
                    <p key={tip}>
                      <b>
                        {i + 1}　{tip}
                      </b>
                      <br />
                      {
                        [
                          '先拿最上方的鸟牌，翻出下层。任何部分被压住的牌暂时不能选。',
                          '选中的鸟牌进入下方的鸟巢，三只相同的鸟会自动飞走。清空所有牌就获胜。',
                          '第七格只用来凑齐三只。每一步都会检查能否清盘，无法确认有解时会保留原局并标出下一步。提示和撤销可反复使用。',
                        ][i]
                      }
                    </p>
                  ))}
                </>
              ) : (
                <p>本局进度将清空，重新挑战「{fields[change!].name}」。</p>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-gold" onClick={() => (info ? close() : reset(change!))}>
                <Check />
                {info ? '知道了' : '确认重开'}
              </button>
            </div>
          </section>
        </div>
      )}
      {settled && (
        <MiniResult
          title="群鸟归林"
          won
          coins={coins}
          score={board.score}
          best={best}
          summary={field.name + ' · 放飞 ' + board.tiles.length + ' 只鸟'}
          onExit={onExitToLobby}
          onReplay={() => reset(daily?level:levels[(tier + 1) % 3])}
          action={tier < 2 ? '下一关' : '再来一轮'}
        />
      )}
    </div>
  );
}
