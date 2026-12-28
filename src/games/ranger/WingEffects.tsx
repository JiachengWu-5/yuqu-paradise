import { useEffect, useState, type CSSProperties } from 'react';
import { Crosshair, Feather, Shield, AudioLines } from 'lucide-react';
import type { Flash } from './Encounter';
import { BirdIcon } from '../birds/BirdIcon';

export function WingEffects({ flash }: { flash: Flash | null }) {
  const [queue, update] = useState<Flash[]>([]);
  useEffect(() => {
    if (!flash) {
      update([]);
      return;
    }
    update((q) => (q.some((f) => f.key === flash.key) ? q : [...q.slice(-4), flash]));
  }, [flash]);
  return (
    <div className="rv-fx" aria-hidden>
      {queue.map((f) => (
        <Burst key={f.key} f={f} />
      ))}
    </div>
  );
}
function Burst({ f }: { f: Flash }) {
  return (
    <div className="rv-burst">
      {f.hits.map((amount, i) => (
        <b
          className="rv-hit"
          key={i}
          style={
            {
              '--lag': (f.counter ? 100 : 0) + i * 82 + 'ms',
              '--jump': (i % 4) * -7 + '%',
              '--dx': ((i % 3) - 1) * 1.2 + 'em',
              fontSize: i >= 3 ? '2.8em' : '2.35em',
            } as CSSProperties
          }
        >
          {amount ? '−' + amount : '挡'}
        </b>
      ))}
      {f.flags.includes('mark') && <Crosshair className="rv-mark" />}
      {f.flags.includes('weak') && <i className="rv-weak" />}
      {f.flags.includes('echo') && <AudioLines className="rv-echo" />}
      {f.flags.includes('sling') && (
        <div className="rv-echo">
          <BirdIcon id={22} />
        </div>
      )}
      {f.flags.includes('joker') && <strong className="rv-joker">♛ ♛</strong>}
      {f.flags.includes('squad') &&
        [0, 1, 2].map((i) => <i className="rv-laser" key={i} style={{ top: 45 + 8 * i + '%' }} />)}
      {f.flags.includes('rainbow') && <strong className="rv-joker rv-rainbow">×1.5</strong>}
      {f.flags.includes('laser') && <i className="rv-laser" />}
      {f.broken &&
        Array.from({ length: 6 }, (_, i) => (
          <i className="rv-shard" key={i} style={{ '--dir': i * 60 + 'deg' } as CSSProperties} />
        ))}
      {f.flags.includes('nest') &&
        [0, 1, 2].map((i) => (
          <Feather
            className="rv-nest"
            key={i}
            style={{ left: 43 + i * 5 + '%', animationDelay: i * 65 + 'ms' }}
          />
        ))}
      {!!f.counter && (
        <>
          <Shield className="rv-parry" />
          <i className="rv-arc" />
        </>
      )}
      {f.links.length > 0 && (
        <div className="rv-links">
          {f.links.map((s, i) => (
            <span key={i} style={{ animationDelay: (i * 300) / f.links.length + 'ms' }}>
              {s}
            </span>
          ))}
        </div>
      )}
      {f.boss && f.finishing && (
        <div className="rv-release">
          <div>
            <i />
            <i />
          </div>
          {Array.from({ length: 7 }, (_, i) => (
            <svg
              key={i}
              viewBox="0 0 80 40"
              style={{
                top: 15 + ((i * 17) % 60) + '%',
                animationDelay: 260 + i * 30 + 'ms',
                width: 5 + (i % 3) * 2 + 'vw',
              }}
            >
              <path d="M1 5Q24 4 40 22Q58 2 79 8Q58 12 43 31L35 31Q23 13 1 5" />
            </svg>
          ))}
        </div>
      )}
    </div>
  );
}
