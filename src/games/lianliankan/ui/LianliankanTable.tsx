import { useRestart } from '../../../ui/Restart';
import { badge,withDailyDraw,openingSeed,recordDaily } from '../../../platform/daily';
import { observe } from '../../birds/journal';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Hourglass, Lightbulb, RotateCcw, Shuffle, TimerOff } from 'lucide-react';
import {
  cheatClearLlkPairs,
  countRemainingTiles,
  createLlkGrid,
  findAnyLlkPair,
  findLinkPath,
  LLK_CONFIGS,
  removeLlkPair,
  shuffleLlkGrid,
  type LlkDifficulty,
  type LlkGravity,
  type LlkGrid,
  type LlkPair,
  type LlkPos,
} from '../engine/llkEngine';
import { collections, speciesNames } from '../../birds/species';
import { LlkTileFace } from './LlkTileIcon';
import { soundEngine } from '../../../platform/soundEngine';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { Back, Coins, GameTools } from '../../../ui/Tools';
import type { MiniGameProps } from '../../../ui/MiniGame';
import { MiniResult } from '../../../ui/MiniResult';
import { useBackground } from '../../../ui/useBackground';
import './orchard.css';

const modes = { static: '静止', down: '下落', left: '左靠' };
type Step = { id: number; points: number; path: LlkPos[]; a: LlkPos; b: LlkPos; kind: number };
let nextId = 0;
const stamp = (grid: LlkGrid) => grid.map((row) => row.map((n) => (n ? ++nextId : 0)));
const create = (diff: LlkDifficulty, page = 0, random=Math.random) => {
  // Remap after dealing to keep identical pair counts and geometry in every album.
  const grid = createLlkGrid(diff,random).map((row) => row.map((kind) => collections[page].ids[kind - 1] + 1));
  return { grid, ids: stamp(grid) };
};
const same = (a: LlkPos | null | undefined, b: LlkPos) => a?.r === b.r && a.c === b.c;

