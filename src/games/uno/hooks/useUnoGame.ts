import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  chooseUnoAiAction,
  createInitialUnoState,
  getPlayableCardIds,
  unoReducer,
  type UnoColor,
  type UnoSeat,
  type UnoState,
} from '../engine';
import { triggerHapticPattern } from '../../../platform/nativeBridge';
import { powerManager } from '../../../platform/powerManager';
import { soundEngine } from '../../../platform/soundEngine';
import type { AppSettings } from '../../../platform/types';
import type { VfxEvent } from '../../../ui/VfxOverlay';

export interface UseUnoGameReturn {
  state: UnoState;
  playableIds: Set<string>;
  autoPlay: boolean;
  banner: string | null;
  vfxEvent: VfxEvent | null;
  startMatch: () => void;
  resetToLobby: () => void;
  playCard: (cardId: string) => void;
  chooseWildColor: (color: UnoColor) => void;
  drawCard: () => void;
  passAfterDraw: () => void;
  callUno: () => void;
  catchUno: (seat: UnoSeat) => void;
  toggleAutoPlay: () => void;
}

export function useUnoGame(
  settings: AppSettings,
  onMatchFinished: (state: UnoState) => void,
): UseUnoGameReturn {
  const [state, dispatch] = useReducer(
    unoReducer,
    undefined,
    () =>
      createInitialUnoState({
        difficulty: settings.difficulty,
        baseScore: settings.baseScore,
        cheatMultiplier: settings.cheats.multiplierBoost,
      }),
  );

  const [autoPlay, setAutoPlay] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [vfxEvent, setVfxEvent] = useState<VfxEvent | null>(null);
  const [isBackgrounded, setIsBackgrounded] = useState(() =>
    powerManager.isBackgrounded(),
  );

  const recordedMatchIdRef = useRef(-1);
  const lastBannerRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const vfxTimerRef = useRef<number | null>(null);
  const vfxIdRef = useRef(0);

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
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setBanner(null), 1500);
    } else if (!state.lastBanner) {
      lastBannerRef.current = null;
    }
  }, [state.lastBanner, state.matchId]);

  const emitVfx = useCallback(
    (kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string, ms = 820) => {
      if (vfxTimerRef.current !== null) window.clearTimeout(vfxTimerRef.current);
      vfxIdRef.current += 1;
      setVfxEvent({ id: vfxIdRef.current, kind, title, subtitle, accent });
      vfxTimerRef.current = window.setTimeout(() => setVfxEvent(null), ms);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      if (vfxTimerRef.current !== null) window.clearTimeout(vfxTimerRef.current);
    };
  }, []);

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

  // AI & Auto-play scheduler
  useEffect(() => {
    if (isBackgrounded || state.phase !== 'playing') return;
    const seat = state.currentSeat;
    if (seat === 0 && !autoPlay) return;

    const delayMs =
      settings.powerMode === 'standard'
        ? 520
        : settings.powerMode === 'eco'
          ? 300
          : 220;

    const timer = window.setTimeout(() => {
      const dec = chooseUnoAiAction(state, seat, settings.cheats.unoFreezeAi);
      if (dec.type === 'play') {
        if (dec.chosenColor) soundEngine.playCombo();
        else soundEngine.playCardSnap(1);
        dispatch({
          type: 'PLAY_CARD',
          seat,
          cardId: dec.cardId,
          chosenColor: dec.chosenColor,
        });
      } else if (dec.type === 'draw') {
        soundEngine.playSelectTick();
        dispatch({ type: 'DRAW_CARD', seat });
      } else {
        soundEngine.playPass();
        dispatch({ type: 'PASS_AFTER_DRAW', seat });
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    state,
    autoPlay,
    isBackgrounded,
    settings.powerMode,
    settings.cheats.unoFreezeAi,
  ]);

  const playableIds = useMemo(() => {
    if (state.phase !== 'playing' || state.currentSeat !== 0) {
      return new Set<string>();
    }
    return getPlayableCardIds(state.hands[0], state);
  }, [state]);

  const startMatch = useCallback(() => {
    setAutoPlay(false);
    setBanner(null);
    lastBannerRef.current = null;
    soundEngine.playCardSnap(4);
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
    setAutoPlay(false);
    dispatch({ type: 'RESET_TO_LOBBY' });
  }, []);

  const playCard = useCallback(
    (cardId: string) => {
      if (state.phase !== 'playing' || state.currentSeat !== 0 || autoPlay) return;
      if (!playableIds.has(cardId)) return;
      const card = state.hands[0].find((c) => c.id === cardId);
      if (card && card.value === 'wild4') {
        soundEngine.playBomb();
        triggerHapticPattern('bomb', settings.hapticsEnabled, settings.powerMode);
        emitVfx('uno_attack', '+4 王牌!', '罚摸四张并改色', '#ef4444', 950);
      } else if (card && card.value === 'draw2') {
        soundEngine.playCombo();
        triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
        emitVfx('uno_attack', '+2 叠加!', '攻击牌', '#f59e0b', 800);
      } else if (card && (card.value === 'skip' || card.value === 'reverse' || card.value === 'wild')) {
        soundEngine.playCombo();
        triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
        emitVfx('uno_attack', card.value === 'skip' ? '跳过!' : card.value === 'reverse' ? '反转!' : '万能变色!', undefined, '#38bdf8', 750);
      } else {
        soundEngine.playCardSnap(1);
        triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
        emitVfx('card_slap', undefined, undefined, '#fef08a', 380);
      }
      dispatch({ type: 'PLAY_CARD', seat: 0, cardId });
    },
    [state, autoPlay, playableIds, settings.hapticsEnabled, settings.powerMode, emitVfx],
  );

  const chooseWildColor = useCallback((color: UnoColor) => {
    soundEngine.playCombo();
    dispatch({ type: 'CHOOSE_WILD_COLOR', seat: 0, color });
  }, []);

  const drawCard = useCallback(() => {
    if (state.phase !== 'playing' || state.currentSeat !== 0 || autoPlay) return;
    soundEngine.playSelectTick();
    dispatch({ type: 'DRAW_CARD', seat: 0 });
  }, [state.phase, state.currentSeat, autoPlay]);

  const passAfterDraw = useCallback(() => {
    if (state.phase !== 'playing' || state.currentSeat !== 0 || autoPlay) return;
    soundEngine.playPass();
    dispatch({ type: 'PASS_AFTER_DRAW', seat: 0 });
  }, [state.phase, state.currentSeat, autoPlay]);

  const callUno = useCallback(() => {
    soundEngine.playCombo();
    dispatch({ type: 'CALL_UNO', seat: 0 });
  }, []);

  const catchUno = useCallback((seat: UnoSeat) => {
    soundEngine.playCombo();
    dispatch({ type: 'CATCH_UNO', callerSeat: 0, targetSeat: seat });
  }, []);

  const toggleAutoPlay = useCallback(() => setAutoPlay((p) => !p), []);

  return {
    state,
    playableIds,
    autoPlay,
    banner,
    vfxEvent,
    startMatch,
    resetToLobby,
    playCard,
    chooseWildColor,
    drawCard,
    passAfterDraw,
    callUno,
    catchUno,
    toggleAutoPlay,
  };
}
