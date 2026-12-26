import React from 'react';
import { tileLabel, tileSuit } from '../engine/tiles';
import type { Tile } from '../engine/types';

export interface MahjongTileProps {
  tile?: Tile;
  faceDown?: boolean;
  size?: 'normal' | 'compact' | 'tiny';
  selected?: boolean;
  isLastDraw?: boolean;
  tenpaiHint?: boolean;
  coachRecommend?: boolean;
  highlight?: boolean;
  onClick?: () => void;
}

const WAN_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const WIND_CHARS = ['東', '南', '西', '北'];

// Standard geometric dot coordinates in a 36x48 viewBox
const TONG_LAYOUTS: Record<number, Array<[number, number, string]>> = {
  1: [[18, 24, '#b91c1c']],
  2: [
    [18, 13, '#15803d'],
    [18, 35, '#1d4ed8'],
  ],
  3: [
    [10, 11, '#1d4ed8'],
    [18, 24, '#b91c1c'],
    [26, 37, '#15803d'],
  ],
  4: [
    [11, 13, '#1d4ed8'],
    [25, 13, '#15803d'],
    [11, 35, '#15803d'],
    [25, 35, '#1d4ed8'],
  ],
  5: [
    [10, 12, '#1d4ed8'],
    [26, 12, '#15803d'],
    [18, 24, '#b91c1c'],
    [10, 36, '#15803d'],
    [26, 36, '#1d4ed8'],
  ],
  6: [
    [11, 11, '#15803d'],
    [25, 11, '#15803d'],
    [11, 24, '#b91c1c'],
    [25, 24, '#b91c1c'],
    [11, 37, '#b91c1c'],
    [25, 37, '#b91c1c'],
  ],
  7: [
    [9, 10, '#15803d'],
    [18, 13, '#15803d'],
    [27, 16, '#15803d'],
    [11, 27, '#b91c1c'],
    [25, 27, '#b91c1c'],
    [11, 38, '#b91c1c'],
    [25, 38, '#b91c1c'],
  ],
  8: [
    [11, 9, '#1d4ed8'],
    [25, 9, '#1d4ed8'],
    [11, 19, '#1d4ed8'],
    [25, 19, '#1d4ed8'],
    [11, 29, '#1d4ed8'],
    [25, 29, '#1d4ed8'],
    [11, 39, '#1d4ed8'],
    [25, 39, '#1d4ed8'],
  ],
  9: [
    [9, 11, '#1d4ed8'],
    [18, 11, '#1d4ed8'],
    [27, 11, '#1d4ed8'],
    [9, 24, '#b91c1c'],
    [18, 24, '#b91c1c'],
    [27, 24, '#b91c1c'],
    [9, 37, '#15803d'],
    [18, 37, '#15803d'],
    [27, 37, '#15803d'],
  ],
};

// Standard bamboo stalk positions [x, y, height, color] in 36x48 viewBox
const TIAO_LAYOUTS: Record<number, Array<[number, number, number, string]>> = {
  2: [
    [18, 7, 15, '#15803d'],
    [18, 26, 15, '#1d4ed8'],
  ],
  3: [
    [18, 6, 15, '#15803d'],
    [11, 25, 16, '#1d4ed8'],
    [25, 25, 16, '#15803d'],
  ],
  4: [
    [11, 7, 15, '#1d4ed8'],
    [25, 7, 15, '#15803d'],
    [11, 26, 15, '#15803d'],
    [25, 26, 15, '#1d4ed8'],
  ],
  5: [
    [10, 7, 14, '#15803d'],
    [26, 7, 14, '#1d4ed8'],
    [18, 17, 14, '#b91c1c'],
    [10, 27, 14, '#1d4ed8'],
    [26, 27, 14, '#15803d'],
  ],
  6: [
    [9, 7, 15, '#15803d'],
    [18, 7, 15, '#15803d'],
    [27, 7, 15, '#15803d'],
    [9, 26, 15, '#1d4ed8'],
    [18, 26, 15, '#1d4ed8'],
    [27, 26, 15, '#1d4ed8'],
  ],
  7: [
    [18, 5, 12, '#b91c1c'],
    [9, 19, 12, '#15803d'],
    [18, 19, 12, '#1d4ed8'],
    [27, 19, 12, '#15803d'],
    [9, 32, 12, '#15803d'],
    [18, 32, 12, '#1d4ed8'],
    [27, 32, 12, '#15803d'],
  ],
  8: [
    [9, 6, 12, '#15803d'],
    [18, 6, 12, '#1d4ed8'],
    [27, 6, 12, '#15803d'],
    [13, 18, 12, '#b91c1c'],
    [23, 18, 12, '#b91c1c'],
    [9, 30, 12, '#1d4ed8'],
    [18, 30, 12, '#15803d'],
    [27, 30, 12, '#1d4ed8'],
  ],
  9: [
    [9, 5, 11, '#15803d'],
    [18, 5, 11, '#1d4ed8'],
    [27, 5, 11, '#b91c1c'],
    [9, 18, 11, '#15803d'],
    [18, 18, 11, '#1d4ed8'],
    [27, 18, 11, '#b91c1c'],
    [9, 31, 11, '#15803d'],
    [18, 31, 11, '#1d4ed8'],
    [27, 31, 11, '#b91c1c'],
  ],
};

