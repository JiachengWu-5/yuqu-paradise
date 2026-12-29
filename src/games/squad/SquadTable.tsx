import { useRestart } from '../../ui/Restart';
import {readLineups,rememberLineup,setShortcut} from '../birds/lineup';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  Bird,
  Plus,
  ArrowLeftRight,
  BookOpen,
  BookMarked,
  Check,
  ChevronRight,
  Feather,
  Crosshair,
  Home,
  House,
  Signal,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Timer,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { AppSettings } from '../../platform/types';
import { soundEngine } from '../../platform/soundEngine';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { Back, Tool } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { useBackground } from '../../ui/useBackground';
import { useArcadeCanvas } from '../arcade/useArcadeCanvas';
import { actions } from '../arcade/catalog';
import { Squad, type SquadHud } from './Squad';
import { PerkMark, PerkDescription } from './PerkMark';
import { digits, perks, type Perk, weapons, zones } from './gear';
import { BirdIcon } from '../birds/BirdIcon';
import { Roster } from '../birds/Roster';
import { observe } from '../birds/journal';
import { leaderInfo, tactics, habitatSkills } from './tactics';
import { birds, speciesNames } from '../birds/species';
import { convoyPools, readGuide, recordBird } from './birds';
import { useBirdVoice, VoiceLabel } from '../birds/BirdVoice';
import { birdArts } from '../birds/skills';
import { toolLabel } from './mounts';
import { FlightPlan, Trails, WingPanel } from './Wings';
import { readMigration, writeMigration, type MigrationSave } from './checkpoint';
import { responseDuration, responseFor, resonance, motifs } from './plumage';
import { chapters } from './migration';
import './squad.css';
import './journey.css';
import { Shelter, Difficulty } from './Shelter';
import { stationPort, challenges, costs } from './station';

interface Props {
  settings: AppSettings;
  best: number;
  paused: boolean;
  onGameReward: (won: boolean, score: number, coins: number) => void;
  onExitToLobby: () => void;
  onOpenSettings: () => void;
}
const instructions = actions.squad.rules;
function Armament({ id }: { id: number }) {
  return (
    <i
      aria-hidden
      className="sq-gun"
      style={{ backgroundPosition: (id % 3) * 50 + '% ' + Math.floor(id / 3) * 100 + '%' }}
    />
  );
}
function format(t: number) {
  return [Math.floor(t / 60), t % 60].map((i) => String(i).padStart(2, '0')).join(':');
}
const tint = (tone: string) => ({ '--tone': tone }) as CSSProperties;

