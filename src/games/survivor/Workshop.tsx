import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  Feather,
  Wind,
  Orbit,
  Zap,
  Disc3,
  Snowflake,
  Flame,
  Tornado,
  Bird,
  Nut,
  Sun,
  Birdhouse,
  Shield,
  Sparkles,
  Footprints,
  Leaf,
  Gem,
  Moon,
  Flower,
  Flower2,
  Music2,
  Copy,
  Star,
  Swords,
  Heart,
  Check,
  BookOpen,
  X,
  Focus,
  Magnet,
  Bomb,
  Timer,
  ShieldCheck,
  ChevronsUp,
  Megaphone,
  Bell,
  Cherry,
  ChevronRight,
  RefreshCw,
  Crosshair,
  Medal,
} from 'lucide-react';
import { BirdIcon } from '../birds/BirdIcon';
import { birdArts } from '../birds/skills';
import { guide } from '../../ui/gameGuide';
import {
  ALT,
  ALT_LEVEL,
  COUNT,
  PRIMARY_LEVEL,
  arsenal,
  bookFor,
  canTrack,
  combos,
  linked,
  mate,
  linksOf,
  masterySteps,
  nextTracked,
  owned,
  passives,
  routeName,
  weaponName,
  type Selection,
} from './loadout';
import { giftFor, habitatName, homeTeam, meetings, rescueSkill, supplies } from './rescue';
import type { Survival } from './game';
import './workshop.css';

const icons = [
  Feather,
  Wind,
  Orbit,
  Zap,
  Disc3,
  Snowflake,
  Flame,
  Tornado,
  Bird,
  Nut,
  Sun,
  Birdhouse,
  Shield,
  Sparkles,
  Footprints,
  Leaf,
  Gem,
  Moon,
  Flower,
  Flower2,
  Music2,
  Copy,
  Star,
  Swords,
];
const supplyIcons = [Magnet, Bomb, Timer, ShieldCheck, ChevronsUp, Megaphone, Star, Bell, Cherry];
const accent = (color: string) => ({ '--ink': color }) as CSSProperties;
const tabs = ['武器', '被动', '道具', '救援', '玩法'];

export function WeaponIcon({ w }: { w: number }) {
  const Icon = icons[w];
  return (
    <i className="sv-glyph" style={accent(arsenal[w].color)}>
      <Icon />
    </i>
  );
}

function pathsForPassive(w: number) {
  return [w, ALT + linksOf(w)[1]];
}
const progress = (g: Survival, w: number) =>
  g.levels[w] >= PRIMARY_LEVEL ? '超武' + (g.mastery[w] ? ' +' + g.mastery[w] : '') : 'Lv.' + g.levels[w];

export function Equipment({ g, open }: { g: Survival; open: (w: number) => void }) {
  const kit = owned(g.levels);
  return (
    <div className="sv-equipment">
      {kit.map((w) => {
        const lv = g.levels[w],
          name = weaponName(w, lv);
        const Icon = icons[w];
        return (
          <button
            type="button"
            key={w}
            aria-label={name + ' · 查看图谱'}
            style={accent(arsenal[w].color)}
            onClick={() => open(w)}
            data-ult={lv >= PRIMARY_LEVEL}
          >
            <Icon />
            <b>{name}</b>
            <small>{progress(g, w)}</small>
          </button>
        );
      })}
    </div>
  );
}

function pickHint(g: Survival, pick: Selection) {
  const w = pick.id % COUNT,
    a = arsenal[w];
  if (pick.kind === 'weapon') {
    if (!g.levels[w]) {
      const triggered = linksOf(w).filter((i) => g.levels[mate(w, i)]);
      if (triggered.length) return '触发 ' + triggered.map((i) => combos[i].name).join('、');
    }
    return '配 ' + [w, a.partner].map((i) => passives[i][0] + ' ' + g.passive(i) + '/2').join(' 或 ');
  }
  if (pick.kind === 'passive') {
    const matches = pathsForPassive(w).filter((id) => {
      const lv = g.levels[id % COUNT];
      return lv > 0 && lv < PRIMARY_LEVEL;
    });
    return matches.length ? '可合成 ' + matches.map(routeName).join('、') : '全队生效';
  }
  if (pick.kind === 'evolve') return '配 ' + passives[bookFor(pick.id)][0] + ' · 另一条路线将锁定';
  if (pick.kind === 'mastery') return '专属强化 · ' + a.name;
  return '立即生效';
}

