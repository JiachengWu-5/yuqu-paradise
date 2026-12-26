import { useState } from 'react';
import { tileLabel } from '../engine/tiles';
import type { Tile } from '../engine/types';
import { MahjongTile } from './MahjongTile';

export interface MahjongTutorialModalProps {
  onStartCoachGame: () => void;
  onClose: () => void;
}

const t = (id: string, kind: number): Tile => ({ id, kind });

const SUIT_SAMPLES: Array<{ title: string; desc: string; tiles: Tile[] }> = [
  { title: '万子 (36张)', desc: '一万~九万，可吃/碰/杠/组顺子', tiles: [t('w1', 0), t('w2', 4), t('w3', 8)] },
  { title: '筒子 (36张)', desc: '一筒~九筒，看圆饼数量', tiles: [t('o1', 9), t('o2', 13), t('o3', 17)] },
  { title: '条子 (36张)', desc: '一条是“幺鸡”，二~九条看竹节', tiles: [t('s1', 18), t('s2', 22), t('s3', 26)] },
  { title: '风牌 (16张)', desc: '东南西北，只能碰/杠/对子，不能吃', tiles: [t('f1', 27), t('f2', 28), t('f3', 29), t('f4', 30)] },
  { title: '箭牌 (12张)', desc: '中發白，碰出刻子直接 +2 番！', tiles: [t('d1', 31), t('d2', 32), t('d3', 33)] },
];

