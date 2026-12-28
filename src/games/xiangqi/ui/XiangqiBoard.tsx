import React from 'react';
import { pieceLabel, XQ_COLS, XQ_ROWS } from '../engine/board';
import type { XqBoard, XqMove, XqPos, XqSide } from '../engine/types';

export interface XiangqiBoardProps {
  board: XqBoard;
  selectedPos: XqPos | null;
  legalTargets: XqPos[];
  lastMove: XqMove | null;
  hintMove: XqMove | null;
  inCheckSide: XqSide | null;
  onClickSquare: (pos: XqPos) => void;
  animateMove?: boolean;
  disabled?: boolean;
}

const STEP = 56;
const PAD = 38;
const W = PAD * 2 + (XQ_COLS - 1) * STEP; // 524
const H = PAD * 2 + (XQ_ROWS - 1) * STEP; // 580

const cx = (c: number) => PAD + c * STEP;
const cy = (r: number) => PAD + r * STEP;

// Star markers (cannon & soldier initial crosses)
const STAR_POSITIONS: Array<[number, number]> = [
  [2, 1], [2, 7], [7, 1], [7, 7],
  [3, 0], [3, 2], [3, 4], [3, 6], [3, 8],
  [6, 0], [6, 2], [6, 4], [6, 6], [6, 8],
];

function renderStar(r: number, c: number) {
  const x = cx(c);
  const y = cy(r);
  const d = 5;
  const len = 8;
  const segs: string[] = [];
  if (c > 0) {
    segs.push(`M${x - d - len} ${y - d} H${x - d} V${y - d - len}`);
    segs.push(`M${x - d - len} ${y + d} H${x - d} V${y + d + len}`);
  }
  if (c < 8) {
    segs.push(`M${x + d + len} ${y - d} H${x + d} V${y - d - len}`);
    segs.push(`M${x + d + len} ${y + d} H${x + d} V${y + d + len}`);
  }
  return (
    <path
      key={`star-${r}-${c}`}
      d={segs.join(' ')}
      fill="none"
      stroke="var(--xq-line, #4b2b16)"
      strokeWidth="1.4"
    />
  );
}

