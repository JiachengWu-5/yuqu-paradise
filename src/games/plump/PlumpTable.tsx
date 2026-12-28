import { useCallback, useEffect, useRef, useState } from 'react';
import { Feather, RefreshCw, Sparkles, Wind } from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { GameBar } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { BirdIcon } from '../birds/BirdIcon';
import { observe } from '../birds/journal';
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
  try {
    return JSON.parse(localStorage.getItem(SAVE_BEST_KEY) ?? '{}');
  } catch {
    return {};
  }
}
function saveBestMap(m: Partial<Record<PlumpMode, number>>) {
  try {
    localStorage.setItem(SAVE_BEST_KEY, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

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
  const [mode, setMode] = useState<PlumpMode>('classic');
  const [bests, setBests] = useState(loadBestMap);
  const [hud, setHud] = useState(() => {
    const s = createPlumpState('classic');
    return {
      score: 0,
      energy: s.energy,
      bestLevel: s.bestLevel,
      combo: 0,
      merges: 0,
      shiny: 0,
      currentLevel: s.currentLevel,
      currentShiny: s.currentShiny,
      nextLevel: s.nextLevel,
      nextShiny: s.nextShiny,
      releaseMode: false,
      gameOver: false,
      grandReleases: 0,
    };
  });

  const stateRef = useRef<PlumpState>(createPlumpState('classic'));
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
    });
  }, []);

  const restart = useCallback(
    (nextMode: PlumpMode = mode) => {
      paidRef.current = false;
      setMode(nextMode);
      stateRef.current = createPlumpState(nextMode);
      syncHud();
      soundEngine.playCardSnap(3);
    },
    [mode, syncHud],
  );

  // Preload all bird sheets referenced by our 11 tiers
  useEffect(() => {
    for (const tier of PLUMP_TIERS) {
      const idx = Math.floor(tier.birdId / 6);
      if (sheetsRef.current.has(idx)) continue;
      const img = new Image();
      img.src = `./art/birds-${idx}.webp`;
      sheetsRef.current.set(idx, img);
    }
  }, []);

  // Trainer cheat hook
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

  // Physics + 60fps Canvas loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudTick = 0;

    const drawBird = (
      ctx: CanvasRenderingContext2D,
      level: number,
      x: number,
      y: number,
      angle: number,
      squash: number,
      scale: number,
      shiny: boolean,
    ) => {
      const t = PLUMP_TIERS[level - 1];
      const r = t.radius;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale((1 + squash) * scale, (1 - squash) * scale);

      if (shiny) {
        ctx.save();
        ctx.strokeStyle = '#ffdf5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Soft plump belly shadow & fill
      const g = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, shiny ? '#fff2b2' : t.fill);
      g.addColorStop(1, shiny ? '#f5b841' : t.rim);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Clipped bird portrait inside the dumpling
      const sheet = sheetsRef.current.get(Math.floor(t.birdId / 6));
      if (sheet && sheet.complete && sheet.naturalWidth > 0) {
        const sw = sheet.naturalWidth / 3;
        const sh = sheet.naturalHeight / 2;
        const sx = (t.birdId % 3) * sw;
        const sy = (Math.floor(t.birdId / 3) % 2) * sh;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(sheet, sx, sy, sw, sh, -r * 0.92, -r * 0.92, r * 1.84, r * 1.84);
        ctx.restore();
      }

      // Rosy dumpling cheeks + crisp outer rim
      ctx.fillStyle = t.cheek;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.ellipse(-r * 0.44, r * 0.18, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.44, r * 0.18, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = shiny ? '#ffd94a' : t.rim;
      ctx.lineWidth = Math.max(1.8, r * 0.065);
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
      ctx.stroke();

      // Gloss highlight
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.36, r * 0.24, r * 0.12, -0.5, 0, Math.PI * 2);
      ctx.fill();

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

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (!pausedRef.current && !s.gameOver) {
        acc += rawDt;
        let steps = 0;
        while (acc >= FIXED_DT && steps < 3) {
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
          acc -= FIXED_DT;
          steps++;
        }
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
          syncHud();
        }
      }

      hudTick += rawDt;
      if (hudTick > 0.2) {
        hudTick = 0;
        if (s.energy !== hud.energy || s.combo !== hud.combo) syncHud();
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, PLUMP_W, PLUMP_H);

      ctx.save();
      if (s.shakeTimer > 0 && settings.powerMode === 'standard') {
        const dx = (Math.random() - 0.5) * 2 * s.shakeAmp;
        const dy = (Math.random() - 0.5) * 2 * s.shakeAmp;
        ctx.translate(dx, dy);
      }

      // Cozy wooden nest backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, PLUMP_H);
      if (s.mode === 'lotus') {
        bg.addColorStop(0, '#eef7f4');
        bg.addColorStop(0.7, '#d4ebe6');
        bg.addColorStop(1, '#7fc2be');
      } else if (s.mode === 'frenzy') {
        bg.addColorStop(0, '#fff4df');
        bg.addColorStop(1, '#f8d8a2');
      } else {
        bg.addColorStop(0, '#fdf6e6');
        bg.addColorStop(1, '#ebd6ad');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, PLUMP_W, PLUMP_H);

      // Lotus water surface overlay
      if (s.mode === 'lotus') {
        ctx.fillStyle = 'rgba(44, 152, 150, 0.22)';
        ctx.fillRect(0, 365, PLUMP_W, PLUMP_H - 365);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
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
      ctx.strokeStyle = danger ? `rgba(220,56,48,${0.55 + Math.sin(now * 0.014) * 0.4})` : 'rgba(160,92,48,0.4)';
      ctx.lineWidth = danger ? 3 : 1.6;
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

      // Aim guide + current poised bird
      if (!s.gameOver && s.dropCooldown <= 0 && !s.releaseMode) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(148, 86, 38, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.dropX, DROP_Y);
        ctx.lineTo(s.dropX, PLUMP_H);
        ctx.stroke();
        ctx.restore();
        drawBird(ctx, s.currentLevel, s.dropX, DROP_Y, 0, 0, 1, s.currentShiny);
      }

      // Balls
      for (const b of s.balls) {
        drawBird(ctx, b.level, b.x, b.y, b.angle, b.squash, b.scale, b.shiny);
        if (s.releaseMode && b.level <= 4) {
          ctx.strokeStyle = '#1cd4a0';
          ctx.lineWidth = 2.5;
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
      syncHud();
    }
  };

  const nextTier = PLUMP_TIERS[hud.nextLevel - 1];
  const modeBest = Math.max(bests[mode] ?? 0, hud.score);

  return (
    <div className="plump-shell safe-area">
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
      </GameBar>

      <main className="plump-stage">
        <aside className="plump-side">
          <div className="plump-modes" role="group" aria-label="鸟窝模式">
            {(Object.keys(PLUMP_MODES) as PlumpMode[]).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => restart(m)}
              >
                {PLUMP_MODES[m].name}
              </button>
            ))}
          </div>

          <section className="plump-box">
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
                <RefreshCw size={15} /> 换鸟 <b>30</b>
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
                <Wind size={15} /> 轻摇 <b>60</b>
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
                <Feather size={15} /> 放归 <b>100</b>
              </button>
            </div>
            {hud.releaseMode && <small className="plump-tip">请点击窝内一只 Lv.1–4 小鸟放归</small>}
          </section>
          <button type="button" className="btn plump-reset" onClick={() => restart(mode)}>
            重新开始
          </button>
        </aside>

        <section className="plump-nest-wrap" aria-label="大肥鸟合成窝">
          <div className="plump-nest">
            <canvas
              ref={canvasRef}
              width={PLUMP_W}
              height={PLUMP_H}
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
          <section className="plump-box plump-next">
            <span>下一只</span>
            <div className="plump-next-icon" data-shiny={hud.nextShiny}>
              <BirdIcon id={nextTier.birdId} />
              {hud.nextShiny && <Sparkles size={14} />}
            </div>
            <b>
              Lv.{nextTier.level} {nextTier.name}
            </b>
            {hud.combo > 1 && <em className="plump-combo">{hud.combo} 连合!</em>}
          </section>

          <section className="plump-box plump-chain">
            <span>11 阶进化链</span>
            <div className="plump-tiers">
              {PLUMP_TIERS.map((t) => (
                <div key={t.level} data-reached={t.level <= hud.bestLevel} title={`Lv.${t.level} ${t.name}`}>
                  <BirdIcon id={t.birdId} />
                  <small>{t.level}</small>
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