function Loadout({
  hud,
  resume,
  ready,
  gun,
  lead,
  select,
  start,
  best,
  guide,
}: {
  hud: SquadHud | null;
  resume: MigrationSave | null;
  ready: boolean;
  gun: number;
  lead: number;
  select: (id: string) => void;
  start: () => void;
  best: number;

  guide: () => void;
}) {
  const current = weapons[gun],
    leader = birdArts[lead];
  const [picking,setPicking]=useState<number|null>(null);
  const [picks,setPicks]=useState(()=>readLineups().squad);
  const activeSlot=Math.max(0,picks.slots.indexOf(lead));
  function chooseLeader(i:number,id:number){
    const next=setShortcut(picks,i,id);
    setPicks(next);rememberLineup('squad',next);
    select('bird-'+id);
  }
  function choosePlan(value:string){
    if(value.startsWith('guide-')){
      const next={...picks,guide:Number(value.slice(6))};
      setPicks(next);rememberLineup('squad',next)
    }
    select(value);
  }
  const [overwrite, confirm] = useState(false);
  const [arsenal, setArsenal] = useState(false);
  const close = () => setArsenal(false);
  return (
    <section className="sq-armory" aria-label="救援准备">
      <div className="sq-cover">
        <div className="sq-record">
          <Trophy /> 最佳 {best.toLocaleString()}
        </div>
        <div className="sq-title">
          <span>
            <Feather /> 救援图鉴 · {speciesNames.length} 种鸟
          </span>
          <h1>护羽行动</h1>
          <p>开笼救鸟　·　结伴迁徙　·　拦截盗猎者</p>
        </div>
      </div>
      <div className="sq-load">
        {hud && <FlightPlan hud={hud} choose={choosePlan} />}
        {resume && hud?.campaign && (
          <button
            className="sq-resume"
            onClick={() => {
              select('resume');
              start();
            }}
            disabled={!ready}
          >
            <Play fill="currentColor" />
            <span>继续迁徙 · 已过 {resume.cleared} 道门</span>
            <small>
              {challenges[resume.difficulty].name} · 已救 {resume.freed.length + resume.released.length} 种
            </small>
            <ChevronRight />
          </button>
        )}
        <header>
          <b>
            <button className="sq-all-leads" disabled={!ready} onClick={()=>setPicking(activeSlot)}><Bird /> 自选领队 · 72 种 ›</button>
          </b>
          <button className="sq-link" onClick={guide}>
            <BookMarked /> 鸟友图鉴 <ChevronRight />
          </button>
        </header>
        {picking!==null && <Roster title={picks.slots[picking]===null?'添加常用领队':'自选领队'} value={picks.slots[picking]??lead}
          detail={n=>leaderInfo(n)+(n===picks.guide?' · 与领队互换位置':'')}
          onPick={n=>chooseLeader(picking,n)} onClose={()=>setPicking(null)}/>}
        <div className="sq-companions" aria-label="常用领队">
          {picks.slots.map((id,i)=>{
            if(id===null)return <button key={'empty'+i} className="sq-add-captain" disabled={!ready} aria-label={'添加常用领队 '+(i+1)} onClick={()=>setPicking(i)}>
              <Plus/><b>自选</b><small>常用位 {i+1}</small>
            </button>;
            const bird=birdArts[id];
            return <button key={id}
              aria-label={bird.name}
              disabled={!ready}
              style={tint(bird.color)}
              aria-pressed={lead === id}
              onClick={() => lead===id?setPicking(i):chooseLeader(i,id)}
            >
              <BirdIcon id={id} />
              <b>{bird.name}</b>
              <small>{tactics[bird.base]}</small>
              {lead === id && <Check strokeWidth={3} />}
            </button>
          })}
        </div>
        <div key={lead} className="sq-trait" style={tint(leader.color)}>
          <strong>{leader.skill}</strong>
          {leader.accent ? leader.tag : birds[lead].tip}
        </div>
        <button className="sq-current" onClick={() => setArsenal(true)} aria-label="更换装备">
          <Armament id={gun} />
          <div>
            <b>{current.name}</b>
            <small>
              {current.tag} · 射程 {current.reach} 米
            </small>
          </div>
          <span>
            更换装备 <ChevronRight />
          </span>
        </button>
        <button
          className="sq-launch"
          disabled={!ready}
          onClick={() => (resume && hud?.campaign ? confirm(true) : start())}
        >
          <Play fill="currentColor" />
          {ready ? (resume && hud?.campaign ? '重新出发' : '出发') : '整备中'}
          <small>{challenges[hud?.level ?? 1].name}</small>
        </button>
      </div>
      {overwrite && (
        <div className="sq-overlay" role="dialog" aria-modal aria-label="重新出发">
          <article className="sq-info sq-reset">
            <h2>重新开始迁徙？</h2>
            <p>新长线会替换已通过 {resume?.cleared} 道门的进度。图鉴记录会保留。</p>
            <footer>
              <button onClick={() => confirm(false)} data-dismiss>
                取消
              </button>
              <button onClick={start}>重新出发</button>
            </footer>
          </article>
        </div>
      )}
      {arsenal && (
        <div className="sq-overlay" role="dialog" aria-modal aria-label="更换装备">
          <article className="sq-info sq-equip">
            <header>
              <div>
                <small>护羽行动　/　随行手册</small>
                <h2>选择仿生装备</h2>
              </div>
              <button data-dismiss aria-label="关闭" onClick={close}>
                <X />
              </button>
            </header>
            <div className="sq-weapons">
              {weapons.map((weapon, i) => (
                <button
                  key={weapon.name}
                  aria-label={weapon.name}
                  style={tint(weapon.color)}
                  aria-pressed={gun === i}
                  onClick={() => {
                    soundEngine.playSelectTick();
                    select('gun-' + i);
                  }}
                >
                  <Armament id={i} />
                  <b>{weapon.name}</b> <span>{weapon.tag}</span>
                  {gun === i && <Check />}
                </button>
              ))}
            </div>
            <div className="sq-kit" style={tint(current.color)}>
              <div key={current.name}>
                <b>{current.name}</b>
                <small>灵感来自{motifs[gun]}</small>
              </div>
              <p>{current.tip}</p>
              <div className="sq-numbers">
                <span>
                  <small>威力 </small>
                  {current.damage}
                  {current.pellets > 1 ? ' × ' + current.pellets : ''}
                </span>
                <span>
                  {current.rate}
                  <small> 发/秒</small>
                </span>
                <span>
                  {current.reach}
                  <small> 米射程</small>
                </span>
              </div>
              <div className="sq-synergy">
                <BirdIcon id={lead} />
                <span>
                  <strong>{resonance(gun, lead)}</strong>
                  <p>
                    领队出招后{responseFor(gun, lead).note}，持续 {responseDuration} 秒。
                  </p>
                </span>
              </div>
            </div>
            <footer>
              <button onClick={close}>
                <Check />
                装备并返回
              </button>
            </footer>
          </article>
        </div>
      )}
    </section>
  );
}

