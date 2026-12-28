import React from 'react';
import type { Card, Difficulty, DoubleChoice, Role, SeatActionTag } from '../engine/types';
import { Avatar } from '../../../ui/Tools';
import { PlayingCard } from './PlayingCard';

export interface OpponentSeatProps {
  side: 'left' | 'right';
  name: string;
  bird: number;
  role: Role | null;
  difficulty: Difficulty;
  cardCount: number;
  doubleChoice: DoubleChoice | null;
  isActive: boolean;
  lastAction: SeatActionTag;
  peekCards?: Card[];
  frozen?: boolean;
}

const DIFF_LABEL: Record<Difficulty, string> = {
  easy: '新手',
  medium: '进阶',
  hard: '大师',
};

export const OpponentSeat = React.memo(function OpponentSeat({
  side,
  name,
  bird,
  role,
  difficulty,
  cardCount,
  doubleChoice,
  isActive,
  lastAction,
  peekCards,
  frozen = false,
}: OpponentSeatProps) {
  const isDanger = cardCount > 0 && cardCount <= 3;

  return (
    <div className={`opponent-zone ${side}`}>
      <div className={`seat-badge ${isActive ? 'active' : ''}`}>
        <Avatar seat={side === 'left' ? 2 : 1} bird={bird} lead={role === 'landlord'} />
        <div className="seat-meta">
          <div className="seat-name-row">
            <span>{name.replace('AI', '')}</span>
            <small className={role ?? ''}>
              {role === 'landlord' ? '领队' : role ? '搭档' : DIFF_LABEL[difficulty]}
            </small>
            {frozen && <span className="cheat-mini-tag">定</span>}
          </div>
          <div className="seat-sub-row">
            <span className={`count-pill ${isDanger ? 'warn' : ''}`}>
              {cardCount} 张{cardCount === 1 ? ' 报单' : cardCount === 2 ? ' 报双' : ''}
            </span>
            {doubleChoice && doubleChoice > 1 && <span className="mult-tag">×{doubleChoice}</span>}
          </div>
        </div>
      </div>

      {/* X-Ray peek strip when cheat enabled */}
      {peekCards && peekCards.length > 0 && (
        <div className="xray-strip" aria-label={`${name}手牌透视`}>
          {peekCards.map((c) => (
            <PlayingCard key={c.id} card={c} size="tiny" />
          ))}
        </div>
      )}

      <div key={JSON.stringify(lastAction)} className="seat-action-bubble">
        {lastAction.kind === 'bid' && (
          <span className="action-text-pill">
            {lastAction.score === 0 ? '不叫' : `叫 ${lastAction.score} 分`}
          </span>
        )}
        {lastAction.kind === 'double' && (
          <span className="action-text-pill">
            {lastAction.choice === 1 ? '不加倍' : lastAction.choice === 2 ? '加倍 ×2' : '超级加倍 ×4'}
          </span>
        )}
        {lastAction.kind === 'pass' && <span className="action-text-pill">不出</span>}
        {lastAction.kind === 'play' && (
          <span className="action-text-pill">
            {lastAction.combo.label} · {lastAction.combo.cards.length} 张
          </span>
        )}
      </div>
    </div>
  );
});
