import { observe } from '../../birds/journal';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Dices, Bird, Radio, RotateCcw } from 'lucide-react';
import {
  castLudoSkill,
  chooseLudoAiPlane,
  createLudoState,
  flightPath,
  LUDO_COLORS,
  LUDO_SKILLS,
  maybeCastAiLudoSkill,
  moveLudoPlane,
  rollLudoDice,
} from '../engine/ludoEngine';
import { LudoBoard } from './LudoBoard';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { soundEngine } from '../../../platform/soundEngine';
import { Avatar, Back, Coins, GameTools, Tool } from '../../../ui/Tools';
import { DiceTray, RestartDialog, SpeedButton, useTurnQueue, type TimedStep } from '../../../ui/DiceTable';
import type { MiniGameProps } from '../../../ui/MiniGame';
import { MiniResult } from '../../../ui/MiniResult';
import { VfxOverlay, vfxShakeClass } from '../../../ui/VfxOverlay';
import './ludo.css';

export function LudoTable(props: MiniGameProps & { paused: boolean }) {
  const { settings, balance, onExitToLobby, onGameReward } = props;
  const [state, setState] = useState(() => createLudoState());
  const [variant, setVariant] = useState<boolean | null>(null);
  const [fast, setFast] = useState(false);
  const [toss, setToss] = useState(false);
  const [flight, setFlight] = useState<{ id: number; progress: number; long: boolean }>();
  const [landed, setLanded] = useState('');
  const { stopped, busy, setSteps, cancel, effect, show } = useTurnQueue(props.paused || variant != null);
  const rewarded = useRef(-1);
  const seat = state.currentSeat,
    me = seat === 0;
  const won = state.winner === 0;
  const coins = (won ? 350 : -100) * settings.cheats.multiplierBoost;
  const arrived = state.planes[0].filter((p) => p.progress === 56).length;
  const score = won ? 1000 : 200 + arrived * 200;
  const speed = (!me && fast ? 3 : 1) * (settings.powerMode === 'standard' ? 1 : 1.6);
  const counter = settings.cheats.diceControl;
  const rollAllowed = me && !busy && !stopped && state.phase === 'roll';

  useEffect(() => {
    if (state.phase !== 'finished' || rewarded.current === state.matchId) return;
    rewarded.current = state.matchId;
    if (won) {
      soundEngine.playHuFanfare();
      triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
    } else soundEngine.playLose();
    onGameReward(won, score, coins);
  }, [state, won, coins, score, settings, onGameReward]);

  const roll = () => {
    if (state.phase !== 'roll' || stopped || busy) return;
    const next = rollLudoDice(state, me ? counter : 0);
    if (state.frozenSeat === seat) {
      setLanded('停飞一回合');
      setState(next);
      return;
    }
    soundEngine.playDiceRoll();
    if (me) triggerHapticPattern('dice_roll', settings.hapticsEnabled, settings.powerMode);
    setLanded('');
    setToss(true);
    setSteps([
      {
        delay: (me ? 315 : 240) / speed,
        run: () => {
          setToss(false);
          setState(next);
          if (next.phase === 'roll') setLanded(LUDO_COLORS[seat].name + '等待起飞');
        },
      },
    ]);
  };

  const fly = (id: number) => {
    if (busy || stopped || !state.movablePlaneIds.includes(id)) return;
    const { state: next, outcome: o } = moveLudoPlane(state, id);
    const steps = flightPath(state, id, next);
    const queue: TimedStep[] = [];
    const pilot = LUDO_COLORS[seat].name;
    steps.forEach((progress, i) => {
      const launch = o.tookOff,
        shortcut = i === steps.length - 1 && (o.jumped || o.superFlight);
      queue.push({
        delay: (i === 0 ? 0 : shortcut ? 120 : me ? 88 : 65) / speed,
        run: () => {
          setFlight({ id, progress, long: launch || shortcut });
          if (shortcut || launch) {
            soundEngine.playArcadeEffect('flap', seat);
            setLanded(launch ? pilot + '起飞' : o.superFlight ? '星标飞越 +12' : '同色连跳 +4');
          } else if (speed < 2 || i === 0) soundEngine.playStepTick();
        },
      });
    });
    queue.push({
      delay: (o.tookOff || o.jumped || o.superFlight ? 285 : 110) / speed,
      run: () => {
        setFlight(undefined);
        setState(next);
        if (o.capturedCount) {
          soundEngine.playArcadeEffect('bird', seat);
          show('capture', pilot + '占位 ×' + o.capturedCount, '对手返回鸟巢', '#ff8b72');
        } else if (o.finishedNow) {
          observe('ludo', seat);
          soundEngine.playCoin();
          show(
            'burst',
            pilot + '抵达',
            next.planes[seat].filter((p) => p.progress === 56).length + ' / 4 只',
            '#94ffdb',
          );
        } else if (o.superFlight) show('airplane', '超级飞越', pilot + '跨越 12 格', '#ffda68');
        if (me)
          triggerHapticPattern(
            o.capturedCount
              ? 'capture'
              : o.finishedNow
                ? 'combo'
                : o.tookOff || o.jumped || o.superFlight
                  ? 'airplane'
                  : 'tap',
            settings.hapticsEnabled,
            settings.powerMode,
          );
      },
    });
    setSteps(queue);
  };

  useEffect(() => {
    if (stopped || busy || state.phase === 'finished' || me) return;
    const timer = window.setTimeout(
      () => {
        const skilled = maybeCastAiLudoSkill(state);
        if (skilled) {
          soundEngine.playArcadeEffect('flap', seat);
          setLanded(skilled.lastEvent);
          setState(skilled);
          return;
        }
        if (state.phase === 'roll') roll();
        else {
          const id = chooseLudoAiPlane(state);
          if (id != null) fly(id);
        }
      },
      (state.phase === 'roll' ? 355 : 265) / speed,
    );
    return () => window.clearTimeout(timer);
  }, [state, stopped, busy, speed, me, settings]);

  const restart = () => {
    cancel();
    setToss(false);
    setLanded('');
    setFlight(undefined);
    setState(createLudoState(variant ?? state.quickTakeoff, state.matchId + 1));
    setVariant(null);
  };
  const shown = flight
    ? {
        ...state,
        planes: state.planes.map((team, i) =>
          i !== seat
            ? team
            : team.map((p) => (p.id === flight.id ? { ...p, progress: flight.progress } : p)),
        ),
      }
    : state;
  const mode = state.quickTakeoff ? '5 / 6 点起飞' : '6 点起飞';
  return (
    <div className={'dice-table safe-area airfield ' + vfxShakeClass(effect)}>
      <VfxOverlay event={effect} />
      <aside>
        <div className="dice-nav">
          <Back onClick={onExitToLobby} />
          <Coins value={balance} />
        </div>
        <section className="dice-panel air-title">
          <div className="dice-heading">
            <span>
              <Bird />
              候鸟飞行棋
            </span>
            <Tool text icon={RotateCcw} label="重开" onClick={() => setVariant(state.quickTakeoff)} />
          </div>
          <button type="button" className="btn-chip" onClick={() => setVariant(!state.quickTakeoff)}>
            {mode}
            <span>切换</span>
          </button>
        </section>
        {state.planes.map((team, i) => {
          const n = team.filter((p) => p.progress >= 56).length;
          return (
            <div
              key={i}
              className="dice-player"
              style={{ '--tone': LUDO_COLORS[i].light } as CSSProperties}
              data-active={seat === i}
            >
              <Avatar seat={i} />
              <div>
                <b>
                  {i === 0 ? '我 · 夜鹭' : LUDO_COLORS[i].name}
                  <span>{n} / 4</span>
                </b>
                <div className="air-team">
                  {team.map((p) => (
                    <i key={p.id} data-done={p.progress === 56}>
                      <span style={{ width: ((p.progress + 1) / 57) * 100 + '%' }} />
                    </i>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </aside>
      <main
        className="dice-board"
        style={{ '--flight-time': (flight?.long ? 255 : me ? 82 : 60) / speed + 'ms' } as CSSProperties}
      >
        <LudoBoard key={state.matchId} state={shown} moving={flight?.id} onClickPlane={fly} />
        {landed && (
          <span key={landed} className="air-label">
            {landed}
          </span>
        )}
      </main>
      <aside>
        <div className="dice-nav">
          <SpeedButton fast={fast} toggle={() => setFast((v) => !v)} />
          <GameTools {...props} />
        </div>
        <section className="dice-panel dice-action air-controls">
          <strong>
            {me ? (state.bonusCount > 0 ? '奖励回合' : '轮到你了') : LUDO_COLORS[seat].name + '行动中'}
          </strong>
          <DiceTray dice={[state.lastDice]} toss={toss} />
          {me && !busy && state.phase === 'choose_plane' ? (
            <>
              <span className="dice-info">点小鸟或编号出发</span>
              <div className="air-choose">
                {state.movablePlaneIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="btn btn-gold"
                    aria-label={'选择 ' + (id + 1) + ' 号'}
                    onClick={() => fly(id)}
                  >
                    {id + 1}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <span className="dice-info">
                {flight
                  ? '迁徙中'
                  : toss
                    ? '掷骰中…'
                    : me
                      ? state.bonusCount
                        ? '掷出 6 点，再走一次'
                        : mode
                      : '同色跳 4 格 · 星标飞 12 格'}
              </span>
              <button type="button" className="btn btn-gold" disabled={!rollAllowed} onClick={roll}>
                <Dices />
                {me ? (counter ? '遥控掷 ' + counter : '掷骰子') : '等待对手'}
              </button>
              {me &&
                !busy &&
                state.phase === 'roll' &&
                state.planes[0].every((p) => p.progress === -1 || p.progress >= 56) &&
                (state.hangarMisses?.[0] ?? 0) > 0 && (
                  <span className="dice-info">顺风保底 {state.hangarMisses[0]}/2</span>
                )}
            </>
          )}
          {me && !busy && state.phase !== 'finished' && (
            <button
              type="button"
              className="btn-chip"
              disabled={(state.skillCooldown?.[0] ?? 0) > 0 || state.frozenSeat === ((seat + 1) % 4)}
              title={LUDO_SKILLS[0].desc}
              onClick={() => setState(castLudoSkill(state))}
            >
              {(state.skillCooldown?.[0] ?? 0) > 0
                ? `${LUDO_SKILLS[0].name} (${state.skillCooldown[0]})`
                : LUDO_SKILLS[0].name}
            </button>
          )}
        </section>
        <section className="dice-panel dice-log">
          <b>
            <Radio />
            迁徙记录
          </b>
          <div key={state.log[0]}>
            {state.log.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
        </section>
      </aside>
      {variant != null && (
        <RestartDialog onCancel={() => setVariant(null)} onRestart={restart}>
          <p>新局将重置迁徙进度，请选择起飞规则。</p>
          <div className="dice-variants">
            {[true, false].map((q) => (
              <button
                type="button"
                key={String(q)}
                className={'btn-chip' + (variant === q ? ' active' : '')}
                onClick={() => setVariant(q)}
              >
                {q ? '快速 · 5 或 6 点' : '经典 · 仅 6 点'}
              </button>
            ))}
          </div>
        </RestartDialog>
      )}
      {state.winner != null && (
        <MiniResult
          title={won ? '迁徙成功' : LUDO_COLORS[state.winner].name + '夺冠'}
          won={won}
          summary={'夜鹭抵达 ' + arrived + ' 只 · ' + mode}
          score={score}
          coins={coins}
          onExit={onExitToLobby}
          onReplay={restart}
        />
      )}
    </div>
  );
}
