import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  analyzeCombo,
  chooseAiMove,
  computeTableMultiplier,
  createInitialGameState,
  decideBid,
  decideDouble,
  findHintPlays,
  gameReducer,
  getComboActionBonus,
  getRole,
  sortCards,
  type Card,
  type Combo,
  type DoubleChoice,
  type GameState,
  type SeatIndex,
} from '../engine';
import { triggerHaptic, triggerHapticPattern } from '../../../platform/nativeBridge';
import { powerManager } from '../../../platform/powerManager';
import { soundEngine } from '../../../platform/soundEngine';
import type { AppSettings } from '../../../platform/types';
import type { VfxEvent } from '../../../ui/VfxOverlay';

export interface EffectBanner {
  id: number;
  text: string;
}

export interface UseDouDizhuGameReturn {
  state: GameState;
  playerHandSorted: Card[];
  selectedIds: Set<string>;
  selectedCombo: Combo | null;
  selectedBonusPoints: number;
  isPlayerLeading: boolean;
  isPlayerTurn: boolean;
  canPlaySelected: boolean;
  tableMultiplier: ReturnType<typeof computeTableMultiplier>;
  playerAccumulatedBonus: number;
  autoPlay: boolean;
  banner: EffectBanner | null;
  vfxEvent: VfxEvent | null;
  startMatch: () => void;
  resetToLobby: () => void;
  placePlayerBid: (score: 0 | 1 | 2 | 3) => void;
  choosePlayerDouble: (choice: DoubleChoice) => void;
  toggleCardIds: (ids: string[]) => void;
  clearSelection: () => void;
  requestHint: () => void;
  playSelected: () => void;
  passTurn: () => void;
  toggleAutoPlay: () => void;
  forcePlayerLead: () => void;
}

