import { useState, useEffect } from 'react';
import { ArrowRight, Bird, Feather, RotateCcw, Sparkles } from 'lucide-react';
import { BirdIcon } from '../birds/BirdIcon';
import { leaders, speciesNames } from '../birds/species';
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
              <Bird /> 选择领队
            </b>
            <span>72 种鸟技可遇见</span>
          </header>
          <div className="sky-pilots">
            {leaders.map(({ name }, id) => (
              <button
                key={id}
                aria-label={name}
                aria-pressed={hud.leader === id}
                disabled={!ready}
                onClick={() => choose('bird-' + id)}
              >
                <BirdIcon id={id} />
                <b>{name}</b>
                <small>{flightNote(id)}</small>
              </button>
            ))}
          </div>
          <button
            className="sky-recruit"
            disabled={!ready}
            onClick={() => choose('wing')}
            aria-label="换一只僚鸟"
          >
            <BirdIcon id={hud.wing} />
            <div>
              <b>僚鸟 · {speciesNames[hud.wing]}</b>
              <small>
                {flightName(hud.wing)}　{flightNote(hud.wing)}
              </small>
            </div>
            <span>
              <RotateCcw />
              换一只
            </span>
          </button>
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
          <small>
            {(hud.grazes ?? 0) > 0 ? `擦羽 ${hud.grazes} · -1s` : 'Space 切换'}
          </small>
        </button>
      </div>
    );
  }
  if (hud.stage === 'choice')
    return (
      <section className="sky-choices" role="dialog" aria-label="选择强化" inert={!active}>
        <h2>
          <Sparkles /> 下一波，谁来护航？
        </h2>
        <p>更换僚鸟或强化领队，附带一项战机改造</p>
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