export function Draft({
  g,
  open,
  choose,
  reroll,
  restart,
}: {
  g: Survival;
  open: (w: number) => void;
  choose: (o: Selection) => void;
  reroll: () => void;
  restart: ReactNode;
}) {
  const wanted = nextTracked(g.levels, g.focus, g.limit);
  return (
    <div className="sv-cover" role="dialog" aria-modal aria-label="选择本次强化">
      <section className="sv-draft">
        <header>
          <h2>
            林间补给 <b>Lv.{g.level}</b>
          </h2>
          <button aria-label="合成图谱" onClick={() => open(g.focus < 0 ? g.opened : g.focus % COUNT)}>
            <BookOpen /> 图谱
          </button>
        </header>
        <div className="sv-draft-info">
          <b>
            武器 {owned(g.levels).length}/{g.limit}
          </b>
          {g.focus >= 0 ? (
            <span>
              <Focus /> 追踪 · {routeName(g.focus)}
            </span>
          ) : (
            <span>武器 4 级 ＋ 被动 2 级</span>
          )}
        </div>
        <article>
          {g.options.map((opt) => {
            const w = opt.id % COUNT;
            const Icon = opt.kind === 'heal' ? Heart : icons[w];
            const hint = pickHint(g, opt);
            return (
              <button
                key={opt.id}
                data-kind={opt.kind}
                style={accent(opt.accent)}
                onClick={() => choose(opt)}
              >
                <i className="sv-pick-emblem">
                  {opt.kind === 'weapon' || opt.kind === 'evolve' || opt.kind === 'mastery' ? (
                    <BirdIcon id={arsenal[w].bird} photoBadge={false} />
                  ) : (
                    <Icon />
                  )}
                </i>
                <span>
                  <b>
                    {opt.title}
                    <em>{opt.type}</em>
                    {opt.id === wanted && <Focus aria-label="已追踪" />}
                  </b>
                  <small>{opt.tip}</small>
                  <strong data-link={hint.startsWith('触发')}>{hint}</strong>
                </span>
                <ChevronRight />
              </button>
            );
          })}
        </article>
        <footer>
          {restart}
          <button disabled={!g.rerolls} onClick={reroll}>
            <RefreshCw /> 换一批 · {g.rerolls}
          </button>
        </footer>
      </section>
    </div>
  );
}

export function Report({ g }: { g: Survival }) {
  const kit = owned(g.levels).sort((a, b) => g.damage[b] - g.damage[a]);
  const total = kit.reduce((n, w) => n + g.damage[w], 0);
  return (
    <div className="sv-report">
      <strong>
        <Medal /> 武器伤害占比
      </strong>
      {kit.map((w) => {
        const pct = total ? Math.round((g.damage[w] * 100) / total) : 0;
        return (
          <div key={w} style={accent(arsenal[w].color)}>
            <span>
              {weaponName(w, g.levels[w])}
              {g.mastery[w] > 0 && ' +' + g.mastery[w]}
            </span>
            <b>{pct}%</b>
            <i>
              <i style={{ width: pct + '%' }} />
            </i>
          </div>
        );
      })}
    </div>
  );
}

function RescueList({ g }: { g: Survival | null }) {
  return (
    <>
      <p>开笼触发鸟技、补 5 护盾。伙伴会送来道具，飞过去就能拾取。队长也计入相遇组合。</p>
      {g && g.rescued.length > 0 && (
        <article className="sv-items">
          {g.rescued
            .slice()
            .reverse()
            .map((id) => (
              <div key={id}>
                <BirdIcon id={id} photoBadge={false} />
                <span>
                  <b>
                    {birdArts[id].name} · {supplies[giftFor(id)][0]}
                  </b>
                  <small>{rescueSkill(id)}</small>
                </span>
              </div>
            ))}
        </article>
      )}
      <h3>同一栖息地的两位伙伴相遇</h3>
      <article className="sv-items">
        {meetings.map(([name, action], i) => {
          const n = g ? homeTeam(g, i).length : 0;
          const need = i === 6 ? 3 : 2;
          return (
            <div key={name}>
              <i className="sv-tally">{n >= need ? <Check /> : n + '/' + need}</i>
              <span>
                <b>
                  {name} · {habitatName(i)}
                </b>
                <small>{action}</small>
              </span>
            </div>
          );
        })}
      </article>
    </>
  );
}

