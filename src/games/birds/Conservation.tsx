import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Feather, Leaf } from 'lucide-react';
import { BirdIcon } from './BirdIcon';
import { speciesNames } from './species';
import { fieldNotes, lastNote, rememberNote, references } from './fieldNotes';
import './notes.css';

const count = fieldNotes.length;
const format = (n: number) => String(n + 1).padStart(2, '0');
const backdrop = (i: number) => 'url("./art/field-' + ['shore', 'maple', 'camp'][i % 3] + '.webp")';
export function primeNote() {
  const i = (lastNote() + 1) % count;
  const portrait = Math.floor(fieldNotes[i][0] / 6);
  for (const file of ['field-' + ['shore', 'maple', 'camp'][i % 3], 'birds-' + portrait]) {
    const img = new Image();
    img.src = './art/' + file + '.webp';
  }
}
function useNote(fresh: boolean) {
  const [index, select] = useState(() => (lastNote() + (fresh ? 1 : 0)) % count);
  useEffect(() => {
    rememberNote(index);
  }, [index]);
  return { index, note: fieldNotes[index], step: (n: number) => select((i) => (i + count + n) % count) };
}
export function Opening() {
  const {
    index,
    note: [bird, , message],
  } = useNote(true);
  return (
    <div className="bird-opening" role="status" style={{ backgroundImage: backdrop(index) }}>
      <div>
        <BirdIcon id={bird} />
        <section>
          <small>
            <Feather /> 护鸟小贴士　{format(index)} / {count}
          </small>
          <h2>{message}</h2>
          <span>羽趣乐园 · 正在开局…</span>
        </section>
      </div>
    </div>
  );
}
export function SmallNote() {
  const {
    note: [, , message],
    step,
  } = useNote(true);
  return (
    <button className="field-note-mini" onClick={() => step(1)} title="下一条护鸟提示">
      <Leaf />
      <span>{message}</span>
      <ChevronRight />
    </button>
  );
}
export function NoteBook() {
  const {
    index,
    note: [bird, title, message, body, source],
    step,
  } = useNote(false);
  const [ref, link] = references[source];
  return (
    <section aria-label="护鸟指南" className="field-book">
      <div className="field-leaf" key={index} aria-live="polite">
        <div className="field-land" style={{ backgroundImage: backdrop(index) }}>
          <BirdIcon id={bird} />
          <b>{speciesNames[bird]}</b>
        </div>
        <div className="field-writing">
          <div>
            <small>
              <Leaf /> 护鸟指南 · {format(index)} / {count}
            </small>
            <h3>{title}</h3>
            <strong>{message}</strong>
            <p>{body}</p>
            <a href={link} target="_blank" rel="noopener noreferrer">
              参考　{ref}
            </a>
          </div>
        </div>
      </div>
      <footer>
        <button onClick={() => step(-1)}>
          <ChevronLeft />
          上一条
        </button>
        <div aria-hidden>
          {fieldNotes.map(([, heading], j) => (
            <i key={heading} className={j === index ? 'here' : ''} />
          ))}
        </div>
        <button onClick={() => step(1)}>
          下一条
          <ChevronRight />
        </button>
      </footer>
    </section>
  );
}
