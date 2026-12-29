import type { AppSettings, CheatSettings } from '../platform/types';
import { useCallback, useEffect } from 'react';

/** Shared start/reset wiring for lobby card-game sessions. */
export function useCardGameSession(
  startMatch: () => void,
  resetToLobby: () => void,
  onExitToLobby: () => void,
) {
  useEffect(() => {
    startMatch();
    // Sessions start exactly once when the table mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return useCallback(() => {
    resetToLobby();
    onExitToLobby();
  }, [resetToLobby, onExitToLobby]);
}

export interface SessionProps {
  paused: boolean;
  settings: AppSettings;
  balance: number;
  trainerOpen: boolean;
  onCloseTrainer: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateCheats: (patch: Partial<CheatSettings>) => void;
  onSetBalance: (newBalance: number) => void;
  onExitToLobby: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}
