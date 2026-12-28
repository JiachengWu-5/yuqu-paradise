import {BirdIcon} from '../../birds/BirdIcon';
import { ArrowRightLeft, Ban, Shuffle } from 'lucide-react';
import React from 'react';
import { unoCardFullName, unoValueLabel } from '../engine/deck';
import type { UnoCard as UnoCardData } from '../engine/types';

export interface UnoCardProps {
  card?: UnoCardData;
  faceDown?: boolean;
  size?: 'normal' | 'compact' | 'tiny';
  playable?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
}

export const UnoCard = React.memo(function UnoCard({
  card,
  faceDown = false,
  size = 'normal',
  playable = false,
  dimmed = false,
  onClick,
}: UnoCardProps) {
  const sizeClass = size === 'compact' ? 'compact' : size === 'tiny' ? 'tiny' : '';

  if (faceDown || !card) {
    return (
      <div className={`uno-card back ${sizeClass}`.trim()} aria-label="UNO暗牌">
        <span className="uno-oval">
          <BirdIcon id={1}/>
        </span>
      </div>
    );
  }

  const label = card.value === 'wild' ? <Shuffle/> : card.value === 'reverse' ? <ArrowRightLeft/> :
    card.value === 'skip' ? <Ban/> : unoValueLabel(card.value);
  const colorClass = `uno-${card.color}`;
  const isWild = card.color === 'wild';
  const classes = [
    'uno-card',
    sizeClass,
    colorClass,
    playable ? 'playable' : '',
    dimmed ? 'dimmed' : '',
    onClick ? 'interactive' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      disabled={!onClick || dimmed}
      aria-label={unoCardFullName(card)}
    >
      <span className="uno-corner top">{label}</span>
      <span className={`uno-oval ${isWild ? 'rainbow' : ''}`}>
        <span className="uno-center-val">{label}</span>
      </span>
      <span className="uno-corner bot">{label}</span>
    </button>
  );
});