export function useDouDizhuGame(
  settings: AppSettings,
  onMatchFinished: (state: GameState) => void,
  paused = false,
): UseDouDizhuGameReturn {
  const [state, dispatch] = useReducer(
    gameReducer,
    undefined,
    () =>
      createInitialGameState({
        difficulty: settings.difficulty,
        scoringConfig: {
          baseScore: settings.baseScore,
          mode: settings.scoringMode,
          cheatMultiplier: settings.cheats.multiplierBoost,
        },
      }),
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [hintIndex, setHintIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [banner, setBanner] = useState<EffectBanner | null>(null);
  const [vfxEvent, setVfxEvent] = useState<VfxEvent | null>(null);
  const [isBackgrounded, setIsBackgrounded] = useState(() =>
    powerManager.isBackgrounded(),
  );

  const recordedMatchIdRef = useRef<number>(-1);
  const bannerTimerRef = useRef<number | null>(null);
  const vfxTimerRef = useRef<number | null>(null);
  const bannerIdRef = useRef(0);
  const vfxIdRef = useRef(0);
  const lastBonusCountRef = useRef(0);
  const lastPlayTurnRef = useRef<number>(-1);

  // Sync background visibility from powerManager
  useEffect(() => {
    return powerManager.subscribe((bg) => {
      setIsBackgrounded(bg);
      if (bg) {
        soundEngine.suspendNow();
      }
    });
  }, []);

  const showBanner = useCallback(
    (text: string) => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      bannerIdRef.current += 1;
      setBanner({ id: bannerIdRef.current, text });
      const duration = settings.powerMode === 'oled-eco' ? 1100 : 1500;
      bannerTimerRef.current = window.setTimeout(() => {
        setBanner(null);
      }, duration);
    },
    [settings.powerMode],
  );

  const emitVfx = useCallback(
    (kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string, ms = 1100) => {
      if (vfxTimerRef.current !== null) window.clearTimeout(vfxTimerRef.current);
      vfxIdRef.current += 1;
      setVfxEvent({ id: vfxIdRef.current, kind, title, subtitle, accent });
      vfxTimerRef.current = window.setTimeout(() => setVfxEvent(null), ms);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      if (vfxTimerRef.current !== null) {
        window.clearTimeout(vfxTimerRef.current);
      }
    };
  }, []);

  // Sync live cheat multiplier into reducer
  useEffect(() => {
    dispatch({
      type: 'SET_CHEAT_MULTIPLIER',
      multiplier: settings.cheats.multiplierBoost,
    });
  }, [settings.cheats.multiplierBoost]);

  // Reset UI selection whenever turn changes or a new match begins
  useEffect(() => {
    setSelectedIds(new Set());
    setHintIndex(0);
  }, [state.matchId, state.phase, state.hands[0]]);

  // Trigger banner + sound when special scoring combos occur
  useEffect(() => {
    if (state.matchId !== recordedMatchIdRef.current && state.phase === 'bidding') {
      lastBonusCountRef.current = 0;
    }
    if (state.actionBonusEvents.length > lastBonusCountRef.current) {
      const latest = state.actionBonusEvents[state.actionBonusEvents.length - 1];
      lastBonusCountRef.current = state.actionBonusEvents.length;
      const bonusLabel =
        settings.scoringMode === 'dual' ? ` · +${latest.points}分` : '';
      if (latest.comboType === 'rocket') {
        soundEngine.playRocket();
        triggerHapticPattern('rocket', settings.hapticsEnabled, settings.powerMode);
        showBanner(`王炸 · 倍率×2${bonusLabel}`);
        emitVfx('rocket', '王炸!', `倍率×2${bonusLabel}`, '#ef4444', 1250);
      } else if (latest.comboType === 'bomb') {
        soundEngine.playBomb();
        triggerHapticPattern('bomb', settings.hapticsEnabled, settings.powerMode);
        showBanner(`炸弹 · 倍率×2${bonusLabel}`);
        emitVfx('bomb', '炸弹!', `倍率×2${bonusLabel}`, '#f97316', 1150);
      } else if (
        latest.comboType === 'airplane' ||
        latest.comboType === 'airplane_single' ||
        latest.comboType === 'airplane_pair'
      ) {
        soundEngine.playAirplane();
        triggerHapticPattern('airplane', settings.hapticsEnabled, settings.powerMode);
        showBanner(`${latest.label}${bonusLabel}`);
        emitVfx('airplane', '飞机!', `${latest.label}${bonusLabel}`, '#fbbf24', 1100);
      } else if (latest.comboType === 'double_straight') {
        soundEngine.playCombo();
        triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
        showBanner(`${latest.label}${bonusLabel}`);
        emitVfx('double_straight', '连对!', bonusLabel || undefined, '#f59e0b', 900);
      } else if (latest.comboType === 'straight') {
        soundEngine.playCombo();
        triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
        showBanner(`${latest.label}${bonusLabel}`);
        emitVfx('straight', '顺子!', bonusLabel || undefined, '#fbbf24', 900);
      } else if (
        latest.comboType === 'quad_pair' ||
        latest.comboType === 'quad_single'
      ) {
        soundEngine.playCombo();
        triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
        showBanner(`${latest.label}${bonusLabel}`);
        emitVfx('burst', latest.label, bonusLabel || undefined, '#f97316', 900);
      }
    }
  }, [
    state.actionBonusEvents,
    state.matchId,
    state.phase,
    settings.hapticsEnabled,
    settings.powerMode,
    settings.scoringMode,
    showBanner,
    emitVfx,
  ]);

  // Subtle card slap ripple on regular plays
  useEffect(() => {
    if (state.phase !== 'playing' || !state.lastPlay) return;
    if (state.turnNumber === lastPlayTurnRef.current) return;
    lastPlayTurnRef.current = state.turnNumber;
    const t = state.lastPlay.type;
    if (
      t !== 'rocket' &&
      t !== 'bomb' &&
      t !== 'airplane' &&
      t !== 'airplane_single' &&
      t !== 'airplane_pair' &&
      t !== 'straight' &&
      t !== 'double_straight' &&
      t !== 'quad_pair' &&
      t !== 'quad_single'
    ) {
      if (state.lastPlaySeat === 0) {
        triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
      }
      if (t === 'triple_single' || t === 'triple_pair') {
        soundEngine.playCombo();
        emitVfx('burst', state.lastPlay.label, undefined, '#51dec6', 720);
      } else {
        emitVfx('card_slap', undefined, undefined, '#fef08a', 420);
      }
    }
  }, [
    state.phase,
    state.lastPlay,
    state.lastPlaySeat,
    state.turnNumber,
    settings.hapticsEnabled,
    settings.powerMode,
    emitVfx,
  ]);

  // Notify parent once per finished match to persist stats
  useEffect(() => {
    if (
      state.phase === 'finished' &&
      state.settlement &&
      recordedMatchIdRef.current !== state.matchId
    ) {
      recordedMatchIdRef.current = state.matchId;
      const playerWon =
        getRole(0, state.landlordSeat) === state.settlement.winnerRole;
      if (playerWon) soundEngine.playWin();
      else soundEngine.playLose();
      if (state.settlement.breakdown.isSpring) showBanner('春天 · 倍率×2!');
      else if (state.settlement.breakdown.isAntiSpring)
        showBanner('反春 · 倍率×2!');
      onMatchFinished(state);
    }
  }, [state, onMatchFinished, showBanner]);

  // AI & Auto-play driver — pauses automatically when backgrounded (zero battery drain)
  useEffect(() => {
    if (isBackgrounded || paused) return;
    if (state.phase === 'idle' || state.phase === 'finished') return;

    const shouldAiAct =
      state.phase === 'bidding' || state.phase === 'doubling' || state.phase === 'playing'
        ? state.currentSeat !== 0 || autoPlay
        : false;

    if (!shouldAiAct) return;

    const delayMs =
      settings.powerMode === 'standard'
        ? 620
        : settings.powerMode === 'eco'
          ? 360
          : 260;

    const seat: SeatIndex = state.currentSeat;
    const timer = window.setTimeout(() => {
      if (state.phase === 'bidding') {
        const bid =
          settings.cheats.ddzFreezeAi && seat !== 0
            ? 0
            : decideBid(state, seat, state.difficulty);
        soundEngine.playBid();
        dispatch({ type: 'PLACE_BID', seat, score: bid });
      } else if (state.phase === 'doubling') {
        const choice =
          settings.cheats.ddzFreezeAi && seat !== 0
            ? 1
            : decideDouble(state, seat, state.difficulty);
        if (choice > 1) soundEngine.playBid();
        dispatch({ type: 'CHOOSE_DOUBLE', seat, choice });
      } else if (state.phase === 'playing') {
        const isAiFollowing =
          seat !== 0 &&
          state.lastPlay !== null &&
          state.lastPlaySeat !== null &&
          state.lastPlaySeat !== seat &&
          state.consecutivePasses < 2;
        if (settings.cheats.ddzFreezeAi && isAiFollowing) {
          soundEngine.playPass();
          dispatch({ type: 'PASS_TURN', seat });
          return;
        }
        const moveIds = chooseAiMove(state, seat, state.difficulty);
        if (moveIds && moveIds.length > 0) {
          soundEngine.playCardSnap(moveIds.length);
          dispatch({ type: 'PLAY_CARDS', seat, cardIds: moveIds });
        } else {
          soundEngine.playPass();
          dispatch({ type: 'PASS_TURN', seat });
        }
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    state,
    autoPlay,
    isBackgrounded,
    paused,
    settings.powerMode,
    settings.cheats.ddzFreezeAi,
  ]);

  const playerHandSorted = useMemo(
    () => sortCards(state.hands[0], settings.sortMode),
    [state.hands, settings.sortMode],
  );

  const isPlayerLeading =
    state.lastPlay === null ||
    state.lastPlaySeat === null ||
    state.lastPlaySeat === 0 ||
    state.consecutivePasses >= 2;

  const isPlayerTurn = state.currentSeat === 0;

  const selectedCards = useMemo(
    () => playerHandSorted.filter((c) => selectedIds.has(c.id)),
    [playerHandSorted, selectedIds],
  );

  const selectedCombo = useMemo(() => {
    if (selectedCards.length === 0) return null;
    return analyzeCombo(selectedCards, isPlayerLeading ? null : state.lastPlay);
  }, [selectedCards, isPlayerLeading, state.lastPlay]);

  const selectedBonusPoints = useMemo(() => {
    if (!selectedCombo || settings.scoringMode !== 'dual') return 0;
    return getComboActionBonus(selectedCombo);
  }, [selectedCombo, settings.scoringMode]);

  const canPlaySelected =
    state.phase === 'playing' && isPlayerTurn && selectedCombo !== null;

  const tableMultiplier = useMemo(() => computeTableMultiplier(state), [state]);

  const playerAccumulatedBonus = useMemo(
    () =>
      settings.scoringMode === 'dual'
        ? state.actionBonusEvents
            .filter((e) => e.seat === 0)
            .reduce((sum, e) => sum + e.points, 0)
        : 0,
    [state.actionBonusEvents, settings.scoringMode],
  );

  const startMatch = useCallback(() => {
    setAutoPlay(false);
    setSelectedIds(new Set());
    setHintIndex(0);
    lastBonusCountRef.current = 0;
    lastPlayTurnRef.current = -1;
    setVfxEvent(null);
    setBanner(null);
    soundEngine.playCardSnap();
    dispatch({
      type: 'START_MATCH',
      config: {
        difficulty: settings.difficulty,
        scoringConfig: {
          baseScore: settings.baseScore,
          mode: settings.scoringMode,
          cheatMultiplier: settings.cheats.multiplierBoost,
        },
      },
    });
  }, [
    settings.difficulty,
    settings.baseScore,
    settings.scoringMode,
    settings.cheats.multiplierBoost,
  ]);

  const resetToLobby = useCallback(() => {
    setAutoPlay(false);
    dispatch({ type: 'RESET_TO_LOBBY' });
  }, []);

  const placePlayerBid = useCallback(
    (score: 0 | 1 | 2 | 3) => {
      soundEngine.playBid();
      triggerHaptic('light', settings.hapticsEnabled, settings.powerMode);
      dispatch({ type: 'PLACE_BID', seat: 0, score });
    },
    [settings.hapticsEnabled, settings.powerMode],
  );

  const choosePlayerDouble = useCallback(
    (choice: DoubleChoice) => {
      soundEngine.playBid();
      triggerHaptic('light', settings.hapticsEnabled, settings.powerMode);
      dispatch({ type: 'CHOOSE_DOUBLE', seat: 0, choice });
    },
    [settings.hapticsEnabled, settings.powerMode],
  );

  const toggleCardIds = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      soundEngine.playSelectTick();
      triggerHaptic('light', settings.hapticsEnabled, settings.powerMode);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) {
          if (next.has(id)) next.delete(id);
          else next.add(id);
        }
        return next;
      });
    },
    [settings.hapticsEnabled, settings.powerMode],
  );

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const requestHint = useCallback(() => {
    if (state.phase !== 'playing' || !isPlayerTurn) return;
    const hints = findHintPlays(
      state.hands[0],
      isPlayerLeading ? null : state.lastPlay,
    );
    if (hints.length === 0) {
      soundEngine.playPass();
      showBanner('没有大过上家的牌，请点「不出」');
      return;
    }
    const chosen = hints[hintIndex % hints.length];
    setHintIndex((i) => i + 1);
    setSelectedIds(new Set(chosen.cards.map((c) => c.id)));
    soundEngine.playSelectTick();
  }, [state.phase, state.hands, state.lastPlay, isPlayerTurn, isPlayerLeading, hintIndex, showBanner]);

  const playSelected = useCallback(() => {
    if (!canPlaySelected) return;
    soundEngine.playCardSnap(selectedIds.size);
    dispatch({
      type: 'PLAY_CARDS',
      seat: 0,
      cardIds: Array.from(selectedIds),
    });
  }, [canPlaySelected, selectedIds, settings.hapticsEnabled, settings.powerMode]);

  const passTurn = useCallback(() => {
    if (state.phase !== 'playing' || !isPlayerTurn || isPlayerLeading) return;
    soundEngine.playPass();
    setSelectedIds(new Set());
    dispatch({ type: 'PASS_TURN', seat: 0 });
  }, [state.phase, isPlayerTurn, isPlayerLeading]);

  const toggleAutoPlay = useCallback(() => {
    setAutoPlay((prev) => !prev);
  }, []);

  const forcePlayerLead = useCallback(() => {
    soundEngine.playBid();
    showBanner('⚡ 已接管牌权，轮到你自由出牌');
    dispatch({ type: 'FORCE_PLAYER_LEAD' });
  }, [showBanner]);

  return {
    state,
    playerHandSorted,
    selectedIds,
    selectedCombo,
    selectedBonusPoints,
    isPlayerLeading,
    isPlayerTurn,
    canPlaySelected,
    tableMultiplier,
    playerAccumulatedBonus,
    autoPlay,
    banner,
    vfxEvent,
    startMatch,
    resetToLobby,
    placePlayerBid,
    choosePlayerDouble,
    toggleCardIds,
    clearSelection,
    requestHint,
    playSelected,
    passTurn,
    toggleAutoPlay,
    forcePlayerLead,
  };
}