function renderTongSvg(num: number) {
  if (num === 1) {
    // Classic ornate 1-dot lotus medallion
    return (
      <svg viewBox="0 0 36 48" className="mj-svg-art" aria-hidden="true">
        <circle cx="18" cy="24" r="13.5" fill="#14532d" stroke="#064e3b" strokeWidth="1.2" />
        <circle cx="18" cy="24" r="10.5" fill="#f8fafc" stroke="#1d4ed8" strokeWidth="1.5" strokeDasharray="3 2" />
        <circle cx="18" cy="24" r="6.8" fill="#1d4ed8" />
        <circle cx="18" cy="24" r="4" fill="#b91c1c" />
        <circle cx="18" cy="24" r="1.5" fill="#fde68a" />
      </svg>
    );
  }
  const dots = TONG_LAYOUTS[num] ?? [];
  const r = num <= 4 ? 5.6 : num <= 6 ? 4.8 : 3.9;
  return (
    <svg viewBox="0 0 36 48" className="mj-svg-art" aria-hidden="true">
      {dots.map(([cx, cy, color], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy} r={r} fill={color} />
          <circle cx={cx} cy={cy} r={r * 0.56} fill="none" stroke="#fffdf7" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={r * 0.24} fill="#fffdf7" />
        </g>
      ))}
    </svg>
  );
}

