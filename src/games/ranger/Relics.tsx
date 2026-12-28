import { Explain } from './EffectHelp';
import { chantNames, chantText } from './chorus';
import {
  Backpack,
  BookOpen,
  Compass,
  Droplet,
  Feather,
  Hand,
  HeartPulse,
  Music2,
  Shield,
  Sparkles,
  Telescope,
  Trees,
  Wind,
} from 'lucide-react';
import { BirdIcon } from '../birds/BirdIcon';
import { allNames as cardNames, empowered, plain } from './cards';
import { speciesNames } from '../birds/species';
import { bondedBird, keepsakes, relicEffect, type Keepsake } from './cards';
import type { Run } from './engine';

const icons = {
  lens: Telescope,
  glove: Hand,
  compass: Compass,
  satchel: HeartPulse,
  pin: Feather,
  note: BookOpen,
  whistle: Wind,
  vest: Shield,
  chorus: Music2,
  thorn: Trees,
  plume: Sparkles,
  seed: Droplet,
};
export function RelicIcon({ id }: { id: Keepsake }) {
  const bird = bondedBird(id);
  const Icon = icons[id as keyof typeof icons] ?? Backpack;
  return (
    <i className={'rg-gem' + (bird !== null ? ' bird' : '')} aria-hidden="true">
      {bird !== null ? <BirdIcon id={bird} /> : <Icon />}
    </i>
  );
}
export function relicCardPreview(run: Run, id: Keepsake) {
  const bird = bondedBird(id);
  if (bird === null) return null;
  const owned = run.pack.filter((c) => c.bird === bird);
  const ownedCount = owned.length;
  const recruits = ownedCount === 0;
  const nextGear = run.gear.includes(id) ? run.gear : [...run.gear, id];
  const meta = empowered(owned[0] ?? plain(bird), nextGear);
  const other = owned.find((c) => c.plus !== owned[0].plus);
  const variant = other && empowered(other, nextGear);
  const kindLabel = { attack: '攻击', block: '护盾', tactic: '战术' }[meta.kind];
  return {
    bird,
    recruits,
    ownedCount,
    name: meta.name,
    cost: meta.cost,
    kind: meta.kind,
    kindLabel,
    desc: variant ? `${meta.desc} · ${variant.name} ${variant.cost}费 ${variant.desc}` : meta.desc,
  };
}
export function companionsFor(run: Run, id: Keepsake) {
  return [...new Set(run.pack.filter((c) => relicEffect(id, c)).map((c) => cardNames[c.bird]))];
}
export function linkText(run: Run, id: Keepsake) {
  const friends = companionsFor(run, id);
  const bird = bondedBird(id);
  if (bird !== null) {
    if (friends.length)
      return '牌组中有 ' + run.pack.filter((c) => c.bird === bird).length + ' 张' + speciesNames[bird];
    return run.gear.includes(id)
      ? '待招募 · ' + speciesNames[bird]
      : '同行 · 额外获得一张' + speciesNames[bird];
  }
  if (!friends.length) return 'gain' in keepsakes[id] ? '暂无匹配的鸟牌' : '全队生效';
  return friends.slice(0, 2).join('、') + (friends.length > 2 ? '等 ' + friends.length + ' 种鸟' : '');
}

export function RelicBar({ run, open }: { run: Run; open: () => void }) {
  return (
    <button className="rg-gearbar" onClick={open} aria-label={'查看遗物，共 ' + run.gear.length + ' 件'}>
      <span>遗物 {run.gear.length}</span>
      <span className="rg-stones">
        {[...run.gear]
          .sort(
            (a, b) =>
              Number(run.signals.some((s) => s.id === a)) - Number(run.signals.some((s) => s.id === b)),
          )
          .slice(-Math.max(4, run.signals.length))
          .map((id) => (
            <span
              key={id + '-' + (run.battle?.round ?? 0) + '-' + run.score + '-' + (run.battle?.played ?? 0)}
              className={run.signals.some((s) => s.id === id) ? 'lit' : ''}
              title={keepsakes[id].name}
            >
              <RelicIcon id={id} />
            </span>
          ))}
      </span>
    </button>
  );
}
export function RelicBag({ run }: { run: Run }) {
  return (
    <>
      <p className="rg-sources">
        精英战可选一件伙伴遗物。击败前两名头目，再选一件全队遗物。遗物保留到本次远征结束。
      </p>
      <div className="rg-bag">
        {run.chorus.map(
          (lv, id) =>
            lv > 0 && (
              <section className="rg-song-item" key={id}>
                <BirdIcon id={id} />
                <div>
                  <b>
                    {speciesNames[id]} · {chantNames[id]}
                  </b>{' '}
                  <em>{lv} 级</em>
                  <p>
                    <Explain text={chantText(id, lv)} />
                  </p>
                </div>
              </section>
            ),
        )}
        {run.gear.map((id, i) => (
          <section key={id} className={run.signals.some((s) => s.id === id) ? 'lit' : ''}>
            <RelicIcon id={id} />
            <div>
              <b>{keepsakes[id].name}</b>{' '}
              <em>{i === 0 ? '初始' : bondedBird(id) !== null ? '伙伴' : '全队'}</em>
              <p>
                <Explain text={keepsakes[id].text} />
              </p>
              <small>{linkText(run, id)}</small>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
export function RelicSignal({ run }: { run: Run }) {
  if (!run.signals.length) return null;
  const first = run.signals[0];
  return (
    <span
      className="rg-signal"
      role="status"
      key={first.id + '-' + run.score + '-' + run.battle?.played + '-' + run.battle?.round}
    >
      {run.signals.map((s) => (
        <span key={s.id}>
          <RelicIcon id={s.id} />
          {keepsakes[s.id].name} · {s.text}
        </span>
      ))}
    </span>
  );
}
