import { useCallback, useEffect, useRef } from 'react';

/** Only one sequence runs per game. Restarting a level cancels the pending beat. */
export function useSequence() {
  const pending = useRef<(() => void) | null>(null);
  const cancel = useCallback(() => pending.current?.(), []);
  useEffect(() => cancel, [cancel]);
  const wait = useCallback(
    (ms: number) =>
      new Promise<boolean>((resolve) => {
        pending.current?.();
        const id = window.setTimeout(() => {
          pending.current = null;
          resolve(true);
        }, ms);
        pending.current = () => {
          window.clearTimeout(id);
          pending.current = null;
          resolve(false);
        };
      }),
    [],
  );
  return { wait, cancel };
}
