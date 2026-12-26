import React from 'react';
import { isRedCard, rankLabel, suitSymbol } from '../engine/deck';
import type { Card } from '../engine/types';

export interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  selected?: boolean;
  dragging?: boolean;
  size?: 'normal' | 'compact' | 'tiny';
  dataCardId?: string;
}

export const PlayingCard = React.memo(function PlayingCard({
  card,
  faceDown = false,
  selected = false,
  dragging = false,
  size = 'normal',
  dataCardId,
}: PlayingCardProps) {
  const sizeClass = size === 'compact' ? 'compact' : size === 'tiny' ? 'tiny' : '';

  if (faceDown || !card) {
    return (
      <div
        className={`playing-card back ${sizeClass}`.trim()}
        aria-label="暗牌"
      />
    );
  }

  const red = isRedCard(card);
  const isJoker = card.suit === 'joker';
  const label = rankLabel(card.rank);
  const suit = suitSymbol(card.suit);

  return (
    <div
      className={`playing-card ${sizeClass} ${red ? 'red' : ''} ${selected ? 'selected' : ''} ${dragging ? 'dragging' : ''}`.trim()}
      data-card-id={dataCardId}
      aria-label={label}
    >
      <div className="card-corner">
        {isJoker ? (
          <span className="card-joker-text">
            {card.rank === 17 ? '大王' : '小王'}
          </span>
        ) : (
          <>
            <span className="card-rank">{label}</span>
            <span className="card-suit-sm">{suit}</span>
          </>
        )}
      </div>
      <div className="card-center-suit" aria-hidden="true">
        {isJoker ? (card.rank === 17 ? '♛' : '♚') : suit}
      </div>
    </div>
  );
});
