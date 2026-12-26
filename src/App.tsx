import { useCallback, useEffect, useState } from 'react';
import { getRole, type GameState } from './games/doudizhu/engine/types';
import { useDouDizhuGame } from './games/doudizhu/hooks/useDouDizhuGame';
import { DouDizhuTable } from './games/doudizhu/ui/DouDizhuTable';
import { RulesModal } from './games/doudizhu/ui/RulesModal';
import type { MahjongState } from './games/mahjong/engine/types';
import { useMahjongGame } from './games/mahjong/hooks/useMahjongGame';
import { MahjongRulesModal } from './games/mahjong/ui/MahjongRulesModal';
import { MahjongTable } from './games/mahjong/ui/MahjongTable';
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
  setPlayerBalance,
} from './platform/storage';
import type { AppSettings, CheatSettings, PlayerStats } from './platform/types';
import { LobbyScreen } from './ui/LobbyScreen';
import { SettingsModal } from './ui/SettingsModal';
import { TrainerModal } from './ui/TrainerModal';

type ActiveGame = 'lobby' | 'doudizhu' | 'mahjong';

interface SessionProps {
  settings: AppSettings;
  balance: number;
  trainerOpen: boolean;
  onCloseTrainer: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateCheats: (patch: Partial<CheatSettings>) => void;
  onSetBalance: (newBalance: number) => void;
  onExitToLobby: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}

function DouDizhuSession(
  props: SessionProps & { onMatchFinished: (state: GameState) => void },
) {
  const game = useDouDizhuGame(props.settings, props.onMatchFinished);

  useEffect(() => {
    game.startMatch();
    // Start once on mount when entering Dou Dizhu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReset = useCallback(() => {
    game.resetToLobby();
    props.onExitToLobby();
  }, [game, props]);

  return (
    <>
      <DouDizhuTable
        game={{ ...game, resetToLobby: handleReset }}
        settings={props.settings}
        balance={props.balance}
        onUpdateSettings={props.onUpdateSettings}
        onOpenRules={props.onOpenRules}
        onOpenSettings={props.onOpenSettings}
        onOpenTrainer={props.onOpenTrainer}
      />
      {props.trainerOpen && (
        <TrainerModal
          context="doudizhu"
          cheats={props.settings.cheats}
          balance={props.balance}
          onUpdateCheats={props.onUpdateCheats}
          onSetBalance={props.onSetBalance}
          onForceDdzLead={game.forcePlayerLead}
          canForceDdzLead={game.state.phase === 'playing'}
          onClose={props.onCloseTrainer}
        />
      )}
    </>
  );
}

