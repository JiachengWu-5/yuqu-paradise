import { useRestart } from '../../../ui/Restart';
import { observe } from '../../birds/journal';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Lightbulb, RotateCcw, Shuffle } from 'lucide-react';
import {
  cheatSpawnRainbowPair,
  createMatch3Board,
  findValidMoves,
  resolveMatch3Swap,
  shuffleMatch3Board,
  type M3Cell,
  type M3Pos,
  type M3CascadeStep,
} from '../engine/match3Engine';
import { BirdIcon } from '../../birds/BirdIcon';
import { speciesNames } from '../../birds/species';
import { GemIcon, gemColors, gemNames } from './GemIcon';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { soundEngine } from '../../../platform/soundEngine';
import { Back, Coins, GameTools } from '../../../ui/Tools';
import { MiniResult } from '../../../ui/MiniResult';
import type { MiniGameProps } from '../../../ui/MiniGame';
import { useSequence } from '../../../ui/useSequence';
import './crystal.css';

type Swap = { a: M3Pos; b: M3Pos };
type Press = { id: number; x: number; y: number; start: M3Pos };
type Summary = { won: boolean; coins: number };
const same = (a: M3Pos | null | undefined, b: M3Pos) => a?.r === b.r && a.c === b.c;
const xy = (p: M3Pos) => ({ left: p.c * 12.5 + '%', top: p.r * 12.5 + '%' });
const specials = { none: '', row: '横扫', col: '竖扫', bomb: '爆破', rainbow: '彩虹球' };

