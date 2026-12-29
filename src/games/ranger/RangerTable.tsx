import { useRestart } from '../../ui/Restart';
import { feat } from '../../platform/milestones';
import { HelpLayer, Explain, Glossary } from './EffectHelp';
import { observe } from '../birds/journal';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  Backpack,
  BookOpen,
  Check,
  ChevronRight,
  Feather,
  Heart,
  Layers,
  Play,
  Settings,
  ShieldPlus,
  Sparkles,
  X,
} from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { Back, Tool } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { heroes, keepsakes, rivals, plain, startingRelic, type Card } from './cards';
import { allNames as cardNames, speciesOf } from './cards';
import { useBirdVoice, VoiceButton } from '../birds/BirdVoice';
import { BirdIcon } from '../birds/BirdIcon';
import { Market } from './Market';
import { Coins } from 'lucide-react';
import {
  canRelease,
  deckStyle,
  minDeck,
  advance,
  forecast,
  newJourney,
  readRun,
  region,
  saveRun,
  expedition,
  type Action,
  type Run,
} from './engine';
import {
  BattleView,
  BirdCard,
  Figure,
  GearView,
  GroveView,
  PathView,
  RewardView,
  type Flash,
} from './Encounter';
import { RelicBag, RelicBar, RelicIcon } from './Relics';
import { CompareCard, type InspectMode, type Selection } from './Workshop';
import './ranger.css';
import './expedition.css';
import './habitat.css';
import { RouteView, Story, Curios, AtlasButton } from './TrailView';
import { exam, readBook } from './trail';
import './trail.css';

type Panel =
  | 'curios'
  | 'shop'
  | 'guide'
  | 'deck'
  | 'replace'
  | 'train'
  | 'remove'
  | 'inspect'
  | 'pile'
  | 'relics'
  | 'lethal';
const labels: Record<Panel, string> = {
  curios: '远征奇闻录',
  guide: '远征手册',
  shop: '林间商店',
  deck: '远征牌组',
  relics: '本局遗物',
  lethal: '敌方下一击会耗尽体力',
  replace: '重新出发？',
  train: '选择一张鸟牌预览强化',
  remove: '选择一张牌放归',
  inspect: '鸟牌图鉴',
  pile: '战斗牌堆',
};
const level = { easy: '新手', medium: '进阶', hard: '大师' };

function Cards({
  run,
  panel,
  choose,
}: {
  run: Run | null;
  panel: Panel;
  choose: (i: number, c: Card) => void;
}) {
  const b = run?.battle;
  const seals = panel === 'inspect' ? readBook() : [];
  const view = (list: readonly Card[]) => (
    <div className="rg-library">
      {list.map((card, i) => (
        <BirdCard
          key={i}
          card={card}
          gear={run?.gear}
          index={i % 4}
          inactive={(panel === 'train' && card.plus) || (panel === 'remove' && !!run && !canRelease(run, i))}
          mini
          onPick={() => choose(i, card)}
        />
      ))}
      {!list.length && <span>空</span>}
    </div>
  );
  if (panel === 'pile' && b)
    return (
      <>
        <b>抽牌堆 · {b.deck.length} 张，按鸟种排列</b>
        {view(b.deck.slice().sort((a, b) => a.bird - b.bird))}
        <b>弃牌堆 · {b.discard.length} 张</b>
        {view(b.discard)}
        <b>本回合已打出 · 归巢牌不再弃置</b>
        {view(b.used)}
        {b.x && (
          <>
            <b>本战归巢 · {b.x.nest.length} 张</b>
            {view(b.x.nest)}
          </>
        )}
      </>
    );
  if (!run || panel === 'inspect')
    return (
      <>
        <p>
          共 168
          张鸟牌，金色星芒代表已收集的闪光鸟。点牌听叫声，对比基础版和强化版。录音来源可在大厅图鉴查看。
        </p>
        {view(
          cardNames.slice(0, 168).map((_, i) => ({ ...plain(i), shiny: seals.includes(100 + speciesOf(i)) })),
        )}
      </>
    );
  return (
    <>
      {panel === 'deck' && (
        <div className="rg-abilities">
          <b>
            {heroes[run.hero].name} · {heroes[run.hero].passive}
          </b>
          　<Explain text={heroes[run.hero].text} />
          <p>
            {deckStyle(run).label} · 已强化 {run.pack.filter((c) => c.plus).length} / {run.pack.length} 张 ·
            点牌查看变化，星光代表遗物联动。
          </p>
        </div>
      )}
      {panel === 'train' && <p>点牌预览原版与强化版，确认后才会消耗本次补给。灰色牌已强化。</p>}
      {panel === 'remove' && <p>最少保留 5 张牌和 1 张打击牌。放归后更容易抽到关键牌。</p>}
      {view(run.pack)}
    </>
  );
}

