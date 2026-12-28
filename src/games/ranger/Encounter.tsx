import { WingEffects } from './WingEffects';
import { needsTarget, isStatus } from './techniques';
import { devices } from './combat';
import { exam } from './trail';
import { Tip, Explain } from './EffectHelp';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  Camera,
  Store,
  ChevronsUp,
  Heart,
  Shield,
  Star,
  Swords,
  Zap,
  ShieldCheck,
  Skull,
  Sparkles,
  Crosshair,
} from 'lucide-react';
import { BirdIcon, birdStyle } from '../birds/BirdIcon';
import {
  heroes,
  speciesOf,
  cardInfo,
  empowered,
  describe,
  rivals,
  keepsakes,
  type Keepsake,
  type Card,
} from './cards';
import { clearings, attuneOffer, chantNames } from './chorus';
import {
  advance,
  playable,
  minDeck,
  deckStyle,
  skipGold,
  spoils,
  ambush,
  reinforced,
  returnVisit,
  chapter,
  rivalHealth,
  cost,
  forecast,
  effective,
  earnsBond,
  type Action,
  type Run,
} from './engine';
import { RelicIcon, RelicSignal, linkText, relicCardPreview } from './Relics';

export type Move = (act: Action) => void;
export function Figure({ id, leader = false }: { id: number; leader?: boolean }) {
  if (leader) return <i aria-hidden className="rg-actor rg-avian" style={birdStyle(heroes[id].partner)} />;
  return (
    <i
      className="rg-actor"
      aria-hidden
      style={{
        backgroundImage: 'url("./art/' + (id < 6 ? 'wardens' : 'rivals') + '.webp")',
        backgroundPosition: (id % 3) * 50 + '% ' + (Math.floor(id / 3) % 2) * 100 + '%',
      }}
    />
  );
}

