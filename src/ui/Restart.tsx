import { useState, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw } from 'lucide-react';
import { soundEngine } from '../platform/soundEngine';
import './restart.css';

export function RestartKey({ open }: { open: () => void }) {
  return (
    <button
      className="restart-key"
      type="button"
      data-restart
      aria-label="重开"
      onClick={() => {
        soundEngine.playSelectTick();
        open();
      }}
    >
      <RotateCcw size={16} />
      <span>重开</span>
    </button>
  );
}
export function RestartSheet({
  cancel,
  confirm,
  children,
  title = '重开本局？',
}: {
  cancel: () => void;
  confirm: () => void;
  children?: ReactNode;
  title?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const content = document.getElementById('root');
    const wasInert = content?.inert ?? false;
    const opener = document.activeElement;
    if (content) content.inert = true;
    ref.current?.querySelector<HTMLButtonElement>('[data-dismiss]')?.focus({ preventScroll: true });
    return () => {
      if (content) content.inert = wasInert;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div ref={ref} className="restart-shade" data-restart-panel role="dialog" aria-modal aria-label={title}>
      <section>
        <header>
          <RotateCcw />
          <h2>{title}</h2>
        </header>
        <div>{children ?? '本局进度会清空，不计胜负。历史战绩和设置会保留。'}</div>
        <footer>
          <button type="button" data-dismiss onClick={cancel}>
            取消
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playCardSnap();
              confirm();
            }}
          >
            确认重开
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
// The caller passes 'asking' to its own clock/AI loop; closing without
// confirming must leave an already-paused run paused.
export function useRestart() {
  const [asking, ask] = useState(false);
  return {
    asking,
    button: <RestartKey open={() => ask(true)} />,
    open: () => ask(true),
    sheet: (reset: () => void, content?: ReactNode, title?: string) =>
      asking ? (
        <RestartSheet
          title={title}
          cancel={() => ask(false)}
          confirm={() => {
            ask(false);
            reset();
          }}
        >
          {content}
        </RestartSheet>
      ) : null,
  };
}
