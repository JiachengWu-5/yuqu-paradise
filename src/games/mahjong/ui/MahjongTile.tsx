import React from 'react';
import { tileLabel, tileShortGlyph, tileSuit } from '../engine/tiles';
import type { Tile } from '../engine/types';

export interface MahjongTileProps {
  tile?: Tile;
  faceDown?: boolean;
  size?: 'normal' | 'compact' | 'tiny';
  selected?: boolean;
  isLastDraw?: boolean;
  tenpaiHint?: boolean;
  highlight?: boolean;
  onClick?: () => void;
}

export const MahjongTile = React.memo(function MahjongTile({
  tile,
  faceDown = false,
  size = 'normal',
  selected = false,
  isLastDraw = false,
  tenpaiHint = false,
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
  const { top, bot } = tileShortGlyph(tile.kind);
  const colorClass =
    suit === 'wan'
      ? 'suit-wan'
      : suit === 'tong'
        ? 'suit-tong'
        : suit === 'tiao'
          ? 'suit-tiao'
          : suit === 'wind'
            ? 'suit-wind'
            : tile.kind === 31
              ? 'suit-zhong'
              : tile.kind === 32
                ? 'suit-fa'
                : 'suit-bai';

  const classes = [
    'mj-tile',
    sizeClass,
    colorClass,
    selected ? 'selected' : '',
    isLastDraw ? 'last-draw' : '',
    highlight ? 'highlight' : '',
    onClick ? 'interactive' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      disabled={!onClick}
      aria-label={tileLabel(tile.kind)}
    >
      {tenpaiHint && <span className="mj-tenpai-dot" aria-hidden="true">听</span>}
      {tile.kind === 33 ? (
        <span className="mj-bai-frame" aria-hidden="true" />
      ) : (
        <>
          <span className="mj-glyph-top">{top}</span>
          {bot && <span className="mj-glyph-bot">{bot}</span>}
        </>
      )}
    </button>
  );
});
