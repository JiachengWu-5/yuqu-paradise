import { useLayoutEffect, useRef, useState } from 'react';
import type { AppSettings } from '../../platform/types';
import { soundEngine } from '../../platform/soundEngine';
import { actions } from './catalog';
import {
  HEIGHT,
  clamp,
  type ArcadeScene,
  type ArcadeSetup,
  type Gesture,
  type Hud,
  type Mode,
  type Sprites,
} from './core';
import { makeFeedback } from './feedback';

interface Options {
  id: Mode;
  settings: AppSettings;
  blocked: boolean;
  create: (config: ArcadeSetup) => ArcadeScene;
}
const timestep = 1 / 120;

export function useArcadeCanvas(options: Options) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const api = useRef<{ choose: (id: string) => void; start: () => void; toggle: () => void } | null>(null);
  const current = useRef(options);
  const [hud, setHud] = useState<Hud | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    current.current = options;
  }, [options]);
  useLayoutEffect(() => {
    api.current?.toggle();
  }, [options.blocked, options.settings.powerMode]);
  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    const parent = canvas.parentElement!;
    const c = canvas.getContext('2d', { alpha: true });
    if (!c) return;
    const { id, settings, create } = current.current;
    const assets: Sprites = new Map();
    const cue = makeFeedback(() => current.current.settings);
    const requested = actions[id].images;
    let loaded = !requested.length;
    let available = true;
    let game: ArcadeScene;
    let raf = 0,
      previous = 0,
      accumulator = 0,
      updateHudAt = 0;
    let pointer: number | null = null;
    let down = false;
    let lastScore = -1;
    const keys = new Set<string>();
    const preferQuiet = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      lastScore = game.score;
      setHud(game.hud);
    };
    const draw = () => {
      const scale = canvas.width / game.w;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(scale, 0, 0, canvas.height / HEIGHT, 0, 0);
      game.render(c, assets);
    };
    const isBlocked = () => current.current.blocked || !loaded || !available;
    const fixedStep = (now: number) => {
      raf = 0;
      if (isBlocked() || game.stage !== 'playing') return;
      const mode = current.current.settings.powerMode;
      const minMs = mode === 'standard' ? 0 : mode === 'eco' ? 31 : 46;
      if (previous && now - previous < minMs) {
        raf = requestAnimationFrame(fixedStep);
        return;
      }
      const elapsed = previous ? (now - previous) / 1000 : 0;
      previous = now;
      accumulator += Math.min(0.1, elapsed);
      game.axis = Number(keys.has('right')) - Number(keys.has('left'));
      while (accumulator >= timestep && game.stage === 'playing') {
        game.update(timestep);
        accumulator -= timestep;
      }
      draw();
      if (game.stage !== 'playing' || (id !== 'squad' && game.score !== lastScore) || now > updateHudAt) {
        updateHudAt = now + (id === 'squad' ? 65 : 100);
        sync();
      }
      if (game.stage === 'playing') raf = requestAnimationFrame(fixedStep);
      else interrupt();
    };
    const wake = () => {
      if (!isBlocked() && game.stage === 'playing' && !raf) {
        previous = 0;
        accumulator = 0;
        raf = requestAnimationFrame(fixedStep);
      }
    };
    const fit = () => {
      const { width, height } = parent.getBoundingClientRect();
      const world = Math.round(clamp((width * HEIGHT) / (height || 1), id === 'squad' ? 242 : 610, 1500));
      // The bridge is projected from road space, so layout changes never reset a run.
      if (game && id === 'squad') game.w = world;
      if (game?.stage === 'ready' && game.w !== world) game.fitPreview?.(world);
      if (!game || (game.stage === 'ready' && Math.abs(game.w - world) > 1)) {
        game = create({ width: world, difficulty: settings.difficulty, cue });
        sync();
      }
      const { powerMode } = current.current.settings;
      game.eco = powerMode !== 'standard';
      game.reduced = preferQuiet.matches || powerMode === 'oled-eco';
      const unit = Math.max(0.01, Math.min(width / game.w, height / HEIGHT));
      const pixel = Math.min(window.devicePixelRatio || 1, game.eco ? 1.3 : 2, 1900 / (unit * game.w));
      canvas.style.width = game.w * unit + 'px';
      canvas.style.height = HEIGHT * unit + 'px';
      canvas.width = Math.max(1, Math.round(game.w * unit * pixel));
      canvas.height = Math.max(1, Math.round(HEIGHT * unit * pixel));
      draw();
    };
    const interrupt = () => {
      keys.clear();
      down = false;
      pointer = null;
      game.interrupt();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      previous = 0;
      accumulator = 0;
    };
    const start = () => {
      if (isBlocked() || game.stage !== 'ready') return;
      soundEngine.resumeIfNeeded();
      game.begin();
      sync();
      draw();
      wake();
    };
    const receive = (event: PointerEvent, kind: Gesture) => {
      if (isBlocked() || !event.isPrimary || (id === 'squad' && game.stage === 'ready')) return;
      const box = canvas.getBoundingClientRect();
      if (kind === 'down') {
        if (event.button !== 0 || pointer != null) return;
        event.preventDefault();
        start();
        if (game.stage !== 'playing' || game.settling) return;
        down = true;
        pointer = event.pointerId;
        parent.setPointerCapture(event.pointerId);
      }
      if (!down || pointer !== event.pointerId || game.stage !== 'playing') return;
      event.preventDefault();
      const feed = (e: PointerEvent) =>
        game.input(
          kind,
          clamp(((e.clientX - box.left) * game.w) / box.width, 0, game.w),
          clamp(((e.clientY - box.top) * HEIGHT) / box.height, 0, HEIGHT),
        );
      if (id === 'slice' && kind === 'move' && event.getCoalescedEvents) {
        const points = event.getCoalescedEvents();
        if (points.length) points.forEach(feed);
        else feed(event);
      } else feed(event);
      if (kind === 'up' || kind === 'cancel') {
        pointer = null;
        down = false;
      }
    };
    const press = (e: PointerEvent) => receive(e, 'down');
    const move = (e: PointerEvent) => receive(e, 'move');
    const release = (e: PointerEvent) => receive(e, 'up');
    const cancel = (e: PointerEvent) => receive(e, 'cancel');
    const key = (e: KeyboardEvent) => {
      if (isBlocked() || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((id === 'squad' && game.stage === 'ready') || document.querySelector('.bird-roster')) return;
      const code = e.code;
      if (
        !['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD', 'Space', 'Enter', 'ShiftLeft', 'ShiftRight'].includes(
          code,
        )
      )
        return;
      const space = code === 'Space' || code === 'Enter' || code === 'ShiftLeft' || code === 'ShiftRight';
      if (space && e.target instanceof HTMLButtonElement) return;
      const axis = code === 'ArrowLeft' || code === 'KeyA' ? 'left' : 'right';
      if (e.type === 'keyup') {
        if (!space) keys.delete(axis);
        return;
      }
      if (e.repeat || game.stage === 'choice' || game.stage === 'finished') return;
      e.preventDefault();
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        if (game.stage === 'playing') game.key();
        return;
      }
      start();
      if (space) game.key();
      else keys.add(axis);
    };

    fit();
    setReady(loaded);
    api.current = {
      start,
      choose: (choice: string) => {
        // The roster and difficulty sheets apply a selection while the arena is paused.
        if (!isBlocked() || (id==='squad' && loaded && available && /^(wing-[01]-\d+|level-[0-4])$/.test(choice))) {
          game.select(choice);
          sync();
          draw();
          wake();
        }
      },
      toggle: () => {
        if (isBlocked()) interrupt();
        fit();
        wake();
      },
    };
    if (!loaded) {
      void Promise.all(
        requested.map(async (name) => {
          const img = new Image();
          img.src = './art/' + name + '.webp';
          try {
            await img.decode();
            assets.set(name, img);
          } catch {
            /* Each sprite also has a vector fallback. */
          }
        }),
      ).then(() => {
        if (!available) return;
        loaded = true;
        setReady(true);
        fit();
      });
    }
    const resize = new ResizeObserver(fit);
    resize.observe(parent);
    parent.addEventListener('pointerdown', press);
    parent.addEventListener('pointermove', move);
    parent.addEventListener('pointerup', release);
    parent.addEventListener('pointercancel', cancel);
    parent.addEventListener('lostpointercapture', cancel);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    preferQuiet.addEventListener('change', fit);
    return () => {
      available = false;
      interrupt();
      api.current = null;
      resize.disconnect();
      assets.clear();
      parent.removeEventListener('pointerdown', press);
      parent.removeEventListener('pointermove', move);
      parent.removeEventListener('pointerup', release);
      parent.removeEventListener('pointercancel', cancel);
      parent.removeEventListener('lostpointercapture', cancel);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      preferQuiet.removeEventListener('change', fit);
    };
  }, [options.id]);
  return {
    canvasRef,
    hud,
    ready,
    start: () => api.current?.start(),
    choose: (id: string) => api.current?.choose(id),
  };
}
