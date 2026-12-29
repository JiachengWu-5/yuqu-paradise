import type { MutableRefObject } from 'react';
import type { NavProps } from './Tools';
export interface MiniGameProps extends NavProps {
  daily?:import('../platform/daily').Challenge;
  balance: number;
  onGameReward: (won: boolean, score: number, deltaCoins: number) => void;
  cheatSignalRef?: MutableRefObject<(() => void) | null>;
}
