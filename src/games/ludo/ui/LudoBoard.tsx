import { memo } from 'react';
import {
  MAX_OUTER_PROGRESS,
  planeTrackIndex,
  TAILWIND_TRACKS,
  type LudoColor,
  type LudoState,
} from '../engine/ludoEngine';

/**
 * Generates exact 15x15 cross-board grid coordinates for the 52-cell Aeroplane Chess outer track.
 * Grid cell units: 0..14 (center is 7,7).
 */
export function buildLudoTrackCoords(): Array<{ r: number; c: number }> {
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
  const s = Math.min(6, Math.max(1, step));
  switch (owner) {
    case 0: return { r: 14 - s, c: 7 }; // Red bottom->center
    case 1: return { r: 7, c: s };      // Yellow left->center
    case 2: return { r: s, c: 7 };      // Blue top->center
    case 3: return { r: 7, c: 14 - s }; // Green right->center
  }
}

export function hangarCoord(owner: LudoColor, planeId: number): { r: number; c: number } {
  // Centered neatly inside each 5.2x5.2 airbase apron
  const bases: Array<[number, number]> = [
    [10.85, 1.35], // Red bottom-left
    [1.35, 1.35],  // Yellow top-left
    [1.35, 10.85], // Blue top-right
    [10.85, 10.85], // Green bottom-right
  ];
  const [br, bc] = bases[owner];
  const dr = planeId >= 2 ? 1.95 : 0;
  const dc = planeId % 2 === 1 ? 1.95 : 0;
  return { r: br + dr, c: bc + dc };
}

const BASE_LABELS: Record<LudoColor, string> = {
  0: '夜鹭浅滩',
  1: '红耳鹎林',
  2: '八哥草甸',
  3: '翠鸟溪畔',
};

const RICH_PALETTE: Record<LudoColor, { main: string; deep: string; soft: string; stroke: string }> = {
  0: { main: '#ef4444', deep: '#991b1b', soft: '#fee2e2', stroke: '#b91c1c' },
  1: { main: '#f59e0b', deep: '#92400e', soft: '#fef3c7', stroke: '#d97706' },
  2: { main: '#3b82f6', deep: '#1e3a8a', soft: '#dbeafe', stroke: '#1d4ed8' },
  3: { main: '#10b981', deep: '#065f46', soft: '#d1fae5', stroke: '#047857' },
};

const START_INDICES = new Set([0, 13, 26, 39]);

const cell = 34;
const pad = 16;
const size = 15 * cell + pad * 2;
const cx = (c: number) => pad + (c + 0.5) * cell;
const cy = (r: number) => pad + (r + 0.5) * cell;

