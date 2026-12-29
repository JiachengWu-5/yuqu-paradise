import { useRestart } from '../../ui/Restart';
import { feat } from '../../platform/milestones';
import { intruder, terrainCache, lifeBar, perch, lightCell } from '../fieldArt';
import {
  FieldButton,
  TacticalPause,
  useBoardDrag,
  useDeployment,
  usePlanning,
  useResumeNotice,
} from '../deployment';
import { boardPointer } from '../boardPointer';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronDown,
  ArrowDownToLine,
  Mountain,
  Target,
  BookOpen,
  Check,
  Compass,
  FastForward,
  Heart,
  Sparkles,
  Trophy,
  Undo2,
  X,
  Zap,
} from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { GameBar } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { BirdIcon } from '../birds/BirdIcon';
import { observe } from '../birds/journal';
import { fitHiDpiCanvas, logicalCanvasSize } from '../canvasFit';
import { SIM_STEP, substep } from '../timestep';
import { isPlainObject, loadRecord, saveJson } from '../../platform/save';
import { clearArkRun, loadArkRun, saveArkRun } from './checkpoint';
import {
  ARK_ENEMY_INFO,
  ARK_MAPS,
  MAP_COLS,
  MAP_ROWS,
  OPERATORS,
  OP_MAP,
  RANGE_MODES,
  arkCheat,
  canDeploy,
  canMoveOp,
  moveOp,
  canRushWave,
  computeRangeCells,
  configureOpRange,
  createArkState,
  deployOp,
  opRange,
  retreatOp,
  rushNextWave,
  stepArk,
  advanceArkFeedback,
  triggerOpSkill,
  type ArkState,
  type Dir,
  type RangeMode,
} from './engine';
import './ark.css';
import '../field.css';

const SAVE_KEY = 'qingyi.arkbirds.v1';
interface ArkSave {
  stars: Record<number, number>;
  elites: string[];
}
function loadArkSave(): ArkSave {
  const raw = loadRecord(
    SAVE_KEY,
    { stars: {}, elites: [] as string[] },
    (v): v is { stars?: unknown; elites?: unknown } => isPlainObject(v),
  );
  const stars: Record<number, number> = {};
  if (isPlainObject(raw.stars)) {
    for (const [k, n] of Object.entries(raw.stars)) {
      if (Number.isInteger(Number(k)) && typeof n === 'number' && Number.isFinite(n)) stars[Number(k)] = n;
    }
  }
  const elites = Array.isArray(raw.elites)
    ? raw.elites.filter((id): id is string => typeof id === 'string')
    : [];
  return { stars, elites };
}
function saveArkSave(s: ArkSave) {
  saveJson(SAVE_KEY, s);
}

const LOGICAL_W = 800;
const LOGICAL_H = 480;
const LOGICAL = logicalCanvasSize(LOGICAL_W, LOGICAL_H);

const DIRS: { dir: Dir; label: string; arrow: string }[] = [
  { dir: 2, label: '左', arrow: '◀' },
  { dir: 3, label: '上', arrow: '▲' },
  { dir: 1, label: '下', arrow: '▼' },
  { dir: 0, label: '右', arrow: '▶' },
];

const PLACE_LONG = { ground: '地面', high: '高台', both: '高台或地面' } as const;
const MODE_LIST: RangeMode[] = ['standard', 'reach', 'wide'];

function shortName(name: string) {
  return name.replace(/^(普通|大斑|大白)/, '').slice(0, 4);
}