type Press = React.PointerEvent<HTMLButtonElement>;
// A WebView can suppress the click immediately after a fling. Resolve the
// gesture on release, keep keyboard activation, and discard synthetic clicks.
function useBattlePress(tap?: () => void, swipe?: () => void, active = true) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const handled = useRef(false);
  return {
    onPointerDown: (e: Press) => {
      handled.current = false;
      if (active && tap && e.isPrimary && e.button === 0) {
        start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    },
    onPointerCancel: () => {
      start.current = null;
    },
    onPointerUp: (e: Press) => {
      const at = start.current;
      if (!at || at.id !== e.pointerId || !e.isPrimary) return;
      start.current = null;
      const dy = at.y - e.clientY,
        dx = Math.abs(at.x - e.clientX);
      if (swipe && dy > 34 && dy > dx * 0.6) {
        handled.current = true;
        swipe();
      } else if (e.pointerType !== 'mouse' || dx > 24 || Math.abs(dy) > 25) {
        const rect = e.currentTarget.getBoundingClientRect();
        handled.current = true;
        if (
          e.clientY >= rect.top - 5 &&
          e.clientY <= rect.bottom + 5 &&
          e.clientX >= rect.left - 5 &&
          e.clientX <= rect.right + 5
        )
          tap?.();
      }
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!e.detail || !handled.current) tap?.();
      handled.current = false;
    },
  };
}
export function BirdCard({
  card,
  run,
  onPick,
  onFlick,
  chosen,
  inactive = false,
  index,
  mini = false,
  gear = run?.gear ?? [],
}: {
  card: Card;
  run?: Run;
  onPick?: () => void;
  onFlick?: () => void;
  chosen?: boolean;
  inactive?: boolean;
  index: number;
  mini?: boolean;
  gear?: readonly Keepsake[];
}) {
  const meta = empowered(card, gear);
  const price = run ? cost(run, card) : meta.cost;
  const echo = !!run?.battle && card.bird === 2;
  const target = echo && run?.battle?.prior ? cardInfo(run.battle.prior) : null;
  const effect = run ? effective(run, card) : meta.effect;
  const description = echo
    ? (target ? '模仿' + target.name : '无回声时') + '，' + describe(effect)
    : meta.desc;
  const { name, kind } = meta;
  const label =
    card.temporary && card.bird < 72
      ? '援护 · ' + meta.desc + ' · 归巢'
      : echo && target
        ? '模仿 ' + target.name + (meta.ids.includes('echo') ? '，标记 +2' : '')
        : echo
          ? describe(effect)
          : meta.desc;
  const short = (
    card.bird >= 150
      ? label
          .replace('清过状态行动', '净化后行动')
          .replace('耗尽行动或手牌', '收尾')
          .replace('敌蓄力集结藏匿翻倍破盾', '蓄势双倍破盾')
          .replace('清状态每张破盾', '清状态每张')
          .replace('本战抽到状态', '抽状态')
          .replace('本回合禁攻击牌', '禁攻')
          .replace('弃攻击牌', '弃攻')
          .replace('下回合行动', '下轮')
          .replace('回合末归巢', '末归巢')
      : label
  )
    .replaceAll('本回合', '')
    .replaceAll('本场每击', '永久攻')
    .replaceAll('护盾', '盾')
    .replaceAll('打击', '攻')
    .replaceAll(' 层', '')
    .replaceAll(' 次', '')
    .replaceAll('张牌', '')
    .replaceAll('，', ' · ')
    .replaceAll(' ', '')
    .replaceAll('·', ' ');
  const press = useBattlePress(onPick, onFlick, !!run);
  return (
    <button
      type="button"
      disabled={inactive}
      tabIndex={onPick ? undefined : -1}
      aria-disabled={!onPick || inactive}
      aria-label={name + '，' + price + ' 点，' + description}
      className={'rg-card ' + kind + (card.plus ? ' up' : '') + (mini ? ' mini' : '')}
      style={{ '--i': index } as CSSProperties}
      aria-pressed={chosen}
      data-bird={card.bird}
      data-tech={card.bird >= 150}
      data-shiny={card.shiny}
      data-held={!!card.held}
      data-status={isStatus(card.bird)}
      data-cost={price}
      data-long={name.length > 5 || undefined}
      data-dense={description.length > 16 || undefined}
      {...press}
    >
      {card.shiny && <b className="rv-star">✦</b>}
      <i className="rg-point">{card.bird === 169 || card.bird === 170 ? '×' : price}</i>
      {run?.route?.photos.includes(speciesOf(card.bird)) && <Camera className="rv-photo" />}
      {(!!card.held || card.retain) && <b className="rv-held">留{card.held || ''}</b>}
      <div className="rg-art">
        <BirdIcon id={speciesOf(card.bird)} />
      </div>
      <strong>{name}</strong>
      <small>
        {run ? (
          <span className="rg-parts">
            {short
              .split(' ')
              .filter(Boolean)
              .map((tag, i) => (
                <span key={i}>{tag}</span>
              ))}
          </span>
        ) : (
          label
        )}
      </small>
      {meta.ids.length > 0 && (
        <span className="rg-bonded" aria-label="遗物联动">
          <Sparkles />
        </span>
      )}
      {card.plus && <ChevronsUp className="rg-plus" />}
    </button>
  );
}

function Gauge({
  hp,
  max,
  shield,
  title,
  foe = false,
  loss = 0,
}: {
  hp: number;
  max: number;
  shield: number;
  title: string;
  foe?: boolean;
  loss?: number;
}) {
  return (
    <div className={'rg-gauge' + (foe ? ' foe' : '')}>
      <div>
        {title}
        {shield > 0 && (
          <Tip term="护盾" value={(foe ? '敌方' : '我方') + '护盾 ' + shield + ' 点'}>
            <b>
              <Shield fill="currentColor" />
              {shield}
            </b>
          </Tip>
        )}
      </div>
      <div className="rg-vital">
        <i style={{ width: (100 * hp) / max + '%' }} />
        {loss > 0 && (
          <i
            className="rg-projected"
            style={{
              left: (100 * Math.max(0, hp - loss)) / max + '%',
              width: (100 * Math.min(loss, hp)) / max + '%',
            }}
          />
        )}
        <strong>
          {hp} / {max}
        </strong>
      </div>
    </div>
  );
}
export type Flash = {
  hits: number[];
  flags: string[];
  links: string[];
  boss: boolean;
  key: number;
  bird: number;
  damage: number;
  counter: number;
  broken: boolean;
  heavy: boolean;
  finishing: boolean;
  streak: number;
  blocked: number;
  armor: number;
  incoming: boolean;
  support: boolean;
  healing: number;
  focus: number;
};

