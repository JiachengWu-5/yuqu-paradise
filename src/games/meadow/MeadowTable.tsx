import { useCallback, useEffect, useRef, useState } from 'react';
import { FastForward, Shovel, Sun, Trophy } from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { GameBar } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { BirdIcon } from '../birds/BirdIcon';
import { observe } from '../birds/journal';
import {
  BIRD_DEF_MAP,
  COLS,
  MEADOW_STAGES,
  canPlaceBird,
  collectDewAt,
  createMeadowState,
  meadowCheat,
  placeBird,
  removeBird,
  stepMeadow,
  type MeadowState,
} from './engine';
import './meadow.css';

const CLEAR_KEY = 'qingyi.meadow.cleared.v1';
function loadCleared(): number[] {
  try {
    return JSON.parse(localStorage.getItem(CLEAR_KEY) ?? '[]');
  } catch {
    return [];
  }
}
function saveCleared(arr: number[]) {
  try {
    localStorage.setItem(CLEAR_KEY, JSON.stringify(arr));
  } catch {
    /* ignore */
  }
}

const LOGICAL_W = 900;
const LOGICAL_H = 420;

export function MeadowTable({
  settings,
  best,
  paused,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
  cheatSignalRef,
}: MiniGameProps & { best: number; paused?: boolean }) {
  const [stageIdx, setStageIdx] = useState(0);
  const [cleared, setCleared] = useState<number[]>(loadCleared);
  const [selectedId, setSelectedId] = useState<string | null>('sunbird');
  const [conveyorIdx, setConveyorIdx] = useState<number | null>(null);
  const [shovel, setShovel] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [picker, setPicker] = useState(false);
  const [hud, setHud] = useState({
    dew: 150,
    wave: 0,
    waves: MEADOW_STAGES[0].waves,
    score: 0,
    kills: 0,
    cages: 0,
    status: 'playing' as MeadowState['status'],
    cooldowns: {} as Record<string, number>,
    conveyor: [] as string[],
  });

  const stateRef = useRef<MeadowState>(createMeadowState(0));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const sheetsRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const rivalsImgRef = useRef<HTMLImageElement | null>(null);
  const paidRef = useRef(false);
  const pausedRef = useRef(Boolean(paused) || picker);
  pausedRef.current = Boolean(paused) || picker;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      dew: Math.floor(s.dew),
      wave: s.wave,
      waves: s.stage.waves,
      score: s.score,
      kills: s.kills,
      cages: s.cagesSaved,
      status: s.status,
      cooldowns: { ...s.cooldowns },
      conveyor: s.conveyor.slice(),
    });
  }, []);

  const startStage = useCallback(
    (idx: number) => {
      paidRef.current = false;
      setStageIdx(idx);
      setPicker(false);
      setShovel(false);
      setConveyorIdx(null);
      const next = createMeadowState(idx);
      stateRef.current = next;
      setSelectedId(next.stage.conveyor ? null : next.stage.unlocked[0]);
      syncHud();
      soundEngine.playCardSnap(3);
    },
    [syncHud],
  );

  // Preload sprites & backgrounds
  useEffect(() => {
    for (let i = 0; i < 12; i++) {
      const img = new Image();
      img.src = `./art/birds-${i}.webp`;
      sheetsRef.current.set(i, img);
    }
    for (const bg of ['garden', 'dusk', 'lotus', 'canopy', 'field-maple']) {
      const img = new Image();
      img.src = `./art/${bg}.webp`;
      bgRef.current.set(bg, img);
    }
    const r = new Image();
    r.src = './art/rivals.webp';
    rivalsImgRef.current = r;
  }, []);

  useEffect(() => {
    if (!cheatSignalRef) return;
    cheatSignalRef.current = () => {
      meadowCheat(stateRef.current);
      syncHud();
      soundEngine.playCoin();
      triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
    };
    return () => {
      cheatSignalRef.current = null;
    };
  }, [cheatSignalRef, settings.hapticsEnabled, settings.powerMode, syncHud]);

  // Main game loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let syncTick = 0;

    const drawBirdSprite = (ctx: CanvasRenderingContext2D, birdId: number, x: number, y: number, size: number) => {
      const sheet = sheetsRef.current.get(Math.floor(birdId / 6));
      if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;
      const sw = sheet.naturalWidth / 3;
      const sh = sheet.naturalHeight / 2;
      const sx = (birdId % 3) * sw;
      const sy = (Math.floor(birdId / 3) % 2) * sh;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, size * 0.48, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(sheet, sx, sy, sw, sh, x - size * 0.52, y - size * 0.52, size * 1.04, size * 1.04);
      ctx.restore();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (!pausedRef.current && s.status === 'playing') {
        const dt = rawDt * speedRef.current;
        stepMeadow(s, dt);
        for (const bid of s.rescuedEvents.splice(0)) observe('meadow', bid);
        if (s.status !== 'playing' && !paidRef.current) {
          paidRef.current = true;
          const won = s.status === 'won';
          if (won) {
            setCleared((prev) => {
              const next = prev.includes(s.stage.index) ? prev : [...prev, s.stage.index];
              saveCleared(next);
              return next;
            });
            soundEngine.playWin();
            triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
          } else {
            soundEngine.playLose();
          }
          const coins = (won ? 120 + s.cagesSaved * 25 : 20) * settings.cheats.multiplierBoost;
          onGameReward(won, s.score, coins);
          syncHud();
        }
      }

      syncTick += rawDt;
      if (syncTick > 0.14) {
        syncTick = 0;
        syncHud();
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rows = s.stage.rows;
      const cellW = LOGICAL_W / COLS;
      const cellH = LOGICAL_H / rows;

      // Backdrop
      const bgImg = bgRef.current.get(s.stage.bg);
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, LOGICAL_W, LOGICAL_H);
      }
      ctx.fillStyle = s.stage.env === 'night' ? 'rgba(10, 22, 34, 0.56)' : 'rgba(16, 46, 28, 0.28)';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Checkerboard lawn & water lanes
      for (let r = 0; r < rows; r++) {
        const isWater = s.stage.waterRows.includes(r);
        for (let c = 0; c < COLS; c++) {
          const even = (r + c) % 2 === 0;
          ctx.fillStyle = isWater
            ? even
              ? 'rgba(34, 134, 152, 0.58)'
              : 'rgba(24, 112, 132, 0.58)'
            : s.stage.env === 'night'
              ? even
                ? 'rgba(28, 70, 56, 0.44)'
                : 'rgba(20, 56, 44, 0.44)'
              : even
                ? 'rgba(84, 168, 72, 0.34)'
                : 'rgba(66, 146, 62, 0.34)';
          ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
        }
      }

      // Rescue carts at left edge
      for (let r = 0; r < rows; r++) {
        const cx = s.cartActive[r] >= 0 ? s.cartActive[r] * cellW : s.cartReady[r] ? 16 : -99;
        if (cx < -30) continue;
        ctx.fillStyle = '#e7a944';
        ctx.strokeStyle = '#5c3310';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx - 14, r * cellH + cellH * 0.28, 28, cellH * 0.44, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2d4b3e';
        ctx.fillRect(cx - 8, r * cellH + cellH * 0.36, 16, 10);
      }

      // Planted birds
      for (const p of s.plants) {
        const def = BIRD_DEF_MAP[p.defId];
        const px = (p.col + 0.5) * cellW - p.recoil * 6;
        const py = (p.row + 0.5) * cellH + Math.sin(now * 0.005 + p.uid) * 2.2;
        const size = def.carrier ? cellH * 0.88 : cellH * 0.72;
        if (def.aura) {
          ctx.fillStyle = 'rgba(255, 224, 102, 0.16)';
          ctx.beginPath();
          ctx.arc(px, py, cellW * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(px, (p.row + 0.84) * cellH, size * 0.36, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        drawBirdSprite(ctx, def.birdId, px, p.onCarrier ? py - 6 : py, size);

        if (p.stunTimer > 0) {
          ctx.fillStyle = '#c89bff';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('晕', px, py - size * 0.42);
        }
        if (p.hp < p.maxHp && !def.spike) {
          const bw = cellW * 0.62;
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(px - bw / 2, p.row * cellH + 4, bw, 5);
          ctx.fillStyle = p.hp / p.maxHp > 0.4 ? '#6ef29d' : '#ff7b6b';
          ctx.fillRect(px - bw / 2, p.row * cellH + 4, bw * (p.hp / p.maxHp), 5);
        }
      }

      // Enemies & birdcages
      const riv = rivalsImgRef.current;
      for (const e of s.enemies) {
        const ex = e.x * cellW;
        const ey = (e.row + 0.52) * cellH;
        ctx.save();
        if (e.kind === 'stealth') ctx.globalAlpha = 0.48;
        if (e.hitFlash > 0) ctx.filter = 'brightness(1.9)';
        if (e.kind === 'cage') {
          ctx.fillStyle = '#5c4b37';
          ctx.strokeStyle = '#ffd573';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(ex - 20, ey - 22, 40, 44, 8);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#d9ccb2';
          for (let bar = -10; bar <= 10; bar += 10) {
            ctx.beginPath();
            ctx.moveTo(ex + bar, ey - 20);
            ctx.lineTo(ex + bar, ey + 20);
            ctx.stroke();
          }
          drawBirdSprite(ctx, 1, ex, ey + 2, 24);
        } else if (e.kind === 'van' || e.kind === 'boss') {
          const w = e.kind === 'boss' ? 88 : 66;
          const h = e.kind === 'boss' ? 58 : 44;
          ctx.fillStyle = e.kind === 'boss' ? '#5c1f24' : '#4a4e57';
          ctx.strokeStyle = '#ffd369';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(ex - w / 2, ey - h / 2, w, h, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffe599';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(e.kind === 'boss' ? '巨型捕车' : '运笼车', ex, ey + 4);
        } else if (riv && riv.complete && riv.naturalWidth > 0) {
          const artIdx = e.kind === 'bucket' ? 1 : e.kind === 'pole' ? 2 : e.kind === 'speaker' ? 3 : 0;
          const sw = riv.naturalWidth / 3;
          const sh = riv.naturalHeight / 2;
          ctx.drawImage(riv, (artIdx % 3) * sw, Math.floor(artIdx / 3) * sh, sw, sh, ex - 24, ey - 28, 48, 56);
          if (e.armor > 0) {
            ctx.strokeStyle = '#b9d8ff';
            ctx.lineWidth = 3;
            ctx.strokeRect(ex - 16, ey - 28, 32, 16);
          }
        }
        ctx.restore();

        if (e.slowTimer > 0) {
          ctx.fillStyle = 'rgba(116, 224, 255, 0.35)';
          ctx.beginPath();
          ctx.arc(ex, ey, 22, 0, Math.PI * 2);
          ctx.fill();
        }
        const totalHp = e.hp + e.armor;
        const totalMax = e.maxHp + (e.kind === 'bucket' ? 520 : 0);
        const bw = e.kind === 'boss' ? 76 : 42;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(ex - bw / 2, ey - 33, bw, 5);
        ctx.fillStyle = e.kind === 'cage' ? '#ffe073' : '#ff6b5a';
        ctx.fillRect(ex - bw / 2, ey - 33, bw * Math.max(0, Math.min(1, totalHp / totalMax)), 5);
      }

      // Projectiles
      for (const bl of s.bullets) {
        ctx.fillStyle = bl.color;
        ctx.beginPath();
        ctx.arc(bl.x * cellW, (bl.row + 0.48) * cellH, bl.splash ? 9 : 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fog overlay (rightmost columns, lifted by hoopoe or blackbird)
      if (s.stage.fogCols > 0 && s.defogTimer <= 0) {
        const startCol = COLS - s.stage.fogCols;
        for (let r = 0; r < rows; r++) {
          for (let c = startCol; c < COLS; c++) {
            const lit = s.plants.some(
              (p) => BIRD_DEF_MAP[p.defId].reveal && Math.abs(p.row - r) <= 1 && Math.abs(p.col - c) <= 1,
            );
            if (lit) continue;
            ctx.fillStyle = 'rgba(205, 224, 218, 0.72)';
            ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
          }
        }
      }

      // Dew orbs
      for (const orb of s.orbs) {
        const ox = orb.x * cellW;
        const oy = orb.y * cellH;
        const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, 16);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.55, '#ffe066');
        g.addColorStop(1, 'rgba(255, 196, 46, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5c3108';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(orb.value), ox, oy + 3);
      }

      // Particles & floating text
      for (const p of s.particles) {
        ctx.globalAlpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * cellW, p.y * cellH, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.textAlign = 'center';
      for (const f of s.floats) {
        ctx.globalAlpha = 1 - f.life / f.maxLife;
        ctx.font = '900 15px sans-serif';
        ctx.strokeStyle = '#182b24';
        ctx.lineWidth = 3;
        ctx.strokeText(f.text, f.x * cellW, f.y * cellH);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x * cellW, f.y * cellH);
      }
      ctx.globalAlpha = 1;
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [onGameReward, settings.cheats.multiplierBoost, settings.hapticsEnabled, settings.powerMode, syncHud]);

  const toGrid = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const s = stateRef.current;
    return {
      gx: ((e.clientX - rect.left) / rect.width) * COLS,
      gy: ((e.clientY - rect.top) / rect.height) * s.stage.rows,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { gx, gy } = toGrid(e);
    if (collectDewAt(stateRef.current, gx, gy, 0.78) > 0) {
      soundEngine.playSelectTick();
      syncHud();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    const { gx, gy } = toGrid(e);
    if (collectDewAt(s, gx, gy, 0.78) > 0) {
      soundEngine.playSelectTick();
      syncHud();
      return;
    }
    const row = Math.floor(gy);
    const col = Math.floor(gx);
    if (shovel) {
      if (removeBird(s, row, col)) {
        soundEngine.playCardSnap(2);
        syncHud();
      }
      setShovel(false);
      return;
    }
    if (s.stage.conveyor && conveyorIdx != null && s.conveyor[conveyorIdx]) {
      const id = s.conveyor[conveyorIdx];
      if (placeBird(s, id, row, col, conveyorIdx)) {
        soundEngine.playArcadeEffect('bird', BIRD_DEF_MAP[id].birdId);
        triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
        setConveyorIdx(null);
        syncHud();
      }
      return;
    }
    if (selectedId && placeBird(s, selectedId, row, col)) {
      soundEngine.playArcadeEffect('bird', BIRD_DEF_MAP[selectedId].birdId);
      triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
      syncHud();
    } else if (selectedId && !canPlaceBird(s, selectedId, row, col)) {
      soundEngine.playSelectTick();
    }
  };

  const stage = MEADOW_STAGES[stageIdx];

  return (
    <div className="mw-shell safe-area">
      <GameBar
        settings={settings}
        onExitToLobby={onExitToLobby}
        onOpenSettings={onOpenSettings}
        onOpenTrainer={onOpenTrainer}
      >
        <strong className="mw-brand">鸟儿大战盗猎者</strong>
        <button type="button" className="mw-stage-btn" onClick={() => setPicker(true)}>
          {stage.name}
        </button>
        <span className="mw-dew">
          <Sun size={14} /> {hud.dew}
        </span>
        <span className="mw-wave">
          第 {hud.wave}/{stage.endless ? '∞' : hud.waves} 波
        </span>
        <button
          type="button"
          className="mw-tool-btn"
          aria-pressed={speed === 2}
          onClick={() => setSpeed((v) => (v === 1 ? 2 : 1))}
        >
          <FastForward size={14} /> {speed}×
        </button>
        <button
          type="button"
          className="mw-tool-btn"
          aria-pressed={shovel}
          onClick={() => setShovel((v) => !v)}
        >
          <Shovel size={14} /> 放归
        </button>
      </GameBar>

      <div className="mw-cards" role="group" aria-label="飞鸟防线卡槽">
        {stage.conveyor
          ? hud.conveyor.map((id, i) => {
              const def = BIRD_DEF_MAP[id];
              return (
                <button
                  key={`${id}-${i}`}
                  type="button"
                  aria-pressed={conveyorIdx === i}
                  onClick={() => {
                    setShovel(false);
                    setConveyorIdx(i);
                  }}
                >
                  <BirdIcon id={def.birdId} />
                  <span>{def.name.slice(0, 3)}</span>
                </button>
              );
            })
          : stage.unlocked.slice(0, 12).map((id) => {
              const def = BIRD_DEF_MAP[id];
              const cd = hud.cooldowns[id] ?? 0;
              const disabled = hud.dew < def.cost || cd > 0;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selectedId === id && !shovel}
                  onClick={() => {
                    setShovel(false);
                    setSelectedId(id);
                  }}
                  title={`${def.name} · ${def.role} · ${def.cost}露珠`}
                >
                  <BirdIcon id={def.birdId} />
                  <small>{def.cost}</small>
                  {cd > 0 && <em className="mw-cd">{cd.toFixed(0)}</em>}
                </button>
              );
            })}
      </div>

      <main className="mw-board-wrap">
        <canvas
          ref={canvasRef}
          width={LOGICAL_W}
          height={LOGICAL_H}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
        />
      </main>

      {picker && (
        <div className="modal-backdrop" role="dialog" aria-modal aria-label="选择湿地关卡">
          <div className="modal-card mw-picker">
            <div className="modal-header">
              <h2 className="modal-title">选择生态战场</h2>
              <button className="btn-chip" data-dismiss onClick={() => setPicker(false)}>
                关闭
              </button>
            </div>
            <div className="modal-body mw-stage-grid">
              {MEADOW_STAGES.map((st) => (
                <button key={st.index} type="button" aria-pressed={stageIdx === st.index} onClick={() => startStage(st.index)}>
                  <b>
                    {cleared.includes(st.index) && <Trophy size={13} />} {st.name}
                  </b>
                  <small>
                    {st.chapter} · {st.rows}行 · {st.endless ? '无尽' : `${st.waves}波`}
                  </small>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {hud.status !== 'playing' && (
        <MiniResult
          won={hud.status === 'won'}
          title={hud.status === 'won' ? '守住湿地防线' : '防线被突破'}
          score={hud.score}
          best={Math.max(best, hud.score)}
          coins={(hud.status === 'won' ? 120 + hud.cages * 25 : 20) * settings.cheats.multiplierBoost}
          summary={`${stage.name} · 击退 ${hud.kills} · 破笼救鸟 ${hud.cages}`}
          onExit={onExitToLobby}
          onReplay={() => startStage(hud.status === 'won' && stageIdx < MEADOW_STAGES.length - 1 ? stageIdx + 1 : stageIdx)}
          action={hud.status === 'won' && stageIdx < MEADOW_STAGES.length - 1 ? '下一关' : '再战本关'}
        />
      )}
    </div>
  );
}
export default MeadowTable;