export const XiangqiBoard = React.memo(function XiangqiBoard({
  board,
  selectedPos,
  legalTargets,
  lastMove,
  hintMove,
  inCheckSide,
  onClickSquare,
  disabled = false,
  animateMove = true,
}: XiangqiBoardProps) {
  const targetSet = new Set(legalTargets.map((t) => `${t.r}-${t.c}`));

  return (
    <div className="xq-board-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="xq-board-svg"
        role="img"
        aria-label="中国象棋棋盘"
      >
        <defs>
          <linearGradient id="xqWoodGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f3d59c" />
            <stop offset="50%" stopColor="#e5be78" />
            <stop offset="100%" stopColor="#d1a054" />
          </linearGradient>
          <radialGradient id="xqPieceRed" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fffdf5" />
            <stop offset="75%" stopColor="#f2e2be" />
            <stop offset="100%" stopColor="#d2b483" />
          </radialGradient>
          <radialGradient id="xqPieceBlack" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fffef8" />
            <stop offset="75%" stopColor="#ebe2cc" />
            <stop offset="100%" stopColor="#c4b28a" />
          </radialGradient>
          <marker id="xqHintArrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#0ea5e9" />
          </marker>
        </defs>

        {/* Outer board surface */}
        <rect
          x="6"
          y="6"
          width={W - 12}
          height={H - 12}
          rx="14"
          className="xq-board-bg"
        />
        <rect
          x={PAD - 6}
          y={PAD - 6}
          width={(XQ_COLS - 1) * STEP + 12}
          height={(XQ_ROWS - 1) * STEP + 12}
          fill="none"
          stroke="var(--xq-line, #4b2b16)"
          strokeWidth="2.6"
        />

        {/* Horizontal grid lines */}
        {Array.from({ length: XQ_ROWS }).map((_, r) => (
          <line
            key={`hr-${r}`}
            x1={cx(0)}
            y1={cy(r)}
            x2={cx(8)}
            y2={cy(r)}
            stroke="var(--xq-line, #4b2b16)"
            strokeWidth="1.6"
          />
        ))}

        {/* Vertical grid lines (split across river except edges) */}
        {Array.from({ length: XQ_COLS }).map((_, c) =>
          c === 0 || c === 8 ? (
            <line
              key={`vc-${c}`}
              x1={cx(c)}
              y1={cy(0)}
              x2={cx(c)}
              y2={cy(9)}
              stroke="var(--xq-line, #4b2b16)"
              strokeWidth="1.8"
            />
          ) : (
            <g key={`vc-${c}`}>
              <line x1={cx(c)} y1={cy(0)} x2={cx(c)} y2={cy(4)} stroke="var(--xq-line, #4b2b16)" strokeWidth="1.6" />
              <line x1={cx(c)} y1={cy(5)} x2={cx(c)} y2={cy(9)} stroke="var(--xq-line, #4b2b16)" strokeWidth="1.6" />
            </g>
          ),
        )}

        {/* Palace diagonals */}
        <line x1={cx(3)} y1={cy(0)} x2={cx(5)} y2={cy(2)} stroke="var(--xq-line, #4b2b16)" strokeWidth="1.5" />
        <line x1={cx(5)} y1={cy(0)} x2={cx(3)} y2={cy(2)} stroke="var(--xq-line, #4b2b16)" strokeWidth="1.5" />
        <line x1={cx(3)} y1={cy(7)} x2={cx(5)} y2={cy(9)} stroke="var(--xq-line, #4b2b16)" strokeWidth="1.5" />
        <line x1={cx(5)} y1={cy(7)} x2={cx(3)} y2={cy(9)} stroke="var(--xq-line, #4b2b16)" strokeWidth="1.5" />

        {/* Star markers */}
        {STAR_POSITIONS.map(([r, c]) => renderStar(r, c))}

        {/* River Calligraphy */}
        <text
          x={cx(2)}
          y={(cy(4) + cy(5)) / 2 + 11}
          textAnchor="middle"
          className="xq-river-text"
        >
          楚 河
        </text>
        <text
          x={cx(6)}
          y={(cy(4) + cy(5)) / 2 + 11}
          textAnchor="middle"
          className="xq-river-text"
        >
          汉 界
        </text>

        {/* Last move markers */}
        {lastMove && (
          <>
            <circle
              cx={cx(lastMove.from.c)}
              cy={cy(lastMove.from.r)}
              r="8"
              fill="none"
              stroke="#0284c7"
              strokeWidth="2.4"
              opacity="0.75"
            />
            <circle
              cx={cx(lastMove.to.c)}
              cy={cy(lastMove.to.r)}
              r="26"
              fill="none"
              stroke="#166496"
              strokeWidth="3.2"
            />
          </>
        )}

        {/* Legal targets & empty-square click hitboxes */}
        {Array.from({ length: XQ_ROWS }).map((_, r) =>
          Array.from({ length: XQ_COLS }).map((__, c) => {
            const isTarget = targetSet.has(`${r}-${c}`);
            const piece = board[r][c];
            return (
              <g
                key={`cell-${r}-${c}`} data-square={r+"-"+c} data-target={isTarget || undefined}
                onClick={disabled ? undefined : () => onClickSquare({ r, c })}
                style={{ cursor: disabled ? 'default' : 'pointer' }}
              >
                <rect
                  x={cx(c) - STEP / 2}
                  y={cy(r) - STEP / 2}
                  width={STEP}
                  height={STEP}
                  fill="transparent"
                />
                {isTarget && !piece && (
                  <circle cx={cx(c)} cy={cy(r)} r="10" className="xq-target" fill="#098474" stroke="#fff8c7" strokeWidth="2.5" />
                )}
              </g>
            );
          }),
        )}

        {/* Pieces */}
        {Array.from({ length: XQ_ROWS }).map((_, r) =>
          Array.from({ length: XQ_COLS }).map((__, c) => {
            const p = board[r][c];
            if (!p) return null;
            const isSel = selectedPos && selectedPos.r === r && selectedPos.c === c;
            const isCapTarget = targetSet.has(`${r}-${c}`);
            const isCheckedKing = p.type === 'king' && inCheckSide === p.side;
            const arrival=animateMove&&lastMove?.piece.id===p.id?lastMove:null;
            const isRed = p.side === 'red';
            return (
              <g
                key={p.id}
                transform={`translate(${cx(c)}, ${cy(r)})`}
                onClick={disabled ? undefined : () => onClickSquare({ r, c })}
                style={{ cursor: disabled ? 'default' : 'pointer' }}
                data-piece={r+'-'+c} data-piece-name={pieceLabel(p)} data-side={p.side} data-selected={isSel||undefined}
              >
                <g className={arrival?'xq-moving':''} style={arrival?{
                  '--move-x': (arrival.from.c-c)*STEP+'px', '--move-y':(arrival.from.r-r)*STEP+'px',
                } as React.CSSProperties:undefined}>
                {isSel&&<circle r="27" className="xq-target" stroke="#0d8675" strokeWidth="4" fill="#ffefb2"/>}
                {isCheckedKing && (
                  <circle r="27" fill="#ef4444" opacity="0.55" />
                )}
                {isCapTarget && (
                  <circle r="27" fill="none" stroke="#dd2e24" strokeDasharray="13 4" className="xq-capture-target" strokeWidth="5" />
                )}
                {/* Subtle shadow */}
                <circle cy="4.5" r="23" fill="#35150364" />
                <circle cy="2.5" r="22.8" fill="#ae642c" stroke="#72330d" strokeWidth="1.4"/>
                {/* Carved wooden disc */}
                <circle
                  r="22.5"
                  fill={isRed ? 'url(#xqPieceRed)' : 'url(#xqPieceBlack)'}
                  stroke={isSel ? '#087d71' : isRed ? '#b91c1c' : '#1e293b'}
                  strokeWidth={isSel ? '3.4' : '2.2'}
                />
                <circle
                  r="18.2"
                  fill="none"
                  stroke={isRed ? '#b91c1c' : '#334155'}
                  strokeWidth="1.2"
                />
                <text
                  y="9"
                  textAnchor="middle"
                  fontSize="25.5"
                  fontWeight="900"
                  fontFamily="'STKaiti', 'KaiTi', 'SimSun', serif"
                  fill={isRed ? '#b91c1c' : '#111827'}
                >
                  {pieceLabel(p)}
                </text>
                </g>
                {arrival?.captured&&<g className="xq-crack" pointerEvents="none">
                  <circle r="28" fill="none" stroke="#ffffbf" strokeWidth="5"/>
                  {Array.from({length:10},(_,k)=><path key={k} transform={'rotate('+k*36+')'} d="M0 -22 l-3 -13 4 -12 2 15 Z" fill={k%2?'#ffd336':'#ff5a13'}/>)}
                </g>}
              </g>
            );
          }),
        )}

        {/* Hint / X-Ray AI recommendation arrow */}
        {hintMove && (
          <line
            x1={cx(hintMove.from.c)}
            y1={cy(hintMove.from.r)}
            x2={cx(hintMove.to.c)}
            y2={cy(hintMove.to.r)}
            className="xq-hint" stroke="#0ea5e9"
            strokeWidth="4.5"
            strokeDasharray="10 5"
            markerEnd="url(#xqHintArrow)"
            pointerEvents="none"
            opacity="0.92"
          />
        )}
      </svg>
    </div>
  );
});