export function Workshop({
  g,
  initial,
  onStart,
  onTrack,
  close,
}: {
  g: Survival | null;
  initial: number;
  onStart: (w: number | null) => void;
  onTrack: (recipe: number) => void;
  close: () => void;
}) {
  const [w, select] = useState(initial);
  const [tab, change] = useState(0);
  const a = arsenal[w],
    lv = g?.levels[w] ?? 0;
  const kit = g ? owned(g.levels) : [];
  const jump = (w: number) => {
    select(w);
    change(0);
  };
  return (
    <div className="sv-cover" role="dialog" aria-modal aria-label="守林图谱">
      <section className="sv-workshop">
        <header>
          <h2>
            {g ? '守林图谱' : '起手武器'}{' '}
            <small>{g ? '已选 ' + kit.length + '/' + g.limit : '24 选 1'}</small>
          </h2>
          <button data-dismiss aria-label="关闭" onClick={close}>
            <X />
          </button>
        </header>
        <nav>
          {tabs.map((s, i) => (
            <button key={s} aria-pressed={tab === i} onClick={() => change(i)}>
              {s}
            </button>
          ))}
        </nav>
        <div className="sv-pages" key={tab}>
          {tab === 0 && (
            <div className="sv-library">
              <div className="sv-selector">
                {arsenal.map((item, i) => (
                  <button
                    key={i}
                    aria-pressed={i === w}
                    onClick={() => select(i)}
                    data-owned={kit.includes(i)}
                    aria-label={item.name}
                  >
                    <WeaponIcon w={i} />
                    {item.name}
                    {kit.includes(i) && <b>{g!.levels[i] >= PRIMARY_LEVEL ? '★' : g!.levels[i]}</b>}
                  </button>
                ))}
              </div>
              <div className="sv-detail" style={accent(a.color)}>
                <div className="sv-signature">
                  <BirdIcon id={a.bird} photoBadge={false} />
                  <div>
                    <b>
                      {a.name} {g && lv > 0 && progress(g, w)}
                    </b>
                    <small>{a.action}</small>
                  </div>
                </div>
                <h3>进化二选一 · 武器 {g && Math.min(4, lv) + '/'}4 级</h3>
                {[w, w + ALT].map((id) => {
                  const book = bookFor(id);
                  const picked = lv === (id === w ? PRIMARY_LEVEL : ALT_LEVEL);
                  const locked = !!g && !canTrack(g.levels, id, g.limit);
                  return (
                    <div key={id} className="sv-path" data-selected={picked || g?.focus === id}>
                      <div>
                        <b>
                          {routeName(id)}{' '}
                          <em>
                            ＋{passives[book][0]} {g ? g.passive(book) + '/2' : '2 级'}
                          </em>
                        </b>
                        <small>{id === w ? a.main[1] : a.alt[1]}</small>
                      </div>
                      {g && (
                        <button disabled={locked} aria-pressed={g.focus === id} onClick={() => onTrack(id)}>
                          {locked ? (
                            picked ? (
                              '已合成'
                            ) : lv >= 5 ? (
                              '已锁定'
                            ) : (
                              '满位'
                            )
                          ) : g.focus === id ? (
                            '取消'
                          ) : (
                            <>
                              <Crosshair /> 追踪
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
                {g && lv >= 5 && (
                  <p>
                    精通 {g.mastery[w]}/3　
                    {g.mastery[w] === 3 ? '已满级' : '下一级 · ' + masterySteps[g.mastery[w]]}
                  </p>
                )}
                {g && lv < 5 && <p>追踪后，下次升级或换一批会优先给出所需材料。</p>}
                <h3>双武器联动 · 持有即生效</h3>
                {linksOf(w).map((i) => {
                  const other = mate(w, i);
                  return (
                    <button className="sv-link" key={i} onClick={() => jump(other)}>
                      <WeaponIcon w={other} />
                      <span>
                        <b>
                          ＋{arsenal[other].name} · {combos[i].name}
                        </b>
                        <small>{combos[i].effect}</small>
                      </span>
                      {g && linked(g.levels, i) ? <Check /> : <ChevronRight />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {tab === 1 && (
            <article className="sv-items">
              {passives.map(([name, tip], i) => (
                <div key={i} data-owned={!!g?.passive(i)}>
                  <WeaponIcon w={i} />
                  <span>
                    <b>
                      {name} {g && g.passive(i) + '/2'}
                    </b>
                    <small>{tip}</small>
                    <span className="sv-inline">
                      {pathsForPassive(i).map((id) => (
                        <button key={id} onClick={() => jump(id % COUNT)}>
                          {routeName(id)} <ChevronRight />
                        </button>
                      ))}
                    </span>
                  </span>
                </div>
              ))}
            </article>
          )}
          {tab === 2 && (
            <>
              <p>靠近地上发光的道具就能拾取，外圈是剩余时间。不占武器位。</p>
              <article className="sv-items">
                {supplies.map(([title, detail, color], i) => {
                  const Icon = supplyIcons[i];
                  return (
                    <div key={i}>
                      <i className="sv-glyph" style={accent(color)}>
                        <Icon />
                      </i>
                      <span>
                        <b>{title}</b>
                        <small>{detail}</small>
                      </span>
                    </div>
                  );
                })}
              </article>
            </>
          )}
          {tab === 3 && <RescueList g={g} />}
          {tab === 4 &&
            guide.survivor.rules.map((s) => (
              <p className="sv-instructions" key={s}>
                {s}
              </p>
            ))}
        </div>
        {!g && tab === 0 && (
          <footer>
            <button onClick={() => onStart(null)}>跟随队长</button>
            <button className="sv-accept" onClick={() => onStart(w)}>
              <Check /> 用{a.name}起手
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
