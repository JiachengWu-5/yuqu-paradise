import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AppSettings } from '../../platform/types';
import { soundEngine } from '../../platform/soundEngine';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import {
  aimAt,
  capture,
  frameAt,
  height,
  settings,
  type Frame,
  type Photo,
  type Point,
  type Tour,
} from './engine';
import { paintWorld, sceneImages, viewfinder } from './scene';
import { clamp, type Sprites } from '../arcade/core';

export function FieldCamera({
  tour,
  blocked,
  prefs,
  snap,
}: {
  tour: Tour;
  blocked: boolean;
  prefs: AppSettings;
  snap: (p: Photo | null, assets: Sprites) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const data = useRef({ tour, blocked, prefs, snap });
  const control = useRef<{ refresh: () => void } | null>(null);
  const spot = tour.plan.spot,
    plan = tour.plan;
  useLayoutEffect(() => {
    data.current = { tour, blocked, prefs, snap };
  }, [tour, blocked, prefs, snap]);
  useLayoutEffect(() => {
    control.current?.refresh();
  }, [blocked, tour, prefs.powerMode]);
  useEffect(() => {
    let mounted = true;
    const el = canvas.current!;
    const c = el.getContext('2d', { alpha: false })!;
    let raf = 0,
      time = 0,
      last = 0,
      pointer = -1,
      focus = 0,
      slot = -1,
      level = -1;
    let width = 1200,
      aim: Point | null = null,
      assets: Sprites | undefined,
      frame: Frame | undefined;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function reset() {
      if (pointer >= 0 && el.hasPointerCapture(pointer)) el.releasePointerCapture(pointer);
      pointer = -1;
      focus = 0;
      slot = -1;
      aim = null;
      last = 0;
    }
    function draw(dt: number) {
      const { prefs, tour } = data.current;
      if (!assets) return;
      const calm = reduced || prefs.powerMode === 'oled-eco';
      if (level !== tour.index) {
        time = 0;
        level = tour.index;
      }
      time += dt;
      frame = frameAt(tour, width, time, calm);
      const at = aim && aimAt(frame, aim).subject;
      if (!at || slot !== at.slot) {
        slot = at?.slot ?? -1;
        focus = 0;
      }
      if (at && focus < 1) {
        focus = Math.min(1, focus + dt / settings[tour.plan.difficulty].hold);
        if (focus === 1) {
          soundEngine.playSelectTick();
          triggerHapticPattern('tap', prefs.hapticsEnabled, prefs.powerMode);
        }
      }
      c.setTransform(el.width / width, 0, 0, el.height / height, 0, 0);
      paintWorld(c, assets, frame, time);
      viewfinder(c, frame, aim, focus, time);
    }
    function next(stamp: number) {
      raf = 0;
      if (!assets || !mounted || data.current.blocked) return;
      const rate =
        data.current.prefs.powerMode === 'standard' ? 16 : data.current.prefs.powerMode === 'eco' ? 32 : 49;
      if (!last || stamp - last >= rate) {
        draw(last ? Math.min(0.075, (stamp - last) * 0.001) : 0);
        last = stamp;
      }
      raf = requestAnimationFrame(next);
    }
    function refresh() {
      if (raf) cancelAnimationFrame(raf);
      reset();
      if (assets && !data.current.blocked) {
        draw(0);
        raf = requestAnimationFrame(next);
      }
    }
    function size() {
      const box = el.getBoundingClientRect();
      if (box.height < 1 || box.width < 1) return;
      width = clamp(Math.round((height * box.width) / box.height), 760, 1950);
      const dpi = Math.min(2, window.devicePixelRatio || 1, 1860 / box.width, 1100 / box.height);
      const w = Math.round(box.width * dpi),
        h = Math.round(box.height * dpi);
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
        draw(0);
      }
    }
    function move(e: PointerEvent) {
      if (pointer !== e.pointerId || !frame) return;
      const box = el.getBoundingClientRect();
      aim = {
        x: ((e.clientX - box.left) * width) / box.width,
        y: ((e.clientY - box.top) * height) / box.height,
      };
    }
    function press(e: PointerEvent) {
      if (
        !mounted ||
        pointer >= 0 ||
        data.current.blocked ||
        !assets ||
        !frame ||
        e.button !== 0 ||
        !e.isPrimary
      )
        return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      move(e);
      draw(0);
    }
    function release(e: PointerEvent) {
      if (pointer !== e.pointerId || !frame || !assets) return;
      move(e);
      const point = aim;
      const quality = point && aimAt(frame, point).subject?.slot === slot ? focus : 0;
      reset();
      if (
        !point ||
        point.x < 0 ||
        point.x > width ||
        point.y < 0 ||
        point.y > height ||
        data.current.blocked
      )
        return;
      if (raf) cancelAnimationFrame(raf);
      data.current.snap(capture(frame, point, quality), assets);
    }
    function cancel(e: PointerEvent) {
      if (e.pointerId === pointer) reset();
    }
    const observer = new ResizeObserver(size);
    observer.observe(el);
    size();
    control.current = { refresh };
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('lostpointercapture', cancel);
    setStatus('loading');
    void sceneImages(spot, plan.groups.flat(),plan.flyers)
      .then((atlas) => {
        if (!mounted) return;
        assets = atlas;
        setStatus('ready');
        size();
        draw(0);
        refresh();
      })
      .catch(() => {
        if (mounted) setStatus('error');
      });
    return () => {
      mounted = false;
      control.current = null;
      if (raf) cancelAnimationFrame(raf);
      reset();
      observer.disconnect();
      el.removeEventListener('pointerdown', press);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', release);
      el.removeEventListener('pointercancel', cancel);
      el.removeEventListener('lostpointercapture', cancel);
    };
  }, [plan, spot, retry]);
  return (
    <>
      <canvas
        className="wt-viewport"
        ref={canvas}
        data-ready={status === 'ready'}
        aria-label="取景器，轻点鸟或按住跟拍，松手拍照"
      />
      {status === 'loading' && <small className="wt-loading">正在调焦…</small>}
      {status === 'error' && (
        <button className="btn btn-gold wt-loading" onClick={() => setRetry((x) => x + 1)}>
          重新打开镜头
        </button>
      )}
    </>
  );
}
