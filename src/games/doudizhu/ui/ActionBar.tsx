import React from 'react';
import type { Combo, DoubleChoice, Phase, ScoringMode } from '../engine/types';

export interface ActionBarProps {
  phase: Phase;
  isPlayerTurn: boolean;
  highestBid: 0 | 1 | 2 | 3;
  isPlayerLeading: boolean;
  hasSelection: boolean;
  selectedCombo: Combo | null;
  selectedBonusPoints: number;
  scoringMode: ScoringMode;
  canPlaySelected: boolean;
  autoPlay: boolean;
  playerDoubleChosen: DoubleChoice | null;
  onBid: (score: 0 | 1 | 2 | 3) => void;
  onDouble: (choice: DoubleChoice) => void;
  onPass: () => void;
  onHint: () => void;
  onClear: () => void;
  onPlay: () => void;
}

export const ActionBar = React.memo(function ActionBar({
  phase,
  isPlayerTurn,
  highestBid,
  isPlayerLeading,
  hasSelection,
  selectedCombo,
  selectedBonusPoints,
  scoringMode,
  canPlaySelected,
  autoPlay,
  playerDoubleChosen,
  onBid,
  onDouble,
  onPass,
  onHint,
  onClear,
  onPlay,
}: ActionBarProps) {
  if (phase === 'bidding') {
    if (!isPlayerTurn) {
      return (
        <div className="action-controls">
          <span className="center-status-pill">等待 AI 叫分…</span>
        </div>
      );
    }
    return (
      <div className="action-controls">
        <button type="button" className="btn btn-ghost" onClick={() => onBid(0)}>
          不叫
        </button>
        <button
          type="button"
          className="btn btn-green"
          disabled={highestBid >= 1}
          onClick={() => onBid(1)}
        >
          1 分
        </button>
        <button
          type="button"
          className="btn btn-amber"
          disabled={highestBid >= 2}
          onClick={() => onBid(2)}
        >
          2 分
        </button>
        <button
          type="button"
          className="btn btn-gold"
          disabled={highestBid >= 3}
          onClick={() => onBid(3)}
        >
          3 分
        </button>
      </div>
    );
  }

  if (phase === 'doubling') {
    if (playerDoubleChosen !== null || !isPlayerTurn) {
      return (
        <div className="action-controls">
          <span className="center-status-pill">等待加倍确认…</span>
        </div>
      );
    }
    return (
      <div className="action-controls">
        <button type="button" className="btn btn-ghost" onClick={() => onDouble(1)}>
          不加倍
        </button>
        <button type="button" className="btn btn-amber" onClick={() => onDouble(2)}>
          加倍 ×2
        </button>
        <button type="button" className="btn btn-gold" onClick={() => onDouble(4)}>
          超级加倍 ×4
        </button>
      </div>
    );
  }

  if (phase === 'playing') {
    if (autoPlay) {
      return (
        <div className="action-controls">
          <span className="center-status-pill">托管出牌中…</span>
        </div>
      );
    }
    if (!isPlayerTurn) {
      return (
        <div className="action-controls">
          <span className="center-status-pill">等待对手出牌…</span>
        </div>
      );
    }

    const previewText = selectedCombo
      ? `${selectedCombo.label}${
          scoringMode === 'dual' && selectedBonusPoints > 0
            ? ` · +${selectedBonusPoints}分`
            : ''
        }${
          selectedCombo.type === 'bomb' || selectedCombo.type === 'rocket'
            ? ' · 倍率×2'
            : ''
        }`
      : hasSelection
        ? '牌型不合法或未大过上家'
        : null;

    return (
      <div className="action-controls">
        {previewText && (
          <span
            className={`combo-preview-pill ${selectedCombo ? 'valid' : 'invalid'}`}
          >
            {previewText}
          </span>
        )}
        <button
          type="button"
          className="btn btn-ghost"
          disabled={isPlayerLeading}
          onClick={onPass}
        >
          不出
        </button>
        <button type="button" className="btn btn-amber" onClick={onHint}>
          提示
        </button>
        {hasSelection && (
          <button type="button" className="btn btn-ghost" onClick={onClear}>
            重选
          </button>
        )}
        <button
          type="button"
          className={`btn btn-gold ${canPlaySelected ? 'btn-play-ready' : ''}`}
          disabled={!canPlaySelected}
          onClick={onPlay}
        >
          出牌
        </button>
      </div>
    );
  }

  return <div className="action-controls" />;
});
