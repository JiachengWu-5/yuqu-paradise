import { useRestart } from '../../ui/Restart';
import { feat } from '../../platform/milestones';
import { intruder, terrainCache, lifeBar, perch, lightCell } from '../fieldArt';
import { TacticalPause, useBoardDrag, useDeployment, usePlanning, useResumeNotice } from '../deployment';
import { boardPointer } from '../boardPointer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronDown, FastForward, Sprout, Shovel, Sun, Swords, Timer, Trophy } from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { GameBar } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { BirdIcon } from '../birds/BirdIcon';
import { observe } from '../birds/journal';
import { fitHiDpiCanvas, logicalCanvasSize } from '../canvasFit';
import { SIM_STEP, substep } from '../timestep';
import { clearMeadowRun, loadMeadowRun, saveMeadowRun } from './checkpoint';
import { loadCleared, saveCleared } from './progress';
import {
  BIRD_DEFS,
  BIRD_DEF_MAP,
  COLS,
  ENEMY_INFO,
  MEADOW_STAGES,
  awakenBird,
  canPlaceBird,
  canMoveBird,
  moveBird,
  collectDewAt,
  createMeadowState,
  meadowCheat,
  placeBird,
  removeBird,
  stepMeadow,
  advanceMeadowFeedback,
  type BirdDef,
  type MeadowState,
} from './engine';
import './meadow.css';
import '../field.css';

const LOGICAL_W = 900;
const LOGICAL_H = 480;
const LOGICAL = logicalCanvasSize(LOGICAL_W, LOGICAL_H);

const CAT_RING: Record<BirdDef['category'], string> = {
  econ: '#e9b83d',
  shooter: '#3e9f63',
  guard: '#4e8ca8',
  instant: '#d2623a',
  control: '#7a63b3',
};

function shortName(name: string) {
  return name.replace(/^(普通|大斑|叉尾|长尾|大白)/, '').slice(0, 4);
}