export function LianliankanTable(props: MiniGameProps & { paused?: boolean }) {
  const { daily,settings, onGameReward, cheatSignalRef, paused } = props;
  const todayPage=daily?openingSeed('lianliankan',daily.day)%collections.length:0;
  const voiceEnd=useRef<(()=>void)|undefined>(undefined);
  useEffect(()=>()=>voiceEnd.current?.(),[]);
  const [diff, setDiff] = useState<LlkDifficulty>('medium');
  const [mode, setMode] = useState<LlkGravity>('static');
  const [timed, setTimed] = useState(true);
  const [page, setPage] = useState(todayPage);
  const [browse, setBrowse] = useState(false);
  const startBoard=(d:LlkDifficulty,collection:number)=>withDailyDraw('lianliankan',daily,rng=>create(d,collection,rng));
  const [board, setBoard] = useState(() => startBoard('medium',todayPage));
  const { grid, ids } = board;
  const [selected, setSelected] = useState<LlkPos | null>(null);
  const [hint, setHint] = useState<LlkPair | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [time, setTime] = useState(LLK_CONFIGS.medium.seconds);
  const [wrong, setWrong] = useState<LlkPos | null>(null);
  const [feedback, setFeedback] = useState('同种鸟配对，最多拐两次');
  const [result, setResult] = useState<{ won: boolean; coins: number } | null>(null);
  const background = useBackground();
  const ended = useRef(false);
  const last = useRef(0);
  const rows = grid.length,
    cols = grid[0].length;
  const remaining = countRemainingTiles(grid);
  const replay = useRestart();
  const tick = timed && !replay.asking && !result && !background && !paused && !browse;
  const scale = LLK_CONFIGS[diff];

  useEffect(() => {
    if (!tick) return;
    const id = window.setInterval(() => setTime((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(id);
  }, [tick, diff]);
  useEffect(() => {
    if (settings.cheats.xrayVision) setHint(findAnyLlkPair(grid));
    else setHint(null);
  }, [settings.cheats.xrayVision, grid]);
  useEffect(() => {
    if (!step) return;
    const id = window.setTimeout(() => setStep(null), 480);
    return () => clearTimeout(id);
  }, [step]);
  useEffect(() => {
    if (!combo) return;
    const id = window.setTimeout(() => {
      setCombo(0);
      last.current = 0;
    }, 3200);
    return () => clearTimeout(id);
  }, [combo, score]);
  useEffect(() => {
    if (!wrong) return;
    const id = window.setTimeout(() => setWrong(null), 250);
    return () => clearTimeout(id);
  }, [wrong]);

  useEffect(() => {
    const won = remaining === 0;
    if (ended.current || (!won && (!timed || time > 0))) return;
    ended.current = true;
    const bonus = diff === 'hard' ? 2.5 : diff === 'medium' ? 1.5 : 1;
    const coins = won
      ? Math.round((150 + (timed ? time * 2 : 0) + score * 0.15) * bonus) * settings.cheats.multiplierBoost
      : 0;
    setResult({ won, coins });
    recordDaily('lianliankan',daily?.day,won,score);
    onGameReward(won, score, coins);
    if (won) {
      soundEngine.playWin();
      triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
    } else soundEngine.playLose();
  }, [remaining, time, timed, diff, settings, onGameReward, score]);

  function put(next: LlkGrid, order?: LlkGrid, requested=false) {
    setSelected(null);
    if (requested || (countRemainingTiles(next) && !findAnyLlkPair(next))) {
      if(!requested) setFeedback('没有能配对的鸟，已重排');
      setBoard(withDailyDraw('lianliankan',daily,rng=>{
        const grid = shuffleLlkGrid(next,rng);
        return {grid,ids:stamp(grid)};
      },board.dailyCursor));
      return;
    }
    setBoard({ grid: next, ids: order ?? stamp(next),dailyCursor:board.dailyCursor });
  }

  useEffect(() => {
    if (!cheatSignalRef) return;
    cheatSignalRef.current = () => {
      if (ended.current) return;
      const res = cheatClearLlkPairs(grid, 3, mode);
      setScore((s) => s + res.cleared * 80);
      setFeedback('清除 ' + res.cleared + ' 对');
      setStep(null);
      soundEngine.playCombo();
      put(res.grid);
    };
    return () => {
      cheatSignalRef.current = null;
    };
  }, [cheatSignalRef, grid, mode]);

  function reset(d: LlkDifficulty = diff, collection = page) {
    ended.current = false;
    last.current = 0;
    setPage(collection);
    setBrowse(false);
    setDiff(d);
    setBoard(startBoard(d,collection));
    setResult(null);
    setScore(0);
    setCombo(0);
    setSelected(null);
    setStep(null);
    setWrong(null);
    setTime(LLK_CONFIGS[d].seconds);
    setFeedback('同种鸟配对，最多拐两次');
    soundEngine.playCardSnap(4);
  }

  function choose(p: LlkPos) {
    if (ended.current || paused || background) return;
    const kind = grid[p.r][p.c];
    if (!kind) return;
    setWrong(null);
    // Keep the matching bird highlighted until the second tap.
    if (!settings.cheats.xrayVision && hint && !same(hint.a, p) && !same(hint.b, p)) setHint(null);
    if (!selected || same(selected, p) || grid[selected.r][selected.c] !== kind) {
      setSelected(same(selected, p) ? null : p);
      setFeedback(same(selected, p) ? '同种鸟配对，最多拐两次' : speciesNames[kind - 1]);
      soundEngine.playSelectTick();
      triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
      return;
    }
    const path = findLinkPath(grid, selected, p);
    if (!path) {
      setWrong(p);
      setFeedback('这条路线被挡住了');
      soundEngine.playPass();
      setSelected(p);
      return;
    }
    const now = performance.now(),
      chain = last.current > 0 && now - last.current < 3200 ? combo + 1 : 1;
    const points = 50 + (chain - 1) * 20;
    last.current = now;
    setCombo(chain);
    setStep({ id: ++nextId, path, points, a: selected, b: p, kind });
    observe('lianliankan', kind - 1);
    setScore(score + points);
    setFeedback(chain >= 2 ? chain + ' 连击 · +' + points : '放飞' + speciesNames[kind - 1]);
    if (timed) setTime((v) => Math.min(scale.seconds, v + 2));
    soundEngine.playLinkZap();
    if (chain > 1) soundEngine.playMatchPop(chain);
    voiceEnd.current = soundEngine.playPairCall(kind-1) ?? voiceEnd.current;
    triggerHapticPattern(
      chain > 2 ? 'match_burst' : 'link_zap',
      settings.hapticsEnabled,
      settings.powerMode,
    );
    put(removeLlkPair(grid, selected, p, mode), removeLlkPair(ids, selected, p, mode));
  }
  function locate(p: LlkPos) {
    return {
      left: ((p.c + 0.32) / (cols + 0.64)) * 100 + '%',
      top: ((p.r + 0.32) / (rows + 0.64)) * 100 + '%',
    };
  }
  const point = (n: number, max: number) => Math.min(max + 0.49, Math.max(0.15, n + 0.82));
  return (
    <div
      className="orchard safe-area"
      style={
        {
          '--cols': cols,
          '--rows': rows,
          '--ratio': ((cols + 0.64) / (rows + 0.64)) * 1.04,
        } as CSSProperties
      }
    >
      <aside>
        <Back onClick={props.onExitToLobby} />
        <section className="orchard-score">
          <Coins value={props.balance} />
          <strong>{score}</strong>
          <b>剩 {remaining / 2} 对</b>
          <div key={score} className="orchard-combo" data-active={combo > 0}>
            <span role="status">{feedback}</span>
            {combo > 0 && <i />}
          </div>
        </section>
        <button className="orchard-page" disabled={!!daily} onClick={() => setBrowse(true)} aria-label="切换鸟群">
          {daily?badge(daily):collections[page].name+' ›'}
        </button>
        <section className="orchard-opts">
          {(Object.keys(LLK_CONFIGS) as LlkDifficulty[]).map((d) => (
            <button key={d} disabled={!!daily && d!==diff} aria-pressed={d === diff} onClick={() => reset(d)}>
              {LLK_CONFIGS[d].label}
            </button>
          ))}
        </section>
      </aside>
      <main className="fruit-board">
        {grid.flatMap((row, r) =>
          row.map((kind, c) => {
            if (!kind) return null;
            const pos = { r, c },
              on = same(selected, pos),
              marked = same(hint?.a, pos) || same(hint?.b, pos);
            return (
              <button
                key={ids[r][c]}
                type="button"
                aria-pressed={on}
                data-kind={kind}
                data-cell={r + '-' + c}
                data-hint={marked || undefined}
                className={'fruit-tile' + (same(wrong, pos) ? ' wrong' : '')}
                style={locate(pos)}
                onClick={() => choose(pos)}
              >
                <LlkTileFace kind={kind} />
              </button>
            );
          }),
        )}
        {step && (
          <div key={step.id} className="fruit-step" aria-hidden>
            <svg viewBox={'0 0 ' + (cols + 0.64) + ' ' + (rows + 0.64)} preserveAspectRatio="none">
              {['#0cb9cd', '#ffec79', '#ffffff'].map((color, i) => (
                <polyline
                  key={color}
                  fill="none"
                  stroke={color}
                  strokeWidth={[0.24, 0.151, 0.082][i]}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={step.path.map((p) => point(p.c, cols) + ',' + point(p.r, rows)).join(' ')}
                />
              ))}
            </svg>
            {[step.a, step.b].map((p, i) => (
              <div
                key={i}
                className="fruit-burst"
                style={{ ...locate(p), '--fly': i ? '78%' : '-78%' } as CSSProperties}
              >
                <LlkTileFace kind={step.kind} />
                <i />
              </div>
            ))}
            <span style={locate({ ...step.b, r: Math.max(1, step.b.r) })}>+{step.points}</span>
          </div>
        )}
      </main>
      <aside>
        <GameTools {...props} />
        <button
          disabled={!!daily} className={'orchard-clock' + (timed && time < 20 ? ' urgent' : '')}
          type="button"
          onClick={() => {
            setTimed(!timed);
            soundEngine.playSelectTick();
          }}
        >
          {timed ? <Hourglass /> : <TimerOff />}
          {timed ? Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0') : '不限时'}
          {timed && <i style={{ width: (100 * time) / scale.seconds + '%' }} />}
        </button>
        <section className="orchard-opts">
          {(Object.keys(modes) as LlkGravity[]).map((m) => (
            <button
              key={m}
              disabled={!!daily && mode!==m} aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                soundEngine.playSelectTick();
                setFeedback('消除后' + modes[m]);
              }}
            >
              {modes[m]}
            </button>
          ))}
        </section>
        <section className="orchard-tools">
          <button
            className="btn btn-gold"
            onClick={() => {
              setSelected(null);
              setHint(findAnyLlkPair(grid));
              soundEngine.playSelectTick();
              setFeedback('点选两张发光的牌');
            }}
          >
            <Lightbulb />
            提示
          </button>
          <button
            className="btn"
            onClick={() => {
              setStep(null);
              put(grid,undefined,true);
              soundEngine.playCardSnap(3);
            }}
          >
            <Shuffle />
            重排
          </button>
          <button className="btn" data-restart onClick={replay.open}>
            <RotateCcw />
            重开
          </button>
        </section>
      </aside>
      {replay.sheet(() => reset(), daily ? '回到今天相同的开局，今日最佳成绩会保留。' : '保留当前鸟群和难度，重新排列鸟牌。本局不计胜负。')}
      {browse && (
        <div role="dialog" aria-label="选择鸟群" aria-modal className="modal-backdrop">
          <section className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">选择鸟群</h2>
              <button data-dismiss className="btn-chip" onClick={() => setBrowse(false)}>
                取消
              </button>
            </div>
            <div className="modal-body orchard-pages">
              换一组鸟会重新开局。大师档每组都有 24 种鸟。
              {collections.map((collection, i) => (
                <button
                  key={i}
                  className="btn"
                  aria-pressed={page === i}
                  onClick={() => {
                    if (i === page) {
                      setBrowse(false);
                      return;
                    }
                    reset(diff, i);
                  }}
                >
                  <b>{collection.name}</b>
                  {collection.ids.slice(0, 4).map((id) => (
                    <LlkTileFace key={id} kind={id + 1} />
                  ))}
                  {page === i ? '当前' : '开局'}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      {result && (
        <MiniResult
          {...result}
          score={score}
          title={result.won ? '所有小鸟已放飞' : '时间到了'}
          summary={
            '放飞 ' +
            (rows * cols - remaining) / 2 +
            ' 对 · ' +
            (result.won ? (timed ? '剩 ' + time + ' 秒' : '不限时') : '剩 ' + remaining / 2 + ' 对')
          }
          onExit={props.onExitToLobby}
          onReplay={() => reset()}
        />
      )}
    </div>
  );
}
