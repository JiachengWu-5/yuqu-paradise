import { useState, useEffect } from 'react';
import { ArrowRight, Bird, Feather, ArrowLeftRight, ChevronRight, Sparkles } from 'lucide-react';
import { BirdIcon } from '../birds/BirdIcon';
import { Roster } from '../birds/Roster';
import { rememberLineup, selectPilot } from '../birds/lineup';
import { speciesNames } from '../birds/species';
import { flightName, flightNote, type AirHud } from './orbit';
import './orbit.css';

export function FlightConsole({
  hud,
  choose,
  start,
  ready,
}: {
  hud: AirHud;
  choose: (s: string) => void;
  start: () => void;
  ready: boolean;
}) {
  const [picking, setPicking] = useState<'leader' | 'wing' | null>(null);
  function confirmPilot(slot: 0 | 1, id: number) {
    choose((slot ? 'wing-' : 'bird-') + id);
    rememberLineup('blaster', selectPilot([hud.leader, hud.wing], slot, id));
  }
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (hud.stage !== 'choice') {
      setActive(false);
      return;
    }
    const handle = window.setTimeout(() => setActive(true), 365);
    return () => clearTimeout(handle);
  }, [hud.stage]);
  if (hud.stage === 'ready')
    return (
      <section className="sky-bay" aria-label="八哥号停机坪">
        <div className="sky-cover">
          <div>
            <small>星港救援　/　九波突围</small>
            <h2>八哥突围</h2>
            <p>左右拖动自动开火，打破鸟笼招募伙伴。</p>
          </div>
        </div>
        <article>
          <header>
            <b>
              <Bird /> 自选编队 · 72 种
            </b>
            <button className="sky-swap" disabled={!ready} onClick={() => confirmPilot(0, hud.wing)}>
              <ArrowLeftRight /> 互换位置
            </button>
          </header>
          {picking && (
            <Roster
              title={picking === 'wing' ? '选择僚鸟' : '选择领队'}
              value={picking === 'wing' ? hud.wing : hud.leader}
              onClose={() => setPicking(null)}
              onPick={(id) => confirmPilot(picking === 'wing' ? 1 : 0, id)}
              detail={(id) =>
                flightNote(id) + (id === (picking === 'wing' ? hud.leader : hud.wing) ? ' · 将互换位置' : '')
              }
            />
          )}
          <div className="sky-pilots">
            {[hud.leader, hud.wing].map((id, i) => (
              <button
                key={i}
                disabled={!ready}
                aria-label={i ? '选择僚鸟' : '选择领队'}
                onClick={() => setPicking(i ? 'wing' : 'leader')}
              >
                <div className="sky-role">
                  <span>{i ? '僚鸟' : '领队'}</span>
                  <span>
                    自选 <ChevronRight />
                  </span>
                </div>
                <div className="sky-hangar">
                  <BirdIcon id={id} />
                </div>
                <b>{speciesNames[id]}</b>
                <strong>{flightName(id)}</strong>
                <small>{flightNote(id)}</small>
              </button>
            ))}
          </div>
          <button className="sky-start" aria-label="开始八哥突围" disabled={!ready} onClick={start}>
            {ready ? '起飞' : '准备中…'}
            <ArrowRight />
          </button>
        </article>
      </section>
    );
  if (hud.stage === 'playing') {
    const info = hud.casting;
    return (
      <div className="sky-hud">
        <div className="sky-wings">
          {[hud.leader, hud.wing, hud.guest].map((id, k) =>
            id >= 0 ? (
              <div key={id} data-cast={info?.id === id}>
                <BirdIcon id={id} />
                <span>{info?.id === id ? '出招' : Math.max(0, Math.ceil(hud.timers[k])) + 's'}</span>
              </div>
            ) : null,
          )}
          <b>
            <Feather />
            {hud.rescued}
          </b>
        </div>
        {hud.pulseLevel + hud.ionLevel > 0 && (
          <div className="sky-spec">
            {[hud.pulseLevel ? '脉冲 ' + hud.pulseLevel : '', hud.ionLevel ? '离子 ' + hud.ionLevel : '']
              .filter(Boolean)
              .join(' · ')}
          </div>
        )}
        {info && (
          <div className="sky-note" key={info.name}>
            <BirdIcon id={info.id} />
            <div>
              <b>{info.name}</b>
              <span>{info.tip}</span>
            </div>
          </div>
        )}
        <button
          type="button"
          className="sky-stance"
          aria-pressed={Boolean(hud.focused)}
          onClick={() => choose('stance')}
          title="切换阵型（Space / Shift）"
        >
          <b>{hud.focused ? '集中 · 1.22×' : '散射 · 广域'}</b>
          <small>{(hud.grazes ?? 0) > 0 ? `擦羽 ${hud.grazes} · -1s` : '点此切换'}</small>
        </button>
      </div>
    );
  }
  if (hud.stage === 'choice')
    return (
      <section className="sky-choices" role="dialog" aria-label="选择强化" inert={!active}>
        <h2>
          <Sparkles /> {hud.evolution ? '首领击破 · 武器进化' : '下一波，谁来护航？'}
        </h2>
        <p>
          {hud.evolution ? '选择武器和新僚鸟，或保留编队强化领队' : '更换僚鸟或强化领队，附带一项战机改造'}
        </p>
        <div>
          {hud.options.map((item) => {
            const id = item.bird!;
            return (
              <button type="button" data-upgrade={item.id} key={item.id} onClick={() => choose(item.id)}>
                <small>
                  {item.promote ? '领队升至 ' + (hud.level + 1) + ' 级' : '接替 ' + speciesNames[hud.wing]}
                </small>
                <BirdIcon id={id} />
                <strong>
                  {speciesNames[id]} · {flightName(id)}
                </strong>
                <span>{item.promote ? '更快出招，持续或威力提升' : flightNote(id)}</span>
                <b>
                  {item.title}　{item.text}
                </b>
              </button>
            );
          })}
        </div>
      </section>
    );
  return null;
}
