import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { AppSettings, PowerMode } from './types';

export type HapticPattern =
  | 'nest'
  | 'merge'
  | 'cascade'
  | 'fever'
  | 'pact'
  | 'milestone'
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
  nest: [19],
  merge: [18, 31, 34],
  cascade: [18, 26, 26, 26, 43],
  fever: [18, 19, 24, 19, 35, 26, 61],
  pact: [31, 36, 54],
  milestone: [15, 32, 26],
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

export const hapticNames = Object.keys(HAPTIC_SEQUENCES) as HapticPattern[];

type Strength = NonNullable<AppSettings['hapticStrength']>;
let strength: Strength = 'normal';
export function setHapticStrength(next?: Strength) {
  strength = next === 'soft' || next === 'strong' ? next : 'normal';
}
const motor = registerPlugin<{
  pulse(data: { timing: number[]; gain: number[] }): Promise<void>;
  stop(): Promise<void>;
}>('YuquTouch');
let activePatternTimers: number[] = [];
let activeUntil = 0;
let priority = 0;
function stopTimers(): void {
  if (typeof window === 'undefined') return;
  for (const id of activePatternTimers) {
    window.clearTimeout(id);
  }
  activePatternTimers = [];
}

export function clearPatternTimers() {
  stopTimers();
  priority = 0;
  const pending = activeUntil > performance.now();
  activeUntil = 0;
  if (!pending) return;
  if (isNativeAndroid()) void motor.stop().catch(() => {});
  else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      /* System may suppress vibration */
    }
  }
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

export function triggerHaptic(kind: 'light' | 'medium' | 'heavy', enabled: boolean, powerMode: PowerMode) {
  triggerHapticPattern(
    kind === 'heavy' ? 'smash' : kind === 'medium' ? 'tile_slap' : 'tap',
    enabled,
    powerMode,
  );
}
export function hapticPlan(
  pattern: HapticPattern,
  enabled: boolean,
  powerMode: PowerMode,
  setting: Strength = 'normal',
) {
  if (!enabled || powerMode === 'oled-eco') return null;
  const seq = HAPTIC_SEQUENCES[pattern];
  const eco = powerMode === 'eco';
  const original = eco ? [Math.min(30, Math.max(...seq.filter((_, i) => i % 2 === 0)))] : seq;
  // Duration scaling also works on older phones whose vibration motor is binary.
  const scale = setting === 'strong' ? 1.26 : setting === 'soft' ? 0.68 : 1;
  const timing = original.map((ms, i) =>
    i % 2 ? ms : Math.min(200, Math.max(9, Math.round(ms * (eco ? Math.min(scale, 0.85) : scale)))),
  );
  const gain = timing.map((ms, i) =>
    i % 2 ? 0 : Math.min(255, Math.round((106 + ms * 3.3 + (i ? 16 : 0)) * (eco ? 0.62 : scale))),
  );
  const total = timing.reduce((sum, n) => sum + n, 0);
  return { timing, gain, total, priority: seq.length >= 5 ? 4 : seq.length >= 3 ? 3 : seq[0] >= 30 ? 2 : 1 };
}
export function triggerHapticPattern(pattern: HapticPattern, enabled: boolean, powerMode: PowerMode) {
  const plan = hapticPlan(pattern, enabled, powerMode, strength);
  if (!plan) return;
  const now = performance.now();
  if (now < activeUntil && plan.priority < priority) return;
  stopTimers();
  const { timing, gain } = plan;
  priority = plan.priority;
  activeUntil = now + plan.total;
  if (isNativeAndroid()) {
    void motor.pulse({ timing, gain }).catch(() => Haptics.vibrate({ duration: timing[0] }).catch(() => {}));
  } else if (isNativeMobile()) {
    let offset = 0;
    for (let i = 0; i < timing.length; i += 2) {
      const style =
        gain[i] > 208 ? ImpactStyle.Heavy : gain[i] > 146 ? ImpactStyle.Medium : ImpactStyle.Light;
      const hit = () => void Haptics.impact({ style }).catch(() => {});
      if (!offset) hit();
      else activePatternTimers.push(window.setTimeout(hit, offset));
      offset += timing[i] + (timing[i + 1] ?? 0);
    }
  } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(timing);
    } catch {
      /* System may suppress vibration */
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
