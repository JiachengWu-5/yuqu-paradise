import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { FastForward, RotateCcw } from 'lucide-react';
import { DiceSvg } from './DiceSvg';
import { useBackground } from './useBackground';
import type { VfxEvent } from './VfxOverlay';
import './dice.css';

export interface TimedStep {
  delay: number;
  run: () => void;
}

// Keep the rules snapshot atomic while a move travels. A modal suspends the
// next step. A restart discards the remaining steps before creating a new match.
export function useTurnQueue(paused: boolean) {
  const background = useBackground();
  const [steps, setSteps] = useState<TimedStep[]>([]);
  const [effect, setEffect] = useState<VfxEvent | null>(null);
  const sequence = useRef(0);
  const stopped = paused || background;
  useEffect(() => {
    if (stopped || !steps.length) return;
    const timer = window.setTimeout(() => {
      steps[0].run();
      setSteps((queue) => (queue === steps ? queue.slice(1) : queue));
    }, steps[0].delay);
    return () => window.clearTimeout(timer);
  }, [steps, stopped]);
  useEffect(() => {
    if (!effect) return;
    const timer = window.setTimeout(() => setEffect(null), 850);
    return () => window.clearTimeout(timer);
  }, [effect]);
  const show = useCallback((kind: VfxEvent['kind'], title: string, subtitle?: string, accent?: string) => {
    setEffect({ id: ++sequence.current, kind, title, subtitle, accent });
  }, []);
  const cancel = useCallback(() => {
    setSteps([]);
    setEffect(null);
  }, []);
  return { stopped, busy: steps.length > 0, setSteps, show, effect, cancel };
}

export function DiceTray({ dice, toss }: { dice: (number | null)[]; toss: boolean }) {
  const [pip, setPip] = useState(2);
  useEffect(() => {
    if (!toss) return;
    const timer = window.setInterval(() => setPip((v) => ((v + 4) % 6) + 1), 55);
    return () => window.clearInterval(timer);
  }, [toss]);
  return (
    <div className="dice-tray" data-toss={toss}>
      {dice.map((value, i) => (
        <span key={i}>
          <DiceSvg value={toss ? ((pip + i - 1) % 6) + 1 : value} />
        </span>
      ))}
    </div>
  );
}

export function SpeedButton({ fast, toggle }: { fast: boolean; toggle: () => void }) {
  return (
    <button
      type="button"
      className={'btn-chip dice-speed' + (fast ? ' active' : '')}
      aria-pressed={fast}
      aria-label="对手加速"
      onClick={toggle}
    >
      <FastForward />
      {fast ? '3×' : '1×'}
    </button>
  );
}

export function RestartDialog({
  onCancel,
  onRestart,
  children,
}: {
  onCancel: () => void;
  onRestart: () => void;
  children: ReactNode;
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal aria-label="重新开局">
      <div className="modal-card dice-restart">
        <div className="modal-header">
          <h2 className="modal-title">重新开局</h2>
        </div>
        <div className="modal-body">{children}</div>
        <div className="modal-footer">
          <button type="button" data-dismiss className="btn" onClick={onCancel}>
            继续本局
          </button>
          <button type="button" className="btn btn-gold" onClick={onRestart}>
            <RotateCcw />
            开始新局
          </button>
        </div>
      </div>
    </div>
  );
}