function Guide({ freed, close }: { freed: number[]; close: () => void }) {
  const [book] = useState(readGuide);
  const voice = useBirdVoice();
  const [group, tab] = useState(0);
  return (
    <article className="sq-info sq-album">
      <header>
        <h2>
          鸟友图鉴{' '}
          <small>
            救过 {book.filter(Boolean).length} / {speciesNames.length} 种
          </small>
        </h2>
        <button type="button" aria-label="关闭" data-dismiss onClick={close}>
          <X />
        </button>
      </header>
      <nav className="sq-tabs" aria-label="救援图鉴分组">
        {['栈道伙伴', ...zones].map((name, i) => (
          <button
            type="button"
            key={name}
            aria-pressed={group === i}
            onClick={() => {
              voice.stop();
              tab(i);
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="sq-listening">
        {voice.playing ? (
          <VoiceLabel voice={voice} id={voice.playing.id} showName />
        ) : (
          '点鸟儿听叫声 · 实录与拟声可在大厅图鉴查来源'
        )}
      </div>
      <div className="sq-scroll" key={'group' + group}>
        {group === 0 ? (
          birds.map((bird, id) => (
            <button
              type="button"
              aria-label={'听' + bird.name + '叫'}
              onClick={() => voice.play(id)}
              data-playing={voice.playing?.id === id && voice.playing.state === 'playing'}
              className="sq-entry"
              key={bird.name}
              style={tint(bird.color)}
            >
              <BirdIcon id={id} />
              <div>
                <h3>
                  {bird.name}
                  <b>{bird.skill}</b>
                </h3>
                <p>{bird.tip}</p>
              </div>
              <span>
                {freed.includes(id) ? '本局获救' : book[id] ? '已救 ' + book[id] + ' 次' : '待救援'}
              </span>
            </button>
          ))
        ) : (
          <>
            <p className="sq-intro">拦下运笼车，解救{zones[group - 1]}的鸟。每只都能领航，带来独特鸟技。</p>
            <div className="sq-wild">
              {convoyPools[group - 1].map((id) => (
                <button
                  type="button"
                  aria-label={'听' + speciesNames[id] + '叫'}
                  onClick={() => voice.play(id)}
                  data-playing={voice.playing?.id === id && voice.playing.state === 'playing'}
                  key={id}
                  data-found={!!book[id]}
                  data-current={freed.includes(id)}
                >
                  <BirdIcon id={id} />
                  <b>{speciesNames[id]}</b>
                  <b>{birdArts[id].skill}</b>
                  <small>{birdArts[id].tag}</small>
                  <small>
                    {freed.includes(id) ? '本局获救' : book[id] ? '已救 ' + book[id] + ' 次' : '待救援'}
                  </small>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </article>
  );
}

function Release({ ids }: { ids: number[] }) {
  return (
    <div className="sq-release" aria-label="本车放归">
      {ids.map((id) => (
        <div key={id}>
          <BirdIcon id={id} />
          <b>{speciesNames[id]}</b>
        </div>
      ))}
    </div>
  );
}

function Formation({ hud, choose, open }: { hud: SquadHud; choose: (id: string) => void; open: () => void }) {
  return (
    <div className="sq-bottom">
      {hud.tools.length > 0 && (
        <div className="sq-sidearms" aria-label="协同装备">
          {[{ gun: hud.gun, rank: 0 }, ...hud.tools].map(({ gun, rank }, i) => (
            <div key={i} data-fire={i > 0 && hud.flashes[i - 1] > 0}>
              <Armament id={gun} />
              <span>{i ? 'ⅠⅡⅢ'[rank - 1] : '主'}</span>
            </div>
          ))}
        </div>
      )}
      {hud.resonance > 0 && (
        <div className="sq-sigil">
          <Armament id={hud.gun} />
          {responseFor(hud.gun, hud.leader).name} · {responseFor(hud.gun, hud.leader).note}　
          {hud.resonance.toFixed(1)}s
        </div>
      )}
      <button className="sq-formation" aria-label="编队" onClick={open}>
        <div className="sq-roster">
          {[hud.team[0], hud.team[1], hud.team[2], hud.guide].map((bird, i) => {
            const wait = Math.max(0, hud.timers[i]);
            const pulse = bird != null && hud.callout?.id === bird;
            return (
              <div
                key={i}
                data-active={pulse}
                style={
                  { '--wait': 100 - Math.min(100, (wait / [9, 13, 13, 16][i]) * 100) + '%' } as CSSProperties
                }
              >
                {bird != null ? (
                  <>
                    <BirdIcon id={bird} />
                    <span>{pulse ? '出招' : wait < 1 ? '就绪' : Math.ceil(wait) + 's'}</span>
                  </>
                ) : (
                  <Bird />
                )}
              </div>
            );
          })}
          <b>
            <ArrowLeftRight />
            编队
          </b>
        </div>
        <div className="sq-ratios">
          <b key={hud.hp}>
            <Users />
            {hud.hp}
          </b>
          <span>
            <Shield />
            {hud.armor}
          </span>
          <span>
            <Crosshair />
            {hud.reach} m
          </span>
          <span>{hud.rate.toFixed(1)} 发/秒</span>
        </div>
      </button>
      <button
        className="sq-skill"
        key={hud.energy >= 100 ? 'charged' : 'charge'}
        aria-label="群飞"
        disabled={hud.energy < 100 || hud.overdrive > 0}
        style={{ '--fill': (hud.overdrive > 0 ? 100 : hud.energy) + '%' } as CSSProperties}
        onClick={() => choose('overdrive')}
      >
        <i>
          <Feather />
          {hud.overdrive > 0 ? hud.overdrive.toFixed(1) + 's' : hud.energy >= 100 ? '群飞' : hud.energy + '%'}
        </i>
      </button>
    </div>
  );
}

function Draft({ hud, choose, open }: { hud: SquadHud; choose: (id: string) => void; open: () => void }) {
  // Practised players are still moving as the modal appears. A fresh press
  // after the entrance animation is required to spend a choice or a reroll.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setArmed(true), 400);
    return () => window.clearTimeout(timer);
  }, [hud.options]);
  if (hud.phase === 'route')
    return (
      <section role="dialog" aria-label="选择领航鸟" className="sq-draft sq-migrate" inert={!armed}>
        <Trails hud={hud} choose={choose} open={open} />
      </section>
    );
  return (
    <section
      className="sq-draft"
      data-flock={hud.gate % 4 === 0}
      inert={!armed}
      role="dialog"
      aria-label="选择强化"
    >
      <div className="sq-draft-title">
        <Sparkles />
        <strong>选择一项强化</strong>
        <span>
          {hud.gate % 4 === 0
            ? '放归 ' + hud.lastFlock.length + ' 种鸟 · 下一站补一层护盾'
            : hud.options.some((x) => x.id.startsWith('flank-'))
              ? '副装备自动出手，领队出招时加射'
              : '本局有效 · 相同强化可叠加'}
        </span>
      </div>
      {hud.gate % 4 === 0 && <Release ids={hud.lastFlock} />}
      <div className="sq-mods">
        {hud.options.map((item, i) => {
          const id = item.id as Perk;
          const rank = id.startsWith('rank-') ? Number(id.slice(5)) : -1;
          const arm = id.startsWith('flank-') ? Number(id.slice(6)) : -1;
          return (
            <button
              type="button"
              key={id}
              style={{ ...tint(item.color), animationDelay: i * 50 + 'ms' }}
              onClick={() => choose(id)}
            >
              <i>
                {rank >= 0 ? <BirdIcon id={rank} /> : arm >= 0 ? <Armament id={arm} /> : <PerkMark id={id} />}
              </i>
              <div>
                <strong>{item.title}</strong>
                <span>
                  {rank >= 0
                    ? '鸟技 · ' + birdArts[rank].skill
                    : arm >= 0
                      ? hud.tools.some((t) => t.gun === arm)
                        ? '副装升级'
                        : hud.tools.length
                          ? '装到右翼'
                          : '装到左翼'
                      : perks[id].tag}{' '}
                  {hud.mods[id] ? 'Ⅱ' : ''}
                </span>
              </div>
              <PerkDescription text={item.text} />
            </button>
          );
        })}
      </div>
      <div className="sq-draft-actions">
        <button className="sq-reroll" onClick={open}>
          <ArrowLeftRight />
          编队
        </button>
        <button className="sq-reroll" onClick={() => choose('refresh')} disabled={!hud.rerolls}>
          <RotateCcw /> 换一批 · 剩余 {hud.rerolls} 次
        </button>
      </div>
    </section>
  );
}
export function SquadTable(props: Props) {
  const [round, reset] = useState(0);
  return <Run key={round} {...props} again={() => reset((r) => r + 1)} />;
}
function Run({
  settings,
  best,
  paused,
  onGameReward,
  onOpenSettings,
  onExitToLobby,
  again,
}: Props & { again: () => void }) {
  const replay = useRestart();
  const bg = useBackground();
  const [resume] = useState(readMigration);
  const [camp, sync] = useState(stationPort.read);
  const [panel, setPanel] = useState<'help' | 'pause' | 'guide' | 'wings' | 'home' | 'difficulty' | null>(
    null,
  );
  const openWings = () => setPanel('wings');
  const {
    canvasRef,
    hud: raw,
    ready,
    choose,
    start,
  } = useArcadeCanvas({
    id: 'squad',
    settings,
    blocked: bg || paused || replay.asking || !!panel,
    create: (setup) =>
      new Squad(setup, recordBird, readGuide(), {
        save: resume,
        commit: writeMigration,
        station: stationPort,
      }, readLineups().squad),
  });
  const hud = raw as SquadHud | null;
  const result = hud?.result;
  const saved = hud ? [...hud.freed, ...hud.released] : [];
  const waiting = !hud || hud.stage === 'ready';
  useEffect(() => {
    if (!waiting && hud) observe('squad', hud.leader, hud.guide, ...hud.allies);
  }, [waiting, hud?.leader, hud?.guide, hud?.allies]);
  const draft = hud?.stage === 'choice';
  const blocked = replay.asking || !!panel || !!result || paused;
  const paid = useRef(false);
  const reward = (result?.coins ?? 0) * settings.cheats.multiplierBoost;
  useEffect(() => {
    if (!result || paid.current || !hud) return;
    paid.current = true;
    onGameReward(result.won, hud.score, reward);
    if (result.won) {
      soundEngine.playWin();
      triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
    } else soundEngine.playLose();
  }, [hud, result, reward, onGameReward, settings]);
  useEffect(() => {
    if (bg && hud?.stage === 'playing') setPanel((open) => open ?? 'pause');
  }, [bg, hud?.stage]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' && !e.repeat && !paused && !waiting && !result && !replay.asking)
        setPanel((p) => (p ? null : 'pause'));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [paused, result, waiting, replay.asking]);
  const back = () => (waiting ? onExitToLobby() : setPanel('pause'));
  const closeGuide = () => setPanel(waiting ? null : 'pause');
  const mods = Object.keys(hud?.mods ?? {}) as Perk[];
  return (
    <div className={'sq-screen' + (waiting ? ' prepare' : '')}>
      {replay.sheet(again, hud?.campaign ? '回到整备页，可重新选择阵容。保留护鸟站和最近的迁徙存档。' : '返回整备页，重新挑选队伍和难度。本局不计胜负，保留护鸟站进度。')}
      <div className="sq-layout" inert={blocked} aria-hidden={blocked ? true : undefined}>
        <header className="sq-head action-top">
          <Back onClick={back} />
          {!waiting && replay.button}
          {waiting ? (
            <>
              <button
                className="roost-link roost-home"
                onClick={() => setPanel('home')}
                aria-label="护鸟站"
                data-build={camp.supplies >= costs[camp.level - 1]}
              >
                <House />
                护鸟站 <small>{camp.level}级</small>
              </button>
              <button
                className="roost-link"
                onClick={() => setPanel('difficulty')}
                aria-label="调整难度"
                disabled={!ready}
              >
                <Signal />
                难度 · {challenges[hud?.level ?? 1].name}
                <ChevronRight />
              </button>
            </>
          ) : (
            <span className="sq-place">
              <b>
                {hud.campaign ? hud.chapter + 1 + ' · ' : ''}
                {hud.status}
              </b>
              <span>
                门 {hud.runningGate}/{hud.length}
              </span>
            </span>
          )}
          <Tool icon={BookOpen} label="玩法" onClick={() => setPanel('help')} />
          <Tool icon={Settings} label="设置" onClick={onOpenSettings} />
          {!waiting && <Tool icon={Pause} label="暂停" onClick={() => setPanel('pause')} />}
        </header>
        {!waiting && (
          <div className="sq-stats">
            <div className="sq-track">
              {Array.from({ length: hud.length }, (_, i) => (
                <i key={i} className={i < hud.gate ? 'done' : i === hud.gate ? 'next' : ''} />
              ))}
            </div>
            <b>
              <Trophy />
              {hud.score.toLocaleString()}
            </b>
            <b aria-label={'火力 ' + hud.power}>
              <Zap fill="currentColor" />
              火力 {digits(hud.power)}
            </b>
            <span className="sq-rescues" key={saved.length}>
              <Bird />
              已救 {saved.length}/{hud.rescueGoal}
            </span>
            <span>
              <Timer />
              {format(hud.elapsed)}
            </span>
          </div>
        )}
        <div className="sq-lane" role="application" aria-label="左右拖动小队" inert={waiting || draft}>
          <canvas ref={canvasRef} aria-label="护羽行动栈道" />
          {!waiting && (hud.volley > 1 || hud.reserve || hud.escort || hud.detour>0) && (
            <div className="sq-pressure">
              {hud.escort ? <b>护送幼鸟 · 保持无伤</b> : hud.detour>0 ? <b>拆笼 −20% · {hud.detour.toFixed(1)}s</b> : hud.reserve && <b>{hud.reserve}</b>}
              {hud.volley > 1 && (
                <strong>
                  ×{hud.volley} 齐射　{hud.volleyLeft.toFixed(1)}s
                </strong>
              )}
            </div>
          )}
          {!waiting && hud.bossName && (
            <div className="sq-boss" data-shield={hud.netCast}>
              <i className="sq-recover" style={{ width: hud.bossRecover * 100 + '%' }} />
              <i style={{ width: 100 * hud.bossLife + '%' }} />
              {hud.netCast && <i className="sq-counter" style={{ width: hud.stored + '%' }} />}
              <span>
                {hud.netCast
                  ? (hud.second ? '连网' : '闪避反击') + ' · 蓄力 ' + hud.stored + '%'
                  : hud.bossName + '　' + Math.ceil(100 * hud.bossLife) + '%'}
              </span>
            </div>
          )}
          {!waiting && hud.callout && (
            <div
              className="sq-call"
              key={hud.callout.label + hud.freed.length}
              style={tint(birdArts[hud.callout.id].color)}
            >
              <BirdIcon id={hud.callout.id} />
              <div>
                <strong>{hud.callout.label}</strong>
                <span>{hud.callout.detail}</span>
              </div>
            </div>
          )}
          {!waiting && hud.link>=0 && <div className="sq-link-clock">{habitatSkills[hud.link][0]} · {Math.ceil(hud.nextLink)}s</div>}
          {!waiting && hud.aura && (
            <div className="sq-harmony" key={hud.aura}>
              {hud.aura}
            </div>
          )}
          {!waiting && hud.tip && (
            <div key={hud.tip} className="sq-hint" style={{ color: hud.tipColor }}>
              {hud.elapsed < 4 && <MoveHorizontal />}
              {hud.tip}
            </div>
          )}
        </div>
        {waiting ? (
          <Loadout
            hud={hud}
            resume={resume}
            ready={ready}
            guide={() => setPanel('guide')}
            lead={hud?.leader ?? 0}
            gun={hud?.gun ?? 0}
            select={choose}
            start={start}
            best={best}
          />
        ) : (
          <Formation hud={hud} choose={choose} open={openWings} />
        )}
        {draft && <Draft key={hud.phase + hud.rerolls} hud={hud} choose={choose} open={openWings} />}
      </div>
      {panel === 'home' ? (
        <Shelter camp={camp} close={() => setPanel(null)} sync={sync} />
      ) : panel === 'difficulty' && hud ? (
        <Difficulty
          camp={camp}
          close={() => setPanel(null)}
          choose={choose}
          campaign={hud.campaign}
          level={hud.level}
        />
      ) : (
        panel && (
          <div
            className="sq-overlay"
            role="dialog"
            aria-modal
            aria-label={
              panel === 'wings'
                ? '调整编队'
                : panel === 'help'
                  ? '玩法'
                  : panel === 'guide'
                    ? '鸟友图鉴'
                    : '暂停'
            }
          >
            {panel === 'wings' && hud ? (
              <WingPanel hud={hud} close={() => setPanel(null)} choose={choose} />
            ) : panel === 'guide' ? (
              <Guide freed={saved} close={closeGuide} />
            ) : (
              <article className="sq-info">
                <header>
                  <h2>{panel === 'help' ? '护羽行动 · 玩法' : '小队已暂停'}</h2>
                  <button type="button" aria-label="关闭" data-dismiss onClick={() => setPanel(null)}>
                    <X />
                  </button>
                </header>
                <div className="sq-scroll">
                  {panel === 'help' ? (
                    <ol>
                      {instructions.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ol>
                  ) : (
                    <>
                      <h3>
                        {hud?.campaign ? chapters[hud.chapter].name : '快速救援'} ·{' '}
                        {weapons[hud?.gun ?? 0].name}
                      </h3>
                      {hud && (
                        <p>
                          {challenges[hud.level].name} ·{' '}
                          {hud.stationSaved ? '本次入库 ' + hud.supplies + ' 物资' : '无法保存护鸟站进度'}
                          {hud.departure && ' · 护鸟站 ' + hud.departure.level + ' 级'}
                        </p>
                      )}
                      {hud?.campaign && (
                        <p>
                          {hud.savedOk ? '已自动保存 · 继续迁徙从本段开始' : '存档空间不足，请保持本局开启'}
                        </p>
                      )}
                      {hud && (
                        <p>
                          {resonance(hud.gun, hud.leader)} · {responseFor(hud.gun, hud.leader).note}
                        </p>
                      )}
                      <p>
                        本局倍率 ×{hud?.multiplier.toLocaleString()}　·　攻击 +{hud?.attack.toLocaleString()}
                        %　·　射程 {hud?.reach} 米　·　每秒 {hud?.rate.toFixed(1)} 发
                      </p>
                      {!!hud?.tools.length && (
                        <div className="sq-wing-notes">
                          {hud.tools.map((t, i) => (
                            <div key={i}>
                              <Armament id={t.gun} />
                              <span>
                                <b>
                                  {i ? '右翼' : '左翼'} · {weapons[t.gun].name} {t.rank} 级
                                </b>
                                <p>{toolLabel(t.gun, t.rank)}</p>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      <button className="sq-guide-link" onClick={openWings}>
                        <ArrowLeftRight />
                        调整编队
                        <ChevronRight />
                      </button>
                      <p>
                        拦截 {hud?.kills} 次　·　{hud?.score.toLocaleString()} 分　·　最佳{' '}
                        {best.toLocaleString()}
                      </p>
                      <button className="sq-guide-link" onClick={() => setPanel('guide')}>
                        <BookMarked /> 本局放飞 {saved.length} / {hud?.rescueGoal}　查看图鉴 <ChevronRight />
                      </button>
                      <div className="sq-saved">
                        {saved.map((id) => (
                          <BirdIcon key={id} id={id} />
                        ))}
                      </div>
                      {!mods.length && !hud?.gate && (
                        <p>{draft ? '点继续，选择本局第一项强化。' : '穿过第二道门，即可首次选择强化。'}</p>
                      )}
                      {mods.map((id) => (
                        <div key={id} className="sq-packed">
                          <PerkMark id={id} />
                          <p>
                            <b>
                              {perks[id].name} ×{hud?.mods[id]}
                            </b>
                            　{perks[id].text}
                          </p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
                <footer>
                  <button onClick={onExitToLobby}>
                    <Home />
                    大厅
                  </button>
                  {!waiting && (
                    <button onClick={replay.open}>
                      <RotateCcw />
                      重开
                    </button>
                  )}
                  <button onClick={() => setPanel(null)}>
                    <Play />
                    {waiting ? '知道了' : '继续'}
                  </button>
                </footer>
              </article>
            )}
          </div>
        )
      )}
      {hud && result && (
        <MiniResult
          illustration={
            result.won ? (
              <section className="sq-last">
                <h3>最后一车 · 安全放归</h3>
                <Release ids={hud.lastFlock} />
              </section>
            ) : undefined
          }
          title={result.title}
          won={result.won}
          summary={result.summary}
          coins={reward}
          score={hud.score}
          best={best}
          onExit={onExitToLobby}
          onReplay={again}
          action="返回整备"
        />
      )}
    </div>
  );
}
