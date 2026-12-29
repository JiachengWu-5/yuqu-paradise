import type { Piece } from 'chess.js';
import { birdPieces, cn } from './game';

const top = {
  p: <path d="M19 45c0-5 9-6 9-16l-6-3 2-4a11 11 0 1 1 16 0l2 4-6 3c0 10 9 11 9 16Z" />,
  r: <path d="M14 45l6-7 1-15-6-4V6h8v7h5V6h8v7h5V6h8v13l-6 4 1 15 6 7Z" />,
  b: (
    <>
      <circle cx="32" cy="8" r="4" />
      <path d="M15 46q13-10 7-15c-11-8 4-17 10-21l6 4-8 10 3 2 8-9c5 4 8 10 1 14q-6 6 7 15Z" />
    </>
  ),
  n: <path d="M14 45q3-7 12-11c8-4 8-9 8-11l-9 4-5 8-10-4 2-7 9-11-1-9 9 5C40 8 56 20 50 45Z" />,
  k: (
    <>
      <path d="M29 4h6v5h6v5h-6v7h-6v-7h-6V9h6Z" />
      <path d="M17 46c0-15-14-15-8-25q6-9 23 3 17-12 23-3c6 10-8 12-8 25Z" />
    </>
  ),
  q: (
    <>
      <path d="M18 46 9 13l13 12 1-14 9 13 9-13 1 14 13-12-9 33Z" />
      {[
        [9, 14],
        [22, 9],
        [42, 9],
        [55, 14],
      ].map(([x, y]) => (
        <circle cx={x} cy={y} r={4} key={x} />
      ))}
    </>
  ),
};
const etching = {
  p: 'M24 27h16',
  r: 'M21 22h22M20 38h24',
  b: 'M23 33h18M21 38h22',
  n: 'M23 18l2-1m7-4q16 6 13 25M16 28l-1 1',
  q: 'M17 35q15-6 30 0M18 40q14-6 28 0',
  k: 'M18 38q14-6 28 0M32 24v8',
};
export function PieceIcon({
  color,
  type,
  classic = false,
  mark = false,
}: Piece & { classic?: boolean; mark?: boolean }) {
  if (!classic) {
    const p = birdPieces[type];
    const col = p.column + Number(color === 'b');
    return (
      <i className="ch-man ch-sculpture" data-side={color} data-kind={type} aria-hidden>
        <i style={{ backgroundPosition: (col * 100) / 3 + '% ' + p.row * 50 + '%' }} />
        {mark && type !== 'p' && <b>{cn[type]}</b>}
      </i>
    );
  }

  return (
    <svg
      className="ch-man"
      aria-hidden
      viewBox="0 0 64 64"
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeWidth="2.8"
      fill={color === 'w' ? '#fff5d9' : '#162a33'}
      stroke={color === 'w' ? '#422c1e' : '#0a1622'}
    >
      {top[type]}
      <path d="M16 44h32q5 1 3 6l5 4v4H8v-4l5-4q-2-5 3-6Z" />
      <path
        d={etching[type] + ' M14 50h36'}
        fill="none"
        strokeWidth="2.8"
        stroke={color === 'w' ? '#9b6335' : '#f3c575'}
      />
    </svg>
  );
}
