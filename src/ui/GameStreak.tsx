import { createContext, useContext } from 'react';
import { Flame } from 'lucide-react';
import type { WinStreak } from '../platform/types';
import './streak.css';

export const GameStreakContext = createContext<WinStreak | undefined | null>(null);

export function GameStreak() {
  const stats = useContext(GameStreakContext);
  if (stats === null) return null;
  const current = stats?.currentStreak ?? 0;
  const best = stats?.maxStreak ?? 0;
  return (
    <div className="game-streak" data-active={current > 0} role="status" aria-atomic="true">
      <Flame aria-hidden />
      <span>当前 {current} 连胜</span>
      <span>最高 {best} 连胜</span>
    </div>
  );
}
