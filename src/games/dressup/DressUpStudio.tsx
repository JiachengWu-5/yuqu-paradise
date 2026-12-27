import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DRESSUP_FACES, DRESSUP_OUTFITS, type OutfitItem } from './engine/catalog';
import {
  ACCESSORIES,
  applyInspirationFromCatalog,
  BOTTOM_ITEMS,
  COAT_ITEMS,
  createDefaultLook,
  deleteLookbookEntry,
  DRESS_ITEMS,
  evaluateLook,
  EYE_COLORS,
  EYE_STYLES,
  HAIR_BACK_STYLES,
  HAIR_COLORS,
  HAIR_FRONT_STYLES,
  HANDBAGS,
  LIP_COLORS,
  loadLookbook,
  saveLookbookEntry,
  SHOE_ITEMS,
  SKIN_TONES,
  SOCK_ITEMS,
  STAGE_BACKDROPS,
  STYLING_CHALLENGES,
  TOP_ITEMS,
  type DressUpLook,
  type SavedLookEntry,
  type StylingScoreResult,
} from './engine/dressupEngine';
import { PaperDollCanvas } from './ui/PaperDollCanvas';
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

type ViewMode = 'doll' | 'inspiration';
type TabId = 'hair' | 'dress' | 'separates' | 'outer' | 'stage' | 'challenge' | 'gallery';