export function ArkTable({
  settings,
  best,
  paused,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
  cheatSignalRef,
}: MiniGameProps & { best: number; paused?: boolean }) {
  const [restored] = useState(loadArkRun);
  const [planning, setPlanning] = usePlanning(true);
  const reposition = useBoardDrag();
  const { bind, proxy, dragging } = useDeployment();
  const [save, setSave] = useState<ArkSave>(loadArkSave);
  const [resumeOffer, dismissResume] = useResumeNotice(!!restored);
  const [mapIdx, setMapIdx] = useState(() => restored?.map.index ?? 0);
  const [challenge, setChallenge] = useState(() => restored?.challenge ?? false);
  const [challengePick, setChallengePick] = useState(() => restored?.challenge ?? false);
  const [picker, setPicker] = useState(false);
  const [codex, setCodex] = useState(false);
  const [codexTab, setCodexTab] = useState<'ops' | 'enemies'>('ops');
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [autoSkill, setAutoSkill] = useState(restored?.autoSkill ?? false);
  const [page, setPage] = useState(0);
  const [dockId, setDockId] = useState<string | null>(null);
  const [pendingRangeMode, setPendingRangeMode] = useState<RangeMode>('standard');
  const [aimCell, setAimCell] = useState<{
    col: number;
    row: number;
    dir: Dir;
    rangeMode: RangeMode;
  } | null>(null);
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [initial] = useState(() => restored ?? createArkState(0, false, save.elites));
  const stateRef = useRef<ArkState>(initial);
  const [hud, setHud] = useState(() => {
    const s = stateRef.current;
    return {
      dp: Math.floor(s.dp),
      life: s.life,
      defeated: s.defeated,
      total: s.totalEnemies,
      score: s.score,
      pits: s.pits,
      status: s.status,
      cds: { ...s.redeployCd },
      deployed: s.ops.map((o) => o.defId),
      canRush: canRushWave(s),
    };
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<HTMLImageElement | null>(null);
  const terrain = useRef(terrainCache());
  const sheetsRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const rivalsImgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  const paidRef = useRef(false);
  const lastSound = useRef(-500);
  const bulletTimeRef = useRef(false);
  const restart = useRestart();
  const pausedRef = useRef(Boolean(paused) || restart.asking || planning || picker || codex);
  pausedRef.current = Boolean(paused) || restart.asking || planning || picker || codex;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  bulletTimeRef.current = Boolean(dockId || aimCell || selectedUid != null);

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setSelectedUid((id) => (id !== null && !s.ops.some((op) => op.uid === id) ? null : id));
    setHud({
      dp: Math.floor(s.dp),
      life: s.life,
      defeated: s.defeated,
      total: s.totalEnemies,
      score: s.score,
      pits: s.pits,
      status: s.status,
      cds: { ...s.redeployCd },
      deployed: s.ops.map((o) => o.defId),
      canRush: canRushWave(s),
    });
  }, []);

  useEffect(() => {
    const flush = () => {
      if (stateRef.current.status === 'playing') saveArkRun(stateRef.current);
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

  const startMap = useCallback(
    (idx: number, nextChallenge = challenge) => {
      setPlanning(true);
      setPage(0);
      paidRef.current = false;
      dragStartRef.current = null;
      setMapIdx(idx);
      setChallenge(nextChallenge);
      setPicker(false);
      setDockId(null);
      setAimCell(null);
      setSelectedUid(null);
      clearArkRun();
      dismissResume();
      const next = createArkState(idx, nextChallenge, save.elites);
      next.autoSkill = autoSkill;
      stateRef.current = next;
      syncHud();
      soundEngine.playCardSnap(3);
    },
    [autoSkill, challenge, save.elites, syncHud],
  );

  useEffect(() => {
    stateRef.current.autoSkill = autoSkill;
  }, [autoSkill]);

  useEffect(() => {
    for (let i = 0; i < 12; i++) {
      const img = new Image();
      img.src = `./art/birds-${i}.webp`;
      sheetsRef.current.set(i, img);
    }
    const base = new Image();
    base.src = './art/ark-pass.webp';
    bgRef.current = base;
    const riv = new Image();
    riv.src = './art/intruders.webp';
    rivalsImgRef.current = riv;
  }, []);

  useEffect(() => {
    if (!cheatSignalRef) return;
    cheatSignalRef.current = () => {
      arkCheat(stateRef.current);
      syncHud();
      soundEngine.playCoin();
      triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
    };
    return () => {
      cheatSignalRef.current = null;
    };
  }, [cheatSignalRef, settings.hapticsEnabled, settings.powerMode, syncHud]);

  const confirmDeploy = useCallback(() => {
    if (!dockId || !aimCell) return;
    if (deployOp(stateRef.current, dockId, aimCell.col, aimCell.row, aimCell.dir, aimCell.rangeMode)) {
      soundEngine.playArcadeEffect('bird', OP_MAP[dockId].birdId);
      triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
      dismissResume();
      syncHud();
      saveArkRun(stateRef.current);
    }
    setDockId(null);
    setAimCell(null);
    dragStartRef.current = null;
  }, [aimCell, dockId, settings.hapticsEnabled, settings.powerMode, syncHud]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let syncTick = 0;
    let saveTick = 0;

    const drawBird = (
      ctx: CanvasRenderingContext2D,
      birdId: number,
      x: number,
      y: number,
      r: number,
      facing: Dir,
      alpha = 1,
    ) => {
      const sheet = sheetsRef.current.get(Math.floor(birdId / 6));
      if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;
      const sw = sheet.naturalWidth / 3;
      const sh = sheet.naturalHeight / 2;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      // The illustrations all face right. Use a slight tilt for vertical aim.
      if (facing !== 0) ctx.scale(-1, 1);
      if (facing === 1 || facing === 3) ctx.rotate(facing === 1 ? 0.24 : -0.24);
      ctx.drawImage(
        sheet,
        (birdId % 3) * sw,
        (Math.floor(birdId / 3) % 2) * sh,
        sw,
        sh,
        -r,
        -r,
        r * 2,
        r * 2,
      );
      ctx.restore();
    };

    const drawDirChevron = (
      ctx: CanvasRenderingContext2D,
      px: number,
      py: number,
      dir: Dir,
      color: string,
    ) => {
      const angle = dir === 0 ? 0 : dir === 1 ? Math.PI / 2 : dir === 2 ? Math.PI : -Math.PI / 2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#201809';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(37, 0);
      ctx.lineTo(26, -8);
      ctx.lineTo(26, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (pausedRef.current && s.status === 'playing') advanceArkFeedback(s, rawDt);
      if (!pausedRef.current && s.status === 'playing') {
        const scale = bulletTimeRef.current ? 0.25 : speedRef.current;
        const before = s.score;
        substep(rawDt * scale, SIM_STEP, (slice) => stepArk(s, slice));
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
        for (const bid of s.usedBirds.splice(0)) observe('arkbirds', bid);
        if (s.status !== 'playing' && !paidRef.current) {
          paidRef.current = true;
          const won = s.status === 'won';
          if (won) {
            const stars = s.leaked === 0 ? 3 : s.life >= s.maxLife / 2 ? 2 : 1;
            setSave((prev) => {
              const next: ArkSave = {
                ...prev,
                stars: { ...prev.stars, [s.map.index]: Math.max(prev.stars[s.map.index] ?? 0, stars) },
              };
              saveArkSave(next);
              return next;
            });
            soundEngine.playWin();
            triggerHapticPattern('hu_win', settings.hapticsEnabled, settings.powerMode);
          } else {
            soundEngine.playLose();
          }
          const baseCoins = won ? 140 + (s.leaked === 0 ? 60 : 0) : 20;
          const coins =
            Math.round(baseCoins * (won && s.challenge ? 1.5 : 1)) * settings.cheats.multiplierBoost;
          won && s.leaked === 0 && feat('guardian');
          onGameReward(won, s.score, coins);
          clearArkRun();
          syncHud();
        } else {
          saveTick += rawDt;
          if (saveTick > 0.45) {
            saveTick = 0;
            saveArkRun(s);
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

      const cw = LOGICAL_W / MAP_COLS;
      const ch = LOGICAL_H / MAP_ROWS;

      terrain.current(ctx, s.map, bgRef.current ?? undefined, LOGICAL_W, LOGICAL_H);
      const shifting = reposition.drag.current;
      const destination = shifting?.aim;
      if (shifting && destination) {
        for (let r = 0; r < MAP_ROWS; r++)
          for (let col = 0; col < MAP_COLS; col++)
            lightCell(ctx, col * cw, r * ch, cw, ch, canMoveOp(s, shifting.uid, col, r));
      } else if (dockId) {
        for (let r = 0; r < MAP_ROWS; r++)
          for (let col = 0; col < MAP_COLS; col++) {
            lightCell(ctx, col * cw, r * ch, cw, ch, canDeploy(s, dockId, col, r));
          }
      }

      // Aim range preview while choosing direction & rangeMode
      if (dockId && aimCell) {
        const def = OP_MAP[dockId];
        const cells = computeRangeCells(dockId, aimCell.col, aimCell.row, aimCell.dir, aimCell.rangeMode);
        ctx.fillStyle = 'rgba(255, 193, 61, 0.52)';
        ctx.strokeStyle = '#ffe073';
        ctx.lineWidth = 2;
        for (const [tc, tr] of cells) {
          if (tc >= 0 && tc < MAP_COLS && tr >= 0 && tr < MAP_ROWS) {
            ctx.fillRect(tc * cw + 3, tr * ch + 3, cw - 6, ch - 6);
            ctx.strokeRect(tc * cw + 3, tr * ch + 3, cw - 6, ch - 6);
          }
        }
        const gx = (aimCell.col + 0.5) * cw;
        const gy = (aimCell.row + 0.5) * ch;
        perch(ctx, gx, gy + 20, 62, '#24c597');
        drawBird(ctx, def.birdId, gx, gy - 5, 33, aimCell.dir, 0.96);
        drawDirChevron(ctx, gx, gy, aimCell.dir, '#ffe066');
      }

      // Selected operator range
      const selOp = selectedUid != null ? s.ops.find((o) => o.uid === selectedUid) : null;
      if (selOp) {
        ctx.fillStyle = 'rgba(116, 255, 214, 0.28)';
        ctx.strokeStyle = '#7dffdb';
        ctx.lineWidth = 1.8;
        const ghost = destination && canMoveOp(s, selOp.uid, destination.col, destination.row);
        const currentRange = ghost
          ? computeRangeCells(selOp.defId, destination.col, destination.row, selOp.dir, selOp.rangeMode)
          : opRange(selOp);
        for (const [tc, tr] of currentRange) {
          if (tc >= 0 && tc < MAP_COLS && tr >= 0 && tr < MAP_ROWS) {
            ctx.fillRect(tc * cw + 3, tr * ch + 3, cw - 6, ch - 6);
            ctx.strokeRect(tc * cw + 3, tr * ch + 3, cw - 6, ch - 6);
          }
        }
      }

      // Operators
      for (const op of s.ops) {
        const def = OP_MAP[op.defId];
        const show =
          shifting?.uid === op.uid && destination && canMoveOp(s, op.uid, destination.col, destination.row)
            ? destination
            : op;
        const px = (show.col + 0.5) * cw,
          py = (show.row + 0.5) * ch;
        ctx.save();
        if (op.hitFlash > 0) ctx.filter = 'brightness(1.9)';
        perch(ctx, px, py + 18, 65, op.elite ? '#f9ab2d' : selectedUid === op.uid ? '#24cf98' : '#307861');
        const kick = op.atkTimer > 0 ? Math.max(0, 1 - (def.interval - op.atkTimer) * 6) * 4 : 0;
        drawBird(
          ctx,
          def.birdId,
          px + [1, 0, -1, 0][op.dir] * kick,
          py - 7 - Math.sin(s.elapsed * 3 + op.uid) * 1.4 + [0, 1, 0, -1][op.dir] * kick,
          32,
          op.dir,
        );
        ctx.restore();

        drawDirChevron(ctx, px, py, op.dir, op.elite ? '#ffd566' : '#f4e8bd');

        lifeBar(ctx, px, py + 24, 47, op.hp / op.maxHp, '#6eec9f');
        lifeBar(ctx, px, py + 30, 47, op.sp / def.skillSp, op.sp >= def.skillSp ? '#ffe066' : '#5cbfff');

        if (op.sp >= def.skillSp) {
          ctx.fillStyle = '#ffe066';
          ctx.font = 'bold 15px sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = '#834818';
          ctx.lineWidth = 3;
          ctx.strokeText('大招', px, py - 24);
          ctx.fillText('大招', px, py - 24);
        }
      }

      for (const e of s.enemies) {
        const ex = e.x * cw,
          ey = e.y * ch - (e.flying ? 9 : 0);
        const size = e.kind === 'boss' ? 71 : e.kind === 'armored' ? 57 : 48;
        const frame = { thief: 0, armored: 1, runner: 2, caster: 3, drone: 4, boss: 6 }[e.kind];
        ctx.save();
        if (e.markTimer > 0) {
          ctx.strokeStyle = '#ffe46e';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(ex, ey + size * 0.34, size * 0.51, size * 0.22, 0, 0, 2 * Math.PI);
          ctx.stroke();
        }
        if (e.hitFlash > 0) ctx.filter = 'brightness(1.78)';
        intruder(ctx, rivalsImgRef.current, frame, ex, ey + 4, size, s.elapsed, true);
        ctx.restore();
        lifeBar(ctx, ex, Math.max(2, ey - size * 0.55 - 3), size * 0.86, e.hp / e.maxHp, '#ff7361');
      }

      // Shots & rings
      for (const ef of s.effects) {
        const a = 1 - ef.life / ef.maxLife;
        ctx.globalAlpha = a;
        if (ef.kind === 'shot') {
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ef.x1 * cw, ef.y1 * ch);
          ctx.lineTo(ef.x2 * cw, ef.y2 * ch);
          ctx.stroke();
        } else {
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(ef.x1 * cw, ef.y1 * ch, 14 + ef.life * 70, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      ctx.textAlign = 'center';
      for (const f of s.floats) {
        ctx.globalAlpha = 1 - f.life / f.maxLife;
        ctx.font = '900 20px sans-serif';
        ctx.strokeStyle = '#112224';
        ctx.lineWidth = 3;
        ctx.strokeText(f.text, f.x * cw, f.y * ch);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x * cw, f.y * ch);
      }
      ctx.globalAlpha = 1;
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [
    aimCell,
    dockId,
    onGameReward,
    selectedUid,
    settings.cheats.multiplierBoost,
    settings.hapticsEnabled,
    settings.powerMode,
    syncHud,
  ]);

  const cellFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { u, v } = boardPointer({ ...e, logical: LOGICAL });
    return {
      col: Math.floor(u * MAP_COLS),
      row: Math.floor(v * MAP_ROWS),
      x: e.clientX,
      y: e.clientY,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary) return;
    const s = stateRef.current;
    const pt = cellFromEvent(e);
    if (dockId) {
      if (canDeploy(s, dockId, pt.col, pt.row)) {
        // Second tap on same tile without dragging confirms quickly
        if (aimCell && aimCell.col === pt.col && aimCell.row === pt.row) {
          dragStartRef.current = { x: pt.x, y: pt.y, dragged: false };
        } else {
          setAimCell({ col: pt.col, row: pt.row, dir: aimCell?.dir ?? 2, rangeMode: pendingRangeMode });
          dragStartRef.current = { x: pt.x, y: pt.y, dragged: true };
        }
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        setAimCell(null);
      }
      return;
    }
    const op = s.ops.find((o) => o.col === pt.col && o.row === pt.row);
    if (planning && op) reposition.grab(e, op.uid);
    setSelectedUid(op ? op.uid : null);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (reposition.slide(e, cellFromEvent(e))) return;
    if (!aimCell || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.hypot(dx, dy) > 16) {
      dragStartRef.current.dragged = true;
      const dir: Dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 0 : 2) : dy >= 0 ? 1 : 3;
      if (dir !== aimCell.dir) setAimCell({ ...aimCell, dir });
    }
  };

  const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      reposition.release(e, cellFromEvent(e), (uid, to) => {
        if (!planning || paused || restart.asking || picker || codex) return;
        if (moveOp(stateRef.current, uid, to.col, to.row)) {
          triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
          soundEngine.playCardSnap(2);
          syncHud();
          saveArkRun(stateRef.current);
        }
      })
    )
      return;
    if (dockId && aimCell && dragStartRef.current && !dragStartRef.current.dragged) {
      confirmDeploy();
      return;
    }
    dragStartRef.current = null;
  };

  const dockDef = dockId ? OP_MAP[dockId] : null;
  const selOp = selectedUid != null ? stateRef.current.ops.find((o) => o.uid === selectedUid) : null;
  const selDef = selOp ? OP_MAP[selOp.defId] : null;
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  const map = ARK_MAPS[mapIdx];
  const panelOp = selDef ?? (dragging ? null : dockDef);
  const mode = selOp?.rangeMode ?? aimCell?.rangeMode ?? pendingRangeMode;
  const ready = planning && !stateRef.current.elapsed;
  const cancelAim = () => {
    setAimCell(null);
    setSelectedUid(null);
    setDockId(null);
    dragStartRef.current = null;
  };
  const preview = selOp?.elite ?? stateRef.current.eliteIds.includes(panelOp?.id ?? '');
  const team = OPERATORS.filter((op) => (page === 0 ? op.place === 'ground' : op.place !== 'ground'));
  const changeAim = (dir: Dir, shape: RangeMode) => {
    if (selOp) {
      configureOpRange(stateRef.current, selOp.uid, dir, shape);
      syncHud();
    } else {
      setPendingRangeMode(shape);
      if (aimCell) setAimCell({ ...aimCell, dir, rangeMode: shape });
    }
    if (selOp) saveArkRun(stateRef.current);
    triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
  };
  const direction = selOp?.dir ?? aimCell?.dir ?? 2;

  return (
    <div className="ark-shell safe-area" data-planning={planning}>
      {proxy}
      {restart.sheet(() => startMap(mapIdx, challenge), '保留已解锁的关卡和养成进度，回到本关的部署阶段。', '重开本关？')}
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
        <strong className="ark-brand">羽翼防线</strong>
        <button type="button" className="ark-chip field-stage" aria-label={map.name + (challenge ? " · 突袭" : "")} onClick={() => setPicker(true)}>
          {map.name.split(' ')[0]}<span>{map.name.split(' ').slice(1).join(' ')}</span>
          {challenge ? ' · 突袭' : ''}
          <ChevronDown size={14} />
        </button>
        <span className="field-score" key={hud.score}>
          <Trophy /> {hud.score.toLocaleString()}
        </span>
        <button
          type="button"
          className="ark-chip rush"
          disabled={!hud.canRush || hud.status !== 'playing'}
          onClick={() => {
            if (rushNextWave(stateRef.current)) {
              soundEngine.playCoin();
              triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
              syncHud();
            }
          }}
        >
          迎敌 +4
        </button>
        <span className="field-stat health" aria-label="防线耐久">
          <Heart size={15} fill="currentColor" /> {hud.life}
        </span>
        <span className="field-stat" aria-label="击退进度">
          <Target size={16} /> {hud.defeated}/{hud.total}
        </span>
        <button
          type="button"
          className="ark-chip"
          aria-label={autoSkill ? '自动开大' : '手动开大'}
          aria-pressed={autoSkill}
          onClick={() => setAutoSkill((v) => !v)}
        >
          {autoSkill ? '自动' : '手动'}<span className="ark-ability-label">开大</span>
        </button>
        <button
          type="button"
          className="ark-chip"
          aria-pressed={speed === 2}
          onClick={() => setSpeed((v) => (v === 1 ? 2 : 1))}
        >
          <FastForward size={13} /> {!planning && bulletTimeRef.current ? '0.25×' : `${speed}×`}
        </button>
        <button
          type="button"
          className="ark-chip field-almanac"
          aria-label="干员图鉴"
          onClick={() => {
            setCodexTab('ops');
            setCodex(true);
          }}
        >
          <BookOpen size={17} />
          <span>图鉴</span>
        </button>
      </GameBar>

      {resumeOffer && hud.status === 'playing' && (
        <div className="ark-resume-chip" role="status">
          <span>已恢复上次防线</span>
        </div>
      )}
      <div className="field-grid">
        <main className="ark-board-wrap">
          <canvas
            ref={canvasRef}
            width={LOGICAL_W}
            height={LOGICAL_H}
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onLostPointerCapture={reposition.cancel}
            onPointerCancel={() => {
              reposition.cancel();
              dragStartRef.current = null;
            }}
          />
        </main>
        <aside className="field-panel" data-config={!!panelOp}>
          <header className="field-caption">
            <strong>
              {panelOp
                ? selOp
                  ? '调整防线'
                  : '部署干员'
                : ready
                  ? '开战前布阵'
                  : planning
                    ? '战术暂停'
                    : '飞鸟干员'}
            </strong>
            {panelOp ? (
              <button aria-label="返回干员列表" onClick={cancelAim}>
                <X size={18} />
              </button>
            ) : (
              <b>
                <Zap size={15} fill="currentColor" />
                {hud.dp} 费
              </b>
            )}
          </header>
          {panelOp && (
            <section
              className={'field-orders ' + (selOp ? 'ark-inspector' : 'ark-aim-hud')}
              aria-label="设置干员朝向与射程"
            >
              <div className="field-focus">
                <BirdIcon id={panelOp.birdId} />
                <div>
                  <b>
                    {panelOp.name} <em>{panelOp.cls}</em>
                  </b>
                  <small>
                    {selOp
                      ? '生命 ' +
                        Math.max(0, Math.round(selOp.hp)) +
                        '/' +
                        selOp.maxHp +
                        ' · 技力 ' +
                        Math.floor(selOp.sp) +
                        '/' +
                        panelOp.skillSp
                      : (panelOp.place === 'ground' ? '地面' : panelOp.place === 'high' ? '高台' : '全栖') +
                        ' · ' +
                        panelOp.cost +
                        ' 费 · 阻挡 ' +
                        panelOp.block}
                  </small>
                </div>
              </div>
              <div className="field-attack">
                <b>{preview ? panelOp.skill2Name : panelOp.skillName}</b>{' '}
                {preview ? panelOp.skill2Desc : panelOp.skillDesc}
              </div>
              <div className="field-range">
                <label>
                  <Compass size={15} /> 朝向
                </label>
                <div className="ark-mini-row" aria-label="朝向">
                  {DIRS.map((d) => (
                    <FieldButton
                      key={d.dir}
                      type="button"
                      title={'朝' + d.label}
                      aria-label={'朝' + d.label}
                      aria-pressed={direction === d.dir}
                      disabled={!aimCell && !selOp}
                      onPress={() => changeAim(d.dir, mode)}
                    >
                      {d.arrow}
                    </FieldButton>
                  ))}
                </div>
              </div>
              <div className="field-range">
                <label>
                  <Target size={15} /> 射程
                </label>
                <div className="ark-mini-row" aria-label="射程">
                  {MODE_LIST.map((m) => (
                    <FieldButton
                      key={m}
                      type="button"
                      aria-pressed={mode === m}
                      title={RANGE_MODES[m].desc}
                      onPress={() => changeAim(direction, m)}
                    >
                      {RANGE_MODES[m].short}
                    </FieldButton>
                  ))}
                </div>
              </div>
              <small className="field-meaning">
                {selOp && planning ? '暂停时拖动棋子可换位。' : ''}
                {RANGE_MODES[mode].desc}
              </small>
              {selOp ? (
                <div className="field-deploy">
                  <FieldButton
                    className="field-out"
                    onPress={() => {
                      retreatOp(stateRef.current, selOp.uid);
                      setSelectedUid(null);
                      soundEngine.playCardSnap(2);
                      syncHud();
                    }}
                  >
                    <Undo2 size={15} /> 撤退
                  </FieldButton>
                  <FieldButton
                    className="field-yes"
                    disabled={selOp.sp < panelOp.skillSp}
                    onPress={() => {
                      if (triggerOpSkill(stateRef.current, selOp.uid)) {
                        soundEngine.playArcadeEffect('bird', panelOp.birdId);
                        triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
                        syncHud();
                      }
                    }}
                  >
                    <Sparkles size={15} /> 释放大招
                  </FieldButton>
                </div>
              ) : (
                <div className="field-deploy">
                  <FieldButton className="ark-cancel" onPress={cancelAim}>
                    取消
                  </FieldButton>
                  <FieldButton className="ark-confirm field-yes" disabled={!aimCell} onPress={confirmDeploy}>
                    {aimCell ? (
                      <>
                        <Check size={17} />
                        确认部署
                      </>
                    ) : (
                      '点选亮格'
                    )}
                  </FieldButton>
                </div>
              )}
            </section>
          )}
          <nav hidden={!!panelOp} className="field-tabs" aria-label="部署地形">
            <button aria-pressed={page === 0} onClick={() => setPage(0)}>
              <ArrowDownToLine />
              地面
            </button>
            <button aria-pressed={page === 1} onClick={() => setPage(1)}>
              <Mountain />
              高台与全栖
            </button>
          </nav>
          <footer hidden={!!panelOp} className="ark-dock field-hand" role="group" aria-label="飞鸟干员部署栏">
            {team.map((op) => {
              const cd = hud.cds[op.id] ?? 0;
              const out = hud.deployed.includes(op.id);
              const disabled = out || cd > 0 || hud.dp < op.cost;
              return (
                <button
                  key={op.id}
                  type="button"
                  className="field-unit"
                  data-role={op.cls}
                  {...bind(op.birdId, {
                    start: () => {
                      setDockId(op.id);
                      setSelectedUid(null);
                      setAimCell(null);
                      dismissResume();
                    },
                    move: (clientX, clientY) => {
                      const canvas = canvasRef.current;
                      if (!canvas || paused || picker || codex) return false;
                      const { u, v } = boardPointer({
                        currentTarget: canvas,
                        clientX,
                        clientY,
                        logical: LOGICAL,
                      });
                      const col = Math.floor(u * MAP_COLS),
                        row = Math.floor(v * MAP_ROWS);
                      const valid = canDeploy(stateRef.current, op.id, col, row);
                      setAimCell((old) =>
                        !valid
                          ? null
                          : old?.col === col && old?.row === row
                            ? old
                            : { col, row, dir: 2, rangeMode: pendingRangeMode },
                      );
                      return valid;
                    },
                    cancel: () => {
                      setDockId(null);
                      setAimCell(null);
                    },
                  })}
                  disabled={disabled}
                  aria-pressed={dockId === op.id}
                  onClick={() => {
                    setSelectedUid(null);
                    setAimCell(null);
                    setDockId((prev) => (prev === op.id ? null : op.id));
                  }}
                  aria-label={`${op.name} · ${op.cls} · ${op.roleTag} · ${op.cost} 费`}
                >
                  <BirdIcon id={op.birdId} />
                  <b>{shortName(op.name)}</b>
                  <em>{op.cls}</em>
                  <span className="field-cost">{op.cost}</span>
                  {(out || cd > 0) && <i className="field-cd">{out ? '在场' : Math.ceil(cd) + 's'}</i>}
                </button>
              );
            })}
          </footer>
          {!panelOp && (
            <small className="field-hint">
              {dragging
                ? '松手后调整朝向与射程'
                : page === 1
                  ? '木台部署高台鸟 · 全栖也可上路'
                  : '拖到砂石路上 · 点场上干员调整'}
            </small>
          )}
        </aside>
      </div>

      {picker && (
        <div className="modal-backdrop" role="dialog" aria-modal aria-label="选择防线关卡">
          <div className="modal-card ark-picker">
            <div className="modal-header">
              <h2 className="modal-title">战术地图 · 累计 ★{totalStars}</h2>
              <button className="btn-chip" data-dismiss onClick={() => setPicker(false)}>
                关闭
              </button>
            </div>
            <div className="modal-body ark-modal-body">
              <div className="ark-challenge-bar">
                <button
                  type="button"
                  className={'btn-chip' + (challengePick ? ' active' : '')}
                  aria-pressed={challengePick}
                  onClick={() => setChallengePick((v) => !v)}
                >
                  {challengePick ? '✓ 突袭模式已开启 (+50% 金币)' : '开启突袭模式 (+50% 金币)'}
                </button>
                <small>开启后按各关突袭词条强化敌军或限制回复</small>
              </div>
              <div className="ark-maps">
                {ARK_MAPS.map((m) => (
                  <button
                    key={m.index}
                    type="button"
                    aria-pressed={mapIdx === m.index}
                    onClick={() => startMap(m.index, challengePick)}
                  >
                    <b>
                      <Trophy size={13} /> {m.name} {'★'.repeat(save.stars[m.index] ?? 0)}
                    </b>
                    <small>{challengePick ? m.challengeNote : m.hint}</small>
                  </button>
                ))}
              </div>
              <div className="ark-promote">
                <b>
                  <Award size={14} /> 免费精英化（每 2 星可晋升 1 位干员，已用 {save.elites.length}/
                  {Math.floor(totalStars / 2)}）
                </b>
                <div>
                  {OPERATORS.map((op) => {
                    const isE = save.elites.includes(op.id);
                    const canP = !isE && save.elites.length < Math.floor(totalStars / 2);
                    return (
                      <button
                        key={op.id}
                        type="button"
                        disabled={!canP && !isE}
                        aria-pressed={isE}
                        onClick={() => {
                          if (!canP) return;
                          const next = { ...save, elites: [...save.elites, op.id] };
                          setSave(next);
                          saveArkSave(next);
                          soundEngine.playCoin();
                        }}
                      >
                        <BirdIcon id={op.birdId} />
                        <span>{shortName(op.name)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {codex && (
        <div className="modal-backdrop" role="dialog" aria-modal aria-label="干员图鉴">
          <div className="modal-card ark-codex">
            <div className="modal-header">
              <h2 className="modal-title">防线战术手册</h2>
              <div className="ark-tabs">
                <button
                  type="button"
                  className="btn-chip"
                  aria-pressed={codexTab === 'ops'}
                  onClick={() => setCodexTab('ops')}
                >
                  飞鸟干员 {OPERATORS.length}
                </button>
                <button
                  type="button"
                  className="btn-chip"
                  aria-pressed={codexTab === 'enemies'}
                  onClick={() => setCodexTab('enemies')}
                >
                  盗猎敌军 {ARK_ENEMY_INFO.length}
                </button>
              </div>
              <button className="btn-chip" data-dismiss onClick={() => setCodex(false)}>
                关闭
              </button>
            </div>
            <div className="modal-body">
              {codexTab === 'ops' ? (
                <div className="ark-codex-grid">
                  {OPERATORS.map((op) => (
                    <section key={op.id} className="ark-codex-card">
                      <div className="ark-codex-head">
                        <BirdIcon id={op.birdId} />
                        <div>
                          <b>
                            {op.name} · {op.cls}
                          </b>
                          <small>
                            {op.roleTag} · {PLACE_LONG[op.place]}
                          </small>
                        </div>
                        <em>费 {op.cost}</em>
                      </div>
                      <p>{op.traitDesc}</p>
                      <small className="ark-codex-skill">
                        【{op.skillName}】({op.skillSp}SP) {op.skillDesc}
                      </small>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="ark-codex-grid">
                  {ARK_ENEMY_INFO.map((en) => (
                    <section key={en.kind} className="ark-codex-card enemy">
                      <div className="ark-codex-head">
                        <div>
                          <b>{en.name}</b>
                          <small>
                            {en.tag} · {en.stats}
                          </small>
                        </div>
                      </div>
                      <p>{en.desc}</p>
                      <small className="ark-codex-skill">应对：{en.counter}</small>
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
          title={hud.status === 'won' ? '栖息地安然无恙' : '防线失守'}
          score={hud.score}
          best={Math.max(best, hud.score)}
          coins={
            Math.round(
              (hud.status === 'won' ? 140 + (stateRef.current.leaked === 0 ? 60 : 0) : 20) *
                (hud.status === 'won' && challenge ? 1.5 : 1),
            ) * settings.cheats.multiplierBoost
          }
          summary={`${map.name} · 击退 ${hud.defeated}/${hud.total} · 地形杀 ${hud.pits}`}
          onExit={onExitToLobby}
          onReplay={() =>
            startMap(hud.status === 'won' && mapIdx < ARK_MAPS.length - 1 ? mapIdx + 1 : mapIdx, challenge)
          }
          action={hud.status === 'won' && mapIdx < ARK_MAPS.length - 1 ? '下一战' : '重新布阵'}
        />
      )}
    </div>
  );
}
export default ArkTable;
