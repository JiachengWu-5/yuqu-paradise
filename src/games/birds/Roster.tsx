import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import { BirdIcon } from './BirdIcon';
import { findHabitat, habitats, speciesNames } from './species';
import { birdArts } from './skills';
import './roster.css';

export function Roster({
  value,
  onPick,
  onClose,
  detail,
  label = (n) => birdArts[n].skill,
  allowed = () => true,
  title = '选择领队',
}: {
  value: number;
  allowed?: (n: number) => boolean;
  title?: string;
  onPick: (id: number) => void;
  onClose: () => void;
  detail?: (id: number) => string;
  label?: (id: number) => string;
}) {
  const [page, setPage] = useState(findHabitat(value));
  const [id, setId] = useState(value);
  const pool = birdArts.filter((a) => allowed(a.id) && a.id !== id);
  const habitat = habitats[page];
  const art = birdArts[id];
  return createPortal(
    <div className="modal-backdrop bird-roster" role="dialog" aria-modal aria-label={title}>
      <div className="roster-paper">
        <header>
          <strong>{title}</strong>
          <small>可选 {pool.length + Number(allowed(id))} 种</small>
          <button data-dismiss aria-label="关闭" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <nav>
          {habitats.map((h, i) => (
            <button
              key={h.name}
              aria-pressed={i === page}
              onClick={() => {
                setPage(i);
                setId(h.birds.includes(value) ? value : (h.birds.find(allowed) ?? h.birds[0]));
              }}
            >
              {h.tag}
            </button>
          ))}
        </nav>
        <div className="roster-flock">
          {habitat.birds.map((n) => (
            <button
              key={n}
              disabled={!allowed(n)}
              aria-label={speciesNames[n]}
              aria-pressed={n === id}
              onClick={() => setId(n)}
            >
              <BirdIcon id={n} />
              <span>{speciesNames[n]}</span>
              <small>{label(n)}</small>
              {n === value && <Check size={14} />}
            </button>
          ))}
        </div>
        <footer>
          <div>
            <b>
              {art.name} · {label(id)}
            </b>
            <span>{detail?.(id) ?? art.tag}</span>
          </div>
          <button
            disabled={!allowed(id)}
            onClick={() => {
              onPick(id);
              onClose();
            }}
          >
            选定
            <Check size={16} />
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