export function DressUpStudio({
  settings,
  balance,
  onExitToLobby,
  onOpenSettings,
  onOpenTrainer,
  onGameReward,
}: DressUpStudioProps) {
  const [look, setLook] = useState<DressUpLook>(() => createDefaultLook());
  const [viewMode, setViewMode] = useState<ViewMode>('doll');
  const [tab, setTab] = useState<TabId>('dress');
  const [inspKind, setInspKind] = useState<'real' | 'anime' | 'faces'>('real');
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
    vfxTimer.current = window.setTimeout(() => setVfx(null), 1050);
  }, []);

  useEffect(() => {
    return () => {
      if (vfxTimer.current !== null) window.clearTimeout(vfxTimer.current);
    };
  }, []);

  const currentBackdrop = useMemo(
    () => STAGE_BACKDROPS.find((b) => b.id === look.backdrop) ?? STAGE_BACKDROPS[0],
    [look.backdrop],
  );
  const challenge = STYLING_CHALLENGES[challengeIdx];

  const handleRandomize = () => {
    soundEngine.playSelectTick();
    triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    const pick = <T,>(arr: ReadonlyArray<T>): T => arr[Math.floor(Math.random() * arr.length)];
    const useDress = Math.random() > 0.38;
    setLook({
      hairBack: pick(HAIR_BACK_STYLES).id,
      hairFront: pick(HAIR_FRONT_STYLES).id,
      hairColor: pick(HAIR_COLORS).id,
      skinTone: pick(SKIN_TONES).id,
      eyeStyle: pick(EYE_STYLES).id,
      eyeColor: pick(EYE_COLORS).id,
      lipColor: pick(LIP_COLORS).id,
      dress: useDress ? pick(DRESS_ITEMS.filter((x) => x.id !== 'none')).id : 'none',
      top: pick(TOP_ITEMS).id,
      bottom: pick(BOTTOM_ITEMS).id,
      coat: useDress && Math.random() > 0.3 ? 'none' : pick(COAT_ITEMS).id,
      socks: pick(SOCK_ITEMS).id,
      shoes: pick(SHOE_ITEMS).id,
      accessory: pick(ACCESSORIES).id,
      handbag: pick(HANDBAGS).id,
      backdrop: pick(STAGE_BACKDROPS).id,
    });
    setLastScore(null);
    setViewMode('doll');
  };

  const handleApplyInspiration = (outfit: OutfitItem) => {
    soundEngine.playCombo();
    triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    setLook((prev) => applyInspirationFromCatalog(outfit, prev));
    setViewMode('doll');
    setLastScore(null);
    emitVfx('burst', '灵感换装!', outfit.name, '#f472b6');
  };

  const handleScoreChallenge = () => {
    const res = evaluateLook(look, challenge, settings.cheats.dressupPerfectScore);
    setLastScore(res);
    setTab('challenge');
    setViewMode('doll');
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
    const label =
      look.dress !== 'none'
        ? DRESS_ITEMS.find((d) => d.id === look.dress)?.name ?? '时尚造型'
        : `${TOP_ITEMS.find((t) => t.id === look.top)?.name ?? '上衣'}穿搭`;
    const entry: SavedLookEntry = {
      id: `LK-${Date.now()}`,
      timestamp: Date.now(),
      label,
      look: { ...look },
      score: ev.score,
      grade: ev.grade,
    };
    setLookbook(saveLookbookEntry(entry));
    emitVfx('burst', '📷 已收录相册!', label, '#f472b6');
  };

  const cheatActive = isAnyCheatActive(settings.cheats);

  return (
    <div className="arc-layout safe-area du-bg">
      <VfxOverlay event={vfx} />
      <div className="du-layout">
        {/* Left: Seamless 10-Layer Paper-Doll Runway Stage */}
        <section className="du-stage-col">
          <div className="du-top-mini">
            <button type="button" className="btn-chip" onClick={onExitToLobby}>← 大厅</button>
            <div className="chip-group">
              <button type="button" className={`btn-chip ${viewMode === 'doll' ? 'active' : ''}`} onClick={() => setViewMode('doll')}>
                ✨ 精绘换装
              </button>
              <button type="button" className={`btn-chip ${viewMode === 'inspiration' ? 'active' : ''}`} onClick={() => setViewMode('inspiration')}>
                📖 灵感图鉴
              </button>
            </div>
            <button type="button" className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`} onClick={onOpenTrainer}>⚡</button>
          </div>

          <div className="du-runway" style={{ background: currentBackdrop.cssBg }}>
            <div className="du-stage-badge">
              {currentBackdrop.name}
              {look.inspirationNote ? ` · 灵感:${look.inspirationNote}` : ''}
            </div>
            <div className="du-doll-stage">
              <PaperDollCanvas look={look} />
            </div>
          </div>

          <div className="du-stage-actions">
            <button type="button" className="btn btn-amber" style={{ flex: 1, padding: '6px' }} onClick={handleRandomize}>🎲 随机灵感</button>
            <button type="button" className="btn btn-green" style={{ flex: 1, padding: '6px' }} onClick={handleSaveSnapshot}>📷 保存造型</button>
            <button type="button" className="btn btn-gold" style={{ flex: 1, padding: '6px' }} onClick={handleScoreChallenge}>⭐ 提交评分</button>
          </div>
        </section>

        {/* Right: Wardrobe Tabs OR Local D:\nvzhuang Inspiration Gallery */}
        <section className="du-wardrobe-col">
          {viewMode === 'inspiration' ? (
            <>
              <div className="du-tabs">
                <button type="button" className={`btn-chip ${inspKind === 'real' ? 'active' : ''}`} onClick={() => setInspKind('real')}>写实图鉴(30)</button>
                <button type="button" className={`btn-chip ${inspKind === 'anime' ? 'active' : ''}`} onClick={() => setInspKind('anime')}>动漫图鉴(20)</button>
                <button type="button" className={`btn-chip ${inspKind === 'faces' ? 'active' : ''}`} onClick={() => setInspKind('faces')}>容颜灵感(16)</button>
                <button type="button" className="btn-chip" style={{ marginLeft: 'auto' }} onClick={() => setViewMode('doll')}>返回换装</button>
              </div>
              <div className="du-panel-scroll">
                <div className="du-grid-cards">
                  {inspKind === 'faces'
                    ? DRESSUP_FACES.map((f) => (
                        <div key={f.id} className="du-item-card">
                          <img src={f.src} alt={f.name} loading="lazy" />
                          <span>{f.name}</span>
                          <button
                            type="button"
                            className="btn-chip"
                            style={{ fontSize: 9, padding: '2px 7px', background: '#db2777', color: '#ffffff', borderColor: '#9d174d', fontWeight: 800 }}
                            onClick={() => {
                              const hairMap: Record<string, DressUpLook['hairBack']> = {
                                短发: 'bob',
                                中发: 'wavy',
                                中长发: 'long_straight',
                                长发: 'wavy',
                              };
                              setLook((p) => ({ ...p, hairBack: hairMap[f.hair] ?? 'wavy' }));
                              setViewMode('doll');
                              soundEngine.playSelectTick();
                              emitVfx('burst', '发型同步!', f.name, '#f472b6');
                            }}
                          >
                            套用发型
                          </button>
                        </div>
                      ))
                    : DRESSUP_OUTFITS.filter((o) => o.kind === inspKind).map((o) => (
                        <div key={o.id} className="du-item-card">
                          <img src={o.src} alt={o.name} loading="lazy" />
                          <span>{o.name}</span>
                          <button
                            type="button"
                            className="btn-chip"
                            style={{ fontSize: 9, padding: '2px 7px', background: '#db2777', color: '#ffffff', borderColor: '#9d174d', fontWeight: 800 }}
                            onClick={() => handleApplyInspiration(o)}
                          >
                            一键换装
                          </button>
                        </div>
                      ))}
                </div>
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'right' }}>
                点击「一键换装」，自动将本地 D:\nvzhuang 穿搭风格无缝映射到精绘纸娃娃
              </div>
            </>
          ) : (
            <>
              <div className="du-tabs">
                {[
                  { id: 'hair', label: '发型妆容' },
                  { id: 'dress', label: '连衣裙' },
                  { id: 'separates', label: '上衣下装' },
                  { id: 'outer', label: '外套袜鞋' },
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
                {tab === 'hair' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                    <div>
                      <div className="du-sub-title">后发造型</div>
                      <div className="du-style-grid">
                        {HAIR_BACK_STYLES.map((h) => (
                          <button key={h.id} type="button" className={`du-style-pill ${look.hairBack === h.id ? 'active' : ''}`} onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, hairBack: h.id })); }}>
                            {h.name}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="du-sub-title">刘海</div>
                      <div className="du-style-grid">
                        {HAIR_FRONT_STYLES.map((h) => (
                          <button key={h.id} type="button" className={`du-style-pill ${look.hairFront === h.id ? 'active' : ''}`} onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, hairFront: h.id })); }}>
                            {h.name}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="du-sub-title">发色</div>
                      <div className="du-swatch-row">
                        {HAIR_COLORS.map((c) => (
                          <button key={c.id} type="button" title={c.name} className={`du-swatch-btn ${look.hairColor === c.id ? 'active' : ''}`} style={{ background: c.base }} onClick={() => setLook((p) => ({ ...p, hairColor: c.id }))} />
                        ))}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                      <div>
                        <div className="du-sub-title">肤色</div>
                        <div className="du-swatch-row">
                          {SKIN_TONES.map((s) => (
                            <button key={s.id} type="button" title={s.name} className={`du-swatch-btn ${look.skinTone === s.id ? 'active' : ''}`} style={{ background: s.base }} onClick={() => setLook((p) => ({ ...p, skinTone: s.id }))} />
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="du-sub-title">瞳色</div>
                        <div className="du-swatch-row">
                          {EYE_COLORS.map((e) => (
                            <button key={e.id} type="button" title={e.name} className={`du-swatch-btn ${look.eyeColor === e.id ? 'active' : ''}`} style={{ background: e.hex }} onClick={() => setLook((p) => ({ ...p, eyeColor: e.id }))} />
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="du-sub-title">唇彩</div>
                        <div className="du-swatch-row">
                          {LIP_COLORS.map((l) => (
                            <button key={l.id} type="button" title={l.name} className={`du-swatch-btn ${look.lipColor === l.id ? 'active' : ''}`} style={{ background: l.hex }} onClick={() => setLook((p) => ({ ...p, lipColor: l.id }))} />
                          ))}
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="du-sub-title">眼型</div>
                      <div className="du-style-grid">
                        {EYE_STYLES.map((e) => (
                          <button key={e.id} type="button" className={`du-style-pill ${look.eyeStyle === e.id ? 'active' : ''}`} onClick={() => setLook((p) => ({ ...p, eyeStyle: e.id }))}>
                            {e.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'dress' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="du-style-grid">
                      {DRESS_ITEMS.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          className={`du-style-pill ${look.dress === d.id ? 'active' : ''}`}
                          onClick={() => {
                            soundEngine.playSelectTick();
                            setLook((p) => ({ ...p, dress: d.id, inspirationNote: undefined }));
                          }}
                        >
                          <span className="du-dot" style={{ background: d.color }} />
                          <span>{d.name}</span>
                        </button>
                      ))}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      提示：选择「自由上下装」后可在「上衣下装」页签自由混搭；也可点左上角「📖 灵感图鉴」一键套用 D:\nvzhuang 风格！
                    </div>
                  </div>
                )}

                {tab === 'separates' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div>
                      <div className="du-sub-title">上衣（点击自动切换为自由混搭）</div>
                      <div className="du-style-grid">
                        {TOP_ITEMS.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            className={`du-style-pill ${look.dress === 'none' && look.top === t.id ? 'active' : ''}`}
                            onClick={() => {
                              soundEngine.playSelectTick();
                              setLook((p) => ({ ...p, dress: 'none', top: t.id, inspirationNote: undefined }));
                            }}
                          >
                            <span className="du-dot" style={{ background: t.color }} />
                            <span>{t.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="du-sub-title">下装（短裙 / 长裙 / 阔腿裤）</div>
                      <div className="du-style-grid">
                        {BOTTOM_ITEMS.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            className={`du-style-pill ${look.dress === 'none' && look.bottom === b.id ? 'active' : ''}`}
                            onClick={() => {
                              soundEngine.playSelectTick();
                              setLook((p) => ({ ...p, dress: 'none', bottom: b.id, inspirationNote: undefined }));
                            }}
                          >
                            <span className="du-dot" style={{ background: b.color }} />
                            <span>{b.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'outer' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div>
                      <div className="du-sub-title">外套</div>
                      <div className="du-style-grid">
                        {COAT_ITEMS.map((c) => (
                          <button key={c.id} type="button" className={`du-style-pill ${look.coat === c.id ? 'active' : ''}`} onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, coat: c.id })); }}>
                            <span className="du-dot" style={{ background: c.color }} />
                            <span>{c.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="du-sub-title">袜子 / 丝袜</div>
                      <div className="du-style-grid">
                        {SOCK_ITEMS.map((s) => (
                          <button key={s.id} type="button" className={`du-style-pill ${look.socks === s.id ? 'active' : ''}`} onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, socks: s.id })); }}>
                            {s.name}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="du-sub-title">鞋履</div>
                      <div className="du-style-grid">
                        {SHOE_ITEMS.map((sh) => (
                          <button key={sh.id} type="button" className={`du-style-pill ${look.shoes === sh.id ? 'active' : ''}`} onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, shoes: sh.id })); }}>
                            <span className="du-dot" style={{ background: sh.color }} />
                            <span>{sh.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'stage' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div>
                      <div className="du-sub-title">头饰 / 项链 / 墨镜</div>
                      <div className="chip-group" style={{ flexWrap: 'wrap' }}>
                        {ACCESSORIES.map((a) => (
                          <button key={a.id} type="button" className={`btn-chip ${look.accessory === a.id ? 'active' : ''}`} onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, accessory: a.id })); }}>
                            {a.icon} {a.name}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="du-sub-title">随身包包</div>
                      <div className="chip-group" style={{ flexWrap: 'wrap' }}>
                        {HANDBAGS.map((h) => (
                          <button key={h.id} type="button" className={`btn-chip ${look.handbag === h.id ? 'active' : ''}`} onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, handbag: h.id })); }}>
                            {h.icon} {h.name}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="du-sub-title">舞台背景</div>
                      <div className="du-bg-grid">
                        {STAGE_BACKDROPS.map((b) => (
                          <button key={b.id} type="button" className={`du-bg-chip ${look.backdrop === b.id ? 'active' : ''}`} style={{ background: b.cssBg }} onClick={() => { soundEngine.playSelectTick(); setLook((p) => ({ ...p, backdrop: b.id })); }}>
                            {b.name}
                          </button>
                        ))}
                      </div>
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
                        <button key={ch.id} type="button" className={`du-chal-card ${challengeIdx === i ? 'active' : ''}`} onClick={() => { setChallengeIdx(i); setLastScore(null); }}>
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
                        暂无收藏造型，点击左侧「📷 保存造型」即可收录！
                      </div>
                    ) : (
                      lookbook.map((item) => (
                        <div key={item.id} className="du-item-card" style={{ background: 'rgba(15,23,42,0.75)', color: '#fff' }}>
                          <div style={{ width: '100%', height: 74, display: 'flex', justifyContent: 'center' }}>
                            <PaperDollCanvas look={item.look} />
                          </div>
                          <span>{item.grade} · {item.label}</span>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button type="button" className="btn-chip active" style={{ fontSize: 9, padding: '1px 5px' }} onClick={() => setLook(item.look)}>换上</button>
                            <button type="button" className="btn-chip" style={{ fontSize: 9, padding: '1px 5px' }} onClick={() => setLookbook(deleteLookbookEntry(item.id))}>删</button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'right' }}>
                无缝10层纸娃娃系统 · 可在「📖 灵感图鉴」一键映射本地 D:\nvzhuang 风格
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
