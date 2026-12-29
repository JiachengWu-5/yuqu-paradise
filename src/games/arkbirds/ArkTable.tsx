import { boardPointer } from '../boardPointer';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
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
  canRushWave,
  computeRangeCells,
  configureOpRange,
  createArkState,
  deployOp,
  opRange,
  retreatOp,
  rushNextWave,
  stepArk,
  tileAt,
  triggerOpSkill,
  type ArkState,
  type Dir,
  type RangeMode,
} from './engine';
import './ark.css';

const SAVE_KEY = 'qingyi.arkbirds.v1';
interface ArkSave {
  stars: Record<number, number>;
  elites: string[];
}
function loadArkSave(): ArkSave {
  const raw = loadRecord(SAVE_KEY, { stars: {}, elites: [] as string[] }, (v): v is { stars?: unknown; elites?: unknown } =>
    isPlainObject(v),
  );
  const stars: Record<number, number> = {};
  if (isPlainObject(raw.stars)) {
    for (const [k, n] of Object.entries(raw.stars)) {
      if (Number.isInteger(Number(k)) && typeof n === 'number' && Number.isFinite(n)) stars[Number(k)] = n;
    }
  }
  const elites = Array.isArray(raw.elites) ? raw.elites.filter((id): id is string => typeof id === 'string') : [];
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

const PLACE_SHORT = { ground: '地面', high: '高台', both: '全栖' } as const;
const PLACE_LONG = { ground: '地面格(.)', high: '高台格(H)', both: '水陆高台皆可' } as const;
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
  const restored = loadArkRun();
  const [save, setSave] = useState<ArkSave>(loadArkSave);
  const [resumeOffer, setResumeOffer] = useState(() => restored);
  const [mapIdx, setMapIdx] = useState(() => restored?.map.index ?? 0);
  const [challenge, setChallenge] = useState(() => restored?.challenge ?? false);
  const [challengePick, setChallengePick] = useState(() => restored?.challenge ?? false);
  const [picker, setPicker] = useState(false);
  const [codex, setCodex] = useState(false);
  const [codexTab, setCodexTab] = useState<'ops' | 'enemies'>('ops');
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [autoSkill, setAutoSkill] = useState(false);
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
  const bgRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const sheetsRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const rivalsImgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  const paidRef = useRef(false);
  const bulletTimeRef = useRef(false);
  const pausedRef = useRef(Boolean(paused) || picker || codex);
  pausedRef.current = Boolean(paused) || picker || codex;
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
      paidRef.current = false;
      dragStartRef.current = null;
      setMapIdx(idx);
      setChallenge(nextChallenge);
      setPicker(false);
      setDockId(null);
      setAimCell(null);
      setSelectedUid(null);
      clearArkRun();
      setResumeOffer(null);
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
    for (const bg of ['field-shore', 'lotus', 'canopy', 'field-maple', 'field-camp']) {
      const img = new Image();
      img.src = `./art/${bg}.webp`;
      bgRef.current.set(bg, img);
    }
    const riv = new Image();
    riv.src = './art/rivals.webp';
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
      setResumeOffer(null);
      syncHud();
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

    const drawBird = (ctx: CanvasRenderingContext2D, birdId: number, x: number, y: number, r: number, alpha = 1) => {
      const sheet = sheetsRef.current.get(Math.floor(birdId / 6));
      if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;
      const sw = sheet.naturalWidth / 3;
      const sh = sheet.naturalHeight / 2;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.drawImage(sheet, (birdId % 3) * sw, (Math.floor(birdId / 3) % 2) * sh, sw, sh, x - r, y - r, r * 2, r * 2);
      ctx.restore();
    };

    const drawDirChevron = (ctx: CanvasRenderingContext2D, px: number, py: number, dir: Dir, color: string) => {
      const angle = dir === 0 ? 0 : dir === 1 ? Math.PI / 2 : dir === 2 ? Math.PI : -Math.PI / 2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#201809';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(31, 0);
      ctx.lineTo(22, -7);
      ctx.lineTo(22, 7);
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

      if (!pausedRef.current && s.status === 'playing') {
        const scale = bulletTimeRef.current ? 0.25 : speedRef.current;
        substep(rawDt * scale, SIM_STEP, (slice) => stepArk(s, slice));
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
          const coins = Math.round(baseCoins * (won && s.challenge ? 1.5 : 1)) * settings.cheats.multiplierBoost;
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

      const bgImg = bgRef.current.get(s.map.bg);
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, LOGICAL_W, LOGICAL_H);
      }
      ctx.fillStyle = bulletTimeRef.current ? 'rgba(12, 34, 52, 0.56)' : 'rgba(10, 26, 26, 0.38)';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Draw tactical grid
      for (let r = 0; r < MAP_ROWS; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
          const t = tileAt(s.map, c, r);
          const x = c * cw;
          const y = r * ch;
          const hasOp = s.ops.some((o) => o.col === c && o.row === r);
          if (t === '#') {
            ctx.fillStyle = 'rgba(18, 30, 28, 0.62)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
          } else if (t === 'H') {
            ctx.fillStyle = 'rgba(148, 114, 68, 0.86)';
            ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);
            ctx.strokeStyle = '#f4d494';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 4, y + 4, cw - 8, ch - 8);
            if (!hasOp) {
              ctx.fillStyle = 'rgba(255, 240, 204, 0.55)';
              ctx.font = 'bold 10px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('高台', x + cw / 2, y + ch / 2 + 4);
            }
          } else if (t === '~') {
            ctx.fillStyle = 'rgba(18, 102, 134, 0.88)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.strokeStyle = 'rgba(150, 235, 255, 0.45)';
            ctx.beginPath();
            ctx.moveTo(x + 12, y + ch * 0.36 + Math.sin(now * 0.004 + c) * 3);
            ctx.lineTo(x + cw - 12, y + ch * 0.36 - Math.sin(now * 0.004 + c) * 3);
            ctx.stroke();
            ctx.fillStyle = 'rgba(202, 246, 255, 0.72)';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('深潭', x + cw / 2, y + ch - 10);
          } else if (t === 'R') {
            ctx.fillStyle = 'rgba(168, 42, 42, 0.9)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.strokeStyle = '#ffb8a0';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
            ctx.fillStyle = '#ffe8d2';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('敌门', x + cw / 2, y + ch / 2 + 4);
          } else if (t === 'B') {
            ctx.fillStyle = 'rgba(28, 118, 152, 0.9)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.strokeStyle = '#a9eeff';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
            ctx.fillStyle = '#e6fbff';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('栖息', x + cw / 2, y + ch / 2 + 4);
          } else {
            ctx.fillStyle = 'rgba(226, 214, 182, 0.36)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.strokeStyle = 'rgba(255, 245, 210, 0.28)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
          }

          if (dockId && canDeploy(s, dockId, c, r)) {
            ctx.strokeStyle = '#75ffc7';
            ctx.lineWidth = 2.4;
            ctx.strokeRect(x + 5, y + 5, cw - 10, ch - 10);
          }
        }
      }

      // Path guidelines
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(255, 206, 152, 0.5)';
      ctx.lineWidth = 2;
      for (const path of s.map.paths) {
        ctx.beginPath();
        path.forEach(([pc, pr], i) => {
          const px = (pc + 0.5) * cw;
          const py = (pr + 0.5) * ch;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
      ctx.restore();

      // Aim range preview while choosing direction & rangeMode
      if (dockId && aimCell) {
        const def = OP_MAP[dockId];
        const cells = computeRangeCells(dockId, aimCell.col, aimCell.row, aimCell.dir, aimCell.rangeMode);
        ctx.fillStyle = 'rgba(255, 214, 92, 0.32)';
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
        ctx.fillStyle = 'rgba(24, 62, 54, 0.86)';
        ctx.beginPath();
        ctx.arc(gx, gy, 26, 0, Math.PI * 2);
        ctx.fill();
        drawBird(ctx, def.birdId, gx, gy, 22, 0.9);
        drawDirChevron(ctx, gx, gy, aimCell.dir, '#ffe066');
      }

      // Selected operator range
      const selOp = selectedUid != null ? s.ops.find((o) => o.uid === selectedUid) : null;
      if (selOp) {
        ctx.fillStyle = 'rgba(116, 255, 214, 0.28)';
        ctx.strokeStyle = '#7dffdb';
        ctx.lineWidth = 1.8;
        for (const [tc, tr] of opRange(selOp)) {
          if (tc >= 0 && tc < MAP_COLS && tr >= 0 && tr < MAP_ROWS) {
            ctx.fillRect(tc * cw + 3, tr * ch + 3, cw - 6, ch - 6);
            ctx.strokeRect(tc * cw + 3, tr * ch + 3, cw - 6, ch - 6);
          }
        }
      }

      // Operators
      for (const op of s.ops) {
        const def = OP_MAP[op.defId];
        const px = (op.col + 0.5) * cw;
        const py = (op.row + 0.5) * ch;
        ctx.save();
        if (op.hitFlash > 0) ctx.filter = 'brightness(1.9)';
        ctx.fillStyle = op.elite ? '#ffd566' : selectedUid === op.uid ? '#7dffdb' : '#1b473e';
        ctx.beginPath();
        ctx.arc(px, py, 25, 0, Math.PI * 2);
        ctx.fill();
        drawBird(ctx, def.birdId, px, py, 22);
        ctx.restore();

        drawDirChevron(ctx, px, py, op.dir, op.elite ? '#ffd566' : '#f4e8bd');

        // HP & SP bars
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(px - 22, py + 23, 44, 5);
        ctx.fillStyle = '#5cf0a8';
        ctx.fillRect(px - 22, py + 23, 44 * Math.max(0, op.hp / op.maxHp), 5);
        ctx.fillStyle = op.sp >= def.skillSp ? '#ffe066' : '#5cbfff';
        ctx.fillRect(px - 22, py + 29, 44 * Math.min(1, op.sp / def.skillSp), 3);

        if (op.sp >= def.skillSp) {
          ctx.fillStyle = '#ffe066';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★大招', px, py - 27 + Math.sin(now * 0.01) * 2);
        }
      }

      // Enemies with rivals.webp portraits
      const riv = rivalsImgRef.current;
      for (const e of s.enemies) {
        const ex = e.x * cw;
        const ey = e.y * ch - (e.flying ? 10 : 0);
        ctx.save();
        if (e.hitFlash > 0) ctx.filter = 'brightness(2)';
        const rad = e.kind === 'boss' ? 23 : e.kind === 'armored' ? 18 : 15;
        ctx.fillStyle =
          e.kind === 'boss'
            ? '#7c1a22'
            : e.kind === 'armored'
              ? '#4b5563'
              : e.kind === 'drone'
                ? '#286488'
                : e.kind === 'caster'
                  ? '#683b80'
                  : '#9c3c34';
        ctx.beginPath();
        ctx.arc(ex, ey, rad, 0, Math.PI * 2);
        ctx.fill();

        if (riv && riv.complete && riv.naturalWidth > 0 && e.kind !== 'drone') {
          const artIdx = e.kind === 'boss' ? 5 : e.kind === 'armored' ? 1 : e.kind === 'caster' ? 3 : 0;
          const sw = riv.naturalWidth / 3;
          const sh = riv.naturalHeight / 2;
          ctx.save();
          ctx.beginPath();
          ctx.arc(ex, ey, rad - 2, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(riv, (artIdx % 3) * sw, Math.floor(artIdx / 3) * sh, sw, sh, ex - rad, ey - rad, rad * 2, rad * 2);
          ctx.restore();
        } else {
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(e.kind === 'drone' ? '空' : '贼', ex, ey + 4);
        }

        ctx.strokeStyle = e.markTimer > 0 ? '#ffd34d' : '#f4e3c1';
        ctx.lineWidth = e.markTimer > 0 ? 3 : 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(ex - 16, ey - rad - 9, 32, 4);
        ctx.fillStyle = '#ff6b5a';
        ctx.fillRect(ex - 16, ey - rad - 9, 32 * Math.max(0, e.hp / e.maxHp), 4);
      }

      // Shots & rings
      for (const ef of s.effects) {
        const a = 1 - ef.life / ef.maxLife;
        ctx.globalAlpha = a;
        if (ef.kind === 'shot') {
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 3;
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
        ctx.font = '900 15px sans-serif';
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
  }, [aimCell, dockId, onGameReward, selectedUid, settings.cheats.multiplierBoost, settings.hapticsEnabled, settings.powerMode, syncHud]);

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
    const s = stateRef.current;
    const pt = cellFromEvent(e);
    if (dockId) {
      if (canDeploy(s, dockId, pt.col, pt.row)) {
        // Second tap on same tile without dragging confirms quickly
        if (aimCell && aimCell.col === pt.col && aimCell.row === pt.row) {
          dragStartRef.current = { x: pt.x, y: pt.y, dragged: false };
        } else {
          setAimCell({ col: pt.col, row: pt.row, dir: aimCell?.dir ?? 0, rangeMode: pendingRangeMode });
          dragStartRef.current = { x: pt.x, y: pt.y, dragged: true };
        }
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        setAimCell(null);
      }
      return;
    }
    const op = s.ops.find((o) => o.col === pt.col && o.row === pt.row);
    setSelectedUid(op ? op.uid : null);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimCell || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.hypot(dx, dy) > 16) {
      dragStartRef.current.dragged = true;
      const dir: Dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 0 : 2) : dy >= 0 ? 1 : 3;
      if (dir !== aimCell.dir) setAimCell({ ...aimCell, dir });
    }
  };

  const handleUp = () => {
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

  return (
    <div className="ark-shell safe-area">
      <GameBar
        settings={settings}
        onExitToLobby={onExitToLobby}
        onOpenSettings={onOpenSettings}
        onOpenTrainer={onOpenTrainer}
      >
        <strong className="ark-brand">羽翼防线</strong>
        <button type="button" className="ark-chip" onClick={() => setPicker(true)}>
          {map.name}
          {challenge ? ' [突袭]' : ''}
        </button>
        <span className="ark-chip dp">
          <Zap size={13} /> {hud.dp}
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
          ⚡ 迎敌+4费
        </button>
        <span className="ark-chip">
          <Heart size={13} /> {hud.life}
        </span>
        <span className="ark-chip">
          {hud.defeated}/{hud.total}
        </span>
        <button type="button" className="ark-chip" aria-pressed={autoSkill} onClick={() => setAutoSkill((v) => !v)}>
          自动开大
        </button>
        <button type="button" className="ark-chip" aria-pressed={speed === 2} onClick={() => setSpeed((v) => (v === 1 ? 2 : 1))}>
          <FastForward size={13} /> {bulletTimeRef.current ? '0.25×' : `${speed}×`}
        </button>
        <button
          type="button"
          className="ark-chip"
          onClick={() => {
            setCodexTab('ops');
            setCodex(true);
          }}
        >
          <BookOpen size={13} /> 干员图鉴
        </button>
      </GameBar>

      {resumeOffer && hud.status === 'playing' && (
        <div className="ark-resume-chip" role="status">
          <span>已恢复上次防线</span>
          <button type="button" onClick={() => setResumeOffer(null)} aria-label="知道了">
            ×
          </button>
        </div>
      )}
      <main className="ark-board-wrap">
        <canvas
          ref={canvasRef}
          width={LOGICAL_W}
          height={LOGICAL_H}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={() => {
            dragStartRef.current = null;
          }}
        />

        {dockId && aimCell && dockDef && (
          <div className="ark-aim-hud" data-top={aimCell.row >= MAP_ROWS / 2} role="group" aria-label="设置干员朝向与射程">
            <div className="ark-aim-group">
              <Compass size={14} />
              <span>朝向</span>
              {DIRS.map((d) => (
                <button
                  key={d.dir}
                  type="button"
                  aria-pressed={aimCell.dir === d.dir}
                  onClick={() => setAimCell({ ...aimCell, dir: d.dir })}
                >
                  {d.arrow} {d.label}
                </button>
              ))}
            </div>
            <div className="ark-aim-group">
              <span>射程</span>
              {MODE_LIST.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={aimCell.rangeMode === m}
                  onClick={() => {
                    setPendingRangeMode(m);
                    setAimCell({ ...aimCell, rangeMode: m });
                  }}
                >
                  {RANGE_MODES[m].name}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-gold ark-confirm" onClick={confirmDeploy}>
              <Check size={14} /> 确认部署
            </button>
            <button
              type="button"
              className="ark-cancel"
              onClick={() => {
                setAimCell(null);
              }}
            >
              <X size={14} /> 取消
            </button>
          </div>
        )}

        {selOp && selDef && (
          <div className="ark-inspector" data-top={selOp.row >= MAP_ROWS / 2}>
            <BirdIcon id={selDef.birdId} />
            <div className="ark-insp-info">
              <b>
                {selDef.name} · {selDef.cls} · {selDef.roleTag}
              </b>
              <small>
                HP {Math.max(0, Math.round(selOp.hp))}/{selOp.maxHp} · 阻{selDef.block} · SP {Math.floor(selOp.sp)}/{selDef.skillSp}
              </small>
              <small className="ark-insp-skill">
                【{selOp.elite ? selDef.skill2Name : selDef.skillName}】{selOp.elite ? selDef.skill2Desc : selDef.skillDesc}
              </small>
            </div>
            <div className="ark-insp-ctrl">
              <div className="ark-mini-row">
                {DIRS.map((d) => (
                  <button
                    key={d.dir}
                    type="button"
                    aria-pressed={selOp.dir === d.dir}
                    title={`朝${d.label}`}
                    onClick={() => {
                      configureOpRange(stateRef.current, selOp.uid, d.dir, selOp.rangeMode ?? 'standard');
                      syncHud();
                    }}
                  >
                    {d.arrow}
                  </button>
                ))}
              </div>
              <div className="ark-mini-row">
                {MODE_LIST.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={(selOp.rangeMode ?? 'standard') === m}
                    onClick={() => {
                      configureOpRange(stateRef.current, selOp.uid, selOp.dir, m);
                      syncHud();
                    }}
                  >
                    {RANGE_MODES[m].short}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-gold"
              disabled={selOp.sp < selDef.skillSp}
              onClick={() => {
                if (triggerOpSkill(stateRef.current, selOp.uid)) {
                  soundEngine.playArcadeEffect('bird', selDef.birdId);
                  triggerHapticPattern('combo', settings.hapticsEnabled, settings.powerMode);
                  syncHud();
                }
              }}
            >
              <Sparkles size={14} /> 释放大招
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                retreatOp(stateRef.current, selOp.uid);
                setSelectedUid(null);
                soundEngine.playCardSnap(2);
                syncHud();
              }}
            >
              <Undo2 size={14} /> 撤退
            </button>
          </div>
        )}
      </main>

      {dockDef && (
        <div className="ark-brief">
          <BirdIcon id={dockDef.birdId} />
          <div className="ark-brief-main">
            <div className="ark-brief-head">
              <strong>{dockDef.name}</strong>
              <em>{dockDef.cls}</em>
              <em>{PLACE_LONG[dockDef.place]}</em>
              <em className="dp">费 {dockDef.cost}</em>
              <em>阻 {dockDef.block}</em>
              <span>
                HP {dockDef.hp} · 攻 {dockDef.atk} · 防 {dockDef.def}
                {dockDef.res ? ` · 法抗 ${dockDef.res}` : ''}
              </span>
            </div>
            <p>
              {dockDef.traitDesc} ｜ 技能【
              {save.elites.includes(dockDef.id) ? dockDef.skill2Name : dockDef.skillName}】（{dockDef.skillSp}
              技力）：{save.elites.includes(dockDef.id) ? dockDef.skill2Desc : dockDef.skillDesc}
            </p>
          </div>
          <div className="ark-brief-ranges" aria-label="预设射程形态">
            {MODE_LIST.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={pendingRangeMode === m}
                title={RANGE_MODES[m].desc}
                onClick={() => {
                  setPendingRangeMode(m);
                  if (aimCell) setAimCell({ ...aimCell, rangeMode: m });
                }}
              >
                {RANGE_MODES[m].name}
              </button>
            ))}
          </div>
        </div>
      )}

      <footer className="ark-dock" role="group" aria-label="飞鸟干员部署栏">
        {OPERATORS.map((op) => {
          const cd = hud.cds[op.id] ?? 0;
          const out = hud.deployed.includes(op.id);
          const disabled = out || cd > 0 || hud.dp < op.cost;
          return (
            <button
              key={op.id}
              type="button"
              disabled={disabled}
              aria-pressed={dockId === op.id}
              onClick={() => {
                setSelectedUid(null);
                setAimCell(null);
                setDockId((prev) => (prev === op.id ? null : op.id));
              }}
              aria-label={`${op.name} · ${op.cls} · ${op.roleTag} · ${op.cost} 费`}
            >
              <div className="ark-card-top">
                <i className="ark-place">{PLACE_SHORT[op.place]}</i>
                <span className="ark-dp">{op.cost}</span>
              </div>
              <BirdIcon id={op.birdId} />
              <strong>{shortName(op.name)}</strong>
              <small>{op.roleTag}</small>
              {cd > 0 && <em className="ark-cd">{cd.toFixed(0)}</em>}
            </button>
          );
        })}
      </footer>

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
                  <Award size={14} /> 免费精英化（每 2 星可晋升 1 位干员，已用 {save.elites.length}/{Math.floor(totalStars / 2)}）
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
                <button type="button" className="btn-chip" aria-pressed={codexTab === 'ops'} onClick={() => setCodexTab('ops')}>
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
          onReplay={() => startMap(hud.status === 'won' && mapIdx < ARK_MAPS.length - 1 ? mapIdx + 1 : mapIdx, challenge)}
          action={hud.status === 'won' && mapIdx < ARK_MAPS.length - 1 ? '下一战' : '重新布阵'}
        />
      )}
    </div>
  );
}
export default ArkTable;
