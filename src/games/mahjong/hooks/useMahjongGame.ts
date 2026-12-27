import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  analyzeHandCoach,
  chooseAiClaim,
  chooseAiDiscard,
  chooseAiSelfAction,
  createInitialMahjongState,
  evaluateHu,
  findTenpaiDiscards,
  findWaitingTiles,
  mahjongReducer,
  toCounts,
  type ClaimOption,
  type CoachAdvice,
  type HuResult,
  type MahjongState,
  type MjSeat,
  type TileKind,
  type WaitingInfo,
} from '../engine';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { powerManager } from '../../../platform/powerManager';
import { soundEngine } from '../../../platform/soundEngine';
import type { AppSettings } from '../../../platform/types';
import type { VfxEvent } from '../../../ui/VfxOverlay';

export interface UseMahjongGameReturn {
  state: MahjongState;
  selectedTileId: string | null;
  playerClaims: ClaimOption[];
  canSelfHu: HuResult | null;
  concealedKongKinds: TileKind[];
  addedKongKinds: TileKind[];
  currentWaits: WaitingInfo[];
  tenpaiDiscards: Map<TileKind, WaitingInfo[]>;
  coachAdvice: CoachAdvice | null;
  tutorialMode: boolean;
  autoPlay: boolean;
  banner: string | null;
  vfxEvent: VfxEvent | null;
  startMatch: () => void;
  resetToLobby: () => void;
  selectOrDiscardTile: (tileId: string) => void;
  discardSelected: () => void;
  declareSelfHu: () => void;
  declareConcealedKong: (kind: TileKind) => void;
  declareAddedKong: (kind: TileKind) => void;
  submitPlayerClaim: (choice: ClaimOption | 'pass') => void;
  toggleAutoPlay: () => void;
  toggleTutorialMode: () => void;
  setTutorialMode: (on: boolean) => void;
}