function Guide() {
  return (
    <>
      {' '}
      <Glossary />
      <p>
        <b>林间商店</b>　金币仅在这次远征使用。常规战、精英战、头目战分别掉落 30、55、65
        金币。跳过遗物或奇遇可拿 25 金币。进阶与大师需走到集市，花 15
        金可换货一次。新手有随身商店。大师每次放归加价 15 金，最高 60 金。
      </p>
      <p>
        <b>飞羽队长</b>
        　点选队长听鸟鸣，查看专长和初始遗物。点「初始牌组」查看十张起始牌，战斗中点「牌组」复习队长专长。
      </p>
      <p>
        <b>巡护三片栖息地</b>
        　每章五层，沿连线向上走。选中节点看详情，再点右侧按钮确认。点战场中央的装置切换目标，破笼可解救一只鸟。精英路线更艰难，胜利后可选强化牌和伙伴遗物。在营地休息、强化一张牌或精简牌组。
      </p>
      <p>
        <b>遗物和伙伴</b>
        　队长自带专属遗物，出发时再从三件随机伙伴遗物中选一件。精英战胜利后获得伙伴遗物，缺少对应鸟牌会一并招募。前两名头目掉落全队遗物。点顶部遗物看联动，亮起时表示刚刚触发。
      </p>
      <p>
        <b>林间奇遇</b>　走到奇遇节点时，从随机出现的三只鸟中挑选一只解锁专长。再次选择同一只鸟可提升到 3
        级。前一战的用时和损伤会影响下一条路线，选路后敌方体力固定。
      </p>
      <p>
        <b>敌方意图</b>
        　结束回合才会结算。红色区域显示会损失的体力，蓝色表示敌方准备行动，绿色表示已完全挡下伤害。护盾挡不住投饵或干扰。
      </p>
      <p>
        <b>点牌预览，连点打出</b>
        　双方头顶会显示出牌后的预计效果。再点同一张牌或右下角的「打出」，也可以直接上滑出牌。点空地取消预览。每回合有
        3 点行动，左上角数字是费用。先看对手将要做什么，留足护盾，再用打击让对手退走。体力归零将结束本次远征。
      </p>
      <p>
        <b>标记和虚弱</b>　标记每层让下一击多造成 4 点伤害，虚弱每层将对手下一次进攻的伤害降低约
        42%。反击在对手攻击后触发一次。
      </p>
      <p>
        <b>连奏</b>
        　红耳鹎提供护盾、抽牌和标记，搭配连唱专长能持续补牌。八哥模仿本场上次打出的非八哥鸟牌。没有可模仿的鸟牌时获得
        5 点护盾并抽 1 张牌。
      </p>
      <p>
        <b>构筑</b>　战后可以选一张、整组招募、放归一张或恢复体力。14 张起每回合多抽 1 张，18 张起首回合再加 1
        行动。8 张以内每击 +1，6 张以内每回合再得 3 护盾，最少保留 5 张。
      </p>
      <p>
        <b>结束回合</b>　护盾在下一回合失效。除留枝和归巢外，手牌和打出的牌进入弃牌堆，抽 5
        张新牌。抽牌堆空时重洗弃牌，手牌最多 7 张。回合越久，对手越强。
      </p>
      <p>每步自动保存到本机。回到大厅后再次进入，点「继续远征」接着玩。</p>
    </>
  );
}

