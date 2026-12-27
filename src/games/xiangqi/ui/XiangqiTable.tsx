import { pieceLabel } from '../engine/board';
import { getLevelSpec, XIANGQI_LEVELS } from '../engine/ai';
import type { UseXiangqiGameReturn } from '../hooks/useXiangqiGame';
import { soundEngine } from '../../../platform/soundEngine';
import { isAnyCheatActive, type AppSettings, type PowerMode } from '../../../platform/types';
import { VfxOverlay, vfxShakeClass } from '../../../ui/VfxOverlay';
import { XiangqiBoard } from './XiangqiBoard';
import { XiangqiSettlementModal } from './XiangqiSettlementModal';

export interface XiangqiTableProps {
  game: UseXiangqiGameReturn;
  settings: AppSettings;
  balance: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}

const POWER_NEXT: Record<PowerMode, PowerMode> = {
  standard: 'eco',
  eco: 'oled-eco',
  'oled-eco': 'standard',
};
const POWER_SHORT: Record<PowerMode, string> = {
  standard: '标准',
  eco: '省电',
  'oled-eco': 'OLED',
};

export function XiangqiTable({
  game,
  settings,
  balance,
  onUpdateSettings,
  onOpenRules,
  onOpenSettings,
  onOpenTrainer,
}: XiangqiTableProps) {
  const { state } = game;
  const cheatActive = isAnyCheatActive(settings.cheats);
  const xray = settings.cheats.xrayVision;
  const recentMoves = state.history.slice(-8).reverse();
  const levelSpec = getLevelSpec(settings.xiangqiLevel);

  return (
    <div className="xq-layout safe-area">
      {/* Left Column: Black AI + 6-Level Selector + X-Ray Eval + Move Log */}
      <aside className="xq-side-col">
        <div className={`seat-badge ${state.turn === 'black' && state.phase === 'playing' ? 'active' : ''}`}>
          <div className="seat-avatar" style={{ background: '#1e293b', color: '#f8fafc', borderColor: '#64748b' }}>
            将
          </div>
          <div className="seat-meta">
            <div className="seat-name-row">
              <span>Lv.{levelSpec.level} {levelSpec.shortName}</span>
              {settings.cheats.xqFreezeAi && <span className="cheat-mini-tag">定</span>}
            </div>
            <div className="seat-sub-row">
              <span>吃子 {state.capturedByBlack.length}</span>
              {game.lastAiInfo && (
                <span style={{ color: 'var(--gold-bright)', marginLeft: 4 }}>
                  {game.lastAiInfo.fromBook ? '开局库' : `D${game.lastAiInfo.depth}`}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="xq-level-bar" role="group" aria-label="象棋AI难度等级">
          {XIANGQI_LEVELS.map((lv) => (
            <button
              key={lv.level}
              type="button"
              className={`xq-lv-btn ${settings.xiangqiLevel === lv.level ? 'active' : ''}`}
              title={`Lv.${lv.level} ${lv.name}（搜索深度 ${lv.maxDepth} 层）`}
              onClick={() => onUpdateSettings({ xiangqiLevel: lv.level })}
            >
              L{lv.level} {lv.shortName}
            </button>
          ))}
        </div>

        {state.capturedByBlack.length > 0 && (
          <div className="xq-captured-row">
            {state.capturedByBlack.map((p) => (
              <span key={p.id} className="xq-cap-chip red">
                {pieceLabel(p)}
              </span>
            ))}
          </div>
        )}

        {xray && (
          <div className="xq-xray-box">
            <span className="cheat-mini-tag">透视推演</span>
            <div style={{ fontSize: 11, color: '#e0f2fe', marginTop: 2 }}>
              局面分：<strong>{game.evalScore >= 0 ? `+${game.evalScore}` : game.evalScore}</strong>
            </div>
            {game.hintMove && (
              <div style={{ fontSize: 11, color: '#7dd3fc' }}>
                荐：{game.hintMove.notation}
              </div>
            )}
          </div>
        )}

        <div className="xq-log-box">
          <div style={{ fontSize: 10, color: 'var(--gold-bright)', fontWeight: 700, marginBottom: 3 }}>
            近期棋谱（第 {state.history.length} 步）
          </div>
          {recentMoves.length === 0 ? (
            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>红先，请执红走棋</span>
          ) : (
            recentMoves.map((h, i) => (
              <div key={i} className="xq-log-line">
                <span style={{ color: h.turn === 'red' ? '#fca5a5' : '#cbd5e1' }}>
                  {h.turn === 'red' ? '红' : '黑'}
                </span>
                <span>{h.move.notation}</span>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Center Column: Full-height Rosewood Xiangqi Board */}
      <main className={`xq-board-col ${vfxShakeClass(game.vfxEvent)}`}>
        <VfxOverlay event={game.vfxEvent} />
        {game.banner && !game.vfxEvent?.title && (
          <div key={`${game.banner}-${state.history.length}`} className="effect-banner">
            {game.banner}
          </div>
        )}
        <XiangqiBoard
          board={state.board}
          selectedPos={game.selectedPos}
          legalTargets={game.legalTargets}
          lastMove={state.lastMove}
          hintMove={game.hintMove}
          inCheckSide={state.inCheckSide}
          onClickSquare={game.clickSquare}
          disabled={state.phase !== 'playing' || state.turn !== 'red'}
        />
      </main>

      {/* Right Column: Top controls + Red Player + Action Buttons */}
      <aside className="xq-side-col">
        <div className="xq-tools-grid">
          <button type="button" className="btn-chip" onClick={game.resetToLobby}>
            ← 大厅
          </button>
          <button
            type="button"
            className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`}
            onClick={onOpenTrainer}
          >
            ⚡修改器
          </button>
          <button
            type="button"
            className={`btn-chip ${settings.bgmEnabled ? 'active' : ''}`}
            onClick={() => {
              const next = !settings.bgmEnabled;
              onUpdateSettings({ bgmEnabled: next });
              if (next) soundEngine.resumeIfNeeded();
            }}
          >
            {settings.bgmEnabled ? '🎵' : '🔇'}
          </button>
          <button
            type="button"
            className={`btn-chip ${settings.powerMode !== 'standard' ? 'active' : ''}`}
            onClick={() =>
              onUpdateSettings({ powerMode: POWER_NEXT[settings.powerMode] })
            }
          >
            🔋{POWER_SHORT[settings.powerMode]}
          </button>
          <button type="button" className="btn-chip" onClick={onOpenRules}>
            规则
          </button>
          <button type="button" className="btn-chip" onClick={onOpenSettings}>
            设置
          </button>
        </div>

        <div className={`seat-badge ${state.turn === 'red' && state.phase === 'playing' ? 'active' : ''}`}>
          <div className="seat-avatar" style={{ background: '#b91c1c', color: '#fef2f2', borderColor: '#fca5a5' }}>
            帅
          </div>
          <div className="seat-meta">
            <div className="seat-name-row">
              <span>我（红先）</span>
            </div>
            <div className="seat-sub-row">
              <strong style={{ color: 'var(--gold-bright)' }}>{balance}</strong>
              {state.cheatMultiplier > 1 && (
                <span className="mult-tag">×{state.cheatMultiplier}</span>
              )}
            </div>
          </div>
        </div>

        {state.capturedByRed.length > 0 && (
          <div className="xq-captured-row">
            {state.capturedByRed.map((p) => (
              <span key={p.id} className="xq-cap-chip black">
                {pieceLabel(p)}
              </span>
            ))}
          </div>
        )}

        <div className="xq-actions-stack">
          <div className="center-status-pill" style={{ textAlign: 'center' }}>
            {state.inCheckSide === 'red'
              ? '⚠️ 红方被将军!'
              : state.turn === 'red'
                ? '轮到你走棋'
                : game.aiThinking
                  ? `Lv.${levelSpec.level} 推演中…`
                  : '黑方思考中…'}
          </div>
          <button
            type="button"
            className="btn btn-amber"
            disabled={state.phase !== 'playing' || state.turn !== 'red'}
            onClick={game.requestHint}
          >
            提示一步
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={state.phase !== 'playing' || state.history.length === 0}
            onClick={game.undoMove}
          >
            悔棋
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={state.phase !== 'playing'}
            onClick={game.resign}
          >
            认输
          </button>
        </div>
      </aside>

      {state.phase === 'finished' && state.settlement && (
        <XiangqiSettlementModal
          settlement={state.settlement}
          balance={balance}
          onPlayAgain={game.startMatch}
          onBackToLobby={game.resetToLobby}
        />
      )}
    </div>
  );
}
