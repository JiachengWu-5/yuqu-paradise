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
  paused = false,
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

  // Trigger effects for the resolved play, including AI attacks and wild colors.
  const resolvedCard = useRef<string | null>(null);
  const top = state.discardPile.at(-1);
  useEffect(() => {
    if (!top || state.phase !== 'playing' || resolvedCard.current === top.id) return;
    const opening = resolvedCard.current === null;
    resolvedCard.current = top.id;
    if (opening) return;
    const labels: Record<string,string> = { wild4: '+4 王牌', draw2: '+2 进攻', skip: '跳过', reverse: '反转', wild: '变色' };
    const label = labels[top.value];
    if (label) {
      if (top.value === 'wild4') soundEngine.playBomb();
      else soundEngine.playCombo();
      triggerHapticPattern(top.value === 'wild4' ? 'bomb' : 'combo', settings.hapticsEnabled, settings.powerMode);
      emitVfx('uno_attack', label, state.pendingDraw ? '累计罚摸 ' + state.pendingDraw + ' 张' : undefined, state.pendingDraw ? '#fa635a' : '#7295ff', 780);
    } else emitVfx('card_slap', undefined, undefined, '#fef08a', 370);
  }, [top, state.phase, state.pendingDraw, settings.hapticsEnabled, settings.powerMode, emitVfx]);

  // AI & Auto-play scheduler
  useEffect(() => {
    if (isBackgrounded || paused || state.phase !== 'playing') return;
    const seat = state.currentSeat;
    if (seat === 0 && !autoPlay) return;

    const delayMs =
      settings.powerMode === 'standard'
        ? (state.pendingDraw || ['skip','reverse','wild'].includes(state.discardPile.at(-1)?.value ?? '') ? 820 : 600)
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
    paused,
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
    resolvedCard.current = null;
    setVfxEvent(null);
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
      soundEngine.playCardSnap(1);
      triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
      dispatch({ type: 'PLAY_CARD', seat: 0, cardId });
    },
    [state, autoPlay, playableIds, settings.hapticsEnabled, settings.powerMode, emitVfx],
  );

  const chooseWildColor = useCallback((color: UnoColor) => {
    soundEngine.playSelectTick();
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