function MahjongSession(
  props: SessionProps & { onMatchFinished: (state: MahjongState) => void },
) {
  const game = useMahjongGame(props.settings, props.onMatchFinished);

  useEffect(() => {
    game.startMatch();
    // Start once on mount when entering Mahjong
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReset = useCallback(() => {
    game.resetToLobby();
    props.onExitToLobby();
  }, [game, props]);

  return (
    <>
      <MahjongTable
        game={{ ...game, resetToLobby: handleReset }}
        settings={props.settings}
        balance={props.balance}
        onUpdateSettings={props.onUpdateSettings}
        onOpenRules={props.onOpenRules}
        onOpenSettings={props.onOpenSettings}
        onOpenTrainer={props.onOpenTrainer}
      />
      {props.trainerOpen && (
        <TrainerModal
          context="mahjong"
          cheats={props.settings.cheats}
          balance={props.balance}
          onUpdateCheats={props.onUpdateCheats}
          onSetBalance={props.onSetBalance}
          onClose={props.onCloseTrainer}
        />
      )}
    </>
  );
}

export function App() {
  const [activeGame, setActiveGame] = useState<ActiveGame>('lobby');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [rulesGame, setRulesGame] = useState<'doudizhu' | 'mahjong' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [trainerOpen, setTrainerOpen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  useEffect(() => {
    const cleanupPower = powerManager.init();
    const unsubBg = powerManager.subscribe((bg) => {
      if (bg) soundEngine.suspendNow();
      else soundEngine.onForeground();
    });
    let cleanupNative = () => {};
    void initNativeMobile().then((fn) => {
      cleanupNative = fn;
    });
    return () => {
      unsubBg();
      cleanupPower();
      cleanupNative();
    };
  }, []);

  useEffect(() => {
    powerManager.setPowerMode(settings.powerMode);
    soundEngine.setEnabled(settings.soundEnabled);
    soundEngine.setBgmEnabled(settings.bgmEnabled);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    soundEngine.setBgmTheme(
      activeGame === 'doudizhu'
        ? 'doudizhu'
        : activeGame === 'mahjong'
          ? 'mahjong'
          : null,
    );
  }, [activeGame]);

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

  const updateCheats = useCallback((patch: Partial<CheatSettings>) => {
    setSettings((prev) => ({
      ...prev,
      cheats: { ...prev.cheats, ...patch },
    }));
  }, []);

  const handleSetBalance = useCallback((newBalance: number) => {
    setStats((prev) => setPlayerBalance(prev, newBalance));
  }, []);

  const handleDdzFinished = useCallback((finishedState: GameState) => {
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

  const handleMjFinished = useCallback((finishedState: MahjongState) => {
    if (!finishedState.settlement) return;
    const playerSeat = finishedState.settlement.seats[0];
    const won = finishedState.settlement.winnerSeat === 0;
    const mult =
      (finishedState.settlement.huResult?.totalFan ?? 1) *
      finishedState.settlement.cheatMultiplier;
    setStats((prev) =>
      recordMatchStats(prev, {
        id: finishedState.matchId,
        timestamp: Date.now(),
        game: 'mahjong',
        role: 'mahjong',
        won,
        netDelta: playerSeat.netDelta,
        multiplier: mult,
        difficulty: finishedState.difficulty,
      }),
    );
  }, []);

  const handleResetStats = useCallback(() => {
    const fresh: PlayerStats = { ...DEFAULT_STATS, history: [] };
    saveStats(fresh);
    setStats(fresh);
  }, []);

  return (
    <div className="app-shell">
      {activeGame === 'lobby' && (
        <>
          <LobbyScreen
            settings={settings}
            stats={stats}
            onUpdateSettings={updateSettings}
            onStartDouDizhu={() => {
              soundEngine.resumeIfNeeded();
              setActiveGame('doudizhu');
            }}
            onStartMahjong={() => {
              soundEngine.resumeIfNeeded();
              setActiveGame('mahjong');
            }}
            onOpenRules={(g) => setRulesGame(g)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenTrainer={() => setTrainerOpen(true)}
          />
          {trainerOpen && (
            <TrainerModal
              context="lobby"
              cheats={settings.cheats}
              balance={stats.balance}
              onUpdateCheats={updateCheats}
              onSetBalance={handleSetBalance}
              onClose={() => setTrainerOpen(false)}
            />
          )}
        </>
      )}

      {activeGame === 'doudizhu' && (
        <DouDizhuSession
          settings={settings}
          balance={stats.balance}
          trainerOpen={trainerOpen}
          onCloseTrainer={() => setTrainerOpen(false)}
          onUpdateSettings={updateSettings}
          onUpdateCheats={updateCheats}
          onSetBalance={handleSetBalance}
          onExitToLobby={() => setActiveGame('lobby')}
          onOpenRules={() => setRulesGame('doudizhu')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onMatchFinished={handleDdzFinished}
        />
      )}

      {activeGame === 'mahjong' && (
        <MahjongSession
          settings={settings}
          balance={stats.balance}
          trainerOpen={trainerOpen}
          onCloseTrainer={() => setTrainerOpen(false)}
          onUpdateSettings={updateSettings}
          onUpdateCheats={updateCheats}
          onSetBalance={handleSetBalance}
          onExitToLobby={() => setActiveGame('lobby')}
          onOpenRules={() => setRulesGame('mahjong')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onMatchFinished={handleMjFinished}
        />
      )}

      {rulesGame === 'doudizhu' && <RulesModal onClose={() => setRulesGame(null)} />}
      {rulesGame === 'mahjong' && <MahjongRulesModal onClose={() => setRulesGame(null)} />}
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
            旋转手机至横屏可获得最佳大牌面与操控手感。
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
