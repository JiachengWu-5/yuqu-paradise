/**
 * Crisp 3D-shaded rounded ivory SVG die (reused by Ludo & Monopoly).
 * Classic Chinese pips: 1 and 4 are crimson red, 2/3/5/6 are deep navy.
 */
const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

export function DiceSvg({ value, size = 48 }: { value: number | null; size?: number }) {
  const v = value && value >= 1 && value <= 6 ? value : 6;
  const pips = PIP_LAYOUTS[v];
  const isRed = v === 1 || v === 4;
  const pipRadius = v === 1 ? 12.5 : 8.5;

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      style={{
        display: 'block',
        filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.45))',
        flexShrink: 0,
      }}
      aria-label={`骰子 ${v} 点`}
    >
      <defs>
        <linearGradient id="diceBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#f5eedc" />
          <stop offset="100%" stopColor="#d8ccb2" />
        </linearGradient>
      </defs>
      {/* 3D bottom lip */}
      <rect x="4" y="8" width="92" height="90" rx="20" fill="#a89a7e" />
      {/* Top ivory face */}
      <rect x="4" y="2" width="92" height="90" rx="20" fill="url(#diceBodyGrad)" stroke="#e7dfd0" strokeWidth="2" />
      {/* Subtle glossy bevel highlight */}
      <rect x="10" y="7" width="80" height="22" rx="11" fill="#ffffff" opacity="0.55" />
      {!value ? (
        <text x="50" y="61" textAnchor="middle" fontSize="42" fontWeight="900" fill="#64748b">?</text>
      ) : (
        pips.map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy - 1} r={pipRadius} fill={isRed ? '#dc2626' : '#1e293b'} />
            <circle cx={cx - pipRadius * 0.25} cy={cy - 1 - pipRadius * 0.28} r={pipRadius * 0.25} fill="#ffffff" opacity="0.45" />
          </g>
        ))
      )}
    </svg>
  );
}
