import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  boardToHashKey,
  chooseXiangqiAiMoveWithInfo,
  createInitialXiangqiState,
  findBestHintMove,
  generateLegalMoves,
  xiangqiReducer,
  type XiangqiAiDecision,
  type XqMove,
  type XqPos,
  type XqState,
} from '../engine';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { powerManager } from '../../../platform/powerManager';
import { soundEngine } from '../../../platform/soundEngine';
import type { AppSettings, XiangqiLevel } from '../../../platform/types';
import type { VfxEvent } from '../../../ui/VfxOverlay';

export interface UseXiangqiGameReturn {
  state: XqState;
  selectedPos: XqPos | null;
  legalTargets: XqPos[];
  hintMove: XqMove | null;
  evalScore: number;
  banner: string | null;
  vfxEvent: VfxEvent | null;
  aiThinking: boolean;
  lastAiInfo: { depth: number; nodes: number; fromBook: boolean } | null;
  startMatch: () => void;
  resetToLobby: () => void;
  clickSquare: (pos: XqPos) => void;
  requestHint: () => void;
  undoMove: () => void;
  resign: () => void;
}

function buildHistoryKeys(state: XqState): string[] {
  return state.history.map(
    (h) => `${h.move.from.r},${h.move.from.c}-${h.move.to.r},${h.move.to.c}`,
  );
}

function buildRecentHashes(state: XqState): string[] {
  return state.history.slice(-10).map((h) => boardToHashKey(h.board, h.turn));
}

