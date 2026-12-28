import { GameStreak } from './GameStreak';
import type { ReactNode } from 'react';
import { ChevronRight, Home, RotateCcw } from 'lucide-react';
import { Celebration } from './VfxOverlay';
import { SmallNote } from '../games/birds/Conservation';
import './mini.css';

export interface MiniResultProps {
  title: string;
  won: boolean;
  score: number;
  coins: number;
  summary: string;
  best?: number;
  onExit: () => void;
  onReplay: () => void;
  action?: string;
  illustration?: ReactNode;
}
export function MiniResult({
  title,
  won,
  score,
  coins,
  summary,
  best,
  onExit,
  onReplay,
  action,
  illustration,
}: MiniResultProps) {
  return (
    <div className="modal-backdrop mini-end" role="dialog" aria-label="本局结算" aria-modal>
      <Celebration won={won} />
      <div className="modal-card mini-result">
        {illustration ?? <img alt="" src={'./art/' + (won ? 'trophy' : 'mascot') + '.webp'} />}
        <div className="mini-score">
          <h2>{title}</h2>
          <div>
            <strong>{score.toLocaleString()}</strong> 分
          </div>
          <span>{summary}</span>
          <b>
            {best != null && '最佳 ' + Math.max(score, best).toLocaleString() + ' · '}
            {coins >= 0 ? '+' : ''}
            {coins} 积分
          </b>
          <GameStreak />
        </div>
        <SmallNote />
        <div className="mini-actions">
          <button type="button" data-dismiss className="btn" onClick={onExit}>
            <Home />
            大厅
          </button>
          <button type="button" className="btn btn-gold" onClick={onReplay}>
            {action ? <ChevronRight /> : <RotateCcw />}
            {action || '再来一局'}
          </button>
        </div>
      </div>
    </div>
  );
}