function previewCells(def: BirdDef, row: number, col: number, rows: number): [number, number][] {
  const out: [number, number][] = [];
  if (def.id === 'kite' || def.id === 'bulbul' || def.id === 'egret' || def.id === 'blackbird') {
    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = col - 1; c <= col + 1; c++) {
        if (r >= 0 && r < rows && c >= 0 && c < COLS) out.push([r, c]);
      }
    }
    return out;
  }
  if (def.id === 'eagle') {
    for (let c = 0; c < COLS; c++) out.push([row, c]);
    return out;
  }
  if (def.id === 'hoopoe') {
    for (let r = 0; r < rows; r++) for (let c = COLS - 4; c < COLS; c++) out.push([r, c]);
    return out;
  }
  if (def.triple) {
    for (let r = row - 1; r <= row + 1; r++) {
      if (r < 0 || r >= rows) continue;
      for (let c = col; c < COLS; c++) out.push([r, c]);
    }
    return out;
  }
  if (def.chomper) {
    for (let c = col; c <= Math.min(COLS - 1, col + 1); c++) out.push([row, c]);
    return out;
  }
  if (def.shortRange) {
    const end = Math.min(COLS - 1, Math.floor(col + def.shortRange));
    for (let c = col; c <= end; c++) out.push([row, c]);
    return out;
  }
  if (def.damage > 0 && !def.spike) {
    for (let c = col; c < COLS; c++) out.push([row, c]);
    return out;
  }
  return [[row, col]];
}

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
  const [restored] = useState(loadMeadowRun);
  const [planning, setPlanning] = usePlanning(true);
  const reposition = useBoardDrag();
  const { bind, proxy, dragging } = useDeployment();
  const [page, setPage] = useState(0);
  const [stageIdx, setStageIdx] = useState(() => restored?.stage.index ?? 0);
  const [cleared, setCleared] = useState<number[]>(loadCleared);
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    restored ? (restored.stage.conveyor ? null : restored.stage.unlocked[0]) : 'sunbird',
  );
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);
  const [conveyorIdx, setConveyorIdx] = useState<number | null>(null);
  const [shovel, setShovel] = useState(false);
  const [awakenMode, setAwakenMode] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [picker, setPicker] = useState(false);
  const [almanac, setAlmanac] = useState(false);
  const [almanacTab, setAlmanacTab] = useState<'birds' | 'enemies'>('birds');
  const [resumeOffer, dismissResume] = useResumeNotice(!!restored);
  const [initial] = useState(() => restored ?? createMeadowState(0));
  const stateRef = useRef<MeadowState>(initial);
  const [hud, setHud] = useState(() => {
    const s = stateRef.current;
    return {
      dew: Math.floor(s.dew),
      wave: s.wave,
      waves: s.stage.waves,
      score: s.score,
      kills: s.kills,
      cages: s.cagesSaved,
      awakens: s.awakens ?? 1,
      status: s.status,
      cooldowns: { ...s.cooldowns },
      conveyor: s.conveyor.slice(),
    };
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<HTMLImageElement | null>(null);
  const terrain = useRef(terrainCache());
  const sheetsRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const rivalsImgRef = useRef<HTMLImageElement | null>(null);
  const hoverCellRef = useRef<{ row: number; col: number } | null>(null);
  const activeBirdIdRef = useRef<string | null>('sunbird');
  const shovelRef = useRef(false);
  const awakenRef = useRef(false);
  const paidRef = useRef(false);
  const lastSound = useRef(-500);
  const restart = useRestart();
  const pausedRef = useRef(Boolean(paused) || restart.asking || planning || picker || almanac);
  pausedRef.current = Boolean(paused) || restart.asking || planning || picker || almanac;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const activeStage = MEADOW_STAGES[stageIdx];
  const currentCardId = activeStage.conveyor
    ? conveyorIdx != null
      ? (hud.conveyor[conveyorIdx] ?? null)
      : null
    : selectedId;
  activeBirdIdRef.current = currentCardId;
  shovelRef.current = shovel;
  awakenRef.current = awakenMode;

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      dew: Math.floor(s.dew),
      wave: s.wave,
      waves: s.stage.waves,
      score: s.score,
      kills: s.kills,
      cages: s.cagesSaved,
      awakens: s.awakens ?? 0,
      status: s.status,
      cooldowns: { ...s.cooldowns },
      conveyor: s.conveyor.slice(),
    });
  }, []);

  useEffect(() => {
    const flush = () => {
      if (stateRef.current.status === 'playing') saveMeadowRun(stateRef.current);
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

  const startStage = useCallback(
    (idx: number) => {
      setPlanning(true);
      setPage(0);
      setHoverCardId(null);
      hoverCellRef.current = null;
      paidRef.current = false;
      setStageIdx(idx);
      setPicker(false);
      setShovel(false);
      setAwakenMode(false);
      setConveyorIdx(null);
      clearMeadowRun();
      dismissResume();
      const next = createMeadowState(idx);
      stateRef.current = next;
      setSelectedId(next.stage.conveyor ? null : next.stage.unlocked[0]);
      syncHud();
      soundEngine.playCardSnap(3);
    },
    [syncHud],
  );

  useEffect(() => {
    for (let i = 0; i < 12; i++) {
      const img = new Image();
      img.src = `./art/birds-${i}.webp`;
      sheetsRef.current.set(i, img);
    }
    const base = new Image();
    base.src = './art/meadow-turf.webp';
    bgRef.current = base;
    const r = new Image();
    r.src = './art/intruders.webp';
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

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let syncTick = 0;
    let saveTick = 0;

    const drawBirdSprite = (
      ctx: CanvasRenderingContext2D,
      birdId: number,
      x: number,
      y: number,
      size: number,
      alpha = 1,
    ) => {
      const sheet = sheetsRef.current.get(Math.floor(birdId / 6));
      if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;
      const sw = sheet.naturalWidth / 3;
      const sh = sheet.naturalHeight / 2;
      const sx = (birdId % 3) * sw;
      const sy = (Math.floor(birdId / 3) % 2) * sh;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(sheet, sx, sy, sw, sh, x - size * 0.52, y - size * 0.52, size * 1.04, size * 1.04);
      ctx.restore();
    };

    const drawPatrolCart = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
      ctx.save();
      ctx.translate(x, y);
      // Wheels
      ctx.fillStyle = '#332419';
      ctx.strokeStyle = '#d7b26d';
      ctx.lineWidth = 1.6;
      for (const wx of [-11, 10]) {
        ctx.beginPath();
        ctx.arc(wx, 12, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ebd09a';
        ctx.beginPath();
        ctx.arc(wx, 12, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#332419';
      }
      // Wooden body
      const g = ctx.createLinearGradient(0, -14, 0, 11);
      g.addColorStop(0, '#f3ca72');
      g.addColorStop(1, '#c67d2e');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#5c3310';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-19, -8, 38, 19, 6);
      ctx.fill();
      ctx.stroke();
      // Spruce canopy roof
      ctx.fillStyle = '#1f5e4d';
      ctx.beginPath();
      ctx.roundRect(-15, -18, 25, 11, [6, 6, 2, 2]);
      ctx.fill();
      ctx.stroke();
      // Headlight
      ctx.fillStyle = '#fff3ad';
      ctx.beginPath();
      ctx.arc(17, 1, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (pausedRef.current && s.status === 'playing') advanceMeadowFeedback(s, rawDt);
      if (!pausedRef.current && s.status === 'playing') {
        const dt = rawDt * speedRef.current;
        const before = s.score;
        substep(dt, SIM_STEP, (slice) => stepMeadow(s, slice));
        const earned = s.score - before;
        if (earned > 0 && s.status === 'playing' && now - lastSound.current > 175) {
          soundEngine.playMatchPop(earned >= 180 ? 5 : 2);
          triggerHapticPattern(
            earned >= 1000 ? 'fever' : earned >= 180 ? 'milestone' : 'tap',
            settings.hapticsEnabled,
            settings.powerMode,
          );
          lastSound.current = now;
        }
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
          won && s.cartReady.every(Boolean) && feat('clean');
          onGameReward(won, s.score, coins);
          clearMeadowRun();
          syncHud();
        } else {
          saveTick += rawDt;
          if (saveTick > 0.45) {
            saveTick = 0;
            saveMeadowRun(s);
          }
        }
      }

      syncTick += rawDt;
      if (syncTick > 0.14) {
        syncTick = 0;
        syncHud();
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const fitted = fitHiDpiCanvas(canvas, LOGICAL_W, LOGICAL_H, settings.powerMode !== 'standard');
      if (!fitted) return;
      const ctx = fitted.ctx;

      const rows = s.stage.rows;
      const cellW = LOGICAL_W / COLS;
      const cellH = LOGICAL_H / rows;

      terrain.current(ctx, s.stage, bgRef.current ?? undefined, LOGICAL_W, LOGICAL_H);

      // Placement range preview & ghost sprite
      const shifting = reposition.drag.current;
      const moving = shifting?.aim ? s.plants.find((b) => b.uid === shifting.uid) : undefined;
      const hc = shifting?.aim ?? hoverCellRef.current;
      const previewId = moving?.defId ?? activeBirdIdRef.current;
      if (
        hc &&
        hc.row >= 0 &&
        hc.row < rows &&
        hc.col >= 0 &&
        hc.col < COLS &&
        s.status === 'playing' &&
        !shovelRef.current &&
        !awakenRef.current &&
        previewId &&
        BIRD_DEF_MAP[previewId]
      ) {
        const def = BIRD_DEF_MAP[previewId];
        const fits = (r: number, col: number) =>
          moving ? canMoveBird(s, moving.uid, r, col) : canPlaceBird(s, previewId, r, col);
        const ok = fits(hc.row, hc.col);
        for (let r = 0; r < rows; r++)
          for (let col = 0; col < COLS; col++)
            lightCell(ctx, col * cellW, r * cellH, cellW, cellH, fits(r, col));
        const cells = previewCells(def, hc.row, hc.col, rows);
        ctx.fillStyle = ok ? 'rgba(255, 218, 82, 0.55)' : 'rgba(255, 104, 88, 0.2)';
        for (const [rr, cc] of cells) {
          ctx.fillRect(cc * cellW + 2, rr * cellH + 2, cellW - 4, cellH - 4);
        }
        ctx.strokeStyle = ok ? '#ffe073' : '#ff7b6b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(hc.col * cellW + 2, hc.row * cellH + 2, cellW - 4, cellH - 4);
        drawBirdSprite(
          ctx,
          def.birdId,
          (hc.col + 0.5) * cellW,
          (hc.row + 0.5) * cellH,
          cellH * 0.72,
          ok ? 0.62 : 0.35,
        );
        if (!ok) {
          ctx.fillStyle = '#ffdbd5';
          ctx.font = 'bold 16px sans-serif';
          ctx.textAlign = 'center';
          const isWater = s.stage.waterRows.includes(hc.row);
          const msg = moving
            ? '不可换位'
            : s.dew < def.cost
              ? '露珠不足'
              : (s.cooldowns[def.id] ?? 0) > 0
                ? '冷却中'
                : def.carrier
                  ? '仅限水路'
                  : isWater && !def.amphibious
                    ? '需先放池鹭'
                    : '已有飞鸟';
          ctx.strokeStyle = '#682d1f';
          ctx.lineWidth = 4;
          ctx.strokeText(msg, (hc.col + 0.5) * cellW, (hc.row + 0.88) * cellH);
          ctx.fillText(msg, (hc.col + 0.5) * cellW, (hc.row + 0.88) * cellH);
        }
      } else if (hc && shovelRef.current) {
        ctx.strokeStyle = '#ffbe5c';
        ctx.lineWidth = 3;
        ctx.strokeRect(hc.col * cellW + 3, hc.row * cellH + 3, cellW - 6, cellH - 6);
      }

      // Illustrated Patrol Rescue Carts
      for (let r = 0; r < rows; r++) {
        const cx = s.cartActive[r] >= 0 ? s.cartActive[r] * cellW : s.cartReady[r] ? 24 : -99;
        if (cx < -30) continue;
        drawPatrolCart(ctx, cx, (r + 0.52) * cellH);
      }

      // Planted birds
      for (const p of s.plants) {
        if (p.uid === moving?.uid && hc && canMoveBird(s, p.uid, hc.row, hc.col)) continue;
        const def = BIRD_DEF_MAP[p.defId];
        const px = (p.col + 0.5) * cellW - p.recoil * 6;
        const py = (p.row + 0.5) * cellH + Math.sin(s.elapsed * 5 + p.uid) * 2.2;
        const size = def.carrier ? cellH * 0.84 : cellH * 0.72;

        if (def.aura) {
          ctx.fillStyle = 'rgba(255, 224, 102, 0.16)';
          ctx.strokeStyle = 'rgba(255, 220, 104, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, cellW * 1.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (def.carrier) {
          // Lush lotus pad disc under carrier heron
          ctx.fillStyle = '#3c9b5b';
          ctx.strokeStyle = '#9ce69f';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(px, (p.row + 0.62) * cellH, cellW * 0.42, cellH * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.ellipse(px, (p.row + 0.84) * cellH, size * 0.34, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        const by = p.onCarrier ? py - 7 : py;
        if (!def.carrier) perch(ctx, px, by + size * 0.36, size, CAT_RING[def.category]);

        // Dew producer ready ring
        if (def.produces) {
          const pct = Math.max(0, Math.min(1, 1 - p.timer / def.rate));
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.ellipse(
            px,
            by + size * 0.32,
            size * 0.43,
            size * 0.137,
            0,
            -Math.PI / 2,
            -Math.PI / 2 + pct * Math.PI * 2,
          );
          ctx.stroke();
        }

        drawBirdSprite(ctx, def.birdId, px, by - size * 0.08, size * 1.13);

        if (p.stunTimer > 0) {
          ctx.fillStyle = '#e1c5ff';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('晕', px, by - size * 0.44);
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
        const frame = { basic: 0, bucket: 1, pole: 2, speaker: 3, van: 5, boss: 5, cage: 7, stealth: 2 }[
          e.kind
        ];
        const scale = e.kind === 'boss' ? 1.07 : e.kind === 'van' ? 0.94 : e.kind === 'cage' ? 0.76 : 0.71;
        intruder(ctx, riv, frame, ex, ey, cellH * scale, s.elapsed);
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
        lifeBar(
          ctx,
          ex,
          Math.max(2, ey - cellH * 0.47),
          bw,
          totalHp / totalMax,
          e.kind === 'cage' ? '#ffe073' : e.armor ? '#86cefe' : '#ff7560',
        );
      }

      // Projectiles
      for (const bl of s.bullets) {
        ctx.fillStyle = bl.color;
        ctx.strokeStyle = '#1b3629';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bl.x * cellW, (bl.row + 0.48) * cellH, bl.splash ? 9.5 : 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Fog overlay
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
        const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, 18);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.55, '#ffe066');
        g.addColorStop(1, 'rgba(255, 196, 46, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, 18, 0, Math.PI * 2);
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
        ctx.font = '900 20px sans-serif';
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
    const { u, v } = boardPointer({ ...e, logical: LOGICAL });
    const s = stateRef.current;
    return {
      gx: u * COLS,
      gy: v * s.stage.rows,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { gx, gy } = toGrid(e);
    const s = stateRef.current;
    const row = Math.floor(gy);
    const col = Math.floor(gx);
    if (reposition.slide(e, { row, col })) return;
    hoverCellRef.current = row >= 0 && row < s.stage.rows && col >= 0 && col < COLS ? { row, col } : null;
    if (collectDewAt(s, gx, gy, 0.78) > 0) {
      soundEngine.playSelectTick();
      syncHud();
    }
  };

  const tileFrom = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { gx, gy } = toGrid(e);
    return { row: Math.floor(gy), col: Math.floor(gx) };
  };
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary) return;
    if (planning && !shovel && !awakenMode) {
      const { row, col } = tileFrom(e);
      const here = stateRef.current.plants.filter((b) => b.row === row && b.col === col);
      const unit = here.find((b) => b.onCarrier) ?? here[0];
      if (unit) {
        reposition.grab(e, unit.uid);
        hoverCellRef.current = null;
        return;
      }
    }
    tapField(e);
  };
  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    hoverCellRef.current = null;
    reposition.release(
      e,
      tileFrom(e),
      (uid, to) => {
        if (!planning || paused || restart.asking || picker || almanac) return;
        if (moveBird(stateRef.current, uid, to.row, to.col)) {
          triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
          soundEngine.playCardSnap(2);
          syncHud();
          saveMeadowRun(stateRef.current);
        }
      },
      () => tapField(e),
    );
  };
  const tapField = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    const { gx, gy } = toGrid(e);
    if (collectDewAt(s, gx, gy, 0.78) > 0) {
      soundEngine.playSelectTick();
      syncHud();
      return;
    }
    const row = Math.floor(gy);
    const col = Math.floor(gx);
    if (awakenMode) {
      if (awakenBird(s, row, col)) {
        soundEngine.playHuFanfare();
        triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
        setAwakenMode(false);
        dismissResume();
        syncHud();
      } else {
        soundEngine.playSelectTick();
      }
      return;
    }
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
        dismissResume();
        syncHud();
      }
      return;
    }
    if (s.stage.conveyor) return;
    if (selectedId && placeBird(s, selectedId, row, col)) {
      soundEngine.playArcadeEffect('bird', BIRD_DEF_MAP[selectedId].birdId);
      triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
      dismissResume();
      syncHud();
    } else if (selectedId && !canPlaceBird(s, selectedId, row, col)) {
      soundEngine.playSelectTick();
    }
  };

  const dragCard = (id: string, idx?: number) =>
    bind(BIRD_DEF_MAP[id].birdId, {
      start: () => {
        setShovel(false);
        setAwakenMode(false);
        setHoverCardId(null);
        if (idx != null) setConveyorIdx(idx);
        else setSelectedId(id);
      },
      move: (clientX, clientY, drop) => {
        const canvas = canvasRef.current;
        if (!canvas || paused || picker || almanac) return false;
        const { u, v } = boardPointer({ currentTarget: canvas, clientX, clientY, logical: LOGICAL });
        const s = stateRef.current,
          col = Math.floor(u * COLS),
          row = Math.floor(v * s.stage.rows);
        hoverCellRef.current = drop || u < 0 || v < 0 || u >= 1 || v >= 1 ? null : { row, col };
        if (!drop) return canPlaceBird(s, id, row, col);
        if (!placeBird(s, id, row, col, idx)) return false;
        soundEngine.playArcadeEffect('bird', BIRD_DEF_MAP[id].birdId);
        triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
        setConveyorIdx(null);
        dismissResume();
        syncHud();
        saveMeadowRun(s);
        return true;
      },
      cancel: () => {
        hoverCellRef.current = null;
        setHoverCardId(null);
      },
    });
  const stage = activeStage;
  const shownId = hoverCardId ?? currentCardId;
  const shownDef = shownId ? BIRD_DEF_MAP[shownId] : null;
  const cards = stage.conveyor ? hud.conveyor : stage.unlocked;
  const pages = Math.ceil(cards.length / 9);
  const ready = planning && !stateRef.current.elapsed;
  const wavePct = stage.endless ? 100 : Math.min(100, (hud.wave / Math.max(1, hud.waves)) * 100);

  return (
    <div className="mw-shell safe-area" data-planning={planning}>
      {proxy}
      {restart.sheet(() => startStage(stageIdx), '保留已解锁的关卡和养成进度，回到本关的部署阶段。', '重开本关？')}
      <GameBar
        settings={settings}
        onExitToLobby={onExitToLobby}
        onOpenSettings={onOpenSettings}
        onOpenTrainer={onOpenTrainer}
      >
        {restart.button}
        <TacticalPause
          ready={ready}
          stopped={planning}
          toggle={() => {
            setPlanning((v) => !v);
            dismissResume();
          }}
        />
        <strong className="mw-brand">鸟儿大战盗猎者</strong>
        <button type="button" className="mw-stage-btn field-stage" aria-label={stage.name} onClick={() => setPicker(true)}>
          {stage.name.split(' ')[0]}<span>{stage.name.split(' ').slice(1).join(' ')}</span>
          <ChevronDown size={15} />
        </button>
        <span className="field-score" key={hud.score}>
          <Trophy /> {hud.score.toLocaleString()}
        </span>
        <span className="mw-wave">
          第 {hud.wave}/{stage.endless ? '∞' : hud.waves} 波
          <i className="mw-wave-bar">
            <b style={{ width: `${wavePct}%` }} />
          </i>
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
          className="mw-tool-btn awaken"
          disabled={hud.awakens <= 0 && !awakenMode}
          aria-pressed={awakenMode}
          onClick={() => {
            setShovel(false);
            setAwakenMode((v) => !v);
          }}
        >
          <Sprout size={16} />
          觉醒 {hud.awakens}
        </button>
        <button
          type="button"
          className="mw-tool-btn"
          aria-pressed={shovel}
          onClick={() => {
            setAwakenMode(false);
            setShovel((v) => !v);
          }}
        >
          <Shovel size={14} /> 放归
        </button>
        <button
          type="button"
          className="mw-tool-btn field-almanac"
          aria-label="鸟兵图鉴"
          onClick={() => {
            setAlmanacTab('birds');
            setAlmanac(true);
          }}
        >
          <BookOpen size={17} />
          <span>图鉴</span>
        </button>
      </GameBar>

      <div className="field-grid">
        <main className="mw-board-wrap">
          <canvas
            ref={canvasRef}
            width={LOGICAL_W}
            height={LOGICAL_H}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => {
              hoverCellRef.current = null;
            }}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={reposition.cancel}
            onLostPointerCapture={reposition.cancel}
          />
        </main>
        <aside className="field-panel mw-top-deck">
          <header className="field-caption">
            <strong>
              {stage.conveyor ? '盲盒传送带' : ready ? '开战前布阵' : planning ? '战术暂停' : '飞鸟防线'}
            </strong>
            {!stage.conveyor && (
              <b>
                <Sun size={17} fill="#ffe297" />
                {hud.dew} 露珠
              </b>
            )}
          </header>
          {pages > 1 && (
            <nav className="field-tabs" aria-label="飞鸟分页">
              {Array.from({ length: pages }, (_, n) => (
                <button
                  key={n}
                  aria-pressed={page === n}
                  onClick={() => {
                    setPage(n);
                    setShovel(false);
                    setAwakenMode(false);
                    setSelectedId(cards[n * 9]);
                    setHoverCardId(null);
                  }}
                >
                  {['一队', '二队', '三队', '四队'][n]}
                </button>
              ))}
            </nav>
          )}
          <div
            className="mw-cards field-hand"
            data-compact={cards.length > 6 || !!stage.conveyor}
            role="group"
            aria-label="飞鸟防线卡槽"
          >
            {cards.slice(9 * page, 9 * page + 9).map((id, i) => {
              const def = BIRD_DEF_MAP[id],
                cd = stage.conveyor ? 0 : (hud.cooldowns[id] ?? 0);
              const disabled = !stage.conveyor && (hud.dew < def.cost || cd > 0);
              return (
                <button
                  key={stage.conveyor ? id + i : id}
                  {...dragCard(id, stage.conveyor ? i : undefined)}
                  className="mw-seed-card field-unit"
                  data-cat={def.category}
                  disabled={disabled}
                  aria-pressed={
                    (stage.conveyor ? conveyorIdx === i : selectedId === id) && !shovel && !awakenMode
                  }
                  aria-label={
                    def.name + ' · ' + def.role + (stage.conveyor ? ' · 盲盒' : ' · ' + def.cost + ' 露珠')
                  }
                  onMouseEnter={() => setHoverCardId(id)}
                  onMouseLeave={() => setHoverCardId(null)}
                  onClick={() => {
                    setShovel(false);
                    setAwakenMode(false);
                    if (stage.conveyor) setConveyorIdx(i);
                    else setSelectedId(id);
                  }}
                >
                  <BirdIcon id={def.birdId} />
                  <b>{shortName(def.name)}</b>
                  <em>{def.role.slice(0, 4)}</em>
                  <span className="field-cost">{stage.conveyor ? '免费' : def.cost}</span>
                  {cd > 0 && <i className="field-cd">{Math.ceil(cd)}s</i>}
                </button>
              );
            })}
            {!cards.length && <div className="field-empty">下一只飞鸟即将到达</div>}
          </div>
          <div className="mw-brief">
            {awakenMode ? (
              <>
                <b>
                  <Sprout size={15} /> 觉醒
                </b>
                <span>点场上飞鸟释放大招</span>
              </>
            ) : shovel ? (
              <>
                <b>
                  <Shovel size={15} /> 放归
                </b>
                <span>点场上飞鸟，返还 25% 露珠</span>
              </>
            ) : shownDef ? (
              <>
                <b>
                  {shownDef.name} <em>{shownDef.habitat}</em>
                  <i />
                  <Timer size={13} />
                  {shownDef.cd}s{' '}
                  {shownDef.damage > 0 && (
                    <>
                      <Swords size={13} />
                      {shownDef.damage}
                      {shownDef.shots ? '×' + shownDef.shots : ''}
                    </>
                  )}
                </b>
                <span>{dragging ? '拖到亮格，松手部署' : shownDef.desc}</span>
              </>
            ) : (
              <span>拖到地图预览射程，松手部署</span>
            )}
          </div>
        </aside>
      </div>

      {resumeOffer && hud.status === 'playing' && (
        <div className="mw-resume-chip" role="status">
          <span>已恢复上次防线</span>
        </div>
      )}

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
                <button
                  key={st.index}
                  type="button"
                  aria-pressed={stageIdx === st.index}
                  onClick={() => startStage(st.index)}
                >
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

      {almanac && (
        <div className="modal-backdrop" role="dialog" aria-modal aria-label="鸟兵图鉴">
          <div className="modal-card mw-almanac">
            <div className="modal-header">
              <h2 className="modal-title">湿地防线图鉴</h2>
              <div className="mw-tabs">
                <button
                  type="button"
                  className="btn-chip"
                  aria-pressed={almanacTab === 'birds'}
                  onClick={() => setAlmanacTab('birds')}
                >
                  护林飞鸟 {BIRD_DEFS.length}
                </button>
                <button
                  type="button"
                  className="btn-chip"
                  aria-pressed={almanacTab === 'enemies'}
                  onClick={() => setAlmanacTab('enemies')}
                >
                  盗猎敌情 {ENEMY_INFO.length}
                </button>
              </div>
              <button className="btn-chip" data-dismiss onClick={() => setAlmanac(false)}>
                关闭
              </button>
            </div>
            <div className="modal-body">
              {almanacTab === 'birds' ? (
                <div className="mw-codex-grid">
                  {BIRD_DEFS.map((b) => (
                    <section key={b.id} className="mw-codex-card" data-cat={b.category}>
                      <div className="mw-codex-head">
                        <BirdIcon id={b.birdId} />
                        <div>
                          <b>{b.name}</b>
                          <small>
                            {b.role} · {b.habitat}
                          </small>
                        </div>
                        <em className="mw-codex-cost">☀ {b.cost}</em>
                      </div>
                      <p>{b.desc}</p>
                      <div className="mw-codex-stats">
                        <span>冷却 {b.cd}s</span>
                        {!b.instant && <span>生命 {b.hp}</span>}
                        {b.damage > 0 && (
                          <span>
                            伤害 {b.damage}
                            {b.shots ? `×${b.shots}` : ''}
                          </span>
                        )}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="mw-codex-grid">
                  {ENEMY_INFO.map((en) => (
                    <section key={en.kind} className="mw-codex-card enemy">
                      <div className="mw-codex-head">
                        <div>
                          <b>{en.name}</b>
                          <small>
                            {en.tag} · 耐久 {en.hp}
                          </small>
                        </div>
                      </div>
                      <p>{en.desc}</p>
                      <div className="mw-codex-stats">
                        <span>克制：{en.counter}</span>
                      </div>
                    </section>
                  ))}
                </div>
              )}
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
          onReplay={() =>
            startStage(hud.status === 'won' && stageIdx < MEADOW_STAGES.length - 1 ? stageIdx + 1 : stageIdx)
          }
          action={hud.status === 'won' && stageIdx < MEADOW_STAGES.length - 1 ? '下一关' : '再战本关'}
        />
      )}
    </div>
  );
}
export default MeadowTable;