const Runways=memo(function Runways(){
  // Center pinwheel corners around (7, 7) covering 3x3 feel (5.5..9.5)
  const midX = cx(7);
  const midY = cy(7);
  const pinR = cell * 1.48;

  // Build super-flight index sets for star badges
  const sfStartSet = new Set<string>();
  ([0, 1, 2, 3] as LudoColor[]).forEach((o) => {
    const fi = planeTrackIndex(o, 16);
    if (fi !== null) sfStartSet.add(`${o}-${fi}`);
  });

  return <>
      <defs>
        <linearGradient id="ludoFrame" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#418bcc" />
          <stop offset="50%" stopColor="#2a5291" />
          <stop offset="100%" stopColor="#152e60" />
        </linearGradient>
        <linearGradient id="ludoDeckGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#f0f9ff" />
          <stop offset="100%" stopColor="#daeaff" />
        </linearGradient>
        <radialGradient id="tkRed" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="45%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#991b1b" />
        </radialGradient>
        <radialGradient id="tkYellow" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </radialGradient>
        <radialGradient id="tkBlue" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="45%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </radialGradient>
        <radialGradient id="tkGreen" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="45%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#065f46" />
        </radialGradient>
        <filter id="ludoSoftShadow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#1c1917" floodOpacity="0.38" />
        </filter>
      </defs>

      {/* Beveled border */}
      <rect x="1" y="1" width={size - 2} height={size - 2} rx="22" fill="url(#ludoFrame)" stroke="#bddfff" strokeWidth="3" />
      {/* Runway */}
      <rect x="10" y="10" width={size - 20} height={size - 20} rx="16" fill="url(#ludoDeckGrad)" stroke="#b9e2ff" strokeWidth="1.8" />

      {/* Subtle decorative corner compass arcs */}
      <circle cx={midX} cy={midY} r={cell * 5.6} fill="none" stroke="#c8ad7f" strokeWidth="1.5" strokeDasharray="4 6" opacity="0.55" />

      {/* 4 Styled Airbase Hangars with Helipads */}
      {[
        { o: 0 as LudoColor, r0: 9.2, c0: 0.15, w: 5.55, h: 5.55, arrowDir: 'M0,-7 L6,5 L-6,5 Z', ax: cx(5.7), ay: cy(13.2), rot: 90 },
        { o: 1 as LudoColor, r0: 0.15, c0: 0.15, w: 5.55, h: 5.55, arrowDir: 'M0,-7 L6,5 L-6,5 Z', ax: cx(1.5), ay: cy(5.7), rot: 180 },
        { o: 2 as LudoColor, r0: 0.15, c0: 9.3, w: 5.55, h: 5.55, arrowDir: 'M0,-7 L6,5 L-6,5 Z', ax: cx(9.2), ay: cy(1.5), rot: -90 },
        { o: 3 as LudoColor, r0: 9.2, c0: 9.3, w: 5.55, h: 5.55, arrowDir: 'M0,-7 L6,5 L-6,5 Z', ax: cx(13.2), ay: cy(9.2), rot: 0 },
      ].map((b) => {
        const pal = RICH_PALETTE[b.o];
        const bx = pad + b.c0 * cell;
        const by = pad + b.r0 * cell;
        const bw = b.w * cell;
        const bh = b.h * cell;
        return (
          <g key={`base-${b.o}`}>
            <rect
              x={bx}
              y={by}
              width={bw}
              height={bh}
              rx="18"
              fill={pal.soft}
              stroke={pal.main}
              strokeWidth="4"
              filter="url(#ludoSoftShadow)"
            />
            <rect
              x={bx + 9}
              y={by + 9}
              width={bw - 18}
              height={bh - 18}
              rx="12"
              fill="#fffdf8"
              stroke={pal.main}
              strokeWidth="1.5"
              strokeDasharray="6 4"
              opacity="0.92"
            />
            {/* Base banner pill */}
            <rect x={bx + bw / 2 - 42} y={by + 12} width="84" height="23" rx="10" fill={pal.main} />
            <text x={bx + bw / 2} y={by + 29} textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff">
              {BASE_LABELS[b.o]}
            </text>
            {/* 4 Helipad parking circles */}
            {[0, 1, 2, 3].map((pid) => {
              const hp = hangarCoord(b.o, pid);
              return (
                <g key={`pad-${b.o}-${pid}`}>
                  <circle cx={cx(hp.c)} cy={cy(hp.r)} r="23" fill={pal.soft} stroke={pal.main} strokeWidth="2.2" />
                  <circle cx={cx(hp.c)} cy={cy(hp.r)} r="14" fill="none" stroke={pal.stroke} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.65" />
                  <text x={cx(hp.c)} y={cy(hp.r) + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill={pal.deep} opacity="0.35">
                    H
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}

      {/* Super-Flight Aviation Shortcut Corridors (drawn cleanly UNDER runway tiles) */}
      {([0, 1, 2, 3] as LudoColor[]).map((o) => {
        const fromIdx = planeTrackIndex(o, 16)!;
        const toIdx = planeTrackIndex(o, 28)!;
        const a = TRACK_COORDS[fromIdx];
        const b = TRACK_COORDS[toIdx];
        const pal = RICH_PALETTE[o];
        const x1 = cx(a.c);
        const y1 = cy(a.r);
        const x2 = cx(b.c);
        const y2 = cy(b.r);
        return (
          <g key={`sf-${o}`} opacity="0.7">
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity="0.7" />
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={pal.main} strokeWidth="3.5" strokeDasharray="7 6" strokeLinecap="round" />
          </g>
        );
      })}

      {/* Outer Track: 52 Interlocking Beveled Rounded-Square Runway Tiles */}
      {TRACK_COORDS.map((pt, idx) => {
        const colIdx = (idx % 4) as LudoColor;
        const pal = RICH_PALETTE[colIdx];
        const isStart = START_INDICES.has(idx);
        const isSfLaunch = sfStartSet.has(`${colIdx}-${idx}`);
        const x = pad + pt.c * cell + 2;
        const y = pad + pt.r * cell + 2;
        const s = cell - 4;
        return (
          <g key={`tile-${idx}`}>
            <rect
              x={x}
              y={y + 1.5}
              width={s}
              height={s}
              rx="7"
              fill={pal.deep}
              opacity="0.22"
            />
            <rect
              x={x}
              y={y}
              width={s}
              height={s}
              rx="7"
              fill={isStart ? pal.main : pal.soft}
              stroke={pal.stroke}
              strokeWidth={isStart || isSfLaunch ? '2.4' : '1.6'}
            />
            {/* Top specular sheen */}
            <rect x={x + 2} y={y + 2} width={s - 4} height="6" rx="3" fill="#ffffff" opacity={isStart ? '0.28' : '0.65'} />
            {isStart && (
              <text x={cx(pt.c)} y={cy(pt.r) + 6} textAnchor="middle" fontSize="17" fontWeight="900" fill="#ffffff">
                起
              </text>
            )}
            {!isStart && isSfLaunch && (
              <text x={cx(pt.c)} y={cy(pt.r) + 7} textAnchor="middle" fontSize="19" fontWeight="900" fill={pal.deep}>
                ★
              </text>
            )}
            {!isStart && !isSfLaunch && TAILWIND_TRACKS.has(idx) && (
              <text x={cx(pt.c)} y={cy(pt.r) + 6} textAnchor="middle" fontSize="18" fontWeight="900" fill={pal.deep}>
                »
              </text>
            )}
          </g>
        );
      })}

      {/* 4 Colored Home Runways with Arrows */}
      {([0, 1, 2, 3] as LudoColor[]).map((o) => {
        const pal = RICH_PALETTE[o];
        const rotMap: Record<LudoColor, number> = { 0: 0, 1: 90, 2: 180, 3: -90 };
        return [1, 2, 3, 4, 5].map((step) => {
          const pt = homeLaneCoord(o, step);
          const x = pad + pt.c * cell + 2;
          const y = pad + pt.r * cell + 2;
          const s = cell - 4;
          return (
            <g key={`hl-${o}-${step}`}>
              <rect x={x} y={y} width={s} height={s} rx="6" fill={pal.main} stroke="#fffdf5" strokeWidth="2" />
              <g transform={`translate(${cx(pt.c)}, ${cy(pt.r)}) rotate(${rotMap[o]})`}>
                <path d="M0,-6 L5,4 L0,1.5 L-5,4 Z" fill="#ffffff" opacity="0.88" />
              </g>
            </g>
          );
        });
      })}

      {/* Iconic 4-Color Pinwheel Center Finish Zone */}
      <g filter="url(#ludoSoftShadow)">
        <rect
          x={midX - pinR}
          y={midY - pinR}
          width={pinR * 2}
          height={pinR * 2}
          rx="10"
          fill="#fffdf5"
          stroke="#d97706"
          strokeWidth="3"
        />
        {/* Bottom Red */}
        <polygon points={`${midX},${midY} ${midX - pinR + 3},${midY + pinR - 3} ${midX + pinR - 3},${midY + pinR - 3}`} fill="#ef4444" stroke="#fff" strokeWidth="1.5" />
        {/* Left Yellow */}
        <polygon points={`${midX},${midY} ${midX - pinR + 3},${midY - pinR + 3} ${midX - pinR + 3},${midY + pinR - 3}`} fill="#f59e0b" stroke="#fff" strokeWidth="1.5" />
        {/* Top Blue */}
        <polygon points={`${midX},${midY} ${midX - pinR + 3},${midY - pinR + 3} ${midX + pinR - 3},${midY - pinR + 3}`} fill="#3b82f6" stroke="#fff" strokeWidth="1.5" />
        {/* Right Green */}
        <polygon points={`${midX},${midY} ${midX + pinR - 3},${midY - pinR + 3} ${midX + pinR - 3},${midY + pinR - 3}`} fill="#10b981" stroke="#fff" strokeWidth="1.5" />
        {/* Center gold emblem */}
        <circle cx={midX} cy={midY} r="17" fill="#fef08a" stroke="#b45309" strokeWidth="2.5" />
        <path transform={`translate(${midX} ${midY})`} d="M-9 -9H9 L6 0 Q5 4 1 5 V8 H6 V11 H-6 V8 H-1 V5 Q-5 4 -6 0Z" fill="#ac631e"/>
      </g>

  </>;
});

export function LudoBoard({
  state,
  onClickPlane,
  moving,
}: {
  state: LudoState;
  moving?:number;
  onClickPlane: (planeId: number) => void;
}) {
  const isPlayerChoosing = moving===undefined && state.phase === 'choose_plane' && state.currentSeat === 0;

  // Group planes per occupied non-hangar tile so stacked tokens fan neatly
  const stackMap = new Map<string, Array<{ owner: LudoColor; id: number }>>();
  for (const p of state.planes.flat()) {
    if (p.progress === -1) continue;
    const key =
      p.progress <= MAX_OUTER_PROGRESS
        ? `t-${planeTrackIndex(p.owner, p.progress)}`
        : `h-${p.owner}-${p.progress}`;
    const list = stackMap.get(key) ?? [];
    list.push({ owner: p.owner, id: p.id });
    stackMap.set(key, list);
  }

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="ludo-svg" aria-label="候鸟飞行棋棋盘">
      <Runways/>
      {/* The same species identify each flock in the roster and on the board. */}
      {state.planes.flat().map((p) => {
        let pos: { r: number; c: number };
        let stackIdx = 0;
        let stackTotal = 1;
        if (p.progress === -1) {
          pos = hangarCoord(p.owner, p.id);
        } else if (p.progress <= MAX_OUTER_PROGRESS) {
          pos = TRACK_COORDS[planeTrackIndex(p.owner, p.progress)!];
          const grp = stackMap.get(`t-${planeTrackIndex(p.owner, p.progress)}`) ?? [];
          stackTotal = grp.length;
          stackIdx = grp.findIndex((x) => x.owner === p.owner && x.id === p.id);
        } else {
          pos = homeLaneCoord(p.owner, p.progress - 50);
          const grp = stackMap.get(`h-${p.owner}-${p.progress}`) ?? [];
          stackTotal = grp.length;
          stackIdx = grp.findIndex((x) => x.owner === p.owner && x.id === p.id);
        }

        const gradIds: Record<LudoColor, string> = {
          0: 'url(#tkRed)',
          1: 'url(#tkYellow)',
          2: 'url(#tkBlue)',
          3: 'url(#tkGreen)',
        };
        const clickable = isPlayerChoosing && p.owner === 0 && state.movablePlaneIds.includes(p.id);
        const fan = stackTotal > 1 ? (stackIdx - (stackTotal - 1) / 2) * 7.5 : 0;
        const inHangar=p.progress<0;
        const active=moving===p.id&&state.currentSeat===p.owner;
        const tokenR = inHangar ? 21 : stackTotal > 1 ? 12.5 : 15.5;
        const x=cx(pos.c)+fan;
        const y=cy(pos.r)+(stackTotal>1?fan*.4:0);
        return (
          <g key={`${p.owner}-${p.id}`} className="ludo-pawn" data-clickable={clickable} data-moving={active}
            style={{transform:`translate(${x}px,${y}px)`}}
            role={clickable?'button':undefined} tabIndex={clickable?0:undefined}
            aria-label={clickable?`移动 ${p.id+1} 号小鸟`:undefined}
            onClick={clickable?()=>onClickPlane(p.id):undefined}
            onKeyDown={clickable?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onClickPlane(p.id)}}:undefined}>
            {clickable&&<><circle r={inHangar?33:23} fill="#fff082" fillOpacity=".6"/>
              <circle className="air-pulse" r={tokenR+6} fill="none" stroke="#ffad11" strokeWidth="5" strokeDasharray="9 3"/></>}
            {active&&<circle r="22" stroke="#ffcc49" strokeWidth="3" fill="#fff088"/>}
            <g className="air-piece">
              <circle cy="3" r={tokenR} fill={RICH_PALETTE[p.owner].deep}/>
              <circle r={tokenR} fill={gradIds[p.owner]} stroke="#ffffff" strokeWidth="2"/>
              <ellipse cy={-tokenR*.42} rx={tokenR*.73} ry={tokenR*.28} fill="#fff" opacity=".27"/>
              {p.progress>=56&&!active?
                <path d="M0 -11 3 -4 11 -3 5 2 7 10 0 6 -7 10 -5 2 -11 -3 -3 -4Z" fill="#ffed84"/>:
                <svg x={-tokenR*.83} y={-tokenR*.86} width={tokenR*1.66} height={tokenR*1.66} overflow="hidden"
                  viewBox={[(p.owner%3)*288,Math.floor(p.owner/3)*288,288,288].join(' ')}>
                  <image href="./art/birds-0.webp" width="864" height="576"/>
                </svg>}
              {p.progress<56&&<g transform={`translate(${tokenR*.85},${tokenR*.73})`}>
                <circle r="8.2" fill="#132442" stroke="white" strokeWidth="1.4"/>
                <text y="4.4" textAnchor="middle" fontSize="12.5" fill="#fff" fontWeight="900">{p.id+1}</text>
              </g>}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
