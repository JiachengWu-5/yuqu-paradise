import type { AccessoryId } from '../engine/dressupEngine';

export function AccessoryOverlay({ accessory }: { accessory: AccessoryId }) {
  if (accessory === 'none') return null;

  return (
    <svg className="du-acc-svg" viewBox="0 0 180 180" aria-hidden="true">
      {accessory === 'tiara' && (
        <g transform="translate(52, 8)">
          <path
            d="M4,34 L12,12 L26,24 L38,4 L50,24 L64,12 L72,34 Z"
            fill="#fde047"
            stroke="#b45309"
            strokeWidth="2.5"
          />
          <circle cx="38" cy="18" r="4" fill="#ef4444" />
          <circle cx="18" cy="24" r="3" fill="#38bdf8" />
          <circle cx="58" cy="24" r="3" fill="#38bdf8" />
        </g>
      )}
      {accessory === 'sunglasses' && (
        <g transform="translate(46, 68)">
          <rect x="6" y="4" width="32" height="20" rx="8" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" opacity="0.9" />
          <rect x="50" y="4" width="32" height="20" rx="8" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" opacity="0.9" />
          <line x1="38" y1="12" x2="50" y2="12" stroke="#f59e0b" strokeWidth="3" />
          <path d="M12,9 L20,9" stroke="#ffffff" strokeWidth="2" opacity="0.6" strokeLinecap="round" />
          <path d="M56,9 L64,9" stroke="#ffffff" strokeWidth="2" opacity="0.6" strokeLinecap="round" />
        </g>
      )}
      {accessory === 'ribbon' && (
        <g transform="translate(54, 16)">
          <path d="M36,20 C12,2 4,26 16,32 C24,36 32,28 36,22 Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="2" />
          <path d="M36,20 C60,2 68,26 56,32 C48,36 40,28 36,22 Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="2" />
          <circle cx="36" cy="21" r="6" fill="#fda4af" stroke="#9f1239" strokeWidth="2" />
        </g>
      )}
      {accessory === 'pearl_necklace' && (
        <g transform="translate(46, 132)">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
            const t = i / 8;
            const x = 8 + t * 72;
            const y = Math.sin(t * Math.PI) * 18;
            return (
              <circle key={i} cx={x} cy={y} r={i === 4 ? 5.5 : 4.2} fill="#fffdf7" stroke="#d6d3d1" strokeWidth="1" />
            );
          })}
        </g>
      )}
      {accessory === 'flower_crown' && (
        <g transform="translate(38, 18)">
          {[
            { x: 14, y: 20, c: '#f9a8d4' },
            { x: 34, y: 12, c: '#fde68a' },
            { x: 52, y: 8, c: '#fbcfe8' },
            { x: 72, y: 12, c: '#fff' },
            { x: 90, y: 20, c: '#f472b6' },
          ].map((fl, i) => (
            <g key={i} transform={`translate(${fl.x}, ${fl.y})`}>
              <circle r="8" fill={fl.c} stroke="#be185d" strokeWidth="1.2" />
              <circle r="3" fill="#fbbf24" />
            </g>
          ))}
        </g>
      )}
      {accessory === 'beret' && (
        <g transform="translate(34, 8)">
          <ellipse cx="58" cy="24" rx="46" ry="18" fill="#881337" stroke="#4c0519" strokeWidth="2.5" transform="rotate(-10 58 24)" />
          <line x1="60" y1="6" x2="62" y2="-2" stroke="#4c0519" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
