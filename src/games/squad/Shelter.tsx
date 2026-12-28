import { useState } from 'react';
import {
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Feather,
  House,
  LockKeyhole,
  PackageOpen,
  Shield,
  Trophy,
  X,
} from 'lucide-react';
import { speciesNames, collections } from '../birds/species';
import { birdArts } from '../birds/skills';
import { BirdIcon } from '../birds/BirdIcon';
import { soundEngine } from '../../platform/soundEngine';
import {
  badges,
  baseArmor,
  baseAttack,
  bookIndex,
  carry,
  challenges,
  costs,
  pinCosts,
  pinNames,
  pinText,
  renovate,
  shelterImage,
  shelterNames,
  slots,
  stationPort,
  train,
  type Station,
} from './station';
import './shelter.css';

type Props = { camp: Station; close: () => void };
export function Difficulty({
  camp,
  level,
  choose,
  campaign,
  close,
}: Props & { level: number; choose: (id: string) => void; campaign: boolean }) {
  const [index, set] = useState(level);
  const selected = challenges[index];
  const best = camp.records[bookIndex(campaign, index)];
  return (
    <div className="sq-overlay" role="dialog" aria-modal aria-label="调整难度">
      <article className="roost roost-difficulty">
        <header>
          <h2>选择难度</h2>
          <button aria-label="关闭" data-dismiss onClick={close}>
            <X />
          </button>
        </header>
        <div className="roost-choices">
          {challenges.map((ch, i) => (
            <button aria-label={ch.name} aria-pressed={i === index} key={i} onClick={() => set(i)}>
              <span>
                {Array.from({ length: 5 }, (_, n) => (
                  <i key={n} data-on={i >= n} />
                ))}
              </span>
              <b>{ch.name}</b>
              <small>物资×{ch.reward}</small>
            </button>
          ))}
        </div>
        <div className="roost-brief">
          <strong>
            {selected.tag}　·　{campaign ? '迁徙长线' : '快速救援'}
          </strong>
          <p>{selected.note}</p>
          <p>
            最佳 {best.score.toLocaleString()} 分　过门 {best.gates}/{campaign ? 48 : 12}　通关 {best.wins} 次
          </p>
        </div>
        <footer>
          <span>只影响新开局，续局沿用原难度</span>
          <button
            onClick={() => {
              choose('level-' + index);
              close();
            }}
          >
            <Check />
            选定{selected.name}
          </button>
        </footer>
      </article>
    </div>
  );
}
export function Shelter({ camp, close, sync }: Props & { sync: (s: Station) => void }) {
  const [tab, turn] = useState(0);
  const [id, focus] = useState(camp.active[0] ?? 0);
  const [owned, filter] = useState(false);
  const [page, paginate] = useState(Math.floor(id / 12));
  const ids = camp.pins.flatMap((rank, i) => (!owned || rank ? [i] : []));
  const pages = Math.ceil(ids.length / 12);
  const turnPage = (page: number, only = owned) => {
    const list = camp.pins.flatMap((rank, i) => (!only || rank ? [i] : []));
    const index = (page + Math.ceil(list.length / 12)) % Math.ceil(list.length / 12);
    change(false);
    say('');
    filter(only);
    paginate(index);
    focus(list[index * 12] ?? 0);
  };
  const [swap, change] = useState(false);
  const [notice, say] = useState('');
  const level = camp.level;
  const rank = camp.pins[id],
    worn = camp.active.includes(id);
  const cost = costs[level - 1];
  const saves = badges(camp);
  const blocked = (cost: number) => !cost || camp.supplies < cost;
  const apply = (next: Station, message: string) => {
    if (camp === next) return;
    if (!stationPort.write(next)) {
      say('保存失败，请检查本机存储空间');
      return;
    }
    soundEngine.playSelectTick();
    sync(next);
    say(message);
    change(false);
  };
  const check = () => {
    if (!worn && camp.active.length >= slots(level)) change(!swap);
    else apply(carry(camp, id), speciesNames[id] + (worn ? '信物已取下' : '信物已佩戴'));
  };
  return (
    <div className="sq-overlay" role="dialog" aria-modal aria-label="护鸟站">
      <article className="roost">
        <header>
          <h2>
            <House />
            护鸟站 <small>{level} 级</small>
          </h2>
          <b>
            <PackageOpen />
            物资 {camp.supplies.toLocaleString()}
          </b>
          <button aria-label="关闭" data-dismiss onClick={close}>
            <X />
          </button>
        </header>
        <nav>
          {[
            '修缮',
            '信物 ' + camp.active.length + '/' + slots(level),
            '勋章 ' + saves.filter((x) => x.done).length + '/' + saves.length,
          ].map((name, i) => (
            <button
              key={i}
              aria-pressed={tab === i}
              onClick={() => {
                turn(i);
                say('');
                change(false);
              }}
            >
              {name}
            </button>
          ))}
        </nav>
        <section className="roost-body" key={tab}>
          {tab === 0 ? (
            <div className="roost-build">
              <div
                className="roost-view"
                style={{ backgroundPosition: '65% ' + 50 * shelterImage(level) + '%' }}
              >
                <div>
                  <strong>{shelterNames[shelterImage(level)]}</strong>
                  <p>累计放飞 {camp.totals.birds} 只</p>
                </div>
              </div>
              <div className="roost-stats">
                <p>
                  <Crosshair />
                  初始攻击<b>+{baseAttack(level)}%</b>
                  {cost && <em>→ +{baseAttack(level + 1)}%</em>}
                </p>
                <p>
                  <Shield />
                  开场护盾<b>+{baseArmor(level)}</b>
                  {cost && <em>→ +{baseArmor(level + 1)}</em>}
                </p>
                <p>
                  <Feather />
                  信物栏<b>{slots(level)} 枚</b>
                  {cost && <em>→ {slots(level + 1)} 枚</em>}
                </p>
              </div>
              <div className="roost-next">
                <h3>{cost ? '修缮至 ' + (level + 1) + ' 级' : '保护站已建成'}</h3>
                <p>
                  {cost
                    ? shelterImage(level) === shelterImage(level + 1)
                      ? '加固栈道，迎接更多同伴'
                      : '外观升级为' + shelterNames[shelterImage(level + 1)]
                    : '去培养伙伴，搭配适合下一次救援的信物。'}
                </p>
                {cost ? (
                  <button
                    disabled={blocked(cost)}
                    onClick={() => apply(renovate(camp), '修缮完成 · 新能力将在下次出发生效')}
                  >
                    <House />
                    {blocked(cost) ? '还差 ' + (cost - camp.supplies) + ' 物资' : '修缮 · ' + cost + ' 物资'}
                  </button>
                ) : (
                  <button onClick={() => turn(1)}>
                    搭配信物 <ChevronRight />
                  </button>
                )}
              </div>
              <p className="roost-income">
                过门 +1　放飞每种鸟 +2　拦车 +6
                <br />
                高难度和通关有额外奖励。撤退保留物资。
              </p>
            </div>
          ) : tab === 1 ? (
            <div className="roost-carry">
              <div className="roost-book">
                <div className="roost-pages">
                  <button aria-label="已获得" aria-pressed={owned} onClick={() => turnPage(0, !owned)}>
                    {owned && <Check />}已获得 {camp.pins.filter(Boolean).length}/72
                  </button>
                  <button aria-label="上一页" disabled={pages <= 1} onClick={() => turnPage(page - 1)}>
                    <ChevronLeft />
                  </button>
                  <strong>
                    {page + 1} / {pages}
                  </strong>
                  <button aria-label="下一页" disabled={pages <= 1} onClick={() => turnPage(page + 1)}>
                    <ChevronRight />
                  </button>
                </div>
                <div className="roost-catalog">
                  {ids.slice(page * 12, (page + 1) * 12).map((i) => (
                    <button
                      aria-label={speciesNames[i] + '信物'}
                      aria-pressed={id === i}
                      key={i}
                      onClick={() => {
                        focus(i);
                        change(false);
                        say('');
                      }}
                    >
                      {camp.active.includes(i) ? <Check /> : !camp.pins[i] ? <LockKeyhole /> : null}
                      <BirdIcon id={i} />
                      <b data-long={speciesNames[i].length >= 5}>
                        {speciesNames[i].replace('普通', '').replace('大斑', '')}
                      </b>
                      <small>{camp.pins[i] ? '★'.repeat(camp.pins[i]) : '待救援'}</small>
                    </button>
                  ))}
                </div>
              </div>
              <div className="roost-detail">
                <h3>
                  {speciesNames[id]} · {pinNames[id] ?? birdArts[id].skill}
                  {rank > 0 && <small>{rank} 级</small>}
                </h3>
                <p>
                  {pinText(id, rank || 1)}
                  {id >= 12 && <small>　冷却 6 秒</small>}
                  {rank > 0 && rank < 3 && <span>升级后　{pinText(id, rank + 1)}</span>}
                </p>
                {rank > 0 ? (
                  <>
                    <div className="roost-actions">
                      <button className="roost-soft" onClick={check}>
                        {swap
                          ? '取消替换'
                          : worn
                            ? '取下信物'
                            : camp.active.length === slots(level)
                              ? '替换信物'
                              : '佩戴信物'}
                      </button>
                      {rank < 3 ? (
                        <button
                          disabled={blocked(pinCosts[rank - 1])}
                          onClick={() =>
                            apply(train(camp, id), speciesNames[id] + '信物已升至 ' + (rank + 1) + ' 级')
                          }
                        >
                          升级 · {pinCosts[rank - 1]} 物资
                        </button>
                      ) : (
                        <button disabled>已满级</button>
                      )}
                    </div>
                    {swap && (
                      <div className="roost-swap">
                        <span>替换哪一枚？</span>
                        {camp.active.map((m) => (
                          <button
                            key={m}
                            onClick={() => apply(carry(camp, id, m), '已换上' + speciesNames[id] + '信物')}
                          >
                            {speciesNames[m]}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p>
                    {id < 12
                      ? '在栈道上开笼'
                      : '在每章第' + (collections.findIndex((c) => c.ids.includes(id)) + 1) + '站拦车'}
                    救出{speciesNames[id]}，即可获得这枚信物。
                  </p>
                )}
                {!swap && (
                  <div className="roost-pins">
                    {camp.active.length ? '佩戴中' : '尚未佩戴信物'}
                    {camp.active.map((i) => (
                      <button
                        key={i}
                        onClick={() => {
                          paginate(Math.floor(ids.indexOf(i) / 12));
                          focus(i);
                          say('');
                        }}
                      >
                        {speciesNames[i]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="roost-list">
              <div className="roost-medals">
                {saves.map((badge, i) => (
                  <div key={i} data-done={badge.done}>
                    <BadgeCheck />
                    <span>
                      <b>{badge.name}</b>
                      <p>{badge.desc}</p>
                      <small>{badge.done ? '已达成' : badge.count + ' / ' + badge.need}</small>
                    </span>
                  </div>
                ))}
              </div>
              <div className="roost-records">
                <h3>
                  <Trophy /> 巡护记录
                </h3>
                <table>
                  <thead>
                    <tr>
                      <th>最高分</th>
                      <th>快速救援</th>
                      <th>迁徙长线</th>
                    </tr>
                  </thead>
                  <tbody>
                    {challenges.map((ch, i) => (
                      <tr key={i}>
                        <td>{ch.name}</td>
                        {[false, true].map((long, j) => (
                          <td key={j}>{camp.records[bookIndex(long, i)].score.toLocaleString()}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
        <footer>
          <span role="status">{notice || '下次出发生效，续局不变'}</span>
          <button onClick={close}>
            返回整备 <ChevronRight />
          </button>
        </footer>
      </article>
    </div>
  );
}