type Projection = ReturnType<typeof forecast>;
function EnemyIntent({ m, stopped, fierce }: { m: Projection; stopped: boolean; fierce: boolean }) {
  const state = stopped ? 'safe' : m.lethal ? 'fatal' : m.damage ? 'attack' : m.total ? 'safe' : 'prepare';
  const Icon = stopped ? ShieldCheck : m.lethal ? Skull : m.total ? Swords : Crosshair;
  const attack = m.count === 1 ? String(m.hit) : m.hit + ' × ' + m.count + ' = ' + m.total;
  return (
    <div className={'rg-intent ' + state} aria-label="敌方意图" aria-live="polite">
      <div>
        <span>敌方意图{fierce && m.total ? ' · 猛攻' : ''}</span>
        <b>
          {stopped
            ? '无法行动'
            : m.lethal
              ? '致命 −' + m.damage
              : m.damage
                ? '体力 −' + m.damage
                : m.total
                  ? '完全防住'
                  : '蓄势'}
        </b>
      </div>
      <strong>
        <Icon />
        {m.title} {m.total > 0 ? attack : '· 不攻击'}
      </strong>
      <small>
        {stopped
          ? '出牌后结束战斗'
          : [
              m.poison ? '毒饵 −' + m.poison : '',
              m.effect || (m.stopped ? '护盾挡下 ' + m.stopped : ''),
              m.block ? (m.effect ? '盾 +' : '敌方护盾 +') + m.block : '',
            ]
              .filter(Boolean)
              .join(' · ') || '回合结束时进攻'}
      </small>
    </div>
  );
}

function planLabel(b: NonNullable<Run['battle']>, next: Run, original: Run) {
  const n = next.battle!;
  const delta = [
    b.x?.aim && n.x && b.x.durability > n.x.durability ? '装置 −' + (b.x.durability - n.x.durability) : '',
    b.hp > n.hp ? '打击 ' + (b.hp - n.hp) : '',
    b.shield > n.shield ? '破盾 ' + (b.shield - n.shield) : '',
    n.block > b.block ? '护盾 +' + (n.block - b.block) : '',
    n.power > b.power ? '每击 +' + (n.power - b.power) : '',
    n.strength > b.strength ? '本场每击 +' + (n.strength - b.strength) : '',
    n.hand.length >= b.hand.length ? '抽 ' + (n.hand.length + 1 - b.hand.length) : '',
    n.marks > b.marks ? '标记 +' + (n.marks - b.marks) : '',
    n.weak > b.weak ? '虚弱 +' + (n.weak - b.weak) : '',
    n.energy > b.energy ? '行动 +' + (n.energy - b.energy) : '',
    next.hp > original.hp && next.stage === 'fight' ? '体力 +' + (next.hp - original.hp) : '',
    n.double ? '下张 ×2' : '',
    n.thorns > b.thorns ? '反击 +' + (n.thorns - b.thorns) : '',
  ].filter(Boolean);
  return delta;
}

function OurIntent({ run, after, i, m }: { run: Run; after: Run; i: number; m: Projection }) {
  const b = run.battle!,
    n = after.battle!,
    picked = b.hand[i],
    won = !n.hp;
  const delta = picked ? planLabel(b, after, run) : [];
  const ready = b.hand.some((c) => playable(run, c));
  const message =
    after.stage === 'lost'
      ? '反伤将耗尽体力'
      : won
        ? n.hp === 0 && !picked
          ? '拦截成功'
          : '本次打击可制止对手'
        : m.poison && m.damage
          ? '毒饵穿盾 −' + m.poison
          : m.counter
            ? '回合末反击 ' + m.counter
            : m.lethal
              ? '需要防御'
              : m.damage
                ? '还需 ' + m.damage + ' 护盾'
                : m.total
                  ? '挡下全部 ' + m.total + ' 伤害'
                  : '可以放心进攻';
  return (
    <div className={'rg-intent ours' + (picked ? ' planned' : '')} aria-label="我方意图" aria-live="polite">
      <div>
        <span>我方意图</span>
        <b>{picked ? cardInfo(picked).name : b.played ? '已出 ' + b.played + ' 张' : '待出牌'}</b>
      </div>
      <strong>
        {picked ? (
          delta.slice(0, 2).join(' · ') || '打出鸟牌'
        ) : (
          <>
            <ShieldCheck />
            护盾 {b.block + m.reserve} {m.counter ? ' · 反击 ' + m.counter : ''}
          </>
        )}
      </strong>
      <small>
        {!won && !ready && !picked
          ? m.lethal
            ? '行动不足，结束将撤退'
            : message
          : delta.length > 2
            ? delta.slice(2, 5).join(' · ')
            : !picked && n.double
              ? '下一张牌施放两次'
              : message}
      </small>
    </div>
  );
}

