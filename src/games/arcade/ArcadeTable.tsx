import { useRestart } from '../../ui/Restart';
import { observe } from '../birds/journal';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowUpFromDot,
  Bomb,
  BookOpen,
  ChevronRight,
  Crosshair,
  FastForward,
  Flame,
  Heart,
  Home,
  MousePointerClick,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  Settings,
  ShieldPlus,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { Back, Tool } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { useBackground } from '../../ui/useBackground';
import { soundEngine } from '../../platform/soundEngine';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { BirdIcon } from '../birds/BirdIcon';
import { Roster } from '../birds/Roster';
import { speciesNames } from '../birds/species';
import { readLineups, rememberLineup } from '../birds/lineup';
import { Flap, styles, traitOf, flightHelp } from './flap';
import { FlightConsole } from './FlightConsole';
import type { AirHud } from './orbit';
import { Blaster } from './blaster';
import { Tower } from './tower';
import { Slice } from './slice';
import { actions } from './catalog';
import type { ArcadeSetup, Mode } from './core';
import { useArcadeCanvas } from './useArcadeCanvas';
import './arcade.css';

type Props = MiniGameProps & { game: Exclude<Mode, 'squad'>; paused: boolean; best: number };
const upgradeIcons: Record<string, typeof Zap> = {
  continue: ArrowUpFromDot,
  collect: Trophy,
  damage: Crosshair,
  rapid: FastForward,
  spread: Swords,
  blast: Bomb,
  pierce: ArrowUpFromDot,
  repair: ShieldPlus,
};
export function ArcadeTable(props: Props) {
  const [index, setIndex] = useState(0);
  return <Round {...props} key={index} restart={() => setIndex((n) => n + 1)} />;
}
function Round({
  game,
  settings,
  paused,
  best,
  onExitToLobby,
  onGameReward,
  onOpenSettings,
  restart,
}: Props & { restart: () => void }) {
  const background = useBackground();
  const replay = useRestart();
  const [panel, setPanel] = useState<'pause' | 'rules' | null>(null);
  const [choosingFlap, pickFlap] = useState(false);
  const cashed = useRef(false);
  const config = actions[game];
  const create = (setup: ArcadeSetup) => {
    const opts = { ...setup, onBird: (id: number) => observe(game, id) };
    if (game === 'flap') return new Flap(opts, readLineups().flap);
    if (game === 'blaster') return new Blaster(opts, readLineups().blaster);
    return game === 'tower' ? new Tower(opts) : new Slice(opts);
  };
  const { canvasRef, hud, ready, choose, start } = useArcadeCanvas({
    id: game,
    settings,
    blocked: replay.asking || !!panel || background || paused,
    create,
  });
  const result = hud?.result;
  const flyer = game === 'flap' && hud && 'lead' in hud ? Number(hud.lead) : 0;
  const reward = (result?.coins ?? 0) * settings.cheats.multiplierBoost;
  useEffect(() => {
    if (!result || !hud || cashed.current) return;
    cashed.current = true;
    onGameReward(result.won, hud.score, reward);
    if (result.won) {
      soundEngine.playWin();
      triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
    } else soundEngine.playLose();
  }, [result, hud, reward, onGameReward, settings]);

  useEffect(() => {
    if (background && hud?.stage === 'playing') setPanel((prev) => prev ?? 'pause');
  }, [background, hud?.stage]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.code !== 'KeyP' || event.repeat || paused || result || replay.asking) return;
      setPanel((open) => (open ? null : 'pause'));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [paused, result, replay.asking]);
  const back = () => (hud?.stage === 'ready' || result ? onExitToLobby() : setPanel('pause'));
  const HelpIcon =
    game === 'tower' || game === 'flap' ? MousePointerClick : game === 'slice' ? Sparkles : MoveHorizontal;
  return (
    <div className={'action-table safe-area action-' + game}>
      <header
        className="action-top"
        inert={!!panel || !!result || paused}
        aria-hidden={panel || result || paused ? true : undefined}
      >
        <Back onClick={back} />
        <strong className="action-name">{config.title}</strong>
        <span className="action-stage">{hud?.status}</span>
        {!!hud?.hp && (
          <span className="action-life" aria-label={'剩余 ' + hud.hp}>
            <Heart fill="currentColor" />
            {hud.hp}
          </span>
        )}
        <span className="action-detail">{hud?.detail}</span>
        <div className="action-score" aria-label={'得分 ' + (hud?.score ?? 0)}>
          <Trophy />
          <strong key={hud?.score}>{hud?.score.toLocaleString('en-US') || 0}</strong>
        </div>
        <Tool icon={BookOpen} label="玩法" onClick={() => setPanel('rules')} />
        <Tool icon={Settings} label="设置" onClick={onOpenSettings} />
        {hud?.stage !== 'ready' && replay.button}
        <Tool icon={Pause} label="暂停" onClick={() => setPanel('pause')} />
      </header>
      <div
        className="action-progress"
        role="progressbar"
        aria-label="进度"
        aria-valuenow={Math.round((hud?.progress ?? 0) * 100)}
      >
        <span style={{ width: (hud?.progress ?? 0) * 100 + '%' }} />
      </div>
      <div
        className="action-arena"
        inert={!!panel || !!result || paused}
        aria-hidden={panel || result || paused ? true : undefined}
      >
        <div
          className="action-input"
          role="application"
          aria-label={config.title + ' · ' + config.instruction}
        >
          <canvas ref={canvasRef} aria-label={config.title + '游戏区域'} />
          {game !== 'blaster' && (!hud || hud.stage === 'ready') && (
            <div className="action-teach">
              <div>
                <HelpIcon />
                {ready ? config.instruction : '准备中…'}
                <ChevronRight />
              </div>
              <p>
                {config.goal}
                {best > 0 ? ' · 最佳 ' + best : ''}
              </p>
            </div>
          )}
        </div>
        {game === 'flap' && hud?.stage === 'ready' && (
          <section className="flap-flock" aria-label="选择小鸟">
            <button
              className="flap-select"
              aria-label="自选飞鸟"
              disabled={!ready}
              onClick={() => pickFlap(true)}
            >
              <BirdIcon id={flyer} />
              <span>
                <b>
                  {speciesNames[flyer]} · {styles[traitOf(flyer)]}
                </b>
                <small>{flightHelp[traitOf(flyer)]}</small>
              </span>
              <strong>
                自选 72 种<ChevronRight />
              </strong>
            </button>
            {choosingFlap && (
              <Roster
                value={flyer}
                title="自选飞鸟"
                label={(n) => styles[traitOf(n)]}
                detail={(n) => flightHelp[traitOf(n)]}
                onClose={() => pickFlap(false)}
                onPick={(id) => {
                  choose('bird-' + id);
                  rememberLineup('flap', id);
                }}
              />
            )}
          </section>
        )}
        {game === 'blaster' && hud && (
          <FlightConsole hud={hud as AirHud} choose={choose} start={start} ready={ready} />
        )}
        {game !== 'blaster' && hud?.stage === 'ready' && (
          <button type="button" className="action-keyboard" disabled={!ready} onClick={start}>
            开始{config.title}
          </button>
        )}
        {game !== 'blaster' && hud?.stage === 'choice' && (
          <section className="action-choices" role="dialog" aria-label="选择强化">
            <h2>
              <Zap fill="currentColor" />
              {game === 'tower' ? hud.status + '达成' : '选择一项强化'}
            </h2>
            <div>
              {hud.options.map((option, i) => {
                const Icon = upgradeIcons[option.id] ?? Flame;
                return (
                  <button
                    type="button"
                    key={option.id}
                    style={{ '--tone': option.color, '--index': i } as CSSProperties}
                    onClick={() => choose(option.id)}
                  >
                    <i>
                      <Icon />
                    </i>
                    <strong>{option.title}</strong>
                    <span>{option.text}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
      {result && hud && (
        <MiniResult
          title={result.title}
          won={result.won}
          summary={result.summary}
          coins={reward}
          score={hud.score}
          best={best}
          onExit={onExitToLobby}
          onReplay={restart}
        />
      )}
      {replay.sheet(restart)}
      {panel && (
        <div
          className="modal-backdrop action-modal"
          role="dialog"
          aria-modal
          aria-label={panel === 'rules' ? '玩法' : '暂停'}
        >
          <div className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">
                {config.title} · {panel === 'rules' ? '玩法' : '已暂停'}
              </h2>
              <button type="button" data-dismiss className="btn btn-gold" onClick={() => setPanel(null)}>
                <Play />
                {hud?.stage === 'ready' ? '知道了' : '继续'}
              </button>
            </div>
            <div className="modal-body">
              <div className="action-overview">
                <img alt="" src={'./art/' + game + '.webp'} />
                <div>
                  <strong>{hud?.status}</strong>
                  <span>
                    当前得分 {hud?.score} · 最佳 {best}
                  </span>
                  <b>{hud?.detail}</b>
                </div>
              </div>
              {panel === 'rules' && (
                <ol>
                  {config.rules.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={onExitToLobby}>
                <Home />
                大厅
              </button>
              {panel !== 'rules' && (
                <button type="button" className="btn" onClick={() => setPanel('rules')}>
                  <BookOpen />
                  玩法
                </button>
              )}
              <button type="button" className="btn" onClick={replay.open}>
                <RotateCcw />
                重新开始
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
