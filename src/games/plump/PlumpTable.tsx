import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Feather, RefreshCw, Sparkles, Wind } from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { GameBar } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { BirdIcon } from '../birds/BirdIcon';
import { observe } from '../birds/journal';
import { fitHiDpiCanvas } from '../canvasFit';
import { consumeFixedSteps } from '../timestep';
import { isPlainObject, loadRecord, saveJson } from '../../platform/save';
import { clearPlumpRun, loadPlumpRun, savePlumpRun } from './checkpoint';
import {
  DANGER_Y,
  DROP_Y,
  FIXED_DT,
  PLUMP_H,
  PLUMP_MODES,
  PLUMP_TIERS,
  PLUMP_W,
  cheatBoost,
  clampDropX,
  createPlumpState,
  dropPlumpBird,
  releaseBirdAt,
  shakeNest,
  stepPlump,
  swapPreview,
  type PlumpMode,
  type PlumpState,
} from './physics';
import './plump.css';

const SAVE_BEST_KEY = 'qingyi.plump.best.v1';
function loadBestMap(): Partial<Record<PlumpMode, number>> {
  return loadRecord(SAVE_BEST_KEY, {}, (v): v is Partial<Record<PlumpMode, number>> => {
    if (!isPlainObject(v)) return false;
    return Object.values(v).every((n) => typeof n === 'number' && Number.isFinite(n));
  });
}
function saveBestMap(m: Partial<Record<PlumpMode, number>>) {
  saveJson(SAVE_BEST_KEY, m);
}

const MODE_SHORT: Record<PlumpMode, string> = {
  classic: '原木标准',
  lotus: '荷塘浮水',
  daily: '今日同种',
  frenzy: '高阶狂欢',
};

const TIER_SHORT: Record<number, string> = {
  1: '蜂鸟',
  2: '绣眼',
  3: '银喉',
  4: '大山雀',
  5: '红耳鹎',
  6: '翠鸟',
  7: '八哥',
  8: '角鸮',
  9: '夜鹭',
  10: '丹顶鹤',
  11: '企鹅王',
};

const MODE_BG: Record<PlumpMode, string> = {
  classic: './art/garden.webp',
  daily: './art/garden.webp',
  lotus: './art/lotus.webp',
  frenzy: './art/field-maple.webp',
};

