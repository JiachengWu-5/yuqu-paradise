import { subscribeAppVisibility } from './nativeBridge';
import type { PowerMode } from './types';

type PowerListener = (backgrounded: boolean) => void;

class PowerManager {
  private backgrounded = false;
  private mode: PowerMode = 'standard';
  private listeners = new Set<PowerListener>();
  private unsub: (() => void) | null = null;

  init(): () => void {
    if (this.unsub) return () => {};
    this.unsub = subscribeAppVisibility(
      () => {
        this.backgrounded = true;
        this.emit();
      },
      () => {
        this.backgrounded = false;
        this.emit();
      },
    );
    return () => {
      this.unsub?.();
      this.unsub = null;
    };
  }

  setPowerMode(mode: PowerMode): void {
    this.mode = mode;
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-power', mode);
    }
  }

  getPowerMode(): PowerMode {
    return this.mode;
  }

  isBackgrounded(): boolean {
    return this.backgrounded;
  }

  subscribe(listener: PowerListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const l of this.listeners) {
      l(this.backgrounded);
    }
  }
}

export const powerManager = new PowerManager();
