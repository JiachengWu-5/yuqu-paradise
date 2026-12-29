import { lazy, Suspense, useState } from 'react';
import {
  Archive,
  BatteryMedium,
  Check,
  Layers,
  MoonStar,
  Music2,
  RotateCcw,
  Settings2,
  Sparkles,
  Vibrate,
  Volume2,
} from 'lucide-react';
import type { AppSettings } from '../platform/types';
import { setHapticStrength, triggerHapticPattern } from '../platform/nativeBridge';
import { soundEngine } from '../platform/soundEngine';
import { GameStreak } from './GameStreak';
import './preferences.css';

const BackupPanel=lazy(()=>import('./BackupPanel'));

export interface SettingsModalProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetStats: () => void;
  onClose: () => void;
}

const modes = [
  ['standard', '流畅', '完整特效与节奏震动', Sparkles],
  ['eco', '省电', '精简动画，缩短震动', BatteryMedium],
  ['oled-eco', 'OLED 极省', '深黑背景，关闭震动', MoonStar],
] as const;
const switches = [
  ['soundEnabled', '游戏音效', Volume2],
  ['bgmEnabled', '背景音乐', Music2],
  ['hapticsEnabled', '震动反馈', Vibrate],
  ['showCardCounter', '记牌器', Layers],
] as const;

export function SettingsModal({ settings, onUpdateSettings, onResetStats, onClose }: SettingsModalProps) {
  const [confirm, setConfirm] = useState(false);
  const [backup,showBackup]=useState(false);
  if(backup)return <Suspense fallback={<div className="modal-backdrop" role="status">正在打开存档…</div>}>
    <BackupPanel back={()=>showBackup(false)}/>
  </Suspense>;
  if (confirm)
    return (
      <div className="modal-backdrop" role="dialog" aria-label="重置战绩" aria-modal>
        <div className="modal-card prefs-confirm">
          <div className="modal-header">
            <h2 className="modal-title">确定重置战绩？</h2>
          </div>
          <div className="modal-body">
            清空全部游戏的战绩、连胜和最高分，积分恢复到 5,000。观鸟相册和鸟友图鉴会保留。此操作无法撤销。
          </div>
          <div className="modal-footer">
            <button type="button" data-dismiss className="btn" onClick={() => setConfirm(false)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                onResetStats();
                onClose();
              }}
            >
              确认重置
            </button>
          </div>
        </div>
      </div>
    );
  return (
    <div className="modal-backdrop" role="dialog" aria-modal aria-label="设置">
      <div className="modal-card prefs">
        <div className="modal-header">
          <h2 className="modal-title">
            <Settings2 />
            游戏设置
          </h2>
          <GameStreak />
          <button type="button" className="btn-chip" data-dismiss onClick={onClose}>
            完成
          </button>
        </div>
        <div className="modal-body prefs-columns">
          <div className="prefs-modes">
            {modes.map(([id, title, note, Icon]) => {
              const active = settings.powerMode === id;
              return (
                <button
                  type="button"
                  key={id}
                  aria-pressed={active}
                  onClick={() => {
                    onUpdateSettings({ powerMode: id });
                    soundEngine.playSelectTick();
                    triggerHapticPattern('tap', settings.hapticsEnabled, id);
                  }}
                >
                  <Icon />
                  <span>
                    <b>{title}</b>
                    <small>{note}</small>
                  </span>
                  {active && <Check />}
                </button>
              );
            })}
          </div>
          <div className="prefs-toggles">
            {switches.map(([id, title, Icon]) => {
              const muted = id === 'hapticsEnabled' && settings.powerMode === 'oled-eco';
              return (
                <button
                  type="button"
                  key={id}
                  role="switch"
                  aria-checked={settings[id] && !muted}
                  disabled={muted}
                  onClick={() => {
                    if (id === 'hapticsEnabled')
                      triggerHapticPattern('combo', !settings[id], settings.powerMode);
                    if (id === 'soundEnabled' && !settings[id]) soundEngine.setEnabled(true);
                    if (id !== 'soundEnabled' || !settings[id]) soundEngine.playSelectTick();
                    onUpdateSettings({ [id]: !settings[id] });
                  }}
                >
                  <Icon />
                  {title}
                  <i />
                </button>
              );
            })}
            <div className="prefs-haptic" role="group" aria-label="震动强度">
              {([['soft','轻柔'],['normal','标准'],['strong','强劲']] as const).map(([value,label])=>
              <button type="button" key={value} aria-pressed={(settings.hapticStrength??'normal')===value}
                disabled={!settings.hapticsEnabled||settings.powerMode==='oled-eco'}
                onClick={()=>{
                  onUpdateSettings({hapticStrength:value});setHapticStrength(value);
                  triggerHapticPattern('cascade',true,settings.powerMode);
                }}>{label}</button>)}
            </div>
          </div>
        </div>
        <div className="modal-footer prefs-footer">
          <span>羽趣乐园 · 3.6.2</span>
          <button type="button" className="btn-chip prefs-backup" onClick={()=>showBackup(true)}>
            <Archive/> 本地存档
          </button>
          {settings.bgmEnabled && (
            <button
              type="button"
              className="btn-chip"
              style={{ color: 'var(--text)' }}
              onClick={() => soundEngine.nextTrack()}
            >
              <Music2 />
              下一首
            </button>
          )}
          <button type="button" className="btn-chip" onClick={() => setConfirm(true)}>
            <RotateCcw />
            重置战绩与积分
          </button>
        </div>
      </div>
    </div>
  );
}