export function useMahjongGame(
  settings: AppSettings,
  onMatchFinished: (state: MahjongState) => void,
  initialTutorialMode = false,
): UseMahjongGameReturn {
  const [state, dispatch] = useReducer(
    mahjongReducer,
    undefined,
    () =>
      createInitialMahjongState({
        difficulty: settings.difficulty,
        baseScore: settings.baseScore,
        cheatMultiplier: settings.cheats.multiplierBoost,
      }),
  );

  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [tutorialMode, setTutorialMode] = useState(initialTutorialMode);
  const [banner, setBanner] = useState<string | null>(null);
  const [vfxEvent, setVfxEvent] = useState<VfxEvent | null>(null);
  const [isBackgrounded, setIsBackgrounded] = useState(() =>
    powerManager.isBackgrounded(),
  );

  const recordedMatchIdRef = useRef<number>(-1);
  const bannerTimerRef = useRef<number | null>(null);
  const vfxTimerRef = useRef<number | null>(null);
  const vfxIdRef = useRef(0);
  const lastBannerRef = useRef<string | null>(null);

  useEffect(() => {
    return powerManager.subscribe((bg) => {
      setIsBackgrounded(bg);
      if (bg) soundEngine.suspendNow();
    });
  }, []);

  // Sync live cheat multiplier
  useEffect(() => {
    dispatch({
      type: 'SET_CHEAT_MULTIPLIER',
      multiplier: settings.cheats.multiplierBoost,
    });
  }, [settings.cheats.multiplierBoost]);

  const emitVfx = useCallback(
    (kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string, ms = 1100) => {
      if (vfxTimerRef.current !== null) window.clearTimeout(vfxTimerRef.current);
      vfxIdRef.current += 1;
      setVfxEvent({ id: vfxIdRef.current, kind, title, subtitle, accent });
      vfxTimerRef.current = window.setTimeout(() => setVfxEvent(null), ms);
    },
    [],
  );

  // Show brief banner + dramatic VFX/haptics whenever reducer sets lastBanner
  useEffect(() => {
    if (state.lastBanner && state.lastBanner !== lastBannerRef.current) {
      lastBannerRef.current = state.lastBanner;
      setBanner(state.lastBanner);
      const b = state.lastBanner;
      if (b.includes('自摸') || b.includes('胡')) {
        soundEngine.playHuFanfare();
        triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
        emitVfx('mj_hu', b.includes('自摸') ? '自摸胡!' : '胡牌!', b, '#fde047', 1450);
      } else if (b.includes('杠')) {
        soundEngine.playKong();
        triggerHapticPattern('kong', settings.hapticsEnabled, settings.powerMode);
        emitVfx('mj_kong', '杠!', b, '#f59e0b', 1100);
      } else if (b.includes('碰')) {
        soundEngine.playChiPong();
        triggerHapticPattern('chi_pong', settings.hapticsEnabled, settings.powerMode);
        emitVfx('mj_pong', '碰!', b, '#34d399', 820);
      } else if (b.includes('吃')) {
        soundEngine.playChiPong();
        triggerHapticPattern('chi_pong', settings.hapticsEnabled, settings.powerMode);
        emitVfx('mj_chi', '吃!', b, '#10b981', 820);
      }
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = window.setTimeout(() => {
        setBanner(null);
      }, 1500);
    } else if (!state.lastBanner) {
      lastBannerRef.current = null;
    }
  }, [state.lastBanner, state.matchId, settings.hapticsEnabled, settings.powerMode, emitVfx]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      if (vfxTimerRef.current !== null) window.clearTimeout(vfxTimerRef.current);
    };
  }, []);

  // Clear selection when turn changes
  useEffect(() => {
    setSelectedTileId(null);
  }, [state.matchId, state.currentSeat, state.phase, state.totalDiscards]);

  // Record finished match once
  useEffect(() => {
    if (
      state.phase === 'finished' &&
      state.settlement &&
      recordedMatchIdRef.current !== state.matchId
    ) {
      recordedMatchIdRef.current = state.matchId;
      if (state.settlement.winnerSeat === 0) soundEngine.playWin();
      else soundEngine.playLose();
      onMatchFinished(state);
    }
  }, [state, onMatchFinished]);

  const playerClaims = useMemo(
    () =>
      state.phase === 'claim_window'
        ? state.pendingClaims.filter((c) => c.seat === 0)
        : [],
    [state.phase, state.pendingClaims],
  );

  // Build AI claim decisions helper
  const computeAiClaimDecisions = useCallback(
    (s: MahjongState): Array<{ seat: MjSeat; choice: ClaimOption | 'pass' }> => {
      const decisions: Array<{ seat: MjSeat; choice: ClaimOption | 'pass' }> = [];
      for (const seat of [1, 2, 3] as const) {
        const opts = s.pendingClaims.filter((c) => c.seat === seat);
        if (opts.length > 0) {
          decisions.push({ seat, choice: chooseAiClaim(s, seat, opts) });
        }
      }
      return decisions;
    },
    [],
  );

  // AI & auto-play scheduler (pauses automatically when backgrounded)
  useEffect(() => {
    if (isBackgrounded) return;
    if (state.phase === 'idle' || state.phase === 'finished') return;

    const delayMs =
      settings.powerMode === 'standard'
        ? 420
        : settings.powerMode === 'eco'
          ? 240
          : 180;

    if (state.phase === 'claim_window') {
      const needPlayerChoice = playerClaims.length > 0 && !autoPlay;
      if (needPlayerChoice) return;

      const timer = window.setTimeout(() => {
        const aiDecisions = computeAiClaimDecisions(state);
        const playerChoice: ClaimOption | 'pass' =
          playerClaims.length > 0 && autoPlay
            ? chooseAiClaim(state, 0, playerClaims)
            : 'pass';
        if (playerChoice !== 'pass' || aiDecisions.some((d) => d.choice !== 'pass')) {
          soundEngine.playCombo();
        }
        dispatch({
          type: 'RESOLVE_CLAIM',
          seat: 0,
          choice: playerChoice,
          aiDecisions,
        });
      }, delayMs);
      return () => window.clearTimeout(timer);
    }

    if (state.phase === 'playing_discard') {
      const seat = state.currentSeat;
      if (seat === 0 && !autoPlay) return;

      const timer = window.setTimeout(() => {
        const selfAct = chooseAiSelfAction(state, seat);
        if (selfAct?.type === 'hu') {
          dispatch({ type: 'DECLARE_SELF_HU', seat });
          return;
        }
        if (selfAct?.type === 'concealed_kong') {
          soundEngine.playCombo();
          dispatch({
            type: 'DECLARE_CONCEALED_KONG',
            seat,
            tileKind: selfAct.tileKind,
          });
          return;
        }
        if (selfAct?.type === 'added_kong') {
          soundEngine.playCombo();
          dispatch({
            type: 'DECLARE_ADDED_KONG',
            seat,
            tileKind: selfAct.tileKind,
            freezeAiClaims: settings.cheats.mjFreezeAi,
          });
          return;
        }
        const tileId = chooseAiDiscard(state, seat, {
          mjForceFeedWin: settings.cheats.mjForceFeedWin,
        });
        if (tileId) {
          soundEngine.playTileClack();
          dispatch({
            type: 'DISCARD_TILE',
            seat,
            tileId,
            freezeAiClaims: settings.cheats.mjFreezeAi,
          });
        }
      }, delayMs);
      return () => window.clearTimeout(timer);
    }
  }, [
    state,
    playerClaims,
    autoPlay,
    isBackgrounded,
    settings.powerMode,
    settings.cheats.mjFreezeAi,
    settings.cheats.mjForceFeedWin,
    computeAiClaimDecisions,
  ]);

  const canSelfHu = useMemo((): HuResult | null => {
    if (state.phase !== 'playing_discard' || state.currentSeat !== 0) return null;
    const res = evaluateHu(toCounts(state.hands[0]), state.melds[0], {
      winType: 'self_draw',
      isKongFlower: state.lastDrawWasKong,
      isSeaBottom: state.wall.length === 0,
      isHeavenly: state.totalDiscards === 0 && state.dealerSeat === 0,
    });
    return res.isHu ? res : null;
  }, [state]);

  const concealedKongKinds = useMemo((): TileKind[] => {
    if (
      state.phase !== 'playing_discard' ||
      state.currentSeat !== 0 ||
      state.wall.length === 0
    ) {
      return [];
    }
    const counts = toCounts(state.hands[0]);
    const list: TileKind[] = [];
    for (let k = 0; k < 34; k++) {
      if (counts[k] === 4) list.push(k);
    }
    return list;
  }, [state]);

  const addedKongKinds = useMemo((): TileKind[] => {
    if (
      state.phase !== 'playing_discard' ||
      state.currentSeat !== 0 ||
      state.wall.length === 0
    ) {
      return [];
    }
    const counts = toCounts(state.hands[0]);
    const list: TileKind[] = [];
    for (const m of state.melds[0]) {
      if (m.type === 'pong' && counts[m.kinds[0]] >= 1) {
        list.push(m.kinds[0]);
      }
    }
    return list;
  }, [state]);

  const currentWaits = useMemo(
    () => findWaitingTiles(state.hands[0], state.melds[0]),
    [state.hands, state.melds],
  );

  const tenpaiDiscards = useMemo(() => {
    if (state.phase !== 'playing_discard' || state.currentSeat !== 0) {
      return new Map<TileKind, WaitingInfo[]>();
    }
    return findTenpaiDiscards(state.hands[0], state.melds[0]);
  }, [state.phase, state.currentSeat, state.hands, state.melds]);

  const coachAdvice = useMemo(() => {
    if (!tutorialMode || state.phase === 'idle' || state.phase === 'finished') {
      return null;
    }
    return analyzeHandCoach(state, 0);
  }, [tutorialMode, state]);

  const startMatch = useCallback(() => {
    setAutoPlay(false);
    setSelectedTileId(null);
    setBanner(null);
    lastBannerRef.current = null;
    soundEngine.playCardSnap();
    dispatch({
      type: 'START_MATCH',
      config: {
        difficulty: settings.difficulty,
        baseScore: settings.baseScore,
        cheatMultiplier: settings.cheats.multiplierBoost,
        dealerSeat: 0,
      },
    });
  }, [settings.difficulty, settings.baseScore, settings.cheats.multiplierBoost]);

  const resetToLobby = useCallback(() => {
    setAutoPlay(false);
    dispatch({ type: 'RESET_TO_LOBBY' });
  }, []);

  const discardTileById = useCallback(
    (tileId: string) => {
      if (state.phase !== 'playing_discard' || state.currentSeat !== 0) return;
      soundEngine.playTileClack();
      triggerHapticPattern('tile_slap', settings.hapticsEnabled, settings.powerMode);
      emitVfx('mj_slap', undefined, undefined, '#6ee7b7', 400);
      dispatch({
        type: 'DISCARD_TILE',
        seat: 0,
        tileId,
        freezeAiClaims: settings.cheats.mjFreezeAi,
      });
    },
    [state.phase, state.currentSeat, settings.hapticsEnabled, settings.powerMode, settings.cheats.mjFreezeAi, emitVfx],
  );

  const selectOrDiscardTile = useCallback(
    (tileId: string) => {
      if (state.phase !== 'playing_discard' || state.currentSeat !== 0 || autoPlay) {
        return;
      }
      if (selectedTileId === tileId) {
        discardTileById(tileId);
      } else {
        soundEngine.playSelectTick();
        setSelectedTileId(tileId);
      }
    },
    [state.phase, state.currentSeat, autoPlay, selectedTileId, discardTileById],
  );

  const discardSelected = useCallback(() => {
    if (!selectedTileId) return;
    discardTileById(selectedTileId);
  }, [selectedTileId, discardTileById]);

  const declareSelfHu = useCallback(() => {
    dispatch({ type: 'DECLARE_SELF_HU', seat: 0 });
  }, []);

  const declareConcealedKong = useCallback((kind: TileKind) => {
    soundEngine.playKong();
    triggerHapticPattern('kong', settings.hapticsEnabled, settings.powerMode);
    dispatch({ type: 'DECLARE_CONCEALED_KONG', seat: 0, tileKind: kind });
  }, [settings.hapticsEnabled, settings.powerMode]);

  const declareAddedKong = useCallback(
    (kind: TileKind) => {
      soundEngine.playKong();
      triggerHapticPattern('kong', settings.hapticsEnabled, settings.powerMode);
      dispatch({
        type: 'DECLARE_ADDED_KONG',
        seat: 0,
        tileKind: kind,
        freezeAiClaims: settings.cheats.mjFreezeAi,
      });
    },
    [settings.hapticsEnabled, settings.powerMode, settings.cheats.mjFreezeAi],
  );

  const submitPlayerClaim = useCallback(
    (choice: ClaimOption | 'pass') => {
      if (state.phase !== 'claim_window') return;
      const aiDecisions = computeAiClaimDecisions(state);
      if (choice !== 'pass') {
        if (choice.type === 'hu') {
          soundEngine.playHuFanfare();
          triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
        } else if (choice.type === 'kong') {
          soundEngine.playKong();
          triggerHapticPattern('kong', settings.hapticsEnabled, settings.powerMode);
        } else {
          soundEngine.playChiPong();
          triggerHapticPattern('chi_pong', settings.hapticsEnabled, settings.powerMode);
        }
      } else {
        soundEngine.playPass();
      }
      dispatch({
        type: 'RESOLVE_CLAIM',
        seat: 0,
        choice,
        aiDecisions,
      });
    },
    [state, computeAiClaimDecisions, settings.hapticsEnabled, settings.powerMode],
  );

  const toggleAutoPlay = useCallback(() => {
    setAutoPlay((p) => !p);
  }, []);

  const toggleTutorialMode = useCallback(() => {
    setTutorialMode((p) => !p);
  }, []);

  return {
    state,
    selectedTileId,
    playerClaims,
    canSelfHu,
    concealedKongKinds,
    addedKongKinds,
    currentWaits,
    tenpaiDiscards,
    coachAdvice,
    tutorialMode,
    autoPlay,
    banner,
    vfxEvent,
    startMatch,
    resetToLobby,
    selectOrDiscardTile,
    discardSelected,
    declareSelfHu,
    declareConcealedKong,
    declareAddedKong,
    submitPlayerClaim,
    toggleAutoPlay,
    toggleTutorialMode,
    setTutorialMode,
  };
}
