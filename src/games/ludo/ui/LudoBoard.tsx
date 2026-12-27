import { LUDO_COLORS, MAX_OUTER_PROGRESS, planeTrackIndex, type LudoColor, type LudoState } from '../engine/ludoEngine';

/**
 * Generates exact 15x15 cross-board grid coordinates for the 52-cell Aeroplane Chess outer track.
 * Grid cell units: 0..14 (center is 7,7).
 */
export function buildLudoTrackCoords(): Array<{ r: number; c: number }> {
  // Classic clockwise loop starting at Red start (bottom-left vertical column going UP)
  const pts: Array<[number, number]> = [
    // Red side -> up left col (0..4)
    [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
    // Turn left along bottom of horizontal arm (5..10)
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
    // Up left edge (11..12)
    [7, 0], [6, 0],
    // Yellow start -> right along top of left arm (13..18)
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
    // Up left of top arm (18..23)
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
    // Right across top edge (24..25)
    [0, 7], [0, 8],
    // Blue start -> down right of top arm (26..31)
    [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
    // Right along top of right arm (31..36)
    [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
    // Down right edge (37..38)
    [7, 14], [8, 14],
    // Green start -> left along bottom of right arm (39..44)
    [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
    // Down right of bottom arm (44..49)
    [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
    // Left across bottom edge (50..51)
    [14, 7], [14, 6],
  ];
  return pts.slice(0, 52).map(([r, c]) => ({ r, c }));
}

export const TRACK_COORDS = buildLudoTrackCoords();

export function homeLaneCoord(owner: LudoColor, step: number): { r: number; c: number } {
  // step 1..6 (progress 51..56)
  const s = Math.min(6, Math.max(1, step));
  switch (owner) {
    case 0: return { r: 14 - s, c: 7 }; // Red bottom->center
    case 1: return { r: 7, c: s };      // Yellow left->center
    case 2: return { r: s, c: 7 };      // Blue top->center
    case 3: return { r: 7, c: 14 - s }; // Green right->center
  }
}

export function hangarCoord(owner: LudoColor, planeId: number): { r: number; c: number } {
  const bases: Array<[number, number]> = [
    [11, 1.5], // Red bottom-left
    [1.5, 1.5], // Yellow top-left
    [1.5, 11.5], // Blue top-right
    [11, 11.5], // Green bottom-right
  ];
  const [br, bc] = bases[owner];
  const dr = planeId >= 2 ? 1.8 : 0;
  const dc = planeId % 2 === 1 ? 1.8 : 0;
  return { r: br + dr, c: bc + dc };
}

export function LudoBoard({
  state,
  onClickPlane,
}: {
  state: LudoState;
  onClickPlane: (planeId: number) => void;
}) {
  const cell = 32;
  const pad = 10;
  const size = 15 * cell + pad * 2;
  const cx = (c: number) => pad + (c + 0.5) * cell;
  const cy = (r: number) => pad + (r + 0.5) * cell;

  const isPlayerChoosing = state.phase === 'choose_plane' && state.currentSeat === 0;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="ludo-svg" aria-label="飞行棋棋盘">
      <rect x={2} y={2} width={size - 4} height={size - 4} rx={16} fill="#fefce8" stroke="#854d0e" strokeWidth={4} />

      {/* 4 Hangar Zones */}
      {[
        { o: 0 as LudoColor, x: pad, y: pad + 9.5 * cell, w: 5.5 * cell, h: 5.5 * cell },
        { o: 1 as LudoColor, x: pad, y: pad, w: 5.5 * cell, h: 5.5 * cell },
        { o: 2 as LudoColor, x: pad + 9.5 * cell, y: pad, w: 5.5 * cell, h: 5.5 * cell },
        { o: 3 as LudoColor, x: pad + 9.5 * cell, y: pad + 9.5 * cell, w: 5.5 * cell, h: 5.5 * cell },
      ].map((h) => (
        <rect
          key={h.o}
          x={h.x + 6}
          y={h.y + 6}
          width={h.w - 12}
          height={h.h - 12}
          rx={18}
          fill={LUDO_COLORS[h.o].light}
          stroke={LUDO_COLORS[h.o].hex}
          strokeWidth={3}
        />
      ))}

      {/* Home Runways */}
      {([0, 1, 2, 3] as LudoColor[]).map((o) =>
        [1, 2, 3, 4, 5].map((step) => {
          const pt = homeLaneCoord(o, step);
          return (
            <rect
              key={`hl-${o}-${step}`}
              x={pad + pt.c * cell + 2}
              y={pad + pt.r * cell + 2}
              width={cell - 4}
              height={cell - 4}
              rx={6}
              fill={LUDO_COLORS[o].hex}
              opacity={0.78}
              stroke="#fff"
              strokeWidth={1.5}
            />
          );
        }),
      )}

      {/* Center Finish Trophy */}
      <g transform={`translate(${cx(7)}, ${cy(7)})`}>
        <polygon points={`0,${-cell * 0.9} ${cell * 0.9},0 0,${cell * 0.9} ${-cell * 0.9},0`} fill="#fde047" stroke="#b45309" strokeWidth={2.5} />
        <text y={7} textAnchor="middle" fontSize={20}>🏆</text>
      </g>

      {/* Outer Track 52 Cells */}
      {TRACK_COORDS.map((pt, idx) => {
        const col = LUDO_COLORS[idx % 4];
        return (
          <g key={idx}>
            <circle cx={cx(pt.c)} cy={cy(pt.r)} r={cell * 0.42} fill={col.light} stroke={col.hex} strokeWidth={2.4} />
            {idx === 0 || idx === 13 || idx === 26 || idx === 39 ? (
              <text x={cx(pt.c)} y={cy(pt.r) + 4} textAnchor="middle" fontSize={10} fontWeight="bold" fill={col.dark}>
                起
              </text>
            ) : null}
          </g>
        );
      })}

      {/* Super Flight Dashed Shortcuts */}
      {([0, 1, 2, 3] as LudoColor[]).map((o) => {
        const fromIdx = planeTrackIndex(o, 16)!;
        const toIdx = planeTrackIndex(o, 28)!;
        const a = TRACK_COORDS[fromIdx];
        const b = TRACK_COORDS[toIdx];
        return (
          <line
            key={`sf-${o}`}
            x1={cx(a.c)}
            y1={cy(a.r)}
            x2={cx(b.c)}
            y2={cy(b.r)}
            stroke={LUDO_COLORS[o].hex}
            strokeWidth={3}
            strokeDasharray="6 5"
            opacity={0.45}
          />
        );
      })}

      {/* Plane Tokens */}
      {state.planes.flat().map((p) => {
        let pos: { r: number; c: number };
        if (p.progress === -1) pos = hangarCoord(p.owner, p.id);
        else if (p.progress <= MAX_OUTER_PROGRESS) pos = TRACK_COORDS[planeTrackIndex(p.owner, p.progress)!];
        else pos = homeLaneCoord(p.owner, p.progress - 50);

        const col = LUDO_COLORS[p.owner];
        const clickable = isPlayerChoosing && p.owner === 0 && state.movablePlaneIds.includes(p.id);
        const offset = (p.id - 1.5) * (p.progress === -1 ? 0 : 2.5);

        return (
          <g
            key={`${p.owner}-${p.id}`}
            transform={`translate(${cx(pos.c) + offset}, ${cy(pos.r) + offset})`}
            style={{ cursor: clickable ? 'pointer' : 'default' }}
            onClick={clickable ? () => onClickPlane(p.id) : undefined}
          >
            {clickable && (
              <circle r={17} fill="none" stroke="#111827" strokeWidth={2.5} strokeDasharray="4 3" className="ludo-pulse" />
            )}
            <circle r={12.5} fill={col.hex} stroke={clickable ? '#fff' : col.dark} strokeWidth={clickable ? 3 : 2} />
            <text y={4} textAnchor="middle" fontSize={12} fill="#fff" fontWeight="900">
              {p.progress >= 56 ? '★' : '✈'}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
