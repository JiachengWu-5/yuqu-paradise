import { App as NativeApp } from '@capacitor/app';
import { useEffect, useRef } from 'react';
import { isNativeAndroid } from '../platform/nativeBridge';
import type { GameId } from '../platform/types';
import { isAction } from '../games/arcade/catalog';

/** Close the frontmost sheet first. Escape mirrors the Android system gesture. */
export function useGameBack(active: GameId | 'lobby', requestLeave: () => void) {
  const latest = useRef({ active, requestLeave });
  latest.current = { active, requestLeave };
  useEffect(() => {
    function back(native: boolean) {
      const { active, requestLeave } = latest.current;
      const portrait = document.querySelector<HTMLButtonElement>('.portrait-overlay button');
      if (portrait) {
        portrait.click();
        return;
      }
      const front = Array.from(document.querySelectorAll<HTMLElement>('[role=dialog]')).at(-1);
      const close = front?.querySelector<HTMLButtonElement>('[data-dismiss], .modal-header button');
      if (close) {
        close.click();
        return;
      }
      // A color choice must be made explicitly. Back must never pick a card or
      // confirm a destructive action on the player's behalf.
      if (front?.getAttribute('aria-label') === '选择颜色') return;
      if (front) {
        const leave = Array.from(front.querySelectorAll('button')).find(
          (el) => el.textContent?.trim() === '返回大厅',
        );
        if (leave) {
          leave.click();
          return;
        }
      }
      const detail = document.querySelector<HTMLButtonElement>(
        '.city-details [data-dismiss], .city .dice-action [data-dismiss]',
      );
      if (detail) {
        detail.click();
        return;
      }
      if (isAction(active)) {
        document.querySelector<HTMLButtonElement>('.action-top [aria-label="大厅"]')?.click();
      } else if (active !== 'lobby') requestLeave();
      else if (native) void NativeApp.minimizeApp();
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat && !e.defaultPrevented) {
        e.preventDefault();
        back(false);
      }
    };
    document.addEventListener('keydown', escape);
    const registration = isNativeAndroid() ? NativeApp.addListener('backButton', () => back(true)) : null;
    return () => {
      document.removeEventListener('keydown', escape);
      if (registration) void registration.then((listener) => listener.remove());
    };
  }, []);
}
