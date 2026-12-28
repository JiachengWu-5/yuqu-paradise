import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Bomb, RotateCcw, Zap } from 'lucide-react';
import './feedback.css';

export type VfxKind =
  | 'card_slap'
  | 'straight'
  | 'double_straight'
  | 'airplane'
  | 'bomb'
  | 'rocket'
  | 'uno_attack'
  | 'mj_slap'
  | 'mj_chi'
  | 'mj_pong'
  | 'mj_kong'
  | 'mj_hu'
  | 'burst'
  | 'jackpot'
  | 'capture';

export interface VfxEvent {
  id: number;
  kind: VfxKind;
  title?: string;
  subtitle?: string;
  accent?: string;
}

const SPARK_ANGLES = Array.from({ length: 12 }, (_, i) => i * 30);

export function VfxOverlay({ event }: { event: VfxEvent | null }) {
  if (!event) return null;
  const accent = event.accent ?? '#f5c451';
  const local = event.kind === 'card_slap' || event.kind === 'mj_slap';
  const major = ['rocket', 'bomb', 'mj_hu', 'jackpot', 'mj_kong'].includes(event.kind);
  const effect = (
    <div
      key={event.id}
      className={`vfx-overlay vfx-${event.kind} ${local ? 'in-place' : 'full-stage'} ${major ? 'heavy' : ''}`}
      style={{ '--vfx-accent': accent } as CSSProperties}
      aria-hidden="true"
    >
      {!local && (
        <div className="fx-streaks">
          <i />
          <i />
          <i />
        </div>
      )}
      {event.kind === 'bomb' && <Bomb className="fx-bomb" fill="#28304c" />}
      {event.kind === 'uno_attack' &&
        (event.title?.includes('反转') ? (
          <RotateCcw className="fx-attack" />
        ) : (
          <Zap className="fx-attack" fill="#ffc947" />
        ))}
      {major && <div className="fx-rays" />}
      {/* Screen flash for heavy impact events */}
      {(event.kind === 'bomb' ||
        event.kind === 'rocket' ||
        event.kind === 'mj_kong' ||
        event.kind === 'mj_hu' ||
        event.kind === 'jackpot') && <div className="vfx-flash" />}

      {/* Shockwave rings */}
      {(event.kind === 'card_slap' ||
        event.kind === 'mj_slap' ||
        event.kind === 'bomb' ||
        event.kind === 'rocket' ||
        event.kind === 'mj_chi' ||
        event.kind === 'mj_pong' ||
        event.kind === 'mj_kong' ||
        event.kind === 'mj_hu' ||
        event.kind === 'uno_attack' ||
        event.kind === 'capture' ||
        event.kind === 'burst' ||
        event.kind === 'jackpot') && (
        <>
          <div className="vfx-ring vfx-ring-1" />
          <div className="vfx-ring vfx-ring-2" />
        </>
      )}

      {/* Radial spark particles */}
      {(event.kind === 'bomb' ||
        event.kind === 'rocket' ||
        event.kind === 'mj_kong' ||
        event.kind === 'mj_hu' ||
        event.kind === 'burst' ||
        event.kind === 'jackpot' ||
        event.kind === 'capture') && (
        <div className="vfx-sparks">
          {SPARK_ANGLES.map((deg) => (
            <span key={deg} className="vfx-spark" style={{ '--deg': `${deg}deg` } as CSSProperties} />
          ))}
        </div>
      )}

      {/* Straight / Double-Straight sweeping light ribbon */}
      {(event.kind === 'straight' || event.kind === 'double_straight') && (
        <div className="vfx-ribbon-wrap">
          <div className="vfx-ribbon" />
          {event.kind === 'double_straight' && <div className="vfx-ribbon vfx-ribbon-2" />}
        </div>
      )}

      {/* Airplane jet fly-across SVG */}
      {event.kind === 'airplane' && (
        <div className="vfx-airplane-track">
          <div className="vfx-contrail" />
          <svg className="vfx-jet-svg" viewBox="0 0 120 60" width="120" height="60">
            <path
              d="M8,30 L42,24 L68,6 L80,6 L66,24 L102,24 L116,30 L102,36 L66,36 L80,54 L68,54 L42,36 L8,30 Z"
              fill="#fbbf24"
              stroke="#7f1d1d"
              strokeWidth="2.5"
            />
            <path d="M16,30 L34,27 L34,33 Z" fill="#fef3c7" />
            <circle cx="88" cy="30" r="4" fill="#ef4444" />
          </svg>
        </div>
      )}

      {/* Twin Rocket launch SVG */}
      {event.kind === 'rocket' && (
        <div className="vfx-rockets">
          {[0, 1].map((idx) => (
            <div key={idx} className={`vfx-rocket-unit r-${idx}`}>
              <svg viewBox="0 0 48 92" width="46" height="88">
                <path
                  d="M24,4 C12,18 10,36 10,58 L38,58 C38,36 36,18 24,4 Z"
                  fill="#ef4444"
                  stroke="#fde68a"
                  strokeWidth="2.5"
                />
                <circle cx="24" cy="34" r="7" fill="#fef08a" stroke="#991b1b" strokeWidth="2" />
                <path d="M10,48 L2,66 L10,60 Z" fill="#fbbf24" />
                <path d="M38,48 L46,66 L38,60 Z" fill="#fbbf24" />
                <path d="M14,58 L24,90 L34,58 Z" fill="#fb923c" />
                <path d="M19,58 L24,78 L29,58 Z" fill="#fef9c3" />
              </svg>
            </div>
          ))}
        </div>
      )}

      {/* Mahjong Kong lightning bolt */}
      {event.kind === 'mj_kong' && (
        <svg className="vfx-lightning" viewBox="0 0 120 180" width="110" height="165">
          <path
            d="M72,0 L28,84 L60,84 L38,180 L98,74 L64,74 Z"
            fill="#fde047"
            stroke="#f59e0b"
            strokeWidth="3"
          />
        </svg>
      )}

      {/* Mahjong Hu rotating golden sunburst */}
      {event.kind === 'mj_hu' && <div className="vfx-sunburst" />}

      {/* Bold Calligraphy / Impact Title */}
      {event.title && (
        <div
          className={`vfx-stamp ${
            event.kind === 'mj_chi' || event.kind === 'mj_pong'
              ? 'vfx-stamp-jade'
              : event.kind === 'mj_hu' || event.kind === 'jackpot'
                ? 'vfx-stamp-gold'
                : event.kind === 'bomb' || event.kind === 'rocket'
                  ? 'vfx-stamp-fire'
                  : ''
          }`}
        >
          <span className={'vfx-stamp-title' + (event.title.length > 6 ? ' long' : '')}>{event.title}</span>
          {event.subtitle && <span className="vfx-stamp-sub">{event.subtitle}</span>}
        </div>
      )}
    </div>
  );
  return local ? effect : createPortal(effect, document.body);
}

export function Celebration({ won }: { won: boolean }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setVisible(false), 1700);
    return () => window.clearTimeout(t);
  }, []);
  if (!won || !visible) return null;
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 42 }, (_, i) => (
        <i
          key={i}
          style={
            {
              left: ((i * 71) % 100) + '%',
              '--drift': ((i * 13) % 38) - 19 + 'vw',
              animationDelay: ((i * 43) % 380) + 'ms',
              animationDuration: 840 + ((i * 47) % 450) + 'ms',
              background: ['#ffcb50', '#76eeed', '#ff7a8f', '#fff3c2', '#ad9bff'][i % 5],
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function vfxShakeClass(event: VfxEvent | null): string {
  if (!event) return '';
  if (event.kind === 'rocket') return 'table-shake-mega';
  if (event.kind === 'bomb' || event.kind === 'mj_kong') return 'table-shake-heavy';
  if (event.kind === 'airplane' || event.kind === 'mj_hu' || event.kind === 'capture') {
    return 'table-shake';
  }
  return '';
}