function renderTiaoSvg(num: number) {
  if (num === 1) {
    // Iconic stylized green & crimson 幺鸡 (sparrow)
    return (
      <svg viewBox="0 0 36 48" className="mj-svg-art" aria-hidden="true">
        {/* Tail feathers */}
        <path d="M18 33 L9 43 L14 39 L18 44 L22 39 L27 43 Z" fill="#15803d" />
        <path d="M18 34 L13 41 L18 38 L23 41 Z" fill="#b91c1c" />
        {/* Body & wings */}
        <ellipse cx="18" cy="26" rx="7.5" ry="9.5" fill="#15803d" />
        <ellipse cx="18" cy="27" rx="4.2" ry="6.2" fill="#d97706" opacity="0.88" />
        <path d="M10 21 Q7 27 12 31" fill="none" stroke="#065f46" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M26 21 Q29 27 24 31" fill="none" stroke="#065f46" strokeWidth="2.4" strokeLinecap="round" />
        {/* Head & crest */}
        <circle cx="18" cy="14" r="5.2" fill="#15803d" />
        <path d="M15 9 L18 4 L21 9 Z" fill="#b91c1c" />
        <circle cx="16.5" cy="13.2" r="1.1" fill="#fffdf7" />
        <circle cx="16.5" cy="13.2" r="0.55" fill="#0f172a" />
        {/* Beak */}
        <path d="M22.5 13 L27.5 15 L22.5 16.5 Z" fill="#dc2626" />
        {/* Feet */}
        <path d="M15 35 L13 38 M21 35 L23 38" stroke="#b45309" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  const stalks = TIAO_LAYOUTS[num] ?? [];
  return (
    <svg viewBox="0 0 36 48" className="mj-svg-art" aria-hidden="true">
      {stalks.map(([x, y, h, color], idx) => (
        <g key={idx}>
          <rect x={x - 2.3} y={y} width="4.6" height={h} rx="2" fill={color} />
          <line x1={x - 2.5} y1={y + h * 0.5} x2={x + 2.5} y2={y + h * 0.5} stroke="#fffdf7" strokeWidth="1.1" />
          <circle cx={x} cy={y + 1.5} r="0.8" fill="#fef3c7" opacity="0.65" />
        </g>
      ))}
    </svg>
  );
}

export const MahjongTile = React.memo(function MahjongTile({
  tile,
  faceDown = false,
  size = 'normal',
  selected = false,
  isLastDraw = false,
  tenpaiHint = false,
  coachRecommend = false,
  highlight = false,
  onClick,
}: MahjongTileProps) {
  const sizeClass = size === 'compact' ? 'compact' : size === 'tiny' ? 'tiny' : '';

  if (faceDown || !tile) {
    return (
      <div
        className={`mj-tile back ${sizeClass}`.trim()}
        aria-label="暗牌"
      />
    );
  }

  const suit = tileSuit(tile.kind);
  const num = tile.kind <= 26 ? (tile.kind % 9) + 1 : 0;
  const classes = [
    'mj-tile',
    sizeClass,
    selected ? 'selected' : '',
    isLastDraw ? 'last-draw' : '',
    highlight ? 'highlight' : '',
    coachRecommend ? 'coach-pick' : '',
    onClick ? 'interactive' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const renderFace = () => {
    if (size === 'tiny') {
      // Crisp micro-glyph at tiny scale for X-Ray peek strips & melds
      if (suit === 'wan') {
        return (
          <>
            <span className="mj-glyph-top" style={{ color: '#1f2937' }}>{WAN_NUMS[num - 1]}</span>
            <span className="mj-glyph-bot" style={{ color: '#b91c1c' }}>万</span>
          </>
        );
      }
      if (suit === 'tong') {
        return (
          <>
            <span className="mj-glyph-top" style={{ color: '#1d4ed8' }}>{num}</span>
            <span className="mj-glyph-bot" style={{ color: '#15803d' }}>筒</span>
          </>
        );
      }
      if (suit === 'tiao') {
        return (
          <>
            <span className="mj-glyph-top" style={{ color: '#15803d' }}>{num}</span>
            <span className="mj-glyph-bot" style={{ color: '#166534' }}>条</span>
          </>
        );
      }
      if (suit === 'wind') {
        return (
          <span className="mj-glyph-top" style={{ color: '#1e293b' }}>
            {WIND_CHARS[tile.kind - 27]}
          </span>
        );
      }
      if (tile.kind === 31) return <span className="mj-glyph-top" style={{ color: '#dc2626' }}>中</span>;
      if (tile.kind === 32) return <span className="mj-glyph-top" style={{ color: '#15803d' }}>發</span>;
      return <span className="mj-bai-frame" aria-hidden="true" />;
    }

    // Normal & compact sizes get gorgeous traditional SVG / serif artwork!
    if (suit === 'wan') {
      return (
        <div className="mj-wan-face">
          <span className="mj-wan-num">{WAN_NUMS[num - 1]}</span>
          <span className="mj-wan-char">萬</span>
        </div>
      );
    }
    if (suit === 'tong') return renderTongSvg(num);
    if (suit === 'tiao') return renderTiaoSvg(num);
    if (suit === 'wind') {
      return <span className="mj-serif-honor mj-color-wind">{WIND_CHARS[tile.kind - 27]}</span>;
    }
    if (tile.kind === 31) return <span className="mj-serif-honor mj-color-zhong">中</span>;
    if (tile.kind === 32) return <span className="mj-serif-honor mj-color-fa">發</span>;
    return <span className="mj-bai-frame ornate" aria-hidden="true" />;
  };

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      disabled={!onClick}
      aria-label={tileLabel(tile.kind)}
    >
      {coachRecommend && <span className="mj-coach-dot" aria-hidden="true">荐</span>}
      {!coachRecommend && tenpaiHint && (
        <span className="mj-tenpai-dot" aria-hidden="true">听</span>
      )}
      {renderFace()}
    </button>
  );
});