export function useXiangqiGame(
  settings: AppSettings,
  onMatchFinished: (state: XqState) => void,
  paused = false,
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
  const [vfxEvent, setVfxEvent] = useState<VfxEvent | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [lastAiInfo, setLastAiInfo] = useState<{
    depth: number;
    nodes: number;
    fromBook: boolean;
  } | null>(null);
  const [isBackgrounded, setIsBackgrounded] = useState(() =>
    powerManager.isBackgrounded(),
  );

  const recordedMatchIdRef = useRef(-1);
  const lastBannerRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const vfxTimerRef = useRef<number | null>(null);
  const vfxIdRef = useRef(0);
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);

  const emitVfx = useCallback(
    (kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string, ms = 900) => {
      if (vfxTimerRef.current !== null) window.clearTimeout(vfxTimerRef.current);
      vfxIdRef.current += 1;
      setVfxEvent({ id: vfxIdRef.current, kind, title, subtitle, accent });
      vfxTimerRef.current = window.setTimeout(() => setVfxEvent(null), ms);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      if (vfxTimerRef.current !== null) window.clearTimeout(vfxTimerRef.current);
    };
  }, []);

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
    const stamp=state.history.length+':'+state.lastBanner;
    if (state.lastBanner && stamp !== lastBannerRef.current) {
      lastBannerRef.current = stamp;
      setBanner(state.lastBanner);
      if (state.lastBanner.includes('绝杀')) {
        soundEngine.playHuFanfare();
        triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
        emitVfx('mj_hu', '绝杀!', state.lastBanner, '#ef4444', 1400);
      } else if (state.lastBanner.includes('将军')) {
        soundEngine.playCheck();
        triggerHapticPattern('check', settings.hapticsEnabled, settings.powerMode);
        emitVfx('capture', '将军!', undefined, '#ef4444', 900);
      } else if (state.lastBanner.startsWith('吃 ')) {
        triggerHapticPattern('capture', settings.hapticsEnabled, settings.powerMode);
        soundEngine.playTileClack();
      }
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setBanner(null), 1500);
    } else if (!state.lastBanner) {
      lastBannerRef.current = null;
      setBanner(null);
    }
  }, [state.lastBanner, state.history.length, settings.hapticsEnabled, settings.powerMode, emitVfx]);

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

  // Search off the UI thread at the higher levels. A WebView can accept the
  // constructor and fail later while loading the worker module.
  useEffect(() => {
    if (isBackgrounded || paused || state.phase !== 'playing' || state.turn !== 'black') {
      setAiThinking(false);
      return;
    }

    const level: XiangqiLevel = settings.xiangqiLevel ?? 3;
    const delayMs =
      settings.powerMode === 'standard'
        ? 475
        : settings.powerMode === 'eco'
          ? 180
          : 150;

    let cancelled = false;
    let cancelSearch: (() => void) | null = null;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const historyKeys = buildHistoryKeys(state);
      const recentHashes = buildRecentHashes(state);
      const opts = {
        level,
        freezeAi: settings.cheats.xqFreezeAi,
        historyKeys,
        recentHashes,
      };

      const applyResult = (res: XiangqiAiDecision) => {
        if (cancelled) return;
        setAiThinking(false);
        setLastAiInfo({
          depth: res.depthReached,
          nodes: res.nodes,
          fromBook: res.fromBook,
        });
        if (res.move) {
          soundEngine.playChessClack();
          dispatch({ type: 'MAKE_MOVE', from: res.move.from, to: res.move.to });
        }
      };

      const useWorker =
        level >= 4 && !settings.cheats.xqFreezeAi && typeof Worker !== 'undefined';

      if (useWorker) {
        try {
          if (!workerRef.current) {
            workerRef.current = new Worker(
              new URL('../engine/aiWorker.ts', import.meta.url),
              { type: 'module' },
            );
          }
          const myReqId = ++reqIdRef.current;
          setAiThinking(true);
          const worker = workerRef.current;
          let settled = false;
          const detach = (stop: boolean) => {
            settled = true;
            window.clearTimeout(watchdog);
            worker.removeEventListener('message', handleMsg);
            worker.removeEventListener('error', fallback);
            worker.removeEventListener('messageerror', fallback);
            if (stop && workerRef.current === worker) {
              worker.terminate();
              workerRef.current = null;
            }
            cancelSearch = null;
          };
          const fallback = (event?: Event) => {
            event?.preventDefault();
            if (settled || cancelled) return;
            detach(true);
            applyResult(chooseXiangqiAiMoveWithInfo(state, 'black', { ...opts, timeBudgetMs: 150 }));
          };
          const handleMsg = (e: MessageEvent<{ reqId: number; result: XiangqiAiDecision }>) => {
            if (settled || cancelled || e.data.reqId !== myReqId) return;
            detach(false);
            applyResult(e.data.result);
          };
          const watchdog = window.setTimeout(fallback, 4500);
          cancelSearch = () => detach(true);
          worker.addEventListener('message', handleMsg);
          worker.addEventListener('error', fallback);
          worker.addEventListener('messageerror', fallback);
          worker.postMessage({
            reqId: myReqId,
            board: state.board,
            difficulty: state.difficulty,
            side: 'black',
            options: opts,
          });
          return;
        } catch {
          cancelSearch?.();
        }
      }

      const res = chooseXiangqiAiMoveWithInfo(state, 'black', opts);
      applyResult(res);
    }, delayMs);

    return () => {
      cancelled = true;
      cancelSearch?.();
      window.clearTimeout(timer);
      setAiThinking(false);
    };
  }, [
    state,
    isBackgrounded,
    paused,
    settings.powerMode,
    settings.xiangqiLevel,
    settings.cheats.xqFreezeAi,
  ]);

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
    return findBestHintMove(state.board, 'red', buildHistoryKeys(state));
  }, [settings.cheats.xrayVision, state.phase, state.turn, state.board, state.history.length]);

  const startMatch = useCallback(() => {
    setSelectedPos(null);
    setManualHint(null);
    setBanner(null);
    setLastAiInfo(null);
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
      setManualHint(null);
      if (selectedPos?.r===pos.r && selectedPos.c===pos.c) {
        setSelectedPos(null);
        soundEngine.playSelectTick();
        return;
      }

      if (selectedPos) {
        const isTarget = legalTargets.some((t) => t.r === pos.r && t.c === pos.c);
        if (isTarget) {
          soundEngine.playChessClack();
          triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
          dispatch({ type: 'MAKE_MOVE', from: selectedPos, to: pos });
          return;
        }
      }

      if (piece && piece.side === 'red') {
        soundEngine.playSelectTick();
        setSelectedPos(pos);
        triggerHapticPattern('tap',settings.hapticsEnabled,settings.powerMode);
      } else if (selectedPos) {
        soundEngine.playPass();setBanner('此步不可走');
        if (bannerTimerRef.current!==null) window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current=window.setTimeout(()=>setBanner(null),800);
      }
    },
    [state.phase, state.turn, state.board, selectedPos, legalTargets, settings.hapticsEnabled, settings.powerMode],
  );

  const requestHint = useCallback(() => {
    if (state.phase !== 'playing' || state.turn !== 'red') return;
    const { move } = findBestHintMove(state.board, 'red', buildHistoryKeys(state));
    if (move) {
      soundEngine.playSelectTick();
      setManualHint(move);
      setSelectedPos(move.from);
    }
  }, [state.phase, state.turn, state.board, state.history]);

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
    vfxEvent,
    aiThinking,
    lastAiInfo,
    startMatch,
    resetToLobby,
    clickSquare,
    requestHint,
    undoMove,
    resign,
  };
}
