const GEM_META = [
  { color: '#ef4444', stroke: '#fca5a5', label: '红宝石' },
  { color: '#3b82f6', stroke: '#93c5fd', label: '蓝水晶' },
  { color: '#22c55e', stroke: '#86efac', label: '翡翠叶' },
  { color: '#eab308', stroke: '#fef08a', label: '金星石' },
  { color: '#a855f7', stroke: '#e9d5ff', label: '紫菱晶' },
  { color: '#f97316', stroke: '#fed7aa', label: '琥珀心' },
  { color: '#06b6d4', stroke: '#a5f3fc', label: '青月滴' },
];

export function GemIcon({
  kind,
  special,
}: {
  kind: number;
  special: 'none' | 'row' | 'col' | 'bomb' | 'rainbow';
}) {
  if (special === 'rainbow') {
    return (
      <svg viewBox="0 0 40 40" className="gem-svg">
        <defs>
          <radialGradient id="rbGrad" cx="35%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="35%" stopColor="#f472b6" />
            <stop offset="65%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#a855f7" />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="15" fill="url(#rbGrad)" stroke="#fef08a" strokeWidth="2.5" />
        <path d="M20,6 L23,17 L34,20 L23,23 L20,34 L17,23 L6,20 L17,17 Z" fill="#fff" opacity="0.9" />
      </svg>
    );
  }

  const m = GEM_META[((kind % 7) + 7) % 7];
  const shape = () => {
    switch (kind % 7) {
      case 0: // Ruby hexagon
        return <polygon points="20,4 34,12 34,28 20,36 6,28 6,12" fill={m.color} stroke={m.stroke} strokeWidth="2" />;
      case 1: // Diamond
        return <polygon points="20,3 35,20 20,37 5,20" fill={m.color} stroke={m.stroke} strokeWidth="2" />;
      case 2: // Clover/Circle
        return <circle cx="20" cy="20" r="14" fill={m.color} stroke={m.stroke} strokeWidth="2" />;
      case 3: // Star
        return (
          <polygon
            points="20,3 25,14 37,15 28,23 30,35 20,29 10,35 12,23 3,15 15,14"
            fill={m.color}
            stroke={m.stroke}
            strokeWidth="1.8"
          />
        );
      case 4: // Rounded square
        return <rect x="6" y="6" width="28" height="28" rx="7" fill={m.color} stroke={m.stroke} strokeWidth="2" />;
      case 5: // Heart
        return (
          <path
            d="M20,34 C18,32 5,23 5,14 C5,8 10,5 15,5 C18,5 20,7 20,10 C20,7 22,5 25,5 C30,5 35,8 35,14 C35,23 22,32 20,34 Z"
            fill={m.color}
            stroke={m.stroke}
            strokeWidth="1.8"
          />
        );
      default: // Droplet
        return (
          <path
            d="M20,4 C28,15 34,21 34,27 C34,33 28,37 20,37 C12,37 6,33 6,27 C6,21 12,15 20,4 Z"
            fill={m.color}
            stroke={m.stroke}
            strokeWidth="2"
          />
        );
    }
  };

  return (
    <svg viewBox="0 0 40 40" className="gem-svg">
      {shape()}
      <ellipse cx="15" cy="14" rx="4.5" ry="2.2" fill="#ffffff" opacity="0.45" transform="rotate(-28 15 14)" />
      {special === 'row' && (
        <path d="M4,20 L10,16 L10,24 Z M36,20 L30,16 L30,24 Z M10,20 L30,20" fill="#fef08a" stroke="#fff" strokeWidth="2" />
      )}
      {special === 'col' && (
        <path d="M20,4 L16,10 L24,10 Z M20,36 L16,30 L24,30 Z M20,10 L20,30" fill="#fef08a" stroke="#fff" strokeWidth="2" />
      )}
      {special === 'bomb' && (
        <circle cx="20" cy="20" r="7" fill="none" stroke="#fef08a" strokeWidth="3" strokeDasharray="3 2" />
      )}
    </svg>
  );
}
