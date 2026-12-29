import { photographedBirds } from './photos';
import { useState } from 'react';
import {
  BadgeCheck,
  BookOpen,
  Camera,
  Feather,
  Sparkles,
  X,
  Orbit,
  Info,
  ArrowLeft,
  Leaf,
} from 'lucide-react';
import { soundEngine } from '../../platform/soundEngine';
import { BirdIcon } from './BirdIcon';
import { birds, collections, findHabitat, habitats, speciesNames } from './species';
import { sources, type Sighting } from './journal';
import { readBook } from '../ranger/trail';
import { cardInfo } from '../ranger/cards';
import { birdArts } from './skills';
import { useBirdVoice, VoiceButton, VoiceCredit } from './BirdVoice';
import { flightNote } from '../arcade/orbit';
import { NoteBook } from './Conservation';
import './guide.css';

export function FieldGuide({
  log,
  close,
  watch,
}: {
  log: (Sighting | null)[];
  close: () => void;
  watch?: (id: number) => void;
}) {
  const [stamps] = useState(readBook);
  const [notes, setNotes] = useState(false);
  const voice = useBirdVoice();
  const [source, showSource] = useState(false);
  const [selected, select] = useState(0);
  const [album,go]=useState(0);
  const [site,locate]=useState(-1);
  const [photo,shots]=useState(false);
  const [real,recording]=useState(false);
  const filtered=site>=0||photo||real;
  const photographed=photographedBirds();
  const visible=filtered?birdArts.filter(a=>(site<0||habitats[site].birds.includes(a.id))&&
    (!photo||photographed.has(a.id)) && (!real||voice.credits[a.id]?.kind==='recording')).map(a=>a.id):collections[album].ids;
  function reset(n=album){
    voice.stop();showSource(false);locate(-1);shots(false);recording(false);go(n);select(collections[n].ids[0]);
  }
  function filtering(){
    voice.stop();showSource(false);
  }
  const active=visible.includes(selected)?selected:(visible[0]??0);
  const collection = collections.findIndex((c) => c.ids.includes(active));
  const spot = findHabitat(active);
  const seen = log[active];
  const bird = birdArts[active];
  const plain = cardInfo({ bird: active, plus: false });
  const upgrade = cardInfo({ bird: active, plus: true });
  const total = log.filter(Boolean).length;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal aria-label="鸟友图鉴">
      <div className="field-guide">
        <header>
          <h2>
            <BookOpen />
            鸟友图鉴
          </h2>
          <b>
            <Feather /> {total} / {log.length}
          </b>
          <nav aria-label="图鉴分册">
            {collections.map(({ name, ids }, i) => (
              <button
                key={name}
                aria-pressed={!notes && !filtered && album===i}
                onClick={() => {
                  setNotes(false);
                  reset(i);
                  soundEngine.playSelectTick();
                }}
              >
                {name}
                <small>{ids.filter((id) => log[id]).length}/24</small>
              </button>
            ))}
            <button
              className="field-to-notes"
              aria-pressed={notes}
              onClick={() => {
                voice.stop();
                showSource(false);
                setNotes(!notes);
                soundEngine.playSelectTick();
              }}
            >
              <Leaf />
              护鸟指南
            </button>
          </nav>
          <button type="button" className="game-tool" aria-label="关闭图鉴" data-dismiss onClick={close}>
            <X />
          </button>
        </header>
        {notes ? (
          <NoteBook />
        ) : (
          <section className="field-main">
            <div className="guide-directory">
              <div className="guide-filters">
                <select aria-label="栖息地" value={site} onChange={e=>{filtering();locate(+e.target.value)}}>
                  <option value={-1}>{filtered?'全部栖息地':'栖息地'}</option>
                  {habitats.map((h,i)=><option key={h.name} value={i}>{h.name}</option>)}
                </select>
                <button aria-pressed={photo} onClick={()=>{filtering();shots(!photo)}}>已拍</button>
                <button aria-pressed={real} disabled={!voice.credits.length} onClick={()=>{filtering();recording(!real)}}>实录鸟鸣</button>
                <b>{visible.length} 种</b>
                <button disabled={!filtered} onClick={()=>reset()}>重置</button>
              </div>
              <div className="field-cells" data-filtered={filtered} key={'page-'+album+'-'+site+'-'+photo+'-'+real}>
              {visible.map((id) => {
                const name = speciesNames[id];
                return (
                  <button
                    key={id}
                    aria-pressed={id === active}
                    aria-label={name}
                    type="button"
                    data-seen={!!log[id]}
                    data-singing={voice.playing?.id === id && voice.playing.state === 'playing'}
                    onClick={() => {
                      select(id);
                      voice.play(id);
                    }}
                  >
                    <BirdIcon id={id} />
                    <span data-long={name.length >= 6 || undefined}>{name}</span>
                    {log[id] && <BadgeCheck />}
                  </button>
                );
              })}
            </div>
            </div>
            {!visible.length?<div className="guide-empty"><Camera/>没有符合条件的鸟<button onClick={()=>reset()}>查看全部</button></div>:<article key={active} className="field-detail">
              <div
                className="field-sketch"
                style={{
                  backgroundImage:
                    'linear-gradient(90deg,#ecd3981c,#052f32b9 58%,#092e37e0),url(./art/field-' +
                    ['shore', 'maple', 'camp'][collection] +
                    '.webp)',
                }}
              >
                <button
                  className="field-singer"
                  aria-label={'播放' + speciesNames[active] + '叫声'}
                  onClick={() => voice.play(active)}
                >
                  <BirdIcon id={active} />
                </button>
                <div>
                  <h3>{speciesNames[active]}</h3>
                  <small>{seen ? '初见于' + sources[seen] : '还没遇见'}{stamps.includes(100+active)&&' · ✦ 闪光印章'}</small>
                  <div className="field-controls">
                    <VoiceButton voice={voice} id={active} />
                    <button
                      className="field-credit-button"
                      aria-pressed={source}
                      aria-label={source ? '返回鸟技' : '查看录音来源'}
                      onClick={() => showSource(!source)}
                    >
                      {source ? <ArrowLeft /> : <Info />}
                    </button>
                  </div>
                </div>
              </div>
              {source ? (
                <VoiceCredit record={voice.credits[active]} />
              ) : (
                <>
                  <div className="field-skills">
                    <div>
                      <strong>
                        <Feather />
                        护羽行动 · {bird.skill}
                      </strong>
                      <p>{birds[active]?.tip ?? bird.tag}</p>
                    </div>
                    <div>
                      <strong>
                        <Orbit />
                        八哥突围
                      </strong>
                      <p>{flightNote(active)}</p>
                    </div>
                    <div>
                      <strong>
                        <Sparkles />
                        羽林远征 · {plain.cost} 点行动
                      </strong>
                      <p>{plain.desc}</p>
                      <p>
                        升级后{plain.cost !== upgrade.cost ? '只需 ' + upgrade.cost + ' 点行动，' : '，'}
                        {plain.desc === upgrade.desc ? '效果不变' : upgrade.desc}
                      </p>
                    </div>
                  </div>
                  {watch && (
                    <button className="field-find" onClick={() => watch(active)}>
                      <Camera />
                      {'去' + habitats[spot].name + '拍它'}
                    </button>
                  )}
                </>
              )}
            </article>}
          </section>
        )}
      </div>
    </div>
  );
}
