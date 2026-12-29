import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type PointerEvent,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Pause, Play } from 'lucide-react';
import { BirdIcon } from './birds/BirdIcon';
import './deployment.css';

// Chromium can omit the synthetic click immediately after a drag. Commit a single
// tap on touchend and keep native clicks for mouse, keyboard and accessibility.
type FieldButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & { onPress: () => void };

export function FieldButton({ onPress, ...props }: FieldButtonProps) {
  const contact = useRef<{ id: number; x: number; y: number } | null>(null);
  const skipClick = useRef(false);
  const cancel = () => {
    contact.current = null;
  };
  return (
    <button
      type="button"
      {...props}
      onPointerDown={() => {
        skipClick.current = false;
      }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        contact.current =
          e.touches.length === 1 && !e.currentTarget.disabled
            ? { id: t.identifier, x: t.clientX, y: t.clientY }
            : null;
      }}
      onTouchMove={(e) => {
        const start = contact.current;
        const t = e.touches[0];
        if (
          start &&
          (e.touches.length !== 1 ||
            t.identifier !== start.id ||
            Math.hypot(t.clientX - start.x, t.clientY - start.y) > 12)
        )
          cancel();
      }}
      onTouchCancel={cancel}
      onTouchEnd={(e) => {
        if (e.cancelable) e.preventDefault();
        skipClick.current = true;
        const start = contact.current;
        cancel();
        const t = e.changedTouches[0];
        if (!start || e.touches.length || !t || t.identifier !== start.id || e.currentTarget.disabled) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (t.clientX < box.left || t.clientX > box.right || t.clientY < box.top || t.clientY > box.bottom)
          return;
        if (Math.hypot(t.clientX - start.x, t.clientY - start.y) <= 12) onPress();
      }}
      onClick={(e) => {
        if (!skipClick.current || e.detail === 0) onPress();
      }}
    />
  );
}

export function TacticalPause({
  stopped,
  toggle,
  ready = false,
}: {
  stopped: boolean;
  toggle: () => void;
  ready?: boolean;
}) {
  return (
    <FieldButton
      type="button"
      className="plan-pause"
      aria-label={stopped ? (ready ? '开始战斗' : '继续战斗') : '战术暂停'}
      aria-pressed={stopped}
      onPress={toggle}
    >
      {stopped ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
      <span>{stopped ? (ready ? '开战' : '继续') : '暂停'}</span>
    </FieldButton>
  );
}
// Let a restored board remain fully draggable, including the squares below the status label.
export function useResumeNotice(restored: boolean) {
  const [visible, show] = useState(restored);
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => show(false), 2150);
    return () => window.clearTimeout(timer);
  }, [visible]);
  return [visible, () => show(false)] as const;
}

export function usePlanning(initial = false) {
  const [planning, setPlanning] = useState(initial);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) setPlanning(true);
    };
    const key = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' && !e.repeat && !document.querySelector('[aria-modal=true]'))
        setPlanning((v) => !v);
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('keydown', key);
    };
  }, []);
  return [planning, setPlanning] as const;
}
type Drag = { pointer: number; x: number; y: number; bird: number; started: boolean };
type Callbacks = {
  start: () => void;
  move: (x: number, y: number, drop: boolean) => boolean;
  cancel: () => void;
};

// A paged roster accepts drags in either direction. Preserve ordinary taps.
export function useDeployment() {
  const active = useRef<Drag | null>(null);
  const suppress = useRef(false);
  const [ghost, setGhost] = useState<{ x: number; y: number; bird: number; valid: boolean } | null>(null);
  function bind(bird: number, cb: Callbacks) {
    const pointer = (e: PointerEvent<HTMLButtonElement>, drop: boolean) => {
      const d = active.current;
      if (!d || d.pointer !== e.pointerId) return;
      if (!d.started && Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 8) {
        suppress.current = true;
        d.started = true;
        cb.start();
      }
      if (d.started) {
        const valid = cb.move(e.clientX, e.clientY, drop);
        if (!drop) setGhost({ x: e.clientX, y: e.clientY, bird: d.bird, valid });
        else if (!valid) cb.cancel();
      }
      if (drop) {
        active.current = null;
        setGhost(null);
      }
    };
    const cancel = (e: PointerEvent<HTMLButtonElement>) => {
      if (active.current?.pointer !== e.pointerId) return;
      if (active.current.started) cb.cancel();
      active.current = null;
      setGhost(null);
    };
    return {
      draggable: false,
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        if (!e.isPrimary || e.button !== 0 || e.currentTarget.disabled) return;
        suppress.current = false;
        active.current = { x: e.clientX, y: e.clientY, bird, pointer: e.pointerId, started: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => pointer(e, false),
      onPointerUp: (e: PointerEvent<HTMLButtonElement>) => pointer(e, true),
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onClickCapture: (e: MouseEvent<HTMLButtonElement>) => {
        if (!suppress.current || e.detail === 0) return;
        suppress.current = false;
        e.preventDefault();
        e.stopPropagation();
      },
    };
  }
  const proxy = ghost
    ? createPortal(
        <div className="deploy-ghost" data-valid={ghost.valid} style={{ left: ghost.x, top: ghost.y }}>
          <BirdIcon id={ghost.bird} photoBadge={false} />
        </div>,
        document.body,
      )
    : null;
  return { bind, proxy, dragging: !!ghost };
}

type BoardPointer = PointerEvent<HTMLCanvasElement>;
type Tile = { row: number; col: number };
export function useBoardDrag() {
  const drag = useRef<{ pointer: number; uid: number; x: number; y: number; aim: Tile | null } | null>(null);
  function grab(e: BoardPointer, uid: number) {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { pointer: e.pointerId, uid, x: e.clientX, y: e.clientY, aim: null };
  }
  function slide(e: BoardPointer, tile: Tile) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return false;
    if (d.aim || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) d.aim = tile;
    return true;
  }
  function cancel() {
    drag.current = null;
  }
  function release(e: BoardPointer, tile: Tile, move: (uid: number, tile: Tile) => void, tap?: () => void) {
    const d = drag.current;
    if (!d || !slide(e, tile)) return false;
    cancel();
    if (d.aim) move(d.uid, d.aim);
    else tap?.();
    return true;
  }
  return { drag, grab, slide, cancel, release };
}
