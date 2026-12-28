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
  const collection = collections.findIndex((c) => c.ids.includes(selected));
  const spot = findHabitat(selected);
  const seen = log[selected];
  const bird = birdArts[selected];
  const plain = cardInfo({ bird: selected, plus: false });
  const upgrade = cardInfo({ bird: selected, plus: true });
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
                aria-pressed={!notes && collection === i}
                onClick={() => {
                  setNotes(false);
                  if (i !== collection) {
                    voice.stop();
                    showSource(false);
                    select(ids[0]);
                    soundEngine.playSelectTick();
                  }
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
            <div className="field-cells" key={'page-' + collection}>
              {collections[collection].ids.map((id) => {
                const name = speciesNames[id];
                return (
                  <button
                    key={id}
                    aria-pressed={id === selected}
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
            <article key={selected} className="field-detail">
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
                  aria-label={'播放' + speciesNames[selected] + '叫声'}
                  onClick={() => voice.play(selected)}
                >
                  <BirdIcon id={selected} />
                </button>
                <div>
                  <h3>{speciesNames[selected]}</h3>
                  <small>{seen ? '初见于' + sources[seen] : '还没遇见'}{stamps.includes(100+selected)&&' · ✦ 闪光印章'}</small>
                  <div className="field-controls">
                    <VoiceButton voice={voice} id={selected} />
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
                <VoiceCredit record={voice.credits[selected]} />
              ) : (
                <>
                  <div className="field-skills">
                    <div>
                      <strong>
                        <Feather />
                        护羽行动 · {bird.skill}
                      </strong>
                      <p>{birds[selected]?.tip ?? bird.tag}</p>
                    </div>
                    <div>
                      <strong>
                        <Orbit />
                        八哥突围
                      </strong>
                      <p>{flightNote(selected)}</p>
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
                    <button className="field-find" onClick={() => watch(selected)}>
                      <Camera />
                      {'去' + habitats[spot].name + '拍它'}
                    </button>
                  )}
                </>
              )}
            </article>
          </section>
        )}
      </div>
    </div>
  );
}
