import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  chooseXiangqiAiMove,
  createInitialXiangqiState,
  findBestHintMove,
  generateLegalMoves,
  xiangqiReducer,
  type XqMove,
  type XqPos,
  type XqState,
} from '../engine';
import { triggerHaptic } from '../../../platform/nativeBridge';
import { powerManager } from '../../../platform/powerManager';
import { soundEngine } from '../../../platform/soundEngine';
import type { AppSettings } from '../../../platform/types';

export interface UseXiangqiGameReturn {
  state: XqState;
  selectedPos: XqPos | null;
  legalTargets: XqPos[];
  hintMove: XqMove | null;
  evalScore: number;
  banner: string | null;
  startMatch: () => void;
  resetToLobby: () => void;
  clickSquare: (pos: XqPos) => void;
  requestHint: () => void;
  undoMove: () => void;
  resign: () => void;
}

export function useXiangqiGame(
  settings: AppSettings,
  onMatchFinished: (state: XqState) => void,
): UseXiangqiGameReturn {
  const [state, dispatch] = useReducer(
    xiangqiReducer,
    undefined,
    () =>
      createInitialXiangqiState({
        difficulty: settings.difficulty,
        baseScore: settings.baseScore,
        cheatMultiplier: settings.cheats.multiplierBoost,
      }),
  );

  const [selectedPos, setSelectedPos] = useState<XqPos | null>(null);
  const [manualHint, setManualHint] = useState<XqMove | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [isBackgrounded, setIsBackgrounded] = useState(() =>
    powerManager.isBackgrounded(),
  );

  const recordedMatchIdRef = useRef(-1);
  const lastBannerRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return powerManager.subscribe((bg) => {
      setIsBackgrounded(bg);
      if (bg) soundEngine.suspendNow();
    });
  }, []);

  useEffect(() => {
    dispatch({
      type: 'SET_CHEAT_MULTIPLIER',
      multiplier: settings.cheats.multiplierBoost,
    });
  }, [settings.cheats.multiplierBoost]);

  useEffect(() => {
    if (state.lastBanner && state.lastBanner !== lastBannerRef.current) {
      lastBannerRef.current = state.lastBanner;
      setBanner(state.lastBanner);
      if (state.lastBanner.includes('将军') || state.lastBanner.includes('绝杀')) {
        soundEngine.playCheck();
      }
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setBanner(null), 1500);
    } else if (!state.lastBanner) {
      lastBannerRef.current = null;
    }
  }, [state.lastBanner, state.history.length]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setSelectedPos(null);
    setManualHint(null);
  }, [state.turn, state.matchId, state.history.length]);

  useEffect(() => {
    if (
      state.phase === 'finished' &&
      state.settlement &&
      recordedMatchIdRef.current !== state.matchId
    ) {
      recordedMatchIdRef.current = state.matchId;
      if (state.settlement.winner === 'red') soundEngine.playWin();
      else soundEngine.playLose();
      onMatchFinished(state);
    }
  }, [state, onMatchFinished]);

  // Black AI turn
  useEffect(() => {
    if (isBackgrounded || state.phase !== 'playing' || state.turn !== 'black') {
      return;
    }
    const delayMs =
      settings.powerMode === 'standard'
        ? 450
        : settings.powerMode === 'eco'
          ? 260
          : 200;

    const timer = window.setTimeout(() => {
      const mv = chooseXiangqiAiMove(state, 'black', {
        freezeAi: settings.cheats.xqFreezeAi,
      });
      if (mv) {
        soundEngine.playChessClack();
        dispatch({ type: 'MAKE_MOVE', from: mv.from, to: mv.to });
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [state, isBackgrounded, settings.powerMode, settings.cheats.xqFreezeAi]);

  const legalMovesForRed = useMemo(() => {
    if (state.phase !== 'playing' || state.turn !== 'red') return [];
    return generateLegalMoves(state.board, 'red');
  }, [state.phase, state.turn, state.board]);

  const legalTargets = useMemo(() => {
    if (!selectedPos) return [];
    return legalMovesForRed
      .filter((m) => m.from.r === selectedPos.r && m.from.c === selectedPos.c)
      .map((m) => m.to);
  }, [legalMovesForRed, selectedPos]);

  const autoAnalysis = useMemo(() => {
    if (
      !settings.cheats.xrayVision ||
      state.phase !== 'playing' ||
      state.turn !== 'red'
    ) {
      return { move: null, evalScore: 0 };
    }
    return findBestHintMove(state.board, 'red');
  }, [settings.cheats.xrayVision, state.phase, state.turn, state.board]);

  const startMatch = useCallback(() => {
    setSelectedPos(null);
    setManualHint(null);
    setBanner(null);
    lastBannerRef.current = null;
    soundEngine.playChessClack();
    dispatch({
      type: 'START_MATCH',
      config: {
        difficulty: settings.difficulty,
        baseScore: settings.baseScore,
        cheatMultiplier: settings.cheats.multiplierBoost,
      },
    });
  }, [settings.difficulty, settings.baseScore, settings.cheats.multiplierBoost]);

  const resetToLobby = useCallback(() => {
    dispatch({ type: 'RESET_TO_LOBBY' });
  }, []);

  const clickSquare = useCallback(
    (pos: XqPos) => {
      if (state.phase !== 'playing' || state.turn !== 'red') return;
      const piece = state.board[pos.r][pos.c];

      // Move if clicking a legal destination for currently selected piece
      if (selectedPos) {
        const isTarget = legalTargets.some((t) => t.r === pos.r && t.c === pos.c);
        if (isTarget) {
          soundEngine.playChessClack();
          triggerHaptic('light', settings.hapticsEnabled, settings.powerMode);
          dispatch({ type: 'MAKE_MOVE', from: selectedPos, to: pos });
          return;
        }
      }

      // Select own red piece
      if (piece && piece.side === 'red') {
        soundEngine.playSelectTick();
        setSelectedPos(pos);
      } else {
        setSelectedPos(null);
      }
    },
    [state.phase, state.turn, state.board, selectedPos, legalTargets, settings.hapticsEnabled, settings.powerMode],
  );

  const requestHint = useCallback(() => {
    if (state.phase !== 'playing' || state.turn !== 'red') return;
    const { move } = findBestHintMove(state.board, 'red');
    if (move) {
      soundEngine.playSelectTick();
      setManualHint(move);
      setSelectedPos(move.from);
    }
  }, [state.phase, state.turn, state.board]);

  const undoMove = useCallback(() => {
    soundEngine.playPass();
    dispatch({ type: 'UNDO_MOVE' });
  }, []);

  const resign = useCallback(() => {
    dispatch({ type: 'RESIGN' });
  }, []);

  return {
    state,
    selectedPos,
    legalTargets,
    hintMove: manualHint ?? autoAnalysis.move,
    evalScore: autoAnalysis.evalScore,
    banner,
    startMatch,
    resetToLobby,
    clickSquare,
    requestHint,
    undoMove,
    resign,
  };
}
