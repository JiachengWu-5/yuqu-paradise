import { feat } from '../../../platform/milestones';
import { MONOPOLY_TILES } from '../engine/boardData';
import { observe } from '../../birds/journal';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Trees, Newspaper, RotateCcw } from 'lucide-react';
import {
  airportFlyTo,
  computeNetWorth,
  createMonopolyState,createLakeDefense,lakeHealth,restoreWater,LAKE_TARGET,
  grantAllMonopolyItems,
  monopolyPath,
  rollMonopolyTurn,
  sanctuaryCount,
  useMonopolyItem,
  type MonopolyState,
} from '../engine/monopolyEngine';
import { cash, MonopolyBoard, plain, playerColors, targeting } from './MonopolyBoard';
import { CityActions } from './CityActions';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { soundEngine } from '../../../platform/soundEngine';
import { Avatar, Back, Coins, GameTools, Tool } from '../../../ui/Tools';
import { RestartDialog, SpeedButton, useTurnQueue, type TimedStep } from '../../../ui/DiceTable';
import type { MiniGameProps } from '../../../ui/MiniGame';
import { MiniResult } from '../../../ui/MiniResult';
import { VfxOverlay, vfxShakeClass } from '../../../ui/VfxOverlay';
import './city.css';

export function MonopolyTable(props: MiniGameProps & { paused: boolean }) {
  const { settings, onExitToLobby, onGameReward, cheatSignalRef } = props;
  const [state, setState] = useState(() => createMonopolyState());
  useEffect(()=>{if(state.lake)observe('monopoly',state.players[0].bird!)},[state.matchId]);
  const [inspect, setInspect] = useState<number | null>(null);
  const [rounds, setRounds] = useState<number | null>(null);
  const [fast, setFast] = useState(false);
  const [dice, setDice] = useState<number[] | null>(null);
  const [toss, setToss] = useState(false);
  const [travel, setTravel] = useState<number | null>(null);
  const [changes, setChanges] = useState<number[]>([]);
  const [grants, setGrants] = useState(0);
  const { effect, show, cancel, stopped, busy, setSteps } = useTurnQueue(
    props.paused || rounds !== null || inspect != null,
  );
  const rewarded = useRef(-1);
  const lastFx = useRef<MonopolyState['lastVfx']>(null);
  const seat = state.currentPlayer,
    actor = state.players[seat],
    me = seat === 0;
  const won = state.winnerId === 0,
    worth = computeNetWorth(state, 0);
  const coins = (won ? 800 + Math.round(worth * 0.02) : -150) * settings.cheats.multiplierBoost;
  const speed = (fast && !me ? 3 : 1) * (settings.powerMode === 'standard' ? 1 : 1.6);
  const stepMs = (me ? 100 : 74) / speed;
  const over = state.turnPhase === 'finished';

  useEffect(() => {
    if (!cheatSignalRef) return;
    cheatSignalRef.current = () => setGrants((v) => v + 1);
    return () => {
      cheatSignalRef.current = null;
    };
  }, [cheatSignalRef]);
  useEffect(() => {
    if (grants === 0 || busy || over) return;
    setGrants(0);
    setState((s) => {
      let next = s;
      for (let i = 0; i < grants; i++) next = grantAllMonopolyItems(next);
      return next;
    });
    soundEngine.playCoin();
    show('jackpot', '道具补给', '+' + cash(10000 * grants), '#9dffca');
  }, [grants, busy, show, over]);

  useEffect(() => {
    if (!over || rewarded.current === state.matchId) return;
    rewarded.current = state.matchId;
    if (won) {
      soundEngine.playHuFanfare();
      triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
    } else soundEngine.playLose();
    won && state.lake && feat('lake');
    onGameReward(won, worth, coins);
  }, [state, over, won, settings, onGameReward, worth, coins]);

  const apply = (next: MonopolyState) => {
    if (next === state) return;
    setInspect(null);
    setState(next);
    const amounts = next.players.map((p, i) => p.cash - state.players[i].cash);
    setChanges(amounts);
    if (amounts[0] > 0) soundEngine.playCoin();
    if (amounts[0] !== 0)
      triggerHapticPattern(amounts[0] > 0 ? 'combo' : 'tap', settings.hapticsEnabled, settings.powerMode);
    const added = Object.keys(next.properties).find(
      (id) => next.properties[Number(id)].owner === 0 && state.properties[Number(id)].owner !== 0,
    );
    if (added) {
      const bird = MONOPOLY_TILES[Number(added)].bird;
      if (bird != null) {
        observe('monopoly', bird);
        soundEngine.playArcadeEffect('bird', bird % 3);
      }
    }
    const fx = next.lastVfx;
    if (fx && fx !== lastFx.current && next.turnPhase !== 'finished') {
      if (fx.kind === 'bomb') soundEngine.playBomb();
      else if (fx.kind === 'jackpot') soundEngine.playHuFanfare();
      show(fx.kind, plain(fx.title), fx.sub, fx.kind === 'bomb' ? '#ff8c91' : '#ffdb62');
    }
    lastFx.current = fx;
  };
  const roll = () => {
    if (stopped || busy || state.turnPhase !== 'pre_roll') return;
    const next = rollMonopolyTurn(state, {
      forcedDice: settings.cheats.diceControl,
      godMode: settings.cheats.monopolyGodMode,
    });
    if (actor.jailTurns > 0) {
      apply(next);
      return;
    }
    if (me) triggerHapticPattern('dice_roll', settings.hapticsEnabled, settings.powerMode);
    soundEngine.playDiceRoll();
    setToss(true);
    setDice(next.lastDice);
    const path = monopolyPath(actor.position, next.lastDice, state.roadblocks, state.season === '冬');
    const queue: TimedStep[] = [{ delay: (me ? 305 : 230) / speed, run: () => setToss(false) }];
    path.forEach((pos, i) =>
      queue.push({
        delay: i === 0 ? 125 / speed : stepMs,
        run: () => {
          setTravel(pos);
          if (pos === 0) soundEngine.playCoin();
          else if (speed < 2 || i === 0) soundEngine.playStepTick();
        },
      }),
    );
    queue.push({
      delay: stepMs + 75 / speed,
      run: () => {
        setDice(null);
        setTravel(null);
        apply(next);
      },
    });
    setSteps(queue);
  };
  useEffect(() => {
    if (stopped || busy || me || over || grants > 0) return;
    const timer = window.setTimeout(roll, 480 / speed);
    return () => window.clearTimeout(timer);
  }, [stopped, busy, me, over, grants, state, settings, speed]);

  const pickTile = (id: number) => {
    if (busy || over) return;
    if (!targeting(state)) {
      soundEngine.playSelectTick();
      setInspect((current) => (current === id ? null : id));
      return;
    }
    if (!me) return;
    if (state.turnPhase === 'await_airport') {
      soundEngine.playAirplane();
      apply(airportFlyTo(state, id, settings.cheats.monopolyGodMode));
    } else {
      soundEngine.playSelectTick();
      apply(
        useMonopolyItem(state, state.turnPhase === 'await_demolish_target' ? 'demolish' : 'roadblock', id),
      );
    }
  };
  const restart = () => {
    cancel();
    setToss(false);
    setDice(null);
    setTravel(null);
    setInspect(null);
    setGrants(0);
    setChanges([]);
    lastFx.current = null;
    setState((rounds??state.maxTurns)===25?createLakeDefense(state.matchId+1):createMonopolyState(rounds ?? state.maxTurns, state.matchId + 1));
    setRounds(null);
  };
  return (
    <div className={'safe-area dice-table city ' + vfxShakeClass(effect)}>
      <VfxOverlay event={effect} />
      <aside>
        <div className="dice-nav">
          <Back onClick={onExitToLobby} />
          <Coins value={props.balance} />
        </div>
        <div className="dice-panel dice-heading">
          <span>
            <Trees />
            {state.lake?'护湖保卫战':'湿地大亨'}
          </span>
          <Tool text icon={RotateCcw} label="重开" onClick={() => setRounds(state.maxTurns)} />
        </div>
        {!state.lake&&<button className="lake-entry" onClick={()=>setRounds(25)}>护湖保卫战 · 25 回合</button>}
        {state.players.map((p, i) => {
          const n = Object.values(state.properties).filter((a) => a.owner === i).length;
          const sanctuaries = sanctuaryCount(state, i);
          return (
            <article
              key={i}
              className="dice-player"
              data-active={seat === i}
              data-out={p.bankrupt}
              style={{ '--tone': playerColors[i] } as CSSProperties}
            >
              {state.lake && i===1?<i className="lake-dev" aria-label="开发商"/>:<Avatar seat={i} bird={p.bird}/> }
              <div>
                <b>
                  {p.name}
                  <span>
                    {p.bankrupt ? '出局' : n + ' 处' + (!state.lake && sanctuaries > 0 ? ' · 保护区 ' + sanctuaries + '/4' : '')}
                  </span>
                </b>
                <strong>{cash(p.cash)}</strong>
                <small>总资产 {cash(computeNetWorth(state, i))}</small>
              </div>
              {!!changes[i] && (
                <em key={p.cash} className="city-change" data-gain={changes[i] > 0}>
                  {changes[i] > 0 ? '+' : '−'}
                  {cash(Math.abs(changes[i]))}
                </em>
              )}
            </article>
          );
        })}
        {state.lake&&<div className="lake-care">
          <b>生态 {lakeHealth(state)} / {LAKE_TARGET}</b>
          <progress max={LAKE_TARGET} value={lakeHealth(state)}/>
          <small>认护 +6 · 升级 +4<br/>建厂 −3 · 扩建 −2<br/>每 5 回合污染 −3</small>
          <button disabled={!me||busy||stopped||state.turnPhase!=='pre_roll'||actor.cash<1200||state.lake.lastTurn===state.turnNumber}
            onClick={()=>apply(restoreWater(state))}>{state.lake.lastTurn===state.turnNumber?'本轮已治理':'水域治理 +6 · ¥1200'}</button>
        </div>}
      </aside>
      <MonopolyBoard
        key={state.matchId}
        state={state}
        dice={dice ?? (state.lastDice.length ? state.lastDice : [null])}
        toss={toss}
        position={travel}
        onClickTile={pickTile}
        inspect={inspect}
        onClose={() => setInspect(null)}
        ms={travel != null ? stepMs : 225}
      />
      <aside>
        <div className="dice-nav">
          <SpeedButton fast={fast} toggle={() => setFast((v) => !v)} />
          <GameTools {...props} />
        </div>
        <CityActions
          key={state.matchId}
          state={state}
          apply={apply}
          settings={settings}
          busy={busy || stopped}
          roll={roll}
        />
        <section className="dice-panel dice-log">
          <b>
            <Newspaper />
            巡护日志
          </b>
          <div key={state.log[0]}>
            {state.log.map((l, i) => (
              <p key={i}>{plain(l)}</p>
            ))}
          </div>
        </section>
      </aside>
      {rounds != null && (
        <RestartDialog onCancel={() => setRounds(null)} onRestart={restart}>
          <p>{rounds===25?'单挑开发商，25 回合内把生态从 42 提升到 90，或让对手破产。每轮掷骰前可治理一次，复查可拆除工厂。生态归零或经费破产则失败。':'新局将重置认护点和经费。认护湿地、升级保护区，结束时总资产最高的队伍获胜。'}</p>
          <div className="dice-variants">
            {[10, 20, 40, 25].map((n) => (
              <button
                type="button"
                key={n}
                className={'btn-chip' + (rounds === n ? ' active' : '')}
                onClick={() => setRounds(n)}
              >
                {n===25?'护湖保卫战 · 25':n+' 回合'}
              </button>
            ))}
          </div>
        </RestartDialog>
      )}
      {state.winnerId != null && (
        <MiniResult
          title={state.lake?(won?'护湖成功':'护湖失利'):won ? '最佳护鸟队' : state.players[state.winnerId].name + '夺冠'}
          summary={state.lake?state.lastEvent+' · 生态 '+lakeHealth(state):'总资产 ' + cash(worth) + ' · ' + Math.min(state.maxTurns, state.turnNumber) + ' 回合'}
          score={worth}
          coins={coins}
          won={won}
          onExit={onExitToLobby}
          onReplay={restart}
        />
      )}
    </div>
  );
}