export function Match3Table(props: MiniGameProps) {
  const { settings, balance, onExitToLobby, onGameReward, cheatSignalRef } = props;
  const replay = useRestart();
  const [level, setLevel] = useState(1);
  const [board, setBoard] = useState<M3Cell[][]>(createMatch3Board);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(22);
  const [selected, setSelected] = useState<M3Pos | null>(null);
  const [hint, setHint] = useState<Swap | null>(null);
  const [result, setResult] = useState<Summary | null>(null);
  const [burst, setBurst] = useState<M3CascadeStep | null>(null);
  const [float, setFloat] = useState<(M3Pos & { value: number; combo: number }) | null>(null);
  const [message, setMessage] = useState('滑动交换相邻宝石');
  const [born, setBorn] = useState<Map<number, number>>(new Map());
  const [busy, setBusy] = useState(false);
  const [highest, setHighest] = useState(0);
  const [miss, setMiss] = useState<Swap | null>(null);
  const press = useRef<Press | null>(null);
  const queued = useRef(false);
  const { wait, cancel } = useSequence();
  const infinite = settings.cheats.match3InfiniteMoves;
  const target = 1500 + (level - 1) * 750;
  const progress = (value: number) => Math.min(3, Math.floor((value * 3) / target));
  const freed = progress(score);
  const companions = Array.from({ length: 3 }, (_, i) => ((level - 1) * 3 + i) % speciesNames.length);
  const speed = settings.powerMode === 'oled-eco' ? 0.06 : settings.powerMode === 'eco' ? 0.55 : 1;

  function prepare() {
    setBoard(cheatSpawnRainbowPair);
    setMessage('交换中间两颗彩虹球清屏');
    setHint({ a: { r: 3, c: 3 }, b: { r: 3, c: 4 } });
    setSelected(null);
    soundEngine.playCombo();
  }
  useEffect(() => {
    if (!cheatSignalRef) return;
    cheatSignalRef.current = () => {
      if (result) return;
      if (busy) queued.current = true;
      else prepare();
    };
    return () => {
      cheatSignalRef.current = null;
    };
  }, [cheatSignalRef, busy, result]);

  function restart(lv: number) {
    cancel();
    press.current = null;
    queued.current = false;
    soundEngine.playCardSnap(3);
    setLevel(lv);
    setScore(0);
    setHighest(0);
    setBoard(createMatch3Board());
    setSelected(null);
    setHint(null);
    setBurst(null);
    setBusy(false);
    setBorn(new Map());
    setMiss(null);
    setFloat(null);
    setMessage('滑动交换相邻宝石');
    setMoves(22 + Math.min(8, Math.floor((lv - 1) / 2)));
    setResult(null);
  }

  async function swap(a: M3Pos, b: M3Pos) {
    if (busy || result || !board[b.r]?.[b.c]) return;
    const resolved = resolveMatch3Swap(board, a, b);
    setSelected(null);
    setHint(null);
    setBusy(true);
    setFloat(null);
    setBorn(new Map());
    if (!resolved.valid) {
      soundEngine.playPass();
      setMiss({ a, b });
      setMessage('未连成三颗，不扣步数');
      if (!(await wait(270 * speed))) return;
      setMiss(null);
      setBusy(false);
      return;
    }
    const remaining = infinite ? moves : moves - 1;
    setBoard(resolved.steps[0].before);
    setMoves(remaining);
    soundEngine.playStepTick();
    if (!(await wait(148 * speed))) return;
    let total = score;
    for (const step of resolved.steps) {
      const previous = progress(total);
      setBurst(step);
      total += step.points;
      if (progress(total) > previous) {
        observe('match3', ...companions.slice(previous, progress(total)));
        soundEngine.playArcadeEffect('bird', previous);
      }
      setScore(total);
      const hit = step.cleared.find((p) => step.before[p.r][p.c].special !== 'none');
      const origin = hit ?? step.cleared[Math.floor(step.cleared.length / 2)];
      setFloat({ ...origin, value: step.points, combo: step.comboIndex });
      setHighest((v) => Math.max(v, step.comboIndex));
      setMessage(
        step.cleared.length === 64
          ? '全屏爆破！'
          : hit
            ? '特效连锁 · ' + step.cleared.length + ' 颗'
            : step.spawnedSpecials.length
              ? '合成' + specials[step.spawnedSpecials[0].special]
              : step.comboIndex + ' 连消 · +' + step.points,
      );
      soundEngine.playMatchPop(step.comboIndex);
      if (hit) soundEngine.playBomb();
      triggerHapticPattern(
        hit || step.comboIndex >= 2 ? 'match_burst' : 'tap',
        settings.hapticsEnabled,
        settings.powerMode,
      );
      if (!(await wait((hit ? 217 : 150) * speed))) return;
      const old = new Set(step.before.flat().map((cell) => cell.id));
      const spawned = new Map<number, number>();
      step.after.forEach((row, r) =>
        row.forEach((cell, c) => {
          if (old.has(cell.id)) return;
          const special = step.spawnedSpecials.find((s) => s.pos.c === c && s.special === cell.special);
          spawned.set(cell.id, special ? Math.max(0, r - special.pos.r) : r + 1);
        }),
      );
      setBorn(spawned);
      setBoard(step.after);
      setBurst(null);
      if (!(await wait(246 * speed))) return;
    }
    const last = resolved.steps[resolved.steps.length - 1].after;
    setBoard(resolved.board);
    if (last.some((row, r) => row.some((v, c) => v.id !== resolved.board[r][c].id)))
      setMessage('没有可走步，已自动重排');
    else if (resolved.steps.length > 1) setMessage(resolved.maxCombo + ' 连消 · +' + resolved.totalPoints);
    setBusy(false);
    const won = total >= target;
    if (won || (remaining === 0 && !infinite)) {
      const coins = won ? (120 + level * 40 + remaining * 15) * settings.cheats.multiplierBoost : 0;
      setResult({ won, coins });
      onGameReward(won, total, coins);
      if (won) {
        soundEngine.playHuFanfare();
        triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
      } else soundEngine.playLose();
    } else if (queued.current) {
      queued.current = false;
      prepare();
    }
  }
  function choose(p: M3Pos) {
    if (busy || result) return;
    setHint(null);
    if (selected && Math.abs(selected.c - p.c) + Math.abs(selected.r - p.r) === 1) void swap(selected, p);
    else {
      setSelected(same(selected, p) ? null : p);
      soundEngine.playSelectTick();
    }
  }
  function slide(e: PointerEvent<HTMLButtonElement>) {
    const down = press.current;
    if (!down || down.id !== e.pointerId) return false;
    const dx = e.clientX - down.x,
      dy = e.clientY - down.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < Math.max(8, e.currentTarget.offsetWidth * 0.34))
      return false;
    const horiz = Math.abs(dx) > Math.abs(dy);
    const to = {
      r: down.start.r + (horiz ? 0 : Math.sign(dy)),
      c: down.start.c + (horiz ? Math.sign(dx) : 0),
    };
    press.current = null;
    void swap(down.start, to);
    return true;
  }
  function showHint() {
    const moves = findValidMoves(board);
    if (!moves.length) return;
    const best = moves.find(({ a, b }) => [a, b].some(({ r, c }) => board[r][c].special === 'rainbow'));
    setSelected(null);
    setHint(best ?? moves[0]);
    soundEngine.playSelectTick();
    setMessage('交换金色框里的两颗宝石');
  }

  const exploding = new Set(burst?.cleared.map((p) => p.r * 8 + p.c));
  const wave = burst?.cleared.filter((p) => burst.before[p.r][p.c].special !== 'none') ?? [];
  return (
    <div className="crystal-room safe-area" style={{ '--speed': speed } as CSSProperties}>
      <aside>
        <div className="crystal-nav">
          <Back onClick={onExitToLobby} />
          <Coins value={balance} />
        </div>
        <section className="crystal-info">
          <b className="gem-level">第 {level} 关</b>
          <div className="gem-rescues" aria-label={'放飞 ' + freed + ' / 3 只鸟'}>
            {companions.map((id, i) => (
              <span key={id} data-free={i < freed} aria-label={speciesNames[id]}>
                <BirdIcon id={id} />
              </span>
            ))}
          </div>
          <strong>{score.toLocaleString()}</strong>
          <div className="gem-track">
            <i style={{ width: Math.min(100, (score / target) * 100) + '%' }} />
          </div>
          <span>
            目标 {target.toLocaleString()} · 已放飞 {freed}/3
          </span>
        </section>
        <section className="crystal-info compact">
          <span>剩余步数</span>
          <strong className={!infinite && moves <= 5 ? 'warning' : ''}>{infinite ? '∞' : moves}</strong>
        </section>
      </aside>
      <main className="gem-rim">
        <div className="gem-field" data-busy={busy}>
          {board.flatMap((row, r) =>
            row.map((cell, c) => {
              const pos = { r, c },
                on = same(selected, pos),
                marked = same(hint?.a, pos) || same(hint?.b, pos);
              const other = miss && (same(miss.a, pos) ? miss.b : same(miss.b, pos) ? miss.a : null);
              const drop = born.get(cell.id),
                popping = exploding.has(r * 8 + c);
              return (
                <button
                  type="button"
                  key={cell.id}
                  data-cell={r + '-' + c}
                  data-special={cell.special}
                  aria-label={
                    specials[cell.special] +
                    (cell.kind < 0 ? '' : gemNames[cell.kind]) +
                    ' ' +
                    (r + 1) +
                    '行' +
                    (c + 1) +
                    '列'
                  }
                  aria-pressed={on}
                  data-hint={marked || undefined}
                  className={
                    'gem-cell' +
                    (popping ? ' popping' : '') +
                    (other ? ' miss' : '') +
                    (drop != null ? ' gem-new' : '')
                  }
                  style={
                    {
                      ...xy(pos),
                      '--dx': other ? (other.c - c) * 100 + '%' : 0,
                      '--dy': other ? (other.r - r) * 100 + '%' : 0,
                      '--color': gemColors[cell.kind] ?? '#fff',
                      '--fall': -(drop ?? 0) * 100 + '%',
                    } as CSSProperties
                  }
                  onPointerDown={(e) => {
                    if (!e.isPrimary || result || busy || e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    press.current = { id: e.pointerId, start: pos, x: e.clientX, y: e.clientY };
                  }}
                  onPointerMove={slide}
                  onPointerUp={(e) => {
                    if (press.current?.id !== e.pointerId || slide(e)) return;
                    press.current = null;
                    choose(pos);
                  }}
                  onPointerCancel={() => {
                    press.current = null;
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) choose(pos);
                  }}
                >
                  <GemIcon {...cell} />
                  {popping && <i className="gem-sparks" />}
                </button>
              );
            }),
          )}
          {wave.map((p) => (
            <i key={p.r * 8 + p.c} className={'gem-wave wave-' + board[p.r][p.c].special} style={xy(p)} />
          ))}
          {float && (
            <span
              className="gem-points"
              key={score}
              style={{
                top: (Math.max(1.3, float.r) + 0.5) * 12.5 + '%',
                left: (Math.min(6, Math.max(1, float.c)) + 0.5) * 12.5 + '%',
              }}
            >
              {float.combo > 1 && <b>×{float.combo} 连消</b>}+{float.value}
            </span>
          )}
        </div>
      </main>
      <aside>
        <GameTools {...props} />
        <section className="crystal-info crystal-explain">
          <b role="status">{message}</b>
          <span>
            <GemIcon kind={1} special="row" />
            四连清一线
          </span>
          <span>
            <GemIcon kind={5} special="bomb" />
            拐角炸一片
          </span>
          <span>
            <GemIcon kind={-1} special="rainbow" />
            五连清同色
          </span>
        </section>
        <div className="crystal-buttons">
          <button type="button" className="btn btn-gold" disabled={busy} onClick={showHint}>
            <Lightbulb />
            提示
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => {
              soundEngine.playCardSnap(3);
              setBoard(shuffleMatch3Board);
              setHint(null);
              setSelected(null);
              setMessage('已重新排列');
            }}
          >
            <Shuffle />
            重排
          </button>
          <button type="button" className="btn" data-restart disabled={busy} onClick={replay.open}>
            <RotateCcw />
            重开本关
          </button>
        </div>
      </aside>
      {replay.sheet(() => restart(level), '重新排列宝石并重置步数，关卡不变。', '重开本关？')}
      {result && (
        <MiniResult
          {...result}
          score={score}
          title={result.won ? '第 ' + level + ' 关通过' : '再试一次'}
          action={result.won ? '下一关' : '再挑战'}
          summary={'放飞 ' + freed + ' 只鸟 · 最高 ' + highest + ' 连消 · 剩余 ' + moves + ' 步'}
          onExit={onExitToLobby}
          onReplay={() => restart(level + Number(result.won))}
        />
      )}
    </div>
  );
}
