import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { PowerMode } from './types';

export type HapticPattern =
  | 'tap'
  | 'card_play'
  | 'tile_slap'
  | 'wing'
  | 'flurry'
  | 'shatter'
  | 'smash'
  | 'riposte'
  | 'release'
  | 'combo'
  | 'airplane'
  | 'bomb'
  | 'rocket'
  | 'chi_pong'
  | 'kong'
  | 'hu_win'
  | 'dice_roll'
  | 'match_burst'
  | 'link_zap'
  | 'check'
  | 'capture';

const HAPTIC_SEQUENCES: Record<HapticPattern, number[]> = {
  tap: [12],
  card_play: [22],
  tile_slap: [28],
  wing: [14],
  flurry: [12, 42, 16, 42, 22, 38, 28],
  shatter: [32, 24, 14],
  smash: [48],
  riposte: [18, 85, 36],
  release: [24, 40, 32, 40, 56, 30, 80],
  combo: [24, 35, 36],
  airplane: [28, 40, 28, 40, 65],
  bomb: [55, 35, 75, 40, 140],
  rocket: [35, 25, 45, 25, 70, 35, 175],
  chi_pong: [35, 35, 50],
  kong: [50, 35, 95],
  hu_win: [40, 35, 40, 35, 65, 40, 145],
  dice_roll: [16, 40, 18, 45, 22, 50, 34],
  match_burst: [28, 28, 52],
  link_zap: [24, 24, 32],
  check: [45, 40, 80],
  capture: [45, 30, 75],
};

let activePatternTimers: number[] = [];

export function clearPatternTimers(): void {
  if (typeof window === 'undefined') return;
  for (const id of activePatternTimers) {
    window.clearTimeout(id);
  }
  activePatternTimers = [];
}

export function isNativeAndroid(): boolean {
  return Capacitor.getPlatform() === 'android';
}

export function isNativeMobile(): boolean {
  return Capacitor.isNativePlatform();
}

export async function setGameOrientation(portrait: boolean) {
  if (!isNativeMobile()) return;
  try {
    await ScreenOrientation.lock({ orientation: portrait ? 'portrait' : 'landscape' });
  } catch {
    // Some tablets and multi-window environments control rotation themselves.
  }
}

export async function initNativeMobile(): Promise<() => void> {
  if (!isNativeMobile()) {
    return () => {};
  }
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.hide();
  } catch {
    // Ignore if unavailable
  }
  return () => {
    clearPatternTimers();
    try {
      void StatusBar.show();
    } catch {
      // ignore
    }
  };
}

export function triggerHaptic(
  kind: 'light' | 'medium' | 'heavy',
  enabled: boolean,
  powerMode: PowerMode,
): void {
  if (!enabled || powerMode === 'oled-eco') return;
  clearPatternTimers();
  if (powerMode === 'eco') {
    fireSinglePulse(kind === 'heavy' ? 28 : 14, ImpactStyle.Light);
    return;
  }
  const style =
    kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light;
  fireSinglePulse(kind === 'heavy' ? 60 : kind === 'medium' ? 28 : 14, style);
}

function fireSinglePulse(durationMs: number, style: ImpactStyle): void {
  if (isNativeMobile()) {
    if (durationMs >= 32) {
      // Android replaces any currently active vibration on a second call.
      void Haptics.vibrate({ duration: durationMs }).catch(() => {});
    } else {
      void Haptics.impact({ style }).catch(() => {});
    }
  } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // ignore unsupported browsers
    }
  }
}

export function triggerHapticPattern(pattern: HapticPattern, enabled: boolean, powerMode: PowerMode): void {
  if (!enabled || powerMode === 'oled-eco') return;
  const seq = HAPTIC_SEQUENCES[pattern];
  if (!seq || seq.length === 0) return;

  clearPatternTimers();
  if (powerMode === 'eco') {
    const short: Partial<Record<HapticPattern, number>> = {
      wing: 10,
      flurry: 20,
      shatter: 24,
      smash: 30,
      riposte: 22,
      release: 40,
    };
    fireSinglePulse(short[pattern] ?? Math.min(30, seq[0]), ImpactStyle.Light);
    return;
  }

  if (isNativeMobile()) {
    let offset = 0;
    for (let i = 0; i < seq.length; i += 2) {
      const dur = seq[i];
      const pause = seq[i + 1] ?? 0;
      const style = dur >= 50 ? ImpactStyle.Heavy : dur >= 25 ? ImpactStyle.Medium : ImpactStyle.Light;
      if (offset === 0) {
        fireSinglePulse(dur, style);
      } else if (typeof window !== 'undefined') {
        const timerId = window.setTimeout(() => {
          fireSinglePulse(dur, style);
        }, offset);
        activePatternTimers.push(timerId);
      }
      offset += dur + pause;
    }
  } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(seq);
    } catch {
      // ignore
    }
  }
}

export function subscribeAppVisibility(onHidden: () => void, onVisible: () => void): () => void {
  const handleVis = () => {
    if (document.hidden) onHidden();
    else onVisible();
  };
  document.addEventListener('visibilitychange', handleVis);

  let removeCapListener: (() => void) | null = null;
  let disposed = false;
  if (isNativeMobile()) {
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) onVisible();
      else onHidden();
    }).then((handle) => {
      if (disposed) {
        void handle.remove();
        return;
      }
      removeCapListener = () => {
        void handle.remove();
      };
    });
  }

  return () => {
    disposed = true;
    document.removeEventListener('visibilitychange', handleVis);
    if (removeCapListener) removeCapListener();
  };
}
