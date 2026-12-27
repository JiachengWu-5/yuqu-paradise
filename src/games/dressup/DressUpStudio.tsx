import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DRESSUP_FACES, DRESSUP_OUTFITS } from './engine/catalog';
import {
  ACCESSORIES,
  createDefaultLook,
  deleteLookbookEntry,
  evaluateLook,
  loadLookbook,
  saveLookbookEntry,
  SKIN_TONES,
  STAGE_BACKDROPS,
  STYLING_CHALLENGES,
  type DressUpLook,
  type DressUpViewMode,
  type SavedLookEntry,
  type StylingScoreResult,
} from './engine/dressupEngine';
import { AccessoryOverlay } from './ui/AccessoryOverlay';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { isAnyCheatActive, type AppSettings } from '../../platform/types';
import { VfxOverlay, type VfxEvent } from '../../ui/VfxOverlay';

export interface DressUpStudioProps {
  settings: AppSettings;
  balance: number;
  onExitToLobby: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onGameReward: (won: boolean, score: number, deltaCoins: number) => void;
}

type TabId = 'faces' | 'real' | 'anime' | 'stage' | 'challenge' | 'gallery';

export function DressUpStudio({
  settings,
  balance,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
}: DressUpStudioProps) {
  const [look, setLook] = useState<DressUpLook>(() => createDefaultLook());
  const [viewMode, setViewMode] = useState<DressUpViewMode>('composite');
  const [tab, setTab] = useState<TabId>('real');
  const [seasonFilter, setSeasonFilter] = useState<string>('all');
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [lastScore, setLastScore] = useState<StylingScoreResult | null>(null);
  const [lookbook, setLookbook] = useState<SavedLookEntry[]>(() => loadLookbook());
  const [vfx, setVfx] = useState<VfxEvent | null>(null);
  const vfxId = useRef(0);
  const vfxTimer = useRef<number | null>(null);

  const emitVfx = useCallback((kind: VfxEvent['kind'], title?: string, subtitle?: string, accent?: string) => {
    if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    vfxId.current++;
    setVfx({ id: vfxId.current, kind, title, subtitle, accent });
    vfxTimer.current = window.setTimeout(() => setVfx(null), 1100);
  }, []);

  useEffect(() => {
    return () => {
      if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    };
  }, []);

  const currentFace = useMemo(
    () => DRESSUP_FACES.find((f) => f.id === look.faceId) ?? DRESSUP_FACES[0],
    [look.faceId],
  );
  const currentOutfit = useMemo(
    () => DRESSUP_OUTFITS.find((o) => o.id === look.outfitId) ?? DRESSUP_OUTFITS[0],
    [look.outfitId],
  );
  const currentBackdrop = useMemo(
    () => STAGE_BACKDROPS.find((b) => b.id === look.backdrop) ?? STAGE_BACKDROPS[0],
    [look.backdrop],
  );
  const currentSkin = useMemo(
    () => SKIN_TONES.find((s) => s.id === look.skinTone) ?? SKIN_TONES[0],
    [look.skinTone],
  );
  const challenge = STYLING_CHALLENGES[challengeIdx];

  const filteredOutfits = useMemo(() => {
    const kind = tab === 'anime' ? 'anime' : 'real';
    return DRESSUP_OUTFITS.filter(
      (o) => o.kind === kind && (seasonFilter === 'all' || o.season === seasonFilter),
    );
  }, [tab, seasonFilter]);

  const randomizeLook = () => {
    soundEngine.playSelectTick();
    const f = DRESSUP_FACES[Math.floor(Math.random() * DRESSUP_FACES.length)];
    const o = DRESSUP_OUTFITS[Math.floor(Math.random() * DRESSUP_OUTFITS.length)];
    const b = STAGE_BACKDROPS[Math.floor(Math.random() * STAGE_BACKDROPS.length)];
    const a = ACCESSORIES[Math.floor(Math.random() * ACCESSORIES.length)];
    setLook((prev) => ({
      ...prev,
      faceId: f?.id ?? prev.faceId,
      outfitId: o?.id ?? prev.outfitId,
      backdrop: b.id,
      accessory: a.id,
    }));
    setLastScore(null);
  };

  const handleScoreChallenge = () => {
    const res = evaluateLook(look, challenge, settings.cheats.dressupPerfectScore);
    setLastScore(res);
    setTab('challenge');
    const coins = res.coins * settings.cheats.multiplierBoost;
    soundEngine.playHuFanfare();
    triggerHapticPattern(res.grade === 'SSS' ? 'hu_win' : 'combo', settings.hapticsEnabled, settings.powerMode);
    emitVfx('mj_hu', `${res.grade} 评分!`, `${res.score}分 · +${coins}积分`, '#f472b6');
    onGameReward(res.score >= 75, res.score, coins);
  };

  const handleSaveSnapshot = () => {
    soundEngine.playShutter();
    triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    const ev = evaluateLook(look, challenge, settings.cheats.dressupPerfectScore);
    const entry: SavedLookEntry = {
      id: `LK-${Date.now()}`,
      timestamp: Date.now(),
      label: `${currentOutfit?.name ?? '时尚造型'}`,
      look: { ...look },
      score: ev.score,
      grade: ev.grade,
    };
    const next = saveLookbookEntry(entry);
    setLookbook(next);
    emitVfx('burst', '📷 已收录相册!', entry.label, '#f472b6');
  };

  const cheatActive = isAnyCheatActive(settings.cheats);

  return (
    <div className="arc-layout safe-area du-bg">
      <VfxOverlay event={vfx} />
      <div className="du-layout">
        {/* Left: Runway Stage */}
        <section className="du-stage-col">
          <div className="du-top-mini">
            <button type="button" className="btn-chip" onClick={onExitToLobby}>← 大厅</button>
            <div className="chip-group">
              <button type="button" className={`btn-chip ${viewMode === 'composite' ? 'active' : ''}`} onClick={() => setViewMode('composite')}>
                合体试穿
              </button>
              <button type="button" className={`btn-chip ${viewMode === 'magazine' ? 'active' : ''}`} onClick={() => setViewMode('magazine')}>
                画报搭配
              </button>
            </div>
            <button type="button" className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`} onClick={onOpenTrainer}>⚡</button>
          </div>

          <div className="du-runway" style={{ background: currentBackdrop.cssBg }}>
            <div className="du-stage-badge">{currentBackdrop.name} · {currentOutfit?.seasonZh}</div>

            {viewMode === 'composite' ? (
              <div className="du-composite-wrap">
                {/* Soft skin-tone mannequin silhouette behind transparent cutouts */}
                <svg className="du-mannequin-svg" viewBox="0 0 220 340" aria-hidden="true">
                  <rect x="97" y="66" width="26" height="44" rx="10" fill={currentSkin.hex} opacity="0.92" />
                  <ellipse cx="110" cy="112" rx="44" ry="18" fill={currentSkin.hex} opacity="0.82" />
                  <rect x="86" y="196" width="18" height="122" rx="9" fill={currentSkin.hex} opacity="0.72" />
                  <rect x="116" y="196" width="18" height="122" rx="9" fill={currentSkin.hex} opacity="0.72" />
                </svg>

                {/* Transparent Outfit Cutout */}
                {currentOutfit && (
                  <img
                    src={currentOutfit.src}
                    alt={currentOutfit.name}
                    className="du-outfit-layer"
                    draggable={false}
                  />
                )}

                {/* Transparent Face Cutout with user fine-tune */}
                {currentFace && (
                  <div
                    className="du-face-anchor"
                    style={{
                      transform: `translate(${look.headOffsetX}px, ${look.headOffsetY}px) scale(${look.headScale})`,
                    }}
                  >
                    <img
                      src={currentFace.src}
                      alt={currentFace.name}
                      className="du-face-layer"
                      draggable={false}
                    />
                    <AccessoryOverlay accessory={look.accessory} />
                  </div>
                )}
              </div>
            ) : (
              <div className="du-magazine-wrap">
                <div className="du-mag-card">
                  {currentFace && <img src={currentFace.src} alt={currentFace.name} className="du-mag-img" />}
                  <span>{currentFace?.name}</span>
                </div>
                <div className="du-mag-card">
                  {currentOutfit && <img src={currentOutfit.src} alt={currentOutfit.name} className="du-mag-img" />}
                  <span>{currentOutfit?.name}</span>
                </div>
              </div>
            )}

            {/* Fine-tune compact strip */}
            {viewMode === 'composite' && (
              <div className="du-tune-bar">
                <label>缩放 <input type="range" min="0.72" max="1.28" step="0.02" value={look.headScale} onChange={(e) => setLook((p) => ({ ...p, headScale: Number(e.target.value) }))} /></label>
                <label>上下 <input type="range" min="-28" max="28" step="1" value={look.headOffsetY} onChange={(e) => setLook((p) => ({ ...p, headOffsetY: Number(e.target.value) }))} /></label>
              </div>
            )}
          </div>

          <div className="du-stage-actions">
            <button type="button" className="btn btn-amber" style={{ flex: 1, padding: '6px' }} onClick={randomizeLook}>🎲 随机灵感</button>
            <button type="button" className="btn btn-green" style={{ flex: 1, padding: '6px' }} onClick={handleSaveSnapshot}>📷 保存大片</button>
            <button type="button" className="btn btn-gold" style={{ flex: 1, padding: '6px' }} onClick={handleScoreChallenge}>⭐ 提交评分</button>
          </div>
        </section>

        {/* Right: Wardrobe & Styling Panel */}
        <section className="du-wardrobe-col">
          <div className="du-tabs">
            {[
              { id: 'faces', label: `容颜(${DRESSUP_FACES.length})` },
              { id: 'real', label: '写实服饰' },
              { id: 'anime', label: '动漫服饰' },
              { id: 'stage', label: '配饰舞台' },
              { id: 'challenge', label: '评分挑战' },
              { id: 'gallery', label: `相册(${lookbook.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={`btn-chip ${tab === t.id ? 'active' : ''}`}
                onClick={() => setTab(t.id as TabId)}
              >
                {t.label}
              </button>
            ))}
            <button type="button" className="btn-chip" style={{ marginLeft: 'auto' }} onClick={onOpenSettings}>设置</button>
          </div>

          <div className="du-panel-scroll">
            {tab === 'faces' && (
              <div className="du-grid-cards">
                {DRESSUP_FACES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`du-item-card ${look.faceId === f.id ? 'active' : ''}`}
                    onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, faceId: f.id })); }}
                  >
                    <img src={f.src} alt={f.name} loading="lazy" />
                    <span>{f.name}</span>
                  </button>
                ))}
              </div>
            )}

            {(tab === 'real' || tab === 'anime') && (
              <>
                <div className="chip-group" style={{ marginBottom: 6 }}>
                  {[
                    { id: 'all', label: '全部' },
                    { id: 'spring', label: '春' },
                    { id: 'summer', label: '夏' },
                    { id: 'autumn', label: '秋' },
                    { id: 'winter', label: '冬' },
                    { id: 'party', label: '派对' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`btn-chip ${seasonFilter === s.id ? 'active' : ''}`}
                      onClick={() => setSeasonFilter(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div className="du-grid-cards">
                  {filteredOutfits.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={`du-item-card ${look.outfitId === o.id ? 'active' : ''}`}
                      onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, outfitId: o.id })); }}
                    >
                      <img src={o.src} alt={o.name} loading="lazy" />
                      <span>{o.name}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {tab === 'stage' && (
              <div className="du-stage-opts">
                <div className="du-sub-title">配饰</div>
                <div className="chip-group" style={{ flexWrap: 'wrap' }}>
                  {ACCESSORIES.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className={`btn-chip ${look.accessory === a.id ? 'active' : ''}`}
                      onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, accessory: a.id })); }}
                    >
                      {a.icon} {a.name}
                    </button>
                  ))}
                </div>

                <div className="du-sub-title" style={{ marginTop: 10 }}>舞台背景</div>
                <div className="du-bg-grid">
                  {STAGE_BACKDROPS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className={`du-bg-chip ${look.backdrop === b.id ? 'active' : ''}`}
                      style={{ background: b.cssBg }}
                      onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, backdrop: b.id })); }}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>

                <div className="du-sub-title" style={{ marginTop: 10 }}>素体肤色</div>
                <div className="chip-group">
                  {SKIN_TONES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`btn-chip ${look.skinTone === s.id ? 'active' : ''}`}
                      onClick={() => setLook((p) => ({ ...p, skinTone: s.id }))}
                    >
                      <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: s.hex, marginRight: 4 }} />
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === 'challenge' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="hud-pill" style={{ justifyContent: 'space-between' }}>
                  <span>当前共享积分</span>
                  <strong>{balance}</strong>
                </div>
                <div className="du-chal-list">
                  {STYLING_CHALLENGES.map((ch, i) => (
                    <button
                      key={ch.id}
                      type="button"
                      className={`du-chal-card ${challengeIdx === i ? 'active' : ''}`}
                      onClick={() => { setChallengeIdx(i); setLastScore(null); }}
                    >
                      <strong>{ch.name}</strong>
                      <span>{ch.desc}</span>
                      <em style={{ color: '#fde047' }}>奖励 {ch.rewardCoins}+ 积分</em>
                    </button>
                  ))}
                </div>
                {lastScore && (
                  <div className="panel-card" style={{ padding: '8px 10px', borderColor: '#f472b6' }}>
                    <div style={{ fontSize: 15, fontWeight: 900, color: '#fde047' }}>
                      评级 {lastScore.grade} · {lastScore.score} 分（+{lastScore.coins * settings.cheats.multiplierBoost} 积分）
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-main)' }}>{lastScore.critique}</div>
                  </div>
                )}
              </div>
            )}

            {tab === 'gallery' && (
              <div className="du-grid-cards">
                {lookbook.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', padding: 20 }}>
                    暂无保存造型，点击左侧「📷 保存大片」即可收藏！
                  </div>
                ) : (
                  lookbook.map((item) => {
                    const out = DRESSUP_OUTFITS.find((o) => o.id === item.look.outfitId);
                    return (
                      <div key={item.id} className="du-item-card">
                        {out && <img src={out.src} alt={item.label} />}
                        <span>{item.grade} · {item.label}</span>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button type="button" className="btn-chip" style={{ fontSize: 9, padding: '1px 5px' }} onClick={() => setLook(item.look)}>换上</button>
                          <button type="button" className="btn-chip" style={{ fontSize: 9, padding: '1px 5px' }} onClick={() => setLookbook(deleteLookbookEntry(item.id))}>删</button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'right' }}>
            素材源自本地 D:\nvzhuang 精选去背（仅只读复制）
          </div>
        </section>
      </div>
    </div>
  );
}
