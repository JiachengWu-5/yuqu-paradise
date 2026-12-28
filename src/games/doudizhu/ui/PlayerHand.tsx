import React, { useEffect, useRef, useState } from 'react';
import type { Card } from '../engine/types';
import { PlayingCard } from './PlayingCard';

export interface PlayerHandProps {
  cards: Card[];
  selectedIds: Set<string>;
  onToggleCardIds: (ids: string[]) => void;
  disabled?: boolean;
}

/**
 * Landscape overlapping card strip with smooth pointer slide-to-select (滑动连选).
 * Uses zero rAF loops; sizing updates only on resize or card count change.
 */
export const PlayerHand = React.memo(function PlayerHand({
  cards,
  selectedIds,
  onToggleCardIds,
  disabled = false,
}: PlayerHandProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [{ width: containerWidth, height }, measure] = useState({ width: 740, height: 390 });
  const dragStartIdxRef = useRef<number | null>(null);
  const dragRangeRef = useRef<[number, number] | null>(null);
  const [dragPreview, setDragPreview] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => measure({ width: el.clientWidth, height: window.innerHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  // Dynamically compute card step so up to 20 enlarged cards always fit cleanly in landscape width
  const cardWidth = Math.round(Math.min(99, height * 0.178, containerWidth * 0.094));
  const maxTrackWidth = Math.max(260, containerWidth - 12);
  const step =
    cards.length <= 1
      ? cardWidth
      : Math.min(Math.round(cardWidth * 0.7), Math.floor((maxTrackWidth - cardWidth) / (cards.length - 1)));

  const findCardIndexAtPoint = (clientX: number, clientY: number): number | null => {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    const cardEl = (el as HTMLElement).closest?.('[data-card-id]') as HTMLElement | null;
    if (!cardEl) return null;
    const id = cardEl.dataset.cardId;
    if (!id) return null;
    const idx = cards.findIndex((c) => c.id === id);
    return idx >= 0 ? idx : null;
  };

  const updatePreview = (startIdx: number, endIdx: number) => {
    const lo = Math.min(startIdx, endIdx);
    const hi = Math.max(startIdx, endIdx);
    dragRangeRef.current = [lo, hi];
    const next = new Set<string>();
    for (let i = lo; i <= hi; i++) {
      next.add(cards[i].id);
    }
    setDragPreview(next);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || disabled || cards.length === 0) return;
    const idx = findCardIndexAtPoint(e.clientX, e.clientY);
    if (idx === null) return;
    dragStartIdxRef.current = idx;
    updatePreview(idx, idx);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || dragStartIdxRef.current === null) return;
    const idx = findCardIndexAtPoint(e.clientX, e.clientY);
    if (idx === null) return;
    updatePreview(dragStartIdxRef.current, idx);
  };

  const finishDrag = () => {
    const range = dragRangeRef.current;
    dragStartIdxRef.current = null;
    dragRangeRef.current = null;
    setDragPreview(new Set());
    if (!range) return;
    const [lo, hi] = range;
    const ids = cards.slice(lo, hi + 1).map((c) => c.id);
    onToggleCardIds(ids);
  };

  return (
    <div
      ref={containerRef}
      className="hand-zone"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      style={
        {
          '--cw': cardWidth + 'px',
          '--ch': Math.round(cardWidth * 1.43) + 'px',
          '--step': step + 'px',
        } as React.CSSProperties
      }
      onPointerUp={(e) => {
        if (e.isPrimary) finishDrag();
      }}
      onPointerCancel={() => {
        dragRangeRef.current = null;
        finishDrag();
      }}
    >
      <div className="hand-track">
        {cards.map((card, i) => {
          const isLast = i === cards.length - 1;
          const slotWidth = isLast ? cardWidth : step;
          return (
            <div
              key={card.id}
              className="hand-card-slot"
              style={{ width: slotWidth, zIndex: i + 1, animationDelay: i * 15 + 'ms' }}
            >
              <PlayingCard
                card={card}
                dataCardId={card.id}
                selected={selectedIds.has(card.id)}
                dragging={dragPreview.has(card.id)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
});
