import { useState } from 'react';
import { ArrowLeftRight, Check, Route, X, Bird, Feather, ChevronRight } from 'lucide-react';
import { BirdIcon } from '../birds/BirdIcon';
import { birdArts } from '../birds/skills';
import { Roster } from '../birds/Roster';
import { nextGuide } from './tactics';
import { signature } from './signals';
import { speciesNames, habitats, findHabitat } from '../birds/species';
import type { SquadHud } from './Squad';
import { weapons } from './gear';
import { tracks, teamLinks, rankText } from './migration';

type Interaction = { hud: SquadHud; choose: (id: string) => void };
export function WingPanel({ hud, choose, close }: Interaction & { close: () => void }) {
  const [slot, swap] = useState(hud.team.length === 2 ? 1 : 0);
  const id = hud.team[slot + 1];
  const [selected, set] = useState(-1);
  const unlocked = [...new Set([...hud.allies,...hud.freed,...hud.released])].filter((b) => !hud.team.includes(b) && b!==hud.guide);
  const change = slot+1 <= hud.team.length && unlocked.includes(selected);
  const next = hud.team.map((bird, i) => (i - 1 === slot && change ? selected : bird));
  if(change && id==null) next.push(selected);
  const links = teamLinks(next,hud.guide);
  return (
    <article className="sq-info sq-wings">
      <header>
        <h2>
          <Feather /> 调整编队
        </h2>
        <button data-dismiss aria-label="关闭" onClick={close}>
          <X />
        </button>
      </header>
      <div className="sq-scroll">
        <div className="sq-slots">
          {[hud.team[0], hud.team[1], hud.team[2], hud.guide].map((bird, i) => (
            <button
              key={i}
              aria-label={['领队', '左翼', '右翼', '领航'][i]}
              aria-pressed={slot + 1 === i}
              disabled={i > hud.team.length || i === 0 || i === 3}
              onClick={() => {
                swap(i - 1);
                set(-1);
              }}
            >
              <small>{['领队', '左翼', '右翼', '领航'][i]}</small>
              {bird != null ? (
                <>
                  <BirdIcon id={bird} />
                  <b>{speciesNames[bird]}</b>
                  <small>{habitats[findHabitat(bird)].tag} · {birdArts[bird].skill}</small>
                </>
              ) : (
                <>
                  <Bird />
                  <span>待救援</span>
                </>
              )}
            </button>
          ))}
        </div>
        {hud.tools.length > 0 && (
          <p>
            主手 · {weapons[hud.gun].name}　
            {hud.tools
              .map((t, i) => (i ? '右' : '左') + '翼 · ' + weapons[t.gun].name + ' ' + t.rank + '级')
              .join('　')}
          </p>
        )}
        <h3>
          {change ? '换鸟后合鸣' : '当前合鸣'} · {links.length}
        </h3>
        <div className="sq-chords">
          {links.length ? (
            links.map((link) => (
              <p key={link.name}>
                <strong>{link.name}</strong> {link.effect}
              </p>
            ))
          ) : (
            <p>领队、两翼和领航中凑齐三种同栖鸟，每 8 秒获得支援。</p>
          )}
        </div>
        {hud.fieldPins.map(n=>{const p=signature(n,3);return <p key={n}>三星信物 · {speciesNames[n]}　{p.when}{p.label}</p>})}
        <h3>候补伙伴 · {unlocked.length}</h3>
        {unlocked.length === 0 ? (
          <p>救出的前两只新伙伴会飞到左右两翼。再救一只，就能在这里替换。</p>
        ) : (
          <div className="sq-bench">
            {unlocked.map((b) => (
              <button key={b} aria-pressed={b === selected} onClick={() => set(b)}>
                <BirdIcon id={b} />
                <span>
                  <b>
                    {speciesNames[b]} · {hud.ranks[b]} 级
                  </b>
                  <small>{habitats[findHabitat(b)].tag} · {rankText(b, hud.ranks[b])}</small>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <footer>
        <span>
          {change
            ? birdArts[selected].tag
            : id != null
              ? speciesNames[id] + ' · ' + rankText(id, hud.ranks[id])
              : '开笼救鸟，补齐两翼'}
        </span>
        <button
          disabled={!change}
          onClick={() => {
            choose('wing-' + slot + '-' + selected);
            set(-1);
          }}
        >
          {change ? <Check /> : <ArrowLeftRight />}
          {change ? (id == null ? '加入'+(slot?'右翼':'左翼') : '替换' + speciesNames[id]) : '选择候补'}
        </button>
      </footer>
    </article>
  );
}

export function FlightPlan({ hud, choose }: Interaction) {
  const guide = birdArts[hud.guide];
  const [picking,setPicking]=useState(false);
  return (
    <>
      <nav className="sq-mode" aria-label="救援路线">
        <button aria-pressed={hud.campaign} onClick={() => choose('migration')}>
          迁徙长线 <small>48 道门</small>
        </button>
        <button aria-pressed={!hud.campaign} onClick={() => choose('quick')}>
          快速救援 <small>12 道门</small>
        </button>
      </nav>
      {picking && <Roster title="领航鸟" value={hud.guide} allowed={n=>n!==hud.leader} onPick={id=>choose('guide-'+id)} onClose={()=>setPicking(false)} />}
      <button className="sq-escort" aria-label="换一只领航鸟" onClick={() => setPicking(true)}>
        <BirdIcon id={guide.id} />
        <span>
          <strong>领航 · {guide.name} · {habitats[findHabitat(hud.guide)].tag}</strong>
          <small>
            {guide.skill}　{guide.tag}
          </small>
        </span>
        <em>
          <ChevronRight />
          挑选
        </em>
      </button>
    </>
  );
}

export function Trails({ hud, choose, open }: Interaction & { open: () => void }) {
  return (
    <div className="sq-trails">
      <h2>
        <Route /> 选择下一站的领航鸟
      </h2>
      <p>本次放飞 {hud.lastFlock.length} 种 · 选中的鸟会在出发时施展鸟技</p>
      <div className="sq-trail-options">
        {hud.lastFlock.map((id, i) => {
          const path = tracks[i % 3],
            guideId = nextGuide(id,hud.team,hud.lastFlock,hud.guide),
            art = birdArts[guideId];
          return (
            <button key={id} onClick={() => choose('route-' + i)} aria-label={art.name + '领航 · '+path.name}>
              <span>
                <BirdIcon id={guideId} />
                <span>
                  <strong>{art.name}</strong>
                  <b>{guideId!==id?'接替领航 · ':''}{art.skill}</b>
                </span>
              </span>
              <p>{art.tag}</p>
              <div>
                <span>
                  {path.name} · {path.risk}
                </span>
                <b>{i % 3 === 0 && hud.baseReach >= 37 ? '护盾 +3' : path.bonus}</b>
              </div>
            </button>
          );
        })}
      </div>
      <button className="sq-reroll" onClick={open}>
        <ArrowLeftRight />
        调整编队
      </button>
    </div>
  );
}
