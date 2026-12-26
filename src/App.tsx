import { useCallback, useEffect, useState } from 'react';
import { getRole, type GameState } from './games/doudizhu/engine/types';
import { useDouDizhuGame } from './games/doudizhu/hooks/useDouDizhuGame';
import { DouDizhuTable } from './games/doudizhu/ui/DouDizhuTable';
import { RulesModal } from './games/doudizhu/ui/RulesModal';
import { initNativeMobile } from './platform/nativeBridge';
import { powerManager } from './platform/powerManager';
import { soundEngine } from './platform/soundEngine';
import {
  DEFAULT_STATS,
  loadSettings,
  loadStats,
  recordMatchStats,
  saveSettings,
  saveStats,
} from './platform/storage';
import type { AppSettings, PlayerStats } from './platform/types';
import { LobbyScreen } from './ui/LobbyScreen';
import { SettingsModal } from './ui/SettingsModal';

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  // Initialize native bridge + power lifecycle manager once
  useEffect(() => {
    const cleanupPower = powerManager.init();
    let cleanupNative = () => {};
    void initNativeMobile().then((fn) => {
      cleanupNative = fn;
    });
    return () => {
      cleanupPower();
      cleanupNative();
    };
  }, []);

  // Sync power mode & audio setting
  useEffect(() => {
    powerManager.setPowerMode(settings.powerMode);
    soundEngine.setEnabled(settings.soundEnabled);
    saveSettings(settings);
  }, [settings]);

  // Orientation detection (shows gentle rotate hint on narrow portrait phones)
  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 680;
      setIsPortrait(portrait);
      if (!portrait) setPortraitDismissed(false);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleMatchFinished = useCallback((finishedState: GameState) => {
    if (!finishedState.settlement) return;
    const playerRole = getRole(0, finishedState.landlordSeat);
    const playerSeat = finishedState.settlement.seats[0];
    const won = playerRole === finishedState.settlement.winnerRole;
    setStats((prev) =>
      recordMatchStats(prev, {
        id: finishedState.matchId,
        timestamp: Date.now(),
        game: 'doudizhu',
        role: playerRole,
        won,
        netDelta: playerSeat.netDelta,
        multiplier: finishedState.settlement!.breakdown.tableMultiplier,
        difficulty: finishedState.difficulty,
      }),
    );
  }, []);

  const handleResetStats = useCallback(() => {
    const fresh: PlayerStats = { ...DEFAULT_STATS, history: [] };
    saveStats(fresh);
    setStats(fresh);
  }, []);

  const game = useDouDizhuGame(settings, handleMatchFinished);

  return (
    <div className="app-shell">
      {game.state.phase === 'idle' ? (
        <LobbyScreen
          settings={settings}
          stats={stats}
          onUpdateSettings={updateSettings}
          onStartDouDizhu={game.startMatch}
          onOpenRules={() => setRulesOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : (
        <DouDizhuTable
          game={game}
          settings={settings}
          balance={stats.balance}
          onUpdateSettings={updateSettings}
          onOpenRules={() => setRulesOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={updateSettings}
          onResetStats={handleResetStats}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {isPortrait && !portraitDismissed && (
        <div className="portrait-overlay">
          <div style={{ fontSize: 40 }} aria-hidden="true">📱↻</div>
          <h2 style={{ margin: 0, color: 'var(--gold-bright)' }}>
            建议横屏游玩
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
            旋转手机至横屏可获得最佳大牌面与滑动连选手感。
          </p>
          <button
            type="button"
            className="btn btn-gold"
            onClick={() => setPortraitDismissed(true)}
          >
            继续游玩
          </button>
        </div>
      )}
    </div>
  );
}
export default App;
