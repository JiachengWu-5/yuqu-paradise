import { deployedIds, locationOf } from './board';
import { useState } from 'react';
import { Crown, Coins, Check, X } from 'lucide-react';
import { BirdIcon } from '../birds/BirdIcon';
import {
  banners,
  links,
  commands,
  coreIndex,
  commandBonus,
  flock,
  jobs,
  synergy,
  type Rookery,
} from './game';

export function CoreMenu({
  s,
  close,
  confirm,
}: {
  s: Rookery;
  close: () => void;
  confirm: (index: number, starter: boolean) => void;
}) {
  const first = !s.slots.some(Boolean);
  const candidates = first
    ? commands.map((spec, index) => ({ bird: spec.starter, index, rank: 1 }))
    : deployedIds(s).map((index) => ({ ...s.slots[index]!, index }));
  const [index, choose] = useState(first ? 0 : coreIndex(s));
  const entry = candidates.find((t) => t.index === index);
  if (!entry) return null;
  const art = flock[entry.bird],
    camp = art.habitat,
    count = first ? 1 : synergy(s)[camp];
  const ability = commands[camp];
  const current = !first && index === coreIndex(s);
  return (
    <div className="modal-backdrop" role="dialog" aria-label="盟约核心" aria-modal>
      <section className="rk-core-sheet">
        <header>
          <Crown />
          <h2>盟约核心</h2>
          <span>{first ? '选一只领队，商店随阵营补牌' : '开战前免费更换 · 每队一只'}</span>
          <button type="button" data-dismiss aria-label="取消选择核心" onClick={close}>
            <X />
          </button>
        </header>
        <div className="rk-core-grid" data-many={candidates.length > 6}>
          {candidates.map((t) => {
            const b = flock[t.bird];
            return (
              <button
                type="button"
                key={t.index}
                aria-pressed={index === t.index}
                onClick={() => choose(t.index)}
              >
                <BirdIcon id={b.id} photoBadge={false} />
                <span>
                  <b>{b.name}</b>
                  <small>
                    {banners[b.habitat][0]} · {first ? jobs[b.job].name : locationOf(t.index)}
                  </small>
                  <em>{commands[b.habitat].name}</em>
                </span>
                {!first && coreIndex(s) === t.index && <Crown />}
              </button>
            );
          })}
        </div>
        <div className="rk-core-desc" style={{ borderColor: links[camp][2] }}>
          <b>
            {ability.name}　{art.name} · {entry.rank} 星
          </b>
          <span>
            {ability.effect}。
            {count >= 2
              ? '当前盟约威力 +' + commandBonus(count) + '%'
              : '同盟 2 / 4 / 6 种，核心威力 +15 / 35 / 55%'}
          </span>
        </div>
        <footer>
          <span>
            {first
              ? '起手 ' + s.gold + ' 羽币，首店保底一名不同种的同盟伙伴'
              : '核心攻击时蓄能，可切换自动或手动释放。'}
          </span>
          <button
            type="button"
            onClick={() => (current ? close() : confirm(index, first))}
            disabled={first && s.gold < 1}
          >
            {first ? (
              <>
                <Coins />
                招募为核心 · 1 羽币
              </>
            ) : (
              <>
                <Check />
                {current ? '已是核心' : '设为核心'}
              </>
            )}
          </button>
        </footer>
      </section>
    </div>
  );
}
