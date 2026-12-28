import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, FastForward, Heart, Sparkles, Trophy, Undo2, Zap } from 'lucide-react';
import type { MiniGameProps } from '../../ui/MiniGame';
import { GameBar } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { BirdIcon } from '../birds/BirdIcon';
import { observe } from '../birds/journal';
import {
  ARK_MAPS,
  MAP_COLS,
  MAP_ROWS,
  OPERATORS,
  OP_MAP,
  arkCheat,
  canDeploy,
  createArkState,
  deployOp,
  opRange,
  retreatOp,
  rotateOffset,
  stepArk,
  tileAt,
  triggerOpSkill,
  type ArkState,
  type Dir,
} from './engine';
import './ark.css';

const SAVE_KEY = 'qingyi.arkbirds.v1';
interface ArkSave {
  stars: Record<number, number>;
  elites: string[];
}
function loadArkSave(): ArkSave {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
    return { stars: v.stars ?? {}, elites: Array.isArray(v.elites) ? v.elites : [] };
  } catch {
    return { stars: {}, elites: [] };
  }
}
function saveArkSave(s: ArkSave) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

const LOGICAL_W = 800;
const LOGICAL_H = 480;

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
  const [save, setSave] = useState<ArkSave>(loadArkSave);
  const [mapIdx, setMapIdx] = useState(0);
  const [challenge, setChallenge] = useState(false);
  const [picker, setPicker] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [autoSkill, setAutoSkill] = useState(false);
  const [dockId, setDockId] = useState<string | null>(null);
  const [aimCell, setAimCell] = useState<{ col: number; row: number; dir: Dir } | null>(null);
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [hud, setHud] = useState({
    dp: ARK_MAPS[0].startDp,
    life: ARK_MAPS[0].life,
    defeated: 0,
    total: 0,
    score: 0,
    pits: 0,
    status: 'playing' as ArkState['status'],
    cds: {} as Record<string, number>,
    deployed: [] as string[],
  });

  const stateRef = useRef<ArkState>(createArkState(0, false, save.elites));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const sheetsRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const paidRef = useRef(false);
  const bulletTimeRef = useRef(false);
  const pausedRef = useRef(Boolean(paused) || picker);
  pausedRef.current = Boolean(paused) || picker;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  bulletTimeRef.current = Boolean(dockId || aimCell || selectedUid != null);

  const syncHud = useCallback(() => {
    const s = stateRef.current;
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
    });
  }, []);

  const startMap = useCallback(
    (idx: number, nextChallenge = challenge) => {
      paidRef.current = false;
      setMapIdx(idx);
      setChallenge(nextChallenge);
      setPicker(false);
      setDockId(null);
      setAimCell(null);
      setSelectedUid(null);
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

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let syncTick = 0;

    const drawBird = (ctx: CanvasRenderingContext2D, birdId: number, x: number, y: number, r: number) => {
      const sheet = sheetsRef.current.get(Math.floor(birdId / 6));
      if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;
      const sw = sheet.naturalWidth / 3;
      const sh = sheet.naturalHeight / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(sheet, (birdId % 3) * sw, (Math.floor(birdId / 3) % 2) * sh, sw, sh, x - r, y - r, r * 2, r * 2);
      ctx.restore();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (!pausedRef.current && s.status === 'playing') {
        const scale = bulletTimeRef.current ? 0.25 : speedRef.current;
        stepArk(s, rawDt * scale);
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
          const coins = (won ? 140 + (s.leaked === 0 ? 60 : 0) : 20) * settings.cheats.multiplierBoost;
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

      const cw = LOGICAL_W / MAP_COLS;
      const ch = LOGICAL_H / MAP_ROWS;

      const bgImg = bgRef.current.get(s.map.bg);
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, LOGICAL_W, LOGICAL_H);
      }
      ctx.fillStyle = bulletTimeRef.current ? 'rgba(12, 34, 58, 0.56)' : 'rgba(10, 26, 26, 0.42)';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Draw tactical grid
      for (let r = 0; r < MAP_ROWS; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
          const t = tileAt(s.map, c, r);
          const x = c * cw;
          const y = r * ch;
          if (t === '#') {
            ctx.fillStyle = 'rgba(20, 32, 30, 0.65)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
          } else if (t === 'H') {
            ctx.fillStyle = 'rgba(138, 108, 66, 0.84)';
            ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);
            ctx.strokeStyle = '#f2d08f';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 4, y + 4, cw - 8, ch - 8);
          } else if (t === '~') {
            ctx.fillStyle = 'rgba(18, 98, 128, 0.85)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.strokeStyle = 'rgba(150, 235, 255, 0.45)';
            ctx.beginPath();
            ctx.moveTo(x + 12, y + ch * 0.4 + Math.sin(now * 0.004 + c) * 3);
            ctx.lineTo(x + cw - 12, y + ch * 0.4 - Math.sin(now * 0.004 + c) * 3);
            ctx.stroke();
          } else if (t === 'R') {
            ctx.fillStyle = 'rgba(168, 42, 42, 0.88)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.fillStyle = '#ffe5cc';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('敌门', x + cw / 2, y + ch / 2 + 4);
          } else if (t === 'B') {
            ctx.fillStyle = 'rgba(28, 118, 152, 0.88)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.fillStyle = '#e6fbff';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('栖息', x + cw / 2, y + ch / 2 + 4);
          } else {
            ctx.fillStyle = 'rgba(222, 212, 182, 0.34)';
            ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
            ctx.strokeStyle = 'rgba(255, 245, 210, 0.25)';
            ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
          }

          if (dockId && canDeploy(s, dockId, c, r)) {
            ctx.strokeStyle = '#6effc2';
            ctx.lineWidth = 2.4;
            ctx.strokeRect(x + 5, y + 5, cw - 10, ch - 10);
          }
        }
      }

      // Path guidelines
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(255, 198, 148, 0.45)';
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

      // Aim range preview while picking direction
      if (dockId && aimCell) {
        const def = OP_MAP[dockId];
        ctx.fillStyle = 'rgba(255, 214, 92, 0.3)';
        ctx.strokeStyle = '#ffe073';
        ctx.lineWidth = 1.6;
        for (const [dx, dy] of def.range) {
          const [rx, ry] = rotateOffset(dx, dy, aimCell.dir);
          const tc = aimCell.col + rx;
          const tr = aimCell.row + ry;
          if (tc >= 0 && tc < MAP_COLS && tr >= 0 && tr < MAP_ROWS) {
            ctx.fillRect(tc * cw + 3, tr * ch + 3, cw - 6, ch - 6);
            ctx.strokeRect(tc * cw + 3, tr * ch + 3, cw - 6, ch - 6);
          }
        }
      }

      // Selected operator range
      const selOp = selectedUid != null ? s.ops.find((o) => o.uid === selectedUid) : null;
      if (selOp) {
        ctx.fillStyle = 'rgba(116, 255, 214, 0.24)';
        for (const [tc, tr] of opRange(selOp)) {
          if (tc >= 0 && tc < MAP_COLS && tr >= 0 && tr < MAP_ROWS) {
            ctx.fillRect(tc * cw + 3, tr * ch + 3, cw - 6, ch - 6);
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
        ctx.fillStyle = op.elite ? '#ffe073' : '#1b473e';
        ctx.beginPath();
        ctx.arc(px, py, 26, 0, Math.PI * 2);
        ctx.fill();
        drawBird(ctx, def.birdId, px, py, 23);
        ctx.restore();

        // HP & SP bars
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(px - 22, py + 24, 44, 5);
        ctx.fillStyle = '#5cf0a8';
        ctx.fillRect(px - 22, py + 24, 44 * Math.max(0, op.hp / op.maxHp), 5);
        ctx.fillStyle = op.sp >= def.skillSp ? '#ffe066' : '#5cbfff';
        ctx.fillRect(px - 22, py + 30, 44 * Math.min(1, op.sp / def.skillSp), 3);

        if (op.sp >= def.skillSp) {
          ctx.fillStyle = '#ffe066';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★大招', px, py - 28 + Math.sin(now * 0.01) * 2);
        }
      }

      // Enemies
      for (const e of s.enemies) {
        const ex = e.x * cw;
        const ey = e.y * ch;
        ctx.save();
        if (e.hitFlash > 0) ctx.filter = 'brightness(2)';
        const rad = e.kind === 'boss' ? 24 : e.kind === 'armored' ? 18 : 14;
        ctx.fillStyle =
          e.kind === 'boss'
            ? '#8c1d24'
            : e.kind === 'armored'
              ? '#4b5563'
              : e.kind === 'drone'
                ? '#316a8c'
                : e.kind === 'caster'
                  ? '#6b3e82'
                  : '#b84339';
        ctx.strokeStyle = e.markTimer > 0 ? '#ffd34d' : '#f4e3c1';
        ctx.lineWidth = e.markTimer > 0 ? 3 : 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey - (e.flying ? 10 : 0), rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        const tag = e.kind === 'boss' ? '首' : e.kind === 'armored' ? '甲' : e.kind === 'drone' ? '空' : e.kind === 'caster' ? '法' : '贼';
        ctx.fillText(tag, ex, ey + 3 - (e.flying ? 10 : 0));
        ctx.restore();

        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(ex - 16, ey - rad - 10 - (e.flying ? 10 : 0), 32, 4);
        ctx.fillStyle = '#ff6b5a';
        ctx.fillRect(ex - 16, ey - rad - 10 - (e.flying ? 10 : 0), 32 * Math.max(0, e.hp / e.maxHp), 4);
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
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      col: Math.floor(((e.clientX - rect.left) / rect.width) * MAP_COLS),
      row: Math.floor(((e.clientY - rect.top) / rect.height) * MAP_ROWS),
      x: e.clientX,
      y: e.clientY,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    const pt = cellFromEvent(e);
    if (dockId) {
      if (canDeploy(s, dockId, pt.col, pt.row)) {
        setAimCell({ col: pt.col, row: pt.row, dir: 0 });
        dragStartRef.current = { x: pt.x, y: pt.y };
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        setDockId(null);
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
    if (Math.hypot(dx, dy) > 14) {
      const dir: Dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 0 : 2) : dy >= 0 ? 1 : 3;
      if (dir !== aimCell.dir) setAimCell({ ...aimCell, dir });
    }
  };

  const handleUp = () => {
    if (dockId && aimCell) {
      if (deployOp(stateRef.current, dockId, aimCell.col, aimCell.row, aimCell.dir)) {
        soundEngine.playArcadeEffect('bird', OP_MAP[dockId].birdId);
        triggerHapticPattern('card_play', settings.hapticsEnabled, settings.powerMode);
        syncHud();
      }
      setDockId(null);
      setAimCell(null);
      dragStartRef.current = null;
    }
  };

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
        </button>
        <span className="ark-chip dp">
          <Zap size={13} /> {hud.dp}
        </span>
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
      </GameBar>

      <main className="ark-board-wrap">
        <canvas
          ref={canvasRef}
          width={LOGICAL_W}
          height={LOGICAL_H}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
        />
        {selOp && selDef && (
          <div className="ark-inspector">
            <BirdIcon id={selDef.birdId} />
            <div>
              <b>
                {selDef.name} · {selDef.cls}
              </b>
              <small>
                HP {Math.max(0, Math.round(selOp.hp))}/{selOp.maxHp} · 阻{selDef.block}
              </small>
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
              <Sparkles size={14} /> {selOp.elite ? selDef.skill2Name : selDef.skillName}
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
                setDockId((prev) => (prev === op.id ? null : op.id));
              }}
              title={`${op.name} · ${op.cls} · ${op.skillDesc}`}
            >
              <BirdIcon id={op.birdId} />
              <span className="ark-dp">{op.cost}</span>
              <small>{op.cls}</small>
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
              <div className="ark-maps">
                {ARK_MAPS.map((m) => (
                  <button key={m.index} type="button" aria-pressed={mapIdx === m.index} onClick={() => startMap(m.index, false)}>
                    <b>
                      <Trophy size={13} /> {m.name} {'★'.repeat(save.stars[m.index] ?? 0)}
                    </b>
                    <small>{m.hint}</small>
                  </button>
                ))}
              </div>
              <div className="ark-promote">
                <b>
                  <Award size={14} /> 免费精英化（每 2 星可晋升 1 位干员，已用 {save.elites.length}/{Math.floor(totalStars / 2)}）
                </b>
                <div>
                  {OPERATORS.slice(0, 12).map((op) => {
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
                        <span>{op.name.slice(0, 3)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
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
          coins={(hud.status === 'won' ? 140 : 20) * settings.cheats.multiplierBoost}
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
