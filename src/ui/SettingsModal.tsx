import type { AppSettings, PowerMode } from '../platform/types';

export interface SettingsModalProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetStats: () => void;
  onClose: () => void;
}

const POWER_MODES: Array<{ value: PowerMode; title: string; desc: string }> = [
  { value: 'standard', title: '标准流畅', desc: '翡翠牌桌 · 短促动画 · 震动反馈' },
  { value: 'eco', title: '省电模式', desc: '精简动画与阴影 · 更快 AI 节奏' },
  { value: 'oled-eco', title: 'OLED 极省', desc: '纯黑底色 · 零动画零阴影 · 最低耗电' },
];

export function SettingsModal({
  settings,
  onUpdateSettings,
  onResetStats,
  onClose,
}: SettingsModalProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="设置">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">设置与省电选项</h2>
          <button type="button" className="btn-chip" onClick={onClose}>
            完成
          </button>
        </div>

        <div className="modal-body">
          <div>
            <strong style={{ display: 'block', marginBottom: 6, color: 'var(--gold-bright)' }}>
              功耗与显示模式
            </strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {POWER_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => onUpdateSettings({ powerMode: m.value })}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 10,
                    background:
                      settings.powerMode === m.value
                        ? 'rgba(245, 185, 66, 0.18)'
                        : 'var(--surface-soft)',
                    border:
                      settings.powerMode === m.value
                        ? '1px solid var(--gold)'
                        : '1px solid rgba(255,255,255,0.12)',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ fontWeight: 700 }}>{m.title}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {m.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="config-row">
            <span>背景音乐 BGM（低功耗硬件循环，切后台暂停）</span>
            <button
              type="button"
              className={`btn-chip ${settings.bgmEnabled ? 'active' : ''}`}
              onClick={() =>
                onUpdateSettings({ bgmEnabled: !settings.bgmEnabled })
              }
            >
              {settings.bgmEnabled ? '已开启' : '已静音'}
            </button>
          </div>

          <div className="config-row">
            <span>出牌音效 (空闲2.5s自动休眠)</span>
            <button
              type="button"
              className={`btn-chip ${settings.soundEnabled ? 'active' : ''}`}
              onClick={() =>
                onUpdateSettings({ soundEnabled: !settings.soundEnabled })
              }
            >
              {settings.soundEnabled ? '已开启' : '已静音'}
            </button>
          </div>

          <div className="config-row">
            <span>震动反馈 (仅安卓标准模式生效)</span>
            <button
              type="button"
              className={`btn-chip ${settings.hapticsEnabled ? 'active' : ''}`}
              onClick={() =>
                onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })
              }
            >
              {settings.hapticsEnabled ? '已开启' : '已关闭'}
            </button>
          </div>

          <div className="config-row">
            <span>默认显示记牌器</span>
            <button
              type="button"
              className={`btn-chip ${settings.showCardCounter ? 'active' : ''}`}
              onClick={() =>
                onUpdateSettings({ showCardCounter: !settings.showCardCounter })
              }
            >
              {settings.showCardCounter ? '显示' : '隐藏'}
            </button>
          </div>

          <div className="config-row">
            <span>战绩与积分</span>
            <button type="button" className="btn btn-danger" style={{ padding: '4px 12px', fontSize: 11 }} onClick={onResetStats}>
              重置为 5000 分
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