export function PlumpTable({
  settings,
  best,
  paused,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
  cheatSignalRef,
}: MiniGameProps & { best: number; paused?: boolean }) {
  const restored = loadPlumpRun();
  const [mode, setMode] = useState<PlumpMode>(restored?.mode ?? 'classic');
  const [bests, setBests] = useState(loadBestMap);
  const [resumeOffer, setResumeOffer] = useState(() => restored);
  const [initial] = useState(() => restored ?? createPlumpState('classic'));
  const stateRef = useRef<PlumpState>(initial);
  const [hud, setHud] = useState(() => {
    const s = stateRef.current;
    return {
      score: s.score,
      energy: Math.floor(s.energy),
      bestLevel: s.bestLevel,
      combo: s.combo,
      merges: s.merges,
      shiny: s.shinyCount,
      currentLevel: s.currentLevel,
      currentShiny: s.currentShiny,
      nextLevel: s.nextLevel,
      nextShiny: s.nextShiny,
      releaseMode: s.releaseMode,
      gameOver: s.gameOver,
      grandReleases: s.grandReleases,
      fever: s.feverTimer ?? 0,
    };
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetsRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const draggingRef = useRef(false);
  const paidRef = useRef(false);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      score: s.score,
      energy: Math.floor(s.energy),
      bestLevel: s.bestLevel,
      combo: s.combo,
      merges: s.merges,
      shiny: s.shinyCount,
      currentLevel: s.currentLevel,
      currentShiny: s.currentShiny,
      nextLevel: s.nextLevel,
      nextShiny: s.nextShiny,
      releaseMode: s.releaseMode,
      gameOver: s.gameOver,
      grandReleases: s.grandReleases,
      fever: s.feverTimer ?? 0,
    });
  }, []);

  useEffect(() => {
    const flush = () => {
      if (!stateRef.current.gameOver && stateRef.current.balls.length > 0) savePlumpRun(stateRef.current);
    };
    const onVis = () => {
      if (document.hidden) flush();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      flush();
    };
  }, []);

  const restart = useCallback(
    (nextMode: PlumpMode = mode) => {
      paidRef.current = false;
      draggingRef.current = false;
      setMode(nextMode);
      setResumeOffer(null);
      clearPlumpRun();
      stateRef.current = createPlumpState(nextMode);
      syncHud();
      soundEngine.playCardSnap(3);
    },
    [mode, syncHud],
  );

  useEffect(() => {
    for (const tier of PLUMP_TIERS) {
      const idx = Math.floor(tier.birdId / 6);
      if (sheetsRef.current.has(idx)) continue;
      const img = new Image();
      img.src = `./art/birds-${idx}.webp`;
      sheetsRef.current.set(idx, img);
    }
  }, []);

  useEffect(() => {
    if (!cheatSignalRef) return;
    cheatSignalRef.current = () => {
      const n = cheatBoost(stateRef.current);
      syncHud();
      soundEngine.playCoin();
      triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
      if (n > 0) soundEngine.playMatchPop(4);
    };
    return () => {
      cheatSignalRef.current = null;
    };
  }, [cheatSignalRef, settings.hapticsEnabled, settings.powerMode, syncHud]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudTick = 0;
    let saveTick = 0;

    const drawBird = (
      ctx: CanvasRenderingContext2D,
      level: number,
      x: number,
      y: number,
      angle: number,
      squash: number,
      scale: number,
      shiny: boolean,
      showBadge = true,
    ) => {
      const t = PLUMP_TIERS[level - 1];
      const r = t.radius;
      ctx.save();
      ctx.translate(x, y);

      // Ambient contact shadow (unrotated)
      ctx.fillStyle = 'rgba(72, 42, 14, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.14, r * 0.96, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(angle);
      ctx.scale((1 + squash) * scale, (1 - squash) * scale);

      if (shiny) {
        ctx.save();
        ctx.strokeStyle = '#ffdf5e';
        ctx.lineWidth = 3.5;
        ctx.shadowColor = '#ffd54f';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, r + 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Soft warm cream dumpling base so dark birds stay bright & cheerful
      const g = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.08, 0, 0, r);
      g.addColorStop(0, '#fffef8');
      g.addColorStop(0.55, shiny ? '#fff3bd' : t.fill);
      g.addColorStop(1, shiny ? '#f5b841' : t.rim);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Clipped bird portrait inside warm cream core
      const sheet = sheetsRef.current.get(Math.floor(t.birdId / 6));
      if (sheet && sheet.complete && sheet.naturalWidth > 0) {
        const sw = sheet.naturalWidth / 3;
        const sh = sheet.naturalHeight / 2;
        const sx = (t.birdId % 3) * sw;
        const sy = (Math.floor(t.birdId / 3) % 2) * sh;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#fffcf2';
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.drawImage(sheet, sx, sy, sw, sh, -r * 0.9, -r * 0.9, r * 1.8, r * 1.8);
        ctx.restore();
      }

      // Rosy dumpling cheeks
      ctx.fillStyle = t.cheek;
      ctx.globalAlpha = 0.36;
      ctx.beginPath();
      ctx.ellipse(-r * 0.44, r * 0.16, r * 0.16, r * 0.095, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.44, r * 0.16, r * 0.16, r * 0.095, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Candy-gloss shell rim
      ctx.strokeStyle = shiny ? '#ffd94a' : t.rim;
      ctx.lineWidth = Math.max(2.4, r * 0.075);
      ctx.beginPath();
      ctx.arc(0, 0, r - 1.2, 0, Math.PI * 2);
      ctx.stroke();

      // Top-left specular highlight crescent
      ctx.fillStyle = 'rgba(255,255,255,0.58)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.38, r * 0.26, r * 0.11, -0.55, 0, Math.PI * 2);
      ctx.fill();

      // Level pill at bottom rim for quick matching
      if (showBadge && r >= 22) {
        const bw = r >= 44 ? 22 : 16;
        ctx.fillStyle = shiny ? '#ffd94a' : t.rim;
        ctx.beginPath();
        ctx.roundRect(-bw / 2, r - 12, bw, 12, 6);
        ctx.fill();
        ctx.fillStyle = shiny ? '#5b3007' : '#fffdf4';
        ctx.font = '900 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(level), 0, r - 3);
      }

      // Crown marker for Lv.11 king penguin
      if (level === 11) {
        ctx.fillStyle = '#ffd54f';
        ctx.strokeStyle = '#9c5a12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-18, -r + 6);
        ctx.lineTo(-22, -r - 12);
        ctx.lineTo(-8, -r - 2);
        ctx.lineTo(0, -r - 16);
        ctx.lineTo(8, -r - 2);
        ctx.lineTo(22, -r - 12);
        ctx.lineTo(18, -r + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawStrawBed = (ctx: CanvasRenderingContext2D) => {
      const top = PLUMP_H - 22;
      const g = ctx.createLinearGradient(0, top, 0, PLUMP_H);
      g.addColorStop(0, '#e3be7c');
      g.addColorStop(1, '#ba8843');
      ctx.fillStyle = g;
      ctx.fillRect(0, top, PLUMP_W, 22);
      ctx.strokeStyle = 'rgba(128, 78, 28, 0.34)';
      ctx.lineWidth = 1.6;
      for (let x = -16; x < PLUMP_W + 16; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, top + 5);
        ctx.quadraticCurveTo(x + 12, top + 16, x + 28, top + 7);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + 6, top + 18);
        ctx.quadraticCurveTo(x + 18, top + 9, x + 32, top + 19);
        ctx.stroke();
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (!pausedRef.current && !s.gameOver) {
        acc += rawDt;
        acc = consumeFixedSteps(acc, FIXED_DT, 3, () => {
          const evs = stepPlump(s, FIXED_DT);
          for (const ev of evs) {
            observe('plump', ev.birdId);
            soundEngine.playMatchPop(Math.min(8, ev.level));
            if (ev.grandRelease) {
              soundEngine.playWin();
              triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
            } else if (ev.level >= 7) {
              soundEngine.playArcadeEffect('bird', ev.birdId);
              triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
            } else {
              triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
            }
          }
          if (evs.length > 0) syncHud();
        });
        if (s.gameOver && !paidRef.current) {
          paidRef.current = true;
          const coins = Math.max(10, Math.round(s.score / 25)) * settings.cheats.multiplierBoost;
          const prev = loadBestMap();
          if (s.score > (prev[s.mode] ?? 0)) {
            const nextMap = { ...prev, [s.mode]: s.score };
            saveBestMap(nextMap);
            setBests(nextMap);
          }
          onGameReward(s.bestLevel >= 9 || s.grandReleases > 0, s.score, coins);
          clearPlumpRun();
          syncHud();
        } else if (s.balls.length > 0) {
          saveTick += rawDt;
          if (saveTick > 0.45) {
            saveTick = 0;
            savePlumpRun(s);
          }
        }
      }

      hudTick += rawDt;
      if (hudTick > 0.2) {
        hudTick = 0;
        if (s.energy !== hud.energy || s.combo !== hud.combo) syncHud();
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const fitted = fitHiDpiCanvas(canvas, PLUMP_W, PLUMP_H, settings.powerMode !== 'standard');
      if (!fitted) return;
      const ctx = fitted.ctx;

      ctx.save();
      if (s.shakeTimer > 0 && settings.powerMode === 'standard') {
        const dx = (Math.random() - 0.5) * 2 * s.shakeAmp;
        const dy = (Math.random() - 0.5) * 2 * s.shakeAmp;
        ctx.translate(dx, dy);
      }

      // Sunlit storybook parchment backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, PLUMP_H);
      if (s.mode === 'lotus') {
        bg.addColorStop(0, '#f3faf8');
        bg.addColorStop(0.66, '#d9efe9');
        bg.addColorStop(1, '#7fc2be');
      } else if (s.mode === 'frenzy') {
        bg.addColorStop(0, '#fff7e6');
        bg.addColorStop(1, '#f4d39d');
      } else {
        bg.addColorStop(0, '#fffaf0');
        bg.addColorStop(0.75, '#f5e7c9');
        bg.addColorStop(1, '#ead09f');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, PLUMP_W, PLUMP_H);

      // Gentle diagonal sunbeam highlight
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 240, 0.34)';
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(190, 0);
      ctx.lineTo(90, PLUMP_H);
      ctx.lineTo(-20, PLUMP_H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Inner wood-grain side trims
      ctx.fillStyle = 'rgba(138, 86, 36, 0.08)';
      ctx.fillRect(0, 0, 6, PLUMP_H);
      ctx.fillRect(PLUMP_W - 6, 0, 6, PLUMP_H);

      // Cozy straw nest cushion on floor
      if (s.mode !== 'lotus') {
        drawStrawBed(ctx);
      } else {
        ctx.fillStyle = 'rgba(42, 152, 150, 0.24)';
        ctx.fillRect(0, 365, PLUMP_W, PLUMP_H - 365);
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let wx = 0; wx <= PLUMP_W; wx += 18) {
          const wy = 365 + Math.sin(now * 0.003 + wx * 0.05) * 3;
          if (wx === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      }

      // Danger line
      const danger = s.dangerTimer > 0;
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = danger ? `rgba(216,48,42,${0.55 + Math.sin(now * 0.014) * 0.4})` : 'rgba(154,96,48,0.42)';
      ctx.lineWidth = danger ? 3 : 1.7;
      ctx.beginPath();
      ctx.moveTo(0, DANGER_Y);
      ctx.lineTo(PLUMP_W, DANGER_Y);
      ctx.stroke();
      ctx.restore();

      if (danger) {
        ctx.fillStyle = '#c8342b';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`注意 ${(3 - s.dangerTimer).toFixed(1)}s`, PLUMP_W - 10, DANGER_Y - 6);
      }

      // Warm aim light beam + landing dot + poised bird
      if (!s.gameOver && s.dropCooldown <= 0 && !s.releaseMode) {
        const curTier = PLUMP_TIERS[s.currentLevel - 1];
        const beamGrad = ctx.createLinearGradient(0, DROP_Y, 0, PLUMP_H);
        beamGrad.addColorStop(0, 'rgba(255, 208, 96, 0.28)');
        beamGrad.addColorStop(1, 'rgba(255, 208, 96, 0.04)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(s.dropX - curTier.radius, DROP_Y, curTier.radius * 2, PLUMP_H - DROP_Y);

        // Estimate landing height
        let landY = PLUMP_H - curTier.radius;
        for (const b of s.balls) {
          const br = PLUMP_TIERS[b.level - 1].radius;
          const dx = Math.abs(b.x - s.dropX);
          const sumR = curTier.radius + br;
          if (dx < sumR) {
            const dy = Math.sqrt(sumR * sumR - dx * dx);
            landY = Math.min(landY, b.y - dy);
          }
        }
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(148, 86, 38, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.dropX, DROP_Y);
        ctx.lineTo(s.dropX, landY);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = 'rgba(184, 112, 34, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(s.dropX, Math.max(DROP_Y + curTier.radius, landY), curTier.radius * 0.9, 0, Math.PI * 2);
        ctx.stroke();

        drawBird(ctx, s.currentLevel, s.dropX, DROP_Y, 0, 0, 1, s.currentShiny, false);
      }

      // Balls
      for (const b of s.balls) {
        drawBird(ctx, b.level, b.x, b.y, b.angle, b.squash, b.scale, b.shiny);
        if (s.releaseMode && b.level <= 4) {
          ctx.strokeStyle = '#18b88a';
          ctx.lineWidth = 3;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(b.x, b.y, PLUMP_TIERS[b.level - 1].radius + 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Feather particles
      for (const p of s.particles) {
        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating score text
      ctx.textAlign = 'center';
      for (const f of s.floats) {
        const alpha = 1 - f.life / f.maxLife;
        ctx.globalAlpha = alpha;
        ctx.font = f.big ? '900 20px sans-serif' : '800 15px sans-serif';
        ctx.strokeStyle = '#4a2912';
        ctx.lineWidth = 3;
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [hud.combo, hud.energy, onGameReward, settings.cheats.multiplierBoost, settings.hapticsEnabled, settings.powerMode, syncHud]);

  const toLogical = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * PLUMP_W,
      y: ((e.clientY - rect.top) / rect.height) * PLUMP_H,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.gameOver) return;
    const pt = toLogical(e);
    if (s.releaseMode) {
      if (releaseBirdAt(s, pt.x, pt.y)) {
        soundEngine.playArcadeEffect('bird', 12);
        syncHud();
      }
      return;
    }
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    s.dropX = clampDropX(pt.x, s.currentLevel);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    const pt = toLogical(e);
    stateRef.current.dropX = clampDropX(pt.x, stateRef.current.currentLevel);
  };

  const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const pt = toLogical(e);
    const b = dropPlumpBird(stateRef.current, pt.x);
    if (b) {
      soundEngine.playSelectTick();
      setResumeOffer(null);
      syncHud();
    }
  };

  const curTier = PLUMP_TIERS[hud.currentLevel - 1];
  const nextTier = PLUMP_TIERS[hud.nextLevel - 1];
  const modeBest = Math.max(bests[mode] ?? 0, hud.score);

  return (
    <div
      className="plump-shell safe-area"
      style={
        { '--plump-bg': `url("${new URL(MODE_BG[mode], document.baseURI).href}")` } as React.CSSProperties
      }
    >
      <GameBar
        settings={settings}
        onExitToLobby={onExitToLobby}
        onOpenSettings={onOpenSettings}
        onOpenTrainer={onOpenTrainer}
      >
        <strong className="plump-brand">合成大肥鸟</strong>
        <span className="plump-pill">
          得分 <b>{hud.score.toLocaleString()}</b>
        </span>
        <span className="plump-pill gold">
          最高 <b>{Math.max(best, modeBest).toLocaleString()}</b>
        </span>
        <span className="plump-pill">
          合成 <b>{hud.merges}</b>
        </span>
      </GameBar>

      <main className="plump-stage">
        <aside className="plump-side">
          <div className="plump-modes" role="group" aria-label="鸟窝模式">
            {(Object.keys(PLUMP_MODES) as PlumpMode[]).map((m) => (
              <button
                key={m}
                type="button"
                className="plump-mode-btn"
                aria-pressed={mode === m}
                onClick={() => restart(m)}
              >
                <strong>{PLUMP_MODES[m].name}</strong>
                <small>{MODE_SHORT[m]}</small>
              </button>
            ))}
          </div>

          <section className="plump-card">
            <div className="plump-energy-head">
              <span>羽能道具</span>
              <b>{hud.energy} / 300</b>
            </div>
            <div className="plump-meter">
              <i style={{ width: `${Math.min(100, (hud.energy / 300) * 100)}%` }} />
            </div>
            <div className="plump-tools">
              <button
                type="button"
                disabled={hud.energy < 30 || hud.gameOver}
                onClick={() => {
                  if (swapPreview(stateRef.current)) {
                    soundEngine.playSelectTick();
                    syncHud();
                  }
                }}
              >
                <RefreshCw size={15} />
                <div>
                  <strong>换鸟</strong>
                  <small>互换当前与下只</small>
                </div>
                <b>30</b>
              </button>
              <button
                type="button"
                disabled={hud.energy < 60 || hud.gameOver}
                onClick={() => {
                  if (shakeNest(stateRef.current)) {
                    soundEngine.playCardSnap(4);
                    triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
                    syncHud();
                  }
                }}
              >
                <Wind size={15} />
                <div>
                  <strong>轻摇</strong>
                  <small>震窝促成连合</small>
                </div>
                <b>60</b>
              </button>
              <button
                type="button"
                aria-pressed={hud.releaseMode}
                disabled={hud.energy < 100 || hud.gameOver}
                onClick={() => {
                  stateRef.current.releaseMode = !stateRef.current.releaseMode;
                  soundEngine.playSelectTick();
                  syncHud();
                }}
              >
                <Feather size={15} />
                <div>
                  <strong>放归</strong>
                  <small>点选移走小鸟</small>
                </div>
                <b>100</b>
              </button>
            </div>
            {hud.releaseMode && <small className="plump-tip">请点击窝内一只 Lv.1–4 小鸟放归</small>}
          </section>

          <button type="button" className="btn plump-reset" onClick={() => restart(mode)}>
            重新开始
          </button>
        </aside>

        <section className="plump-nest-wrap" aria-label="大肥鸟合成窝">
          {resumeOffer && !hud.gameOver && (
            <p className="plump-tip" role="status">
              已恢复未完成的鸟窝，可继续合成。
              <button type="button" className="btn-chip" onClick={() => restart(mode)}>
                重新开始
              </button>
            </p>
          )}
          <div className="plump-nest" data-fever={hud.fever > 0 ? '1' : undefined}>
            <canvas
              ref={canvasRef}
              width={PLUMP_W}
              height={PLUMP_H}
              data-resume={resumeOffer ? '1' : undefined}
              onPointerDown={handleDown}
              onPointerMove={handleMove}
              onPointerUp={handleUp}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
            />
          </div>
        </section>

        <aside className="plump-side">
          <section className="plump-card plump-preview-card">
            <span className="plump-card-title">落鸟预览</span>
            <div className="plump-duo">
              <div className="plump-slot">
                <div
                  className="plump-orb"
                  data-shiny={hud.currentShiny}
                  style={{ '--fill': curTier.fill, '--rim': curTier.rim } as React.CSSProperties}
                >
                  <BirdIcon id={curTier.birdId} />
                  {hud.currentShiny && <Sparkles size={13} />}
                </div>
                <small>当前</small>
                <b>
                  Lv.{curTier.level} {TIER_SHORT[curTier.level]}
                </b>
              </div>
              <ArrowRight className="plump-arrow" size={16} />
              <div className="plump-slot next">
                <div
                  className="plump-orb"
                  data-shiny={hud.nextShiny}
                  style={{ '--fill': nextTier.fill, '--rim': nextTier.rim } as React.CSSProperties}
                >
                  <BirdIcon id={nextTier.birdId} />
                  {hud.nextShiny && <Sparkles size={13} />}
                </div>
                <small>下一只</small>
                <b>
                  Lv.{nextTier.level} {TIER_SHORT[nextTier.level]}
                </b>
              </div>
            </div>
            {hud.combo > 1 && <em className="plump-combo">{hud.combo} 连合!</em>}
            {hud.fever > 0 && <em className="plump-fever">🔥 狂热 {hud.fever.toFixed(1)}s</em>}
          </section>

          <section className="plump-card plump-chain">
            <span className="plump-card-title">11 阶肥鸟进化谱</span>
            <div className="plump-tiers">
              {PLUMP_TIERS.map((t) => (
                <div
                  key={t.level}
                  data-reached={t.level <= hud.bestLevel}
                  style={{ '--fill': t.fill, '--rim': t.rim } as React.CSSProperties}
                  title={`Lv.${t.level} ${t.name}`}
                >
                  <span className="plump-tier-dot">
                    <BirdIcon id={t.birdId} />
                  </span>
                  <small>
                    {t.level} {TIER_SHORT[t.level]}
                  </small>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </main>

      {hud.gameOver && (
        <MiniResult
          won={hud.bestLevel >= 9 || hud.grandReleases > 0}
          title={hud.grandReleases > 0 ? '满窝放飞 · 企鹅王现身' : '鸟窝已满'}
          score={hud.score}
          best={Math.max(best, modeBest)}
          coins={Math.max(10, Math.round(hud.score / 25)) * settings.cheats.multiplierBoost}
          summary={`最高 Lv.${hud.bestLevel} ${PLUMP_TIERS[hud.bestLevel - 1].name} · 合成 ${hud.merges} 次${hud.shiny ? ` · 闪光 ${hud.shiny}` : ''}`}
          onExit={onExitToLobby}
          onReplay={() => restart(mode)}
        />
      )}
    </div>
  );
}
export default PlumpTable;
