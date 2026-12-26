import React, { useMemo } from 'react';
import { buildCardCounter } from '../engine/cardCounter';
import { rankShortLabel } from '../engine/deck';
import { COUNTER_RANKS_DESC, type Card } from '../engine/types';

export interface CardCounterBarProps {
  myHand: Card[];
  playedCards: Card[];
}

export const CardCounterBar = React.memo(function CardCounterBar({
  myHand,
  playedCards,
}: CardCounterBarProps) {
  const counter = useMemo(
    () => buildCardCounter(myHand, playedCards),
    [myHand, playedCards],
  );

  return (
    <div className="card-counter-bar" aria-label="记牌器">
      {COUNTER_RANKS_DESC.map((rank) => {
        const count = counter.remaining[rank];
        const isZero = count === 0;
        const isBombWarn = rank <= 15 && count === 4;
        return (
          <div
            key={rank}
            className={`counter-cell ${isZero ? 'zero' : ''} ${isBombWarn ? 'bomb-warn' : ''}`}
          >
            <span className="counter-rank">{rankShortLabel(rank)}</span>
            <span className="counter-num">{count}</span>
          </div>
        );
      })}
    </div>
  );
});
