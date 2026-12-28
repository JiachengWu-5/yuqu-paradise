import { memo } from 'react';
import { BirdIcon } from '../../birds/BirdIcon';
import {
  SPIDER_RANK_LABELS,
  SPIDER_SUIT_SYMBOLS,
  type SpiderCard,
  type SpiderSuit,
} from '../engine/spiderEngine';

import { suitPaths } from '../../../ui/SuitMark';

// Centre positions in a 100 × 140 card. Leave the top and bottom 30 units
// clear for the two indices even at the highest possible pip density.
const positions: Record<number, number[][]> = {
  2: [[], [45, 95], []],
  3: [[], [43, 70, 97], []],
  4: [[45, 95], [], [45, 95]],
  5: [[45, 95], [70], [45, 95]],
  6: [[43, 70, 97], [], [43, 70, 97]],
  7: [[43, 70, 97], [56.5], [43, 70, 97]],
  8: [
    [43, 70, 97],
    [56.5, 83.5],
    [43, 70, 97],
  ],
  9: [[40, 60, 80, 100], [70], [40, 60, 80, 100]],
  10: [
    [40, 60, 80, 100],
    [50, 90],
    [40, 60, 80, 100],
  ],
};

function Mark({ suit }: { suit: SpiderSuit }) {
  return (
    <svg viewBox="-10 -10 20 20" aria-hidden="true" fill="currentColor">
      <path d={suitPaths[SPIDER_SUIT_SYMBOLS[suit]]} />
    </svg>
  );
}
function Pips({ rank, suit }: { rank: number; suit: SpiderSuit }) {
  const scale = rank >= 9 ? 0.76 : rank >= 6 ? 0.85 : rank >= 4 ? 0.96 : 1.07;
  return (
    <svg className="sp-pips" aria-hidden="true" viewBox="0 0 100 140" fill="currentColor">
      {positions[rank].map((col, x) =>
        col.map((y) => (
          <path
            key={x + '-' + y}
            d={suitPaths[SPIDER_SUIT_SYMBOLS[suit]]}
            transform={
              'translate(' +
              (27 + x * 23) +
              ' ' +
              y +
              ') rotate(' +
              (y > 70 ? 180 : 0) +
              ') scale(' +
              scale +
              ')'
            }
          />
        )),
      )}
    </svg>
  );
}

export const SpiderFace = memo(function SpiderFace({
  card,
  peek = false,
}: {
  card: SpiderCard;
  peek?: boolean;
}) {
  const rank = SPIDER_RANK_LABELS[card.rank];
  if (!card.faceUp)
    return (
      <span className="sp-back">
        {peek && (
          <b>
            {rank}
            {SPIDER_SUIT_SYMBOLS[card.suit]}
          </b>
        )}
      </span>
    );
  return (
    <>
      <b className="sp-index">
        {rank}
        <Mark suit={card.suit} />
      </b>
      {card.rank > 10 ? (
        <span className="sp-honor">
          <BirdIcon id={13 - card.rank} />
        </span>
      ) : card.rank === 1 ? (
        <span className="sp-ace">
          <Mark suit={card.suit} />
        </span>
      ) : (
        <Pips rank={card.rank} suit={card.suit} />
      )}
      <b className="sp-index inverted">
        {rank}
        <Mark suit={card.suit} />
      </b>
    </>
  );
});
