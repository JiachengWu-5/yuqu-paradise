import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { PowerMode } from './types';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform();
}

export async function initNativeMobile(): Promise<() => void> {
  if (!isNativeAndroid()) {
    return () => {};
  }
  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch {
    // Ignore on unsupported webviews/devices
  }
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.hide();
  } catch {
    // Ignore if unavailable
  }
  return () => {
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
  if (!enabled || powerMode !== 'standard') return;
  if (!isNativeAndroid()) return;
  const style =
    kind === 'heavy'
      ? ImpactStyle.Heavy
      : kind === 'medium'
        ? ImpactStyle.Medium
        : ImpactStyle.Light;
  void Haptics.impact({ style }).catch(() => {});
}

export function subscribeAppVisibility(
  onHidden: () => void,
  onVisible: () => void,
): () => void {
  const handleVis = () => {
    if (document.hidden) onHidden();
    else onVisible();
  };
  document.addEventListener('visibilitychange', handleVis);

  let removeCapListener: (() => void) | null = null;
  if (isNativeAndroid()) {
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) onVisible();
      else onHidden();
    }).then((handle) => {
      removeCapListener = () => {
        void handle.remove();
      };
    });
  }

  return () => {
    document.removeEventListener('visibilitychange', handleVis);
    if (removeCapListener) removeCapListener();
  };
}