export function RangerTable({
  settings,
  best,
  onExitToLobby,
  onGameReward,
  onOpenSettings,
}: MiniGameProps & { best: number }) {
  const replay = useRestart();
  const [saved, setSaved] = useState(readRun);
  const [run, setRun] = useState<Run | null>(null);
  const [hero, selectHero] = useState(saved?.hero ?? 0);
  const page = Math.floor(hero / 12);
  const [panel, open] = useState<Panel | null>(null);
  const [selection, selectCard] = useState<Selection | null>(null);
  const voice = useBirdVoice();
  const dismissCard = () => {
    voice.stop();
    selectCard(null);
  };
  const preview = (mode: InspectMode, index: number, card: Card) => {
    if (mode === 'inspect') voice.play(speciesOf(card.bird));
    else soundEngine.playSelectTick();
    selectCard({ mode, index, card });
  };
  const [projected, project] = useState<Run | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);
  // Persist immediately. Keep only the visual result of a finishing hit
  // on screen until its short animation has completed.
  const [finalFrame, setFinalFrame] = useState<Run | null>(null);
  useEffect(() => {
    if (!finalFrame) return;
    const timer = window.setTimeout(
      () => setFinalFrame(null),
      finalFrame.battle?.boss
        ? 900
        : Math.max(430, Math.min(900, 200 + (finalFrame.battle?.x?.hits.length ?? 0) * 82)),
    );
    return () => window.clearTimeout(timer);
  }, [finalFrame]);
  const [stored, setStored] = useState(true);
  const paid = useRef(false),
    key = useRef(0),
    lock = useRef(0);
  const end = run?.stage === 'won' || run?.stage === 'lost';
  const win = run?.stage === 'won';
  const coins = (next: Run) =>
    Math.round((next.stage === 'won' ? 500 : 10) + next.score / 16) * settings.cheats.multiplierBoost;
  const close = () => {
    open(null);
    dismissCard();
  };
  function commit(r: Run) {
    const ok = saveRun(r);
    setStored(ok);
    setRun(r);
    setSaved(r.stage === 'won' || r.stage === 'lost' ? null : r);
    close();
    if ((r.stage === 'won' || r.stage === 'lost') && !paid.current) {
      paid.current = true;
      const won = r.stage === 'won';
      won && r.difficulty==='hard' && feat('expedition');
      onGameReward(won, r.score, coins(r));
      if (won) {
        soundEngine.playWin();
        if (!r.battle?.boss) triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
      } else soundEngine.playLose();
    }
  }
  function begin() {
    voice.stop();
    observe('ranger', hero);
    paid.current = false;
    setFlash(null);
    setFinalFrame(null);
    project(null);
    lock.current = 0;
    soundEngine.playCardSnap(4);
    commit(newJourney(hero, settings.difficulty));
  }
  function move(act: Action) {
    if (!run || end || performance.now() < lock.current) return;
    const next = advance(run, act);
    if (next === run) return;
    if (act.type === 'aim') {
      setFlash(null);
      soundEngine.playSelectTick();
      commit(next);
      return;
    }
    if (['buy', 'refresh', 'seeds', 'hut'].includes(act.type)) {
      soundEngine.playCoin();
      setSaved(next);
      setRun(next);
      setStored(saveRun(next));
      return;
    }
    const clash = run.stage === 'fight',
      b = run.battle;
    if (clash && b) {
      const used = act.type === 'play' ? b.hand[act.i] : null;
      if (used) observe('ranger', speciesOf(used.bird));
      const incoming = act.type === 'end';
      if (used?.bird === 2 && b.prior) soundEngine.discover('answer', speciesOf(b.prior.bird));
      else if (used?.bird === 0) soundEngine.discover('water', 0);
      else if (used && next.battle?.played && next.battle.played % 5 === 0)
        soundEngine.discover('fly', speciesOf(used.bird));
      const damage = incoming ? Math.min(run.hp, forecast(run).damage) : b.hp - next.battle!.hp;
      const counter = incoming ? b.hp - next.battle!.hp : 0;
      const hits = next.battle!.x?.hits ?? [],
        flags = next.battle!.x?.flags ?? [];
      const broken = flags.includes('break') || (!incoming && b.shield > 0 && !next.battle!.shield);
      const finishing = next.battle!.hp === 0;
      const heavy = Math.max(0, ...hits) >= 15 || damage >= 15 || counter >= 15 || broken || finishing;
      const streak = used && next.battle!.played % 3 === 0 ? next.battle!.played : 0;
      if (
        finishing &&
        settings.powerMode === 'standard' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        setFinalFrame({
          ...run,
          battle: next.battle,
          hp: next.hp,
          note: next.note,
          harmony: next.harmony,
          signals: next.signals,
        });
      }
      const armor = incoming ? 0 : next.battle!.block - b.block;
      const healing = Math.max(0, next.hp - run.hp);
      const focus = used ? Math.max(0, next.battle!.energy - b.energy) : 0;
      const support = !!used && !hits.length && !damage && b.shield === next.battle!.shield;
      setFlash({
        key: ++key.current,
        hits,
        flags,
        boss: b.boss,
        links: [
          ...next.signals.map((s) => keepsakes[s.id].name + ' ' + s.text),
          ...next.harmony,
          ...(flags.includes('mark') ? ['标记 +4'] : []),
          ...(b.x?.stance === 1 && hits.length ? ['俯冲 ×1.5'] : []),
        ],
        damage,
        counter,
        broken,
        heavy,
        finishing,
        streak,
        blocked: incoming ? forecast(run).stopped : 0,
        armor,
        incoming,
        bird: used ? speciesOf(used.bird) : -1,
        support,
        healing,
        focus,
      });
      if (finishing && b.boss) voice.play(run.hero);
      if (b.x) soundEngine.playWingStrike(hits, flags, !!next.route?.notice);
      if (incoming) {
        if (counter) soundEngine.playArcadeEffect('slice', Math.min(8, counter / 3));
        if (damage > 0) soundEngine.playArcadeEffect('hurt');
        else soundEngine.playCardSnap(3);
      } else {
        if (used && used.bird < 3) soundEngine.playArcadeEffect('bird', used.bird);
        if (broken) soundEngine.playArcadeEffect('brick', 5);
        else if (streak && damage) soundEngine.playArcadeEffect('slice', Math.min(6, streak));
        if (!hits.length && damage > 0) soundEngine.playArcadeEffect('hit', Math.min(10, damage / 3));
        else if (!hits.length) soundEngine.playMatchPop(1 + Math.min(6, b.played));
      }
      triggerHapticPattern(
        b.x
          ? finishing && b.boss
            ? 'release'
            : counter
              ? 'riposte'
              : broken
                ? 'shatter'
                : hits.length > 1
                  ? 'flurry'
                  : heavy
                    ? 'smash'
                    : 'wing'
          : heavy || streak
            ? 'combo'
            : incoming && damage > 0
              ? 'capture'
              : 'card_play',
        settings.hapticsEnabled,
        settings.powerMode,
      );
    } else {
      setFlash(null);
      if (act.type === 'enter') soundEngine.playCardSnap(4);
      else soundEngine.playCombo();
      triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    }
    if (next.stage !== run.stage) {
      lock.current = performance.now() + 216;
      if (next.stage === 'reward' || next.stage === 'grove' || next.stage === 'gear') soundEngine.playCoin();
    }
    commit(next);
  }
  const photo = run ? region(finalFrame ?? run).art : 'shore';
  const chosen = heroes[hero];
  const previewRun = panel === 'deck' && !run ? expedition(hero, settings.difficulty, 1) : null;
  return (
    <HelpLayer>
      <div
        data-eco={settings.powerMode !== 'standard'}
        className={'rg safe-area ' + (run ? 'active' : 'choosing') + ' scene-' + (run?.stage ?? 'start')}
        style={
          {
            '--photo': 'url("' + new URL('./art/field-' + photo + '.webp', document.baseURI).href + '")',
          } as CSSProperties
        }
      >
        {replay.sheet(begin, <>由{chosen.name}重新带队，重抽初始信物。这会覆盖本次远征的进度，保留图鉴与历史战绩。</>, '重开这次远征？')}
        <div className="rg-shell" inert={!!panel || !!selection || end || !!finalFrame}>
          <header className="rg-bar">
            <Back onClick={onExitToLobby} />
            {run && replay.button}
            <strong>羽林远征</strong>
            {run ? (
              <>
                <span>
                  {region(finalFrame ?? run).name} ·{' '}
                  {run.route ? run.route.step + 1 + '/15' : Math.min(9, (finalFrame ?? run).wins + 1) + '/9'}
                </span>
                <b className="rg-hearts">
                  <Heart fill="currentColor" />
                  {run.hp}/{run.max}
                </b>
                <b className="rg-gold" aria-label={'金币 ' + run.gold}>
                  <Coins />
                  {run.gold}
                </b>
                <RelicBar run={projected ?? run} open={() => open('relics')} />
                <button className="btn-chip rg-book" onClick={() => open('deck')}>
                  <Layers />
                  牌组 {run.pack.length}
                </button>
              </>
            ) : (
              <>
                <span>护鸟之旅 · {level[settings.difficulty]}</span>
                <AtlasButton show={() => open('curios')} />
                <button className="btn-chip rg-book" onClick={() => open('inspect')}>
                  <BookOpen />
                  鸟牌图鉴
                </button>
              </>
            )}
            <Tool icon={Backpack} label="玩法" onClick={() => open('guide')} />
            <Tool icon={Settings} label="设置" onClick={onOpenSettings} />
          </header>
          {!stored && <div className="rg-nosave">本机存储空间不足，暂时无法保存进度</div>}
          {finalFrame ? (
            <BattleView run={finalFrame} flash={flash} move={() => {}} show={() => {}} />
          ) : !run ? (
            <section className="rg-roster" aria-label="选择飞羽队长">
              <div className="rg-flock">
                <header>
                  <h2>
                    <Feather />
                    飞羽队长
                  </h2>
                  <nav className="rg-pages" aria-label="队长分页">
                    {[0, 1, 2].map((n) => (
                      <button
                        key={n}
                        aria-pressed={n === page}
                        onClick={() => {
                          voice.stop();
                          selectHero(n * 12 + (hero % 12));
                        }}
                      >
                        {n * 12 + 1}–{n * 12 + 12}
                      </button>
                    ))}
                  </nav>
                </header>
                <div className="rg-grid">
                  {heroes.map(
                    (h, i) =>
                      Math.floor(i / 12) === page && (
                        <button
                          key={h.name}
                          type="button"
                          aria-pressed={i === hero}
                          aria-label={h.name + ' · ' + h.tag}
                          onClick={() => {
                            selectHero(i);
                            voice.play(h.partner);
                          }}
                        >
                          <BirdIcon id={h.partner} />
                          <span>{h.name}</span>
                          <small>{h.tag}</small>
                          {i === hero && <Check />}
                        </button>
                      ),
                  )}
                </div>
              </div>
              <div className="rg-profile">
                <div className="rg-identity">
                  <Figure key={hero} id={hero} leader />
                  <div>
                    <small>
                      {chosen.role} · {chosen.tag}
                    </small>
                    <h2>{chosen.name}</h2>
                    <b>
                      <Heart fill="currentColor" />
                      {chosen.hp + (settings.difficulty === 'easy' ? 10 : 0)} 体力
                    </b>
                  </div>
                </div>
                <div className="rg-skill">
                  <strong>
                    <Sparkles />
                    {chosen.passive}
                  </strong>
                  <p>
                    <Explain text={chosen.text} />
                  </p>
                </div>
                <div className="rg-skill rg-token">
                  <strong>
                    <RelicIcon id={startingRelic(hero)} />
                    {keepsakes[startingRelic(hero)].name}
                  </strong>
                  <p>
                    <Explain text={keepsakes[startingRelic(hero)].text} />
                  </p>
                </div>
                <div className="rg-launch">
                  <button className="btn" onClick={() => open('deck')}>
                    <Layers />
                    初始牌组
                  </button>
                  <button className="btn btn-gold" onClick={() => (saved ? open('replace') : begin())}>
                    {saved ? '新远征' : '出发'}
                    <ChevronRight />
                  </button>
                </div>
              </div>
              {saved && (
                <button
                  className="rg-continue"
                  onClick={() => {
                    voice.stop();
                    selectHero(saved.hero);
                    setRun(saved);
                    soundEngine.playSelectTick();
                  }}
                >
                  <Play />
                  继续远征 · {heroes[saved.hero].name} ·{' '}
                  {saved.route ? '第 ' + (saved.route.step + 1) + ' 层' : saved.wins + '/9'} <ChevronRight />
                </button>
              )}
            </section>
          ) : (
            <>
              {run.route && run.route.event >= 0 ? (
                <Story key={run.route.event} run={run} move={move} />
              ) : (
                run.stage === 'path' &&
                (run.route ? (
                  <RouteView
                    key={run.route.step + '-' + run.wins}
                    run={run}
                    move={move}
                    shop={() => open('shop')}
                  />
                ) : (
                  <PathView run={run} move={move} shop={() => open('shop')} />
                ))
              )}
              {run.stage === 'fight' && (
                <BattleView
                  run={run}
                  move={(a) => (a.type === 'end' && forecast(run).lethal ? open('lethal') : move(a))}
                  flash={flash}
                  preview={project}
                  show={() => open('pile')}
                />
              )}
              {run.stage === 'reward' && (
                <RewardView
                  trim={() => open('remove')}
                  run={run}
                  move={move}
                  preview={(i) => preview('take', i, run.rewards[i])}
                />
              )}
              {run.stage === 'grove' && <GroveView run={run} move={move} />}
              {(run.stage === 'gear' || (run.stage === 'opening' && run.route?.event !== 24)) && (
                <GearView run={run} move={move} />
              )}
              {run.stage === 'camp' && (
                <div className={'rg-pane' + (run.route && run.hp < 0.3 * run.max ? ' rv-rain' : '')}>
                  <h2>{run.route && run.hp < 0.3 * run.max ? '雨夜长椅 · 额外恢复10%' : '林间补给站'}</h2>
                  <div className="rg-picks rg-relics">
                    <button onClick={() => move({ type: 'rest' })}>
                      <ShieldPlus />
                      <b>休息</b>
                      <span>
                        恢复{' '}
                        {Math.min(
                          run.max - run.hp,
                          Math.ceil(run.max * (run.route && run.hp < 0.3 * run.max ? 0.42 : 0.32)),
                        )}{' '}
                        点体力
                      </span>
                    </button>
                    <button disabled={!run.pack.some((c) => !c.plus)} onClick={() => open('train')}>
                      <Sparkles />
                      <b>强化</b>
                      <span>升级一张鸟牌</span>
                    </button>
                    <button disabled={run.pack.length <= minDeck} onClick={() => open('remove')}>
                      <Feather />
                      <b>放归</b>
                      <span>移除一张鸟牌</span>
                    </button>
                    {run.route && (
                      <button onClick={() => move({ type: 'scout' })}>
                        <BookOpen />
                        <b>打探</b>
                        <span>开场盾+8，免疫2张状态</span>
                      </button>
                    )}
                  </div>
                  {run.route && <p className="rg-footnote">{exam(run, region(run).boss)}</p>}
                  <p className="rg-footnote">选择一项补给，下一站将遇到{rivals[region(run).boss].name}</p>
                </div>
              )}
            </>
          )}
        </div>
        {run?.route?.notice && (
          <div className="rv-toast" role="status" key={run.route.notice + run.seed}>
            {run.route.notice}
          </div>
        )}
        {panel && (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal
            aria-label={labels[panel]}
            inert={!!selection}
            style={selection ? { display: 'none' } : undefined}
          >
            <article className={'modal-card rg-popup' + (panel === 'shop' ? ' rg-store' : '')}>
              <div className="modal-header">
                <h2 className="modal-title">
                  {labels[panel]}
                  {panel === 'shop' && run && ' · ' + run.gold + ' 金币'}
                </h2>
                <button data-dismiss className="btn-chip" onClick={close}>
                  <X />
                  关闭
                </button>
              </div>
              <div className="modal-body">
                {panel === 'curios' ? (
                  <Curios />
                ) : panel === 'shop' && run ? (
                  <Market run={run} move={move} />
                ) : panel === 'guide' ? (
                  <Guide />
                ) : panel === 'relics' && run ? (
                  <RelicBag run={run} />
                ) : panel === 'lethal' && run ? (
                  <p>
                    结束回合将损失 {forecast(run).damage} 点体力，当前只剩 {run.hp} 点。
                    {run.battle?.hand.some((c) => c.bird === 0)
                      ? '可以检查夜鹭能否保护队伍。'
                      : '可以返回检查手牌。'}
                  </p>
                ) : panel === 'replace' ? (
                  <p>
                    当前{saved && heroes[saved.hero].name}已通过 {saved?.wins}{' '}
                    次遭遇。重新出发会覆盖这次远征的进度。
                  </p>
                ) : (
                  <Cards
                    run={run ?? previewRun}
                    panel={panel}
                    choose={(i, c) => preview(panel as InspectMode, i, c)}
                  />
                )}
              </div>
              {panel === 'lethal' && (
                <div className="modal-footer">
                  <button className="btn" onClick={() => move({ type: 'end' })}>
                    确认结束回合
                  </button>
                  <button className="btn btn-gold" onClick={close}>
                    返回战斗
                  </button>
                </div>
              )}
              {panel === 'replace' && (
                <div className="modal-footer">
                  <button className="btn btn-gold" onClick={begin}>
                    重新出发 <ArrowRight />
                  </button>
                </div>
              )}
            </article>
          </div>
        )}
        {selection && (
          <div className="modal-backdrop" role="dialog" aria-modal aria-label="鸟牌强化对比">
            <article className="modal-card rg-popup rg-workshop">
              <div className="modal-header">
                <h2 className="modal-title">{cardNames[selection.card.bird]} · 强化对比</h2>
                <VoiceButton voice={voice} id={speciesOf(selection.card.bird)} />
                <button data-dismiss className="btn-chip" aria-label="返回鸟牌" onClick={dismissCard}>
                  <X /> 关闭
                </button>
              </div>
              <CompareCard
                selection={selection}
                gear={run?.gear ?? previewRun?.gear ?? []}
                back={dismissCard}
                confirm={() => {
                  const { mode, index } = selection;
                  if (mode === 'train' || mode === 'remove' || mode === 'take')
                    move({ type: mode, i: index });
                }}
              />
            </article>
          </div>
        )}
        {run && end && !finalFrame && (
          <MiniResult
            won={win}
            score={run.score}
            title={win ? '守住了栖息地' : '巡护队撤回'}
            best={best}
            summary={
              heroes[run.hero].name +
              ' · 通过 ' +
              run.wins +
              (run.route ? ' 场 · 精英 ' : ' / 9 场 · 精英 ') +
              run.eliteWins +
              ' 场 · 遗物 ' +
              run.gear.length +
              ' 件'
            }
            coins={coins(run)}
            onExit={onExitToLobby}
            onReplay={() => {
              setRun(null);
              setFlash(null);
            }}
            action="再选队长"
          />
        )}
      </div>
    </HelpLayer>
  );
}