export function BattleView({
  run,
  move,
  flash,
  show,
  preview,
}: {
  run: Run;
  move: Move;
  flash: Flash | null;
  show: () => void;
  preview?: (r: Run | null) => void;
}) {
  const [selection, select] = useState<{ state: Run; i: number; target?: number } | null>(null);
  const i = selection?.state === run ? selection.i : -1;
  const b = run.battle!,
    picked = b.hand[i];
  const subject = picked?.bird === 2 ? b.prior : picked;
  const aimed = needsTarget(subject?.bird ?? -1);
  const waiting = aimed && selection?.target === undefined;
  const after = picked ? advance(run, { type: 'play', i, target: selection?.target }) : run;
  useEffect(() => {
    preview?.(picked && !waiting ? after : null);
    return () => preview?.(null);
  }, [run, i, selection?.target]);
  const n = after.battle!,
    done = !n.hp;
  const hero = heroes[run.hero],
    opponent = rivals[b.id],
    now = forecast(run),
    next = done ? now : forecast(after);
  const actives = b.hand.some((c) => playable(run, c));
  const cast = (index: number) => {
    if (aimed && index !== i) {
      select({ state: run, i, target: index });
      return;
    }
    const c = b.hand[index];
    if (needsTarget(c.bird === 2 ? (b.prior?.bird ?? -1) : c.bird) && (index !== i || waiting)) {
      select({ state: run, i: index });
      return;
    }
    select(null);
    move({ type: 'play', i: index, target: selection?.target });
  };
  const endMove = useBattlePress(() => move({ type: 'end' }));
  const showPile = useBattlePress(show);
  const brief = picked
    ? subject && subject.bird >= 150
      ? cardInfo(subject).desc
      : describe(effective(run, picked))
    : '';
  const stateLabel = picked ? '出牌后预计' : '当前';
  const loss = done ? 0 : Math.max(0, next.damage - (after.hp - run.hp));
  const echo = picked?.bird === 2 && subject ? '模仿' + cardInfo(subject).name + ' · ' : '';
  return (
    <>
      <section
        className="rg-field"
        data-stance={b.x?.stance}
        data-decisive={done && !!picked}
        data-pulse={picked && after.harmony.length > 0}
        ref={(el) => {
          if (!el || !flash || el.dataset.last === String(flash.key)) return;
          el.dataset.last = String(flash.key);
          const max = Math.max(...flash.hits, flash.damage, flash.counter);
          if (
            (!max && !flash.broken) ||
            el.closest('[data-eco=true]') ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
          )
            return;
          const [d, duration] =
            flash.broken || (flash.boss && flash.finishing) || max >= 35
              ? [12, 260]
              : max >= 18
                ? [9, 200]
                : max >= 8
                  ? [5, 140]
                  : [2, 90];
          el.animate(
            [0, 1, -0.75, 0.5, -0.25, 0].map((x) => ({
              transform: 'translate(' + x * d + 'px,' + x * d * 0.32 + 'px)',
            })),
            { duration, delay: flash.heavy ? 55 : 0 },
          );
        }}
        aria-label="巡护遭遇"
        onClick={() => select(null)}
      >
        <div
          className="rg-team rg-us"
          data-motion={
            !flash
              ? undefined
              : flash.counter
                ? 'counter'
                : flash.incoming
                  ? flash.damage
                    ? 'hurt'
                    : 'brace'
                  : flash.support
                    ? 'brace'
                    : 'dive'
          }
        >
          <OurIntent run={run} after={after} m={next} i={i} />
          <Figure key={flash?.key} id={run.hero} leader />
          <Gauge
            hp={run.hp}
            max={run.max}
            shield={n.block + next.reserve}
            loss={loss}
            title={hero.name + ' · ' + hero.tag}
          />
          <div className="rg-buffs">
            {n.power + n.strength > 0 && (
              <Tip term="每击" value={stateLabel + ' · 本回合 +' + n.power + '，本场 +' + n.strength}>
                每击 +{n.power + n.strength}
              </Tip>
            )}
            {n.double && <Tip term="双重" />}
            {!done && (next.counter > 0 || n.thorns > 0 || n.watching) && (
              <Tip term="反击" value={stateLabel + ' · 本轮预计反击 ' + next.counter + ' 点'}>
                反击 {next.counter}
              </Tip>
            )}
          </div>
        </div>
        <div
          className="rg-team rg-them"
          data-hit={
            flash && (flash.counter || (!flash.incoming && !flash.support))
              ? flash.heavy
                ? 'heavy'
                : 'light'
              : undefined
          }
        >
          {b.hp === 0 ? (
            <div className="rg-intent safe">
              <strong>已制止</strong>
            </div>
          ) : (
            <EnemyIntent m={next} stopped={done} fierce={ambush(run) && b.round % 2 === 0} />
          )}
          <Figure key={flash?.key} id={opponent.art} />
          <Gauge
            hp={b.hp}
            max={b.max}
            shield={n.shield}
            loss={b.hp - n.hp}
            title={(b.boss ? '头目 · ' : b.elite ? '精英 · ' : '') + opponent.name}
            foe
          />
          <div className="rg-buffs">
            {n.marks > 0 && (
              <Tip
                term="标记"
                value={stateLabel + ' · ' + n.marks + ' 层，可额外打出 ' + n.marks * 4 + ' 点伤害'}
              >
                标记 {n.marks}
              </Tip>
            )}
            {n.weak > 0 && (
              <Tip term="虚弱" value={stateLabel + ' · 还能削弱 ' + n.weak + ' 次进攻'}>
                虚弱 {n.weak}
              </Tip>
            )}
            {n.attack > 0 && (
              <Tip term="攻势" value={'敌方攻击力 +' + n.attack}>
                攻 +{n.attack}
              </Tip>
            )}
          </div>
        </div>
        <div className={'rg-center' + (picked ? ' selected' : '')}>
          <div className="rg-round">
            {!!b.x?.stance && <Tip term={b.x.stance === 1 ? '俯冲' : '盘旋'} />}
            {b.x?.silence && <span>禁攻</span>}
            {!!b.x?.debt && <span>下轮−{b.x.debt}行动</span>}
            <span>第 {b.round} 回合</span>
            {b.played > 0 && <b key={b.played}>{b.played} 连奏</b>}
            {run.chorus.map((lv, id) =>
              lv > 0 ? (
                <span key={id} className="rg-song-token" aria-label={chantNames[id] + lv + '级'}>
                  <BirdIcon id={id} />
                  {lv}
                </span>
              ) : null,
            )}
          </div>
          {!!b.x?.durability && (
            <button
              className="rv-aim"
              aria-pressed={b.x.aim}
              onClick={(e) => {
                e.stopPropagation();
                move({ type: 'aim' });
              }}
            >
              {b.x.aim ? '瞄准中 · ' : '瞄准 '}
              {devices[b.x.device]} {b.x.durability}
              {b.x.durability !== n.x?.durability ? ' → ' + n.x?.durability : ''}
            </button>
          )}
          {picked ? (
            <section className="rg-tactic">
              <div className="rg-tactic-detail">
                <BirdIcon id={speciesOf(picked.bird)} />
                <div>
                  <b>
                    {cardInfo(picked).name} · <Tip term="行动">{cost(run, picked)} 费</Tip>
                  </b>
                  <p>
                    <Explain text={echo + brief} />
                  </p>
                </div>
              </div>
              {after.harmony.length > 0 && (
                <small>
                  <Explain text={after.harmony.join(' · ')} />
                </small>
              )}
              <small>
                {waiting ? (
                  '点另一张手牌' + (subject?.bird === 154 ? '归巢' : '弃置')
                ) : after.stage === 'lost' ? (
                  '危险 · 反伤致命'
                ) : (
                  <>
                    行动 {b.energy} → {n.energy} {after.hp < run.hp ? ' 体力−' + (run.hp - after.hp) : ''}
                  </>
                )}
              </small>
            </section>
          ) : (
            <>
              {b.x && (
                <div className="rv-exam">
                  {b.id === 4 && run.difficulty !== 'easy'
                    ? '反制 ' + (b.x.total % 6) + '/6 · '
                    : b.id === 8
                      ? '阶段 ' + b.x.phase + ' · '
                      : ''}
                  {b.id === 3 && !b.x.durability
                    ? '车锁已破 · 易伤35%'
                    : b.id === 0 && !b.x.durability
                      ? '鸟笼已破 · 已救援'
                      : b.id === 5 && !b.x.durability
                        ? '音箱已关闭'
                        : exam(run, b.id)}
                </div>
              )}
              {(!b.x || !run.harmony.length) && (
                <div className="rg-log" role="status" key={run.note}>
                  {run.note}
                </div>
              )}
              {run.harmony.length > 0 && (
                <div className="rg-harmony" key={run.harmony.join()}>
                  {run.harmony.join(' · ')}
                </div>
              )}
            </>
          )}
          <RelicSignal run={after} />
        </div>
        <WingEffects flash={flash} />
        {flash && (
          <div
            key={flash.key}
            className={'rg-impact' + (flash.incoming ? ' incoming' : flash.support ? ' support' : '')}
            aria-hidden
            data-heavy={flash.heavy}
          >
            {(flash.counter > 0 || (!flash.incoming && !flash.support)) && (
              <div className="rg-feather-hit" data-counter={!!flash.counter}>
                <span />
                <span />
                {flash.heavy && <span />}
              </div>
            )}
            {flash.broken || flash.finishing || flash.streak || flash.blocked ? (
              <em className="rg-strike-label">
                {flash.finishing
                  ? flash.counter
                    ? '反击制止'
                    : '一击制止'
                  : flash.broken
                    ? '破盾'
                    : flash.blocked
                      ? '格挡 ' + flash.blocked
                      : flash.streak + ' 连奏'}
              </em>
            ) : null}
            <div
              className="rg-bloom"
              data-mode={flash.incoming ? 'incoming' : flash.support ? 'support' : 'strike'}
              data-heavy={flash.heavy}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <span
                  key={i}
                  style={
                    { '--angle': i * 36 + 'deg', '--travel': (i % 2 ? 10 : 16) + 'dvh' } as CSSProperties
                  }
                />
              ))}
            </div>
            {!!flash.counter && !flash.hits.length && (
              <strong className="rg-return-hit">反击 −{flash.counter}</strong>
            )}
            {!!flash.damage && (flash.incoming || !flash.hits.length) && <strong>−{flash.damage}</strong>}
            {(flash.armor > 0 || flash.healing > 0 || flash.focus > 0) && (
              <b>
                {!!flash.armor && (
                  <>
                    <Shield />+{flash.armor}
                  </>
                )}
                {!!flash.healing && (
                  <>
                    <Heart />+{flash.healing}
                  </>
                )}
                {!!flash.focus && (
                  <>
                    <Zap />+{flash.focus}
                  </>
                )}
              </b>
            )}
            {flash.bird >= 0 && <BirdIcon id={flash.bird} />}
            <i />
            <i />
            <i />
          </div>
        )}
      </section>
      <section className="rg-floor">
        <button className="rg-reserves" {...showPile} aria-label="查看牌堆">
          <b key={b.energy}>
            <Zap fill="currentColor" />
            {b.energy}
          </b>
          <strong>行动点</strong>
          <small>
            抽 {b.deck.length} · 弃 {b.discard.length}
          </small>
        </button>
        <section
          className="rg-hand"
          key={b.round}
          aria-label="手牌"
          style={{ '--n': Math.max(5, b.hand.length) } as CSSProperties}
        >
          {b.hand.map((c, i) => (
            <BirdCard
              key={i + '-' + c.bird}
              index={i}
              card={c}
              run={run}
              inactive={!aimed && !playable(run, c)}
              chosen={selection?.state === run && (selection.i === i || selection.target === i)}
              onPick={() =>
                aimed || (selection?.state === run && selection.i === i) ? cast(i) : select({ state: run, i })
              }
              onFlick={() => cast(i)}
            />
          ))}
          {!b.hand.length && <span>手牌用完了</span>}
        </section>
        <div className="rg-end">
          <button className={'btn ' + (now.lethal ? 'rg-risk' : actives ? '' : 'btn-gold')} {...endMove}>
            结束回合
            <ArrowRight />
          </button>
          <button
            className="btn btn-gold rg-cast"
            disabled={!picked || waiting}
            onClick={() => cast(i)}
            aria-label={picked ? '打出' + cardInfo(picked).name : '打出'}
          >
            <Zap size={15} />
            {waiting ? '选目标' : picked ? (done ? '一击制止' : '打出') : '选牌'}
          </button>
          <small>
            {now.lethal
              ? '结束将撤退'
              : picked
                ? '再点牌也可打出'
                : actives
                  ? '点牌预览 · 上滑出牌'
                  : '下回合抽新牌'}
          </small>
        </div>
      </section>
    </>
  );
}
export function PathView({ run, move, shop }: { run: Run; move: Move; shop: () => void }) {
  const boss = run.choices.length === 1;
  return (
    <div className="rg-pane">
      <div className="rg-routeheading">
        <h2>{boss ? '拦截头目' : '选择巡护路线'}</h2>
        <button className="btn btn-gold" onClick={shop}>
          <Store />
          林间商店
        </button>
      </div>
      <div className="rg-trail" aria-label="巡护进度">
        {Array.from({ length: 9 }, (_, j) => (
          <i key={j} data-step={j === run.wins ? 'current' : j < run.wins ? 'past' : 'next'}>
            {(j + 1) % 3 === 0 ? <Star /> : j + 1}
          </i>
        ))}
      </div>
      <div className="rg-paths">
        {run.choices.map(({ id, elite }, i) => (
          <button
            className={'rg-route ' + (elite ? 'veteran' : '')}
            key={i}
            onClick={() => move({ type: 'enter', i })}
          >
            <Figure id={rivals[id].art} />
            <div>
              <span>
                {boss ? '头目' : elite ? '精英' : returnVisit(run, run.choices[i]) ? '故地重逢' : '常规'}　
                <Heart fill="currentColor" />
                {rivalHealth(run, run.choices[i])}
                {reinforced(run, run.choices[i]) > 0 && (
                  <em className="rg-extra">增援 · 攻 +{reinforced(run, run.choices[i]) * 2}</em>
                )}
              </span>
              <b>{rivals[id].name}</b>
              <p>{ambush(run, elite, boss) ? '偶数回合猛攻，攻击伤害提高 44%。' : rivals[id].bio}</p>
              <strong>
                {boss
                  ? chapter(run) === 2
                    ? '守住最后的栖息地'
                    : '全队遗物三选一'
                  : elite
                    ? '强化鸟牌 ＋ 遗物'
                    : run.wins === 0
                      ? '鸟牌 ＋ 伙伴遗物'
                      : '鸟牌三选一'}{' '}
                <ArrowRight />
              </strong>
            </div>
          </button>
        ))}
      </div>
      <p className="rg-footnote">
        {deckStyle(run).label}　{run.note}
      </p>
    </div>
  );
}
export function RewardView({
  run,
  move,
  preview,
  trim,
}: {
  trim: () => void;
  run: Run;
  move: Move;
  preview: (i: number) => void;
}) {
  return (
    <div className="rg-pane rg-treasure" style={{ '--n': 3 } as CSSProperties}>
      <h2>
        {run.battle?.x?.revenge && !run.route?.extraReward
          ? '复仇奖励 · 第二次整备'
          : '战后整备 · +' + spoils(run.battle!) + ' 金币'}
      </h2>
      <p className="rg-rewardnote">
        现有 {run.pack.length} 张 · 招募免费，左上角是出牌费用{earnsBond(run) ? '，接着选一件伙伴遗物' : ''}
      </p>
      <div className="rg-picks">
        {run.rewards.map((card, i) => (
          <div className="rg-reward-card" key={i}>
            <BirdCard index={i} gear={run.gear} card={card} onPick={() => preview(i)} />
            <span>
              {card.plus ? '强化' : '普通'} · 出牌 {cost(run, card)} 点行动
            </span>
          </div>
        ))}
      </div>
      <div className="rg-options">
        <button className="btn" onClick={trim} disabled={run.pack.length <= minDeck}>
          放归 −1 张
        </button>
        <button className="btn btn-gold" onClick={() => move({ type: 'flock' })}>
          全部招募 +3 张
        </button>
        <button className="btn" onClick={() => move({ type: 'take', i: -1 })}>
          休息 +5 体力
        </button>
      </div>
    </div>
  );
}
export function GearView({ run, move }: { run: Run; move: Move }) {
  const opening = run.stage === 'opening';
  return (
    <div className="rg-pane">
      <h2>
        {opening
          ? '出发礼 · 选一件随机遗物'
          : (run.route ? run.battle?.boss : run.wins % 3 === 0)
            ? '头目退场 · 选择全队遗物'
            : '伙伴归队 · 选择一件遗物'}
      </h2>
      <div className="rg-picks rg-relics rg-choices">
        {run.trinkets.map((k, i) => {
          const cardPreview = relicCardPreview(run, k);
          return (
            <button key={k} onClick={() => move({ type: 'equip', i })}>
              <RelicIcon id={k} />
              <b>{keepsakes[k].name}</b>
              <span>
                <Explain text={keepsakes[k].text} />
              </span>
              {cardPreview ? (
                <div className={'rg-relic-card ' + cardPreview.kind} data-recruit={cardPreview.recruits}>
                  <div className="rg-relic-card-head">
                    <em>{cardPreview.recruits ? '+1 入队新牌' : `强化牌组 ×${cardPreview.ownedCount}`}</em>
                    <strong>{cardPreview.name}</strong>
                    <i>
                      {cardPreview.cost}费·{cardPreview.kindLabel}
                    </i>
                  </div>
                  <small>
                    <Explain text={cardPreview.desc} />
                  </small>
                </div>
              ) : (
                <div className="rg-relic-card team">
                  <div className="rg-relic-card-head">
                    <em>全队生效 · 不加新牌</em>
                  </div>
                  <small>{linkText(run, k)}</small>
                </div>
              )}
            </button>
          );
        })}
      </div>
      <p className="rg-footnote">
        {opening
          ? '已携带' + keepsakes[run.gear[0]].name + ' · 缺少的伙伴会入队'
          : (run.route ? run.battle?.boss : run.wins % 3 === 0)
            ? '头目奖励 +65 金币 · 体力已补充'
            : '缺少的伙伴会随遗物入队'}{' '}
        <button className="btn btn-gold rg-skip" onClick={() => move({ type: 'skip' })}>
          跳过 +{skipGold} 金币
        </button>
      </p>
    </div>
  );
}

export function GroveView({ run, move }: { run: Run; move: Move }) {
  const clearing = clearings[chapter(run)];
  return (
    <div className="rg-pane rg-grove">
      <h2>林间奇遇 · {clearing.name}</h2>
      <p className="rg-footnote">{clearing.text}</p>
      <div className="rg-picks">
        {run.grove.map((bird, i) => {
          const { name, desc, level, bonus } = attuneOffer(run, bird);
          return (
            <button key={i} onClick={() => move({ type: 'tune', i })}>
              <div>
                <BirdIcon id={bird} />
                <div>
                  <small>{cardInfo({ bird, plus: false }).name}</small>
                  <b>
                    {name} <em>{level === 1 ? '解锁' : level - 1 + ' → ' + level + ' 级'}</em>
                  </b>
                </div>
              </div>
              <p>
                <Explain text={desc} />
              </p>
              <strong>{bonus}</strong>
            </button>
          );
        })}
      </div>
      <p className="rg-footnote">
        重复选择可升级 · 保留到远征结束{' '}
        <button className="btn btn-gold rg-skip" onClick={() => move({ type: 'skip' })}>
          跳过 +{skipGold} 金币
        </button>
      </p>
    </div>
  );
}