export function MahjongTutorialModal({
  onStartCoachGame,
  onClose,
}: MahjongTutorialModalProps) {
  const [step, setStep] = useState(0);
  const [infoMsg, setInfoMsg] = useState('点击任意一张牌看看它的名称与作用');
  const [step2Done, setStep2Done] = useState(false);
  const [step2Feedback, setStep2Feedback] = useState('');
  const [step3Done, setStep3Done] = useState(false);
  const [step4Discarded, setStep4Discarded] = useState(false);
  const [step4Won, setStep4Won] = useState(false);

  const TOTAL_STEPS = 5;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="麻将互动新手教学">
      <div className="modal-card" style={{ width: 'min(680px, 96vw)' }}>
        <div className="modal-header">
          <h2 className="modal-title">
            🎓 麻将互动新手教学（{step + 1}/{TOTAL_STEPS}）
          </h2>
          <button type="button" className="btn-chip" onClick={onClose}>
            跳过
          </button>
        </div>

        <div className="modal-body" style={{ gap: 10 }}>
          {/* Progress dots */}
          <div className="tabs-row">
            {['认识牌面', '胡牌公式', '吃碰杠', '实战听牌', '番型与陪练'].map((label, i) => (
              <button
                key={label}
                type="button"
                className={`btn-chip ${step === i ? 'active' : ''}`}
                onClick={() => setStep(i)}
              >
                {i + 1}. {label}
              </button>
            ))}
          </div>

          {step === 0 && (
            <div className="tutorial-box">
              <div className="tutorial-grid">
                {SUIT_SAMPLES.map((g) => (
                  <div key={g.title} className="tutorial-suit-card">
                    <div style={{ fontWeight: 800, color: 'var(--gold-bright)', fontSize: 12 }}>
                      {g.title}
                    </div>
                    <div style={{ display: 'flex', gap: 3 }}>
                      {g.tiles.map((tile) => (
                        <MahjongTile
                          key={tile.id}
                          tile={tile}
                          size="normal"
                          onClick={() => setInfoMsg(`「${tileLabel(tile.kind)}」：${g.desc}`)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="tutorial-tip">{infoMsg}</div>
            </div>
          )}

          {step === 1 && (
            <div className="tutorial-box">
              <div style={{ fontSize: 13, lineHeight: 1.5 }}>
                绝大多数胡牌都满足：<strong>4 组面子（顺子 123 或刻子 555） + 1 对雀头（将牌）= 14 张</strong>。
                下面已经有 3 组面子 + 1 对「中」，还差 1 张就能和「四万、五万」凑成顺子：
              </div>
              <div className="tutorial-tile-row">
                {[9, 10, 11, 18, 18, 18, 22, 23, 24, 3, 4, 31, 31].map((k, idx) => (
                  <MahjongTile key={idx} tile={t(`l2-${idx}`, k)} size="normal" />
                ))}
              </div>
              <div style={{ fontSize: 12, color: 'var(--gold-bright)', fontWeight: 700 }}>
                👇 请点出能胡牌的那一张：
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <MahjongTile
                  tile={t('c-wrong', 17)}
                  size="normal"
                  onClick={() => setStep2Feedback('九筒不能和四万、五万凑成顺子，再试试！')}
                />
                <MahjongTile
                  tile={t('c-ok1', 2)}
                  size="normal"
                  highlight={step2Done}
                  onClick={() => {
                    setStep2Done(true);
                    setStep2Feedback('🎉 太棒了！三万 + 四万 + 五万 正好组成顺子，成功胡牌！（六万也可以胡哦）');
                  }}
                />
                <MahjongTile
                  tile={t('c-ok2', 5)}
                  size="normal"
                  highlight={step2Done}
                  onClick={() => {
                    setStep2Done(true);
                    setStep2Feedback('🎉 答对了！四万 + 五万 + 六万 组成顺子，成功胡牌！（三万也可以胡哦）');
                  }}
                />
                <MahjongTile
                  tile={t('c-wrong2', 27)}
                  size="normal"
                  onClick={() => setStep2Feedback('东风是字牌，不能凑顺子，点三万或六万试试！')}
                />
              </div>
              {step2Feedback && <div className="tutorial-tip">{step2Feedback}</div>}
            </div>
          )}

          {step === 2 && (
            <div className="tutorial-box">
              <div style={{ fontSize: 13, lineHeight: 1.5 }}>
                操作优先级：<strong>胡 ＞ 杠 ＞ 碰 ＞ 吃</strong>（只有<strong>上家</strong>打的序数牌才能吃）。
                你手里有两张「紅中」，对家刚打出一张「紅中」：
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>手牌：</span>
                  <MahjongTile tile={t('p1', 31)} size="normal" />
                  <MahjongTile tile={t('p2', 31)} size="normal" />
                  {step3Done && <MahjongTile tile={t('p3', 31)} size="normal" highlight />}
                </div>
                {!step3Done ? (
                  <button
                    type="button"
                    className="btn btn-green btn-play-ready"
                    onClick={() => setStep3Done(true)}
                  >
                    碰 红中（+2番箭刻）
                  </button>
                ) : (
                  <span className="combo-preview-pill valid">已碰出刻子：中 中 中！额外 +2 番！</span>
                )}
              </div>
              <div className="tutorial-tip">
                小技巧：杠分独立计算，<strong>暗杠</strong>每家给 2×底分，<strong>明杠/加杠</strong>每家给 1×底分。
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="tutorial-box">
              <div style={{ fontSize: 13 }}>
                当牌上方出现绿色 <strong>「听」</strong> 角标，说明打出这张后你就<strong>听牌</strong>了（只差 1 张就能胡）！
              </div>
              <div className="tutorial-tile-row">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 16, 16].map((k, i) => (
                  <MahjongTile key={i} tile={t(`l4-${i}`, k)} size="normal" />
                ))}
                {!step4Discarded && (
                  <MahjongTile
                    tile={t('l4-north', 30)}
                    size="normal"
                    tenpaiHint
                    coachRecommend
                    onClick={() => setStep4Discarded(true)}
                  />
                )}
              </div>
              {!step4Discarded ? (
                <div className="tutorial-tip">👇 点击带「荐」的 <strong>北风</strong> 打出它，进入听牌状态！</div>
              ) : !step4Won ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="combo-preview-pill valid">
                    已听牌！可听：一筒 / 四筒（清一色一条龙大牌）
                  </span>
                  <button
                    type="button"
                    className="btn btn-gold btn-play-ready"
                    onClick={() => setStep4Won(true)}
                  >
                    对家打出四筒 → 点胡！
                  </button>
                </div>
              ) : (
                <div className="tutorial-tip">
                  🎉 胡牌成功！这就是「打一张 → 听牌 → 荣和点炮」的完整实战流程。
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="tutorial-box">
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold-bright)' }}>
                常见高分番型速记（番数越高赢越多）
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="btn-chip active" style={{ minWidth: 92 }}>清一色 24番</span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {[0, 1, 2, 4, 4, 4, 6, 7, 8].map((k, i) => (
                      <MahjongTile key={i} tile={t(`f1-${i}`, k)} size="tiny" />
                    ))}
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>全是一种花色</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="btn-chip active" style={{ minWidth: 92 }}>七小对 16番</span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {[0, 0, 10, 10, 20, 20, 27, 27, 31, 31].map((k, i) => (
                      <MahjongTile key={i} tile={t(`f2-${i}`, k)} size="tiny" />
                    ))}
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>7 组对子直接胡</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="btn-chip active" style={{ minWidth: 92 }}>碰碰胡 8番</span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {[1, 1, 1, 12, 12, 12, 24, 24, 24, 32, 32].map((k, i) => (
                      <MahjongTile key={i} tile={t(`f3-${i}`, k)} size="tiny" />
                    ))}
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>全刻子/杠 + 1 对</span>
                </div>
              </div>
              <div className="tutorial-tip">
                推荐点击下方 <strong>「开启教学陪练模式」</strong> 直接开一局：牌桌上方会实时显示向听数与出牌理由，推荐打的牌会标出青色 <strong>「荐」</strong> 角标！
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            上一步
          </button>
          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
            >
              下一步
            </button>
          ) : (
            <button type="button" className="btn btn-gold btn-play-ready" onClick={onStartCoachGame}>
              开启教学陪练模式
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
