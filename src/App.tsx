import { useCallback, useEffect, useState } from 'react';
import { getRole, type GameState } from './games/doudizhu/engine/types';
import { useDouDizhuGame } from './games/doudizhu/hooks/useDouDizhuGame';
import { DouDizhuTable } from './games/doudizhu/ui/DouDizhuTable';
import { RulesModal } from './games/doudizhu/ui/RulesModal';
import type { MahjongState } from './games/mahjong/engine/types';
import { useMahjongGame } from './games/mahjong/hooks/useMahjongGame';
import { MahjongRulesModal } from './games/mahjong/ui/MahjongRulesModal';
import { MahjongTable } from './games/mahjong/ui/MahjongTable';
import { MahjongTutorialModal } from './games/mahjong/ui/MahjongTutorialModal';
import type { UnoState } from './games/uno/engine/types';
import { useUnoGame } from './games/uno/hooks/useUnoGame';
import { UnoRulesModal } from './games/uno/ui/UnoRulesModal';
import { UnoTable } from './games/uno/ui/UnoTable';
import type { XqState } from './games/xiangqi/engine/types';
import { useXiangqiGame } from './games/xiangqi/hooks/useXiangqiGame';
import { XiangqiRulesModal } from './games/xiangqi/ui/XiangqiRulesModal';
import { XiangqiTable } from './games/xiangqi/ui/XiangqiTable';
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

type ActiveGame = 'lobby' | 'doudizhu' | 'mahjong' | 'uno' | 'xiangqi';

function readDemoParams(): {
  game: ActiveGame;
  coach: boolean;
  xray: boolean;
  trainer: boolean;
} {
  if (typeof window === 'undefined') {
    return { game: 'lobby', coach: false, xray: false, trainer: false };
  }
  const sp = new URLSearchParams(window.location.search);
  const d = sp.get('demo');
  const game: ActiveGame =
    d === 'doudizhu' || d === 'mahjong' || d === 'uno' || d === 'xiangqi' || d === 'lobby'
      ? d
      : 'lobby';
  return {
    game,
    coach: sp.get('coach') === '1',
    xray: sp.get('xray') === '1',
    trainer: sp.get('trainer') === '1',
  };
}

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
  props: SessionProps & {
    initialTutorial: boolean;
    initialCoachOnly?: boolean;
    onMatchFinished: (state: MahjongState) => void;
  },
) {
  const [tutorialModalOpen, setTutorialModalOpen] = useState(
    props.initialTutorial && !props.initialCoachOnly,
  );
  const game = useMahjongGame(
    props.settings,
    props.onMatchFinished,
    props.initialTutorial || Boolean(props.initialCoachOnly),
  );
  useEffect(() => {
    game.startMatch();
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
        onOpenTutorial={() => setTutorialModalOpen(true)}
        onOpenSettings={props.onOpenSettings}
        onOpenTrainer={props.onOpenTrainer}
      />
      {tutorialModalOpen && (
        <MahjongTutorialModal
          onStartCoachGame={() => {
            game.setTutorialMode(true);
            setTutorialModalOpen(false);
          }}
          onClose={() => setTutorialModalOpen(false)}
        />
      )}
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

function UnoSession(
  props: SessionProps & { onMatchFinished: (state: UnoState) => void },
) {
  const game = useUnoGame(props.settings, props.onMatchFinished);
  useEffect(() => {
    game.startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const handleReset = useCallback(() => {
    game.resetToLobby();
    props.onExitToLobby();
  }, [game, props]);
  return (
    <>
      <UnoTable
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
          context="uno"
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

function XiangqiSession(
  props: SessionProps & { onMatchFinished: (state: XqState) => void },
) {
  const game = useXiangqiGame(props.settings, props.onMatchFinished);
  useEffect(() => {
    game.startMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const handleReset = useCallback(() => {
    game.resetToLobby();
    props.onExitToLobby();
  }, [game, props]);
  return (
    <>
      <XiangqiTable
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
          context="xiangqi"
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
  const [demoInit] = useState(() => readDemoParams());
  const [activeGame, setActiveGame] = useState<ActiveGame>(demoInit.game);
  const [mjStartTutorial, setMjStartTutorial] = useState(demoInit.coach);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const loaded = loadSettings();
    if (demoInit.xray) {
      return {
        ...loaded,
        powerMode: 'standard',
        cheats: { ...loaded.cheats, xrayVision: true },
      };
    }
    if (demoInit.game !== 'lobby' && new URLSearchParams(window.location.search).has('demo')) {
      return { ...loaded, powerMode: 'standard' };
    }
    return loaded;
  });
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [rulesGame, setRulesGame] = useState<'doudizhu' | 'mahjong' | 'uno' | 'xiangqi' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [trainerOpen, setTrainerOpen] = useState(demoInit.trainer);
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
    soundEngine.setBgmTheme(activeGame === 'lobby' ? null : activeGame);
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
    const settlement = finishedState.settlement;
    if (!settlement) return;
    const playerSeat = settlement.seats[0];
    const won = settlement.winnerSeat === 0;
    const mult = (settlement.huResult?.totalFan ?? 1) * settlement.cheatMultiplier;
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

  const handleUnoFinished = useCallback((finishedState: UnoState) => {
    const settlement = finishedState.settlement;
    if (!settlement) return;
    const playerSeat = settlement.seats[0];
    const won = settlement.winnerSeat === 0;
    setStats((prev) =>
      recordMatchStats(prev, {
        id: finishedState.matchId,
        timestamp: Date.now(),
        game: 'uno',
        role: 'uno',
        won,
        netDelta: playerSeat.netDelta,
        multiplier: settlement.scale * settlement.cheatMultiplier,
        difficulty: finishedState.difficulty,
      }),
    );
  }, []);

  const handleXqFinished = useCallback((finishedState: XqState) => {
    const settlement = finishedState.settlement;
    if (!settlement) return;
    setStats((prev) =>
      recordMatchStats(prev, {
        id: finishedState.matchId,
        timestamp: Date.now(),
        game: 'xiangqi',
        role: 'xiangqi',
        won: settlement.winner === 'red',
        netDelta: settlement.netDelta,
        multiplier: settlement.fastFactor * settlement.cheatMultiplier,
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
            onStartMahjong={(withTutorial) => {
              soundEngine.resumeIfNeeded();
              setMjStartTutorial(withTutorial);
              setActiveGame('mahjong');
            }}
            onStartUno={() => {
              soundEngine.resumeIfNeeded();
              setActiveGame('uno');
            }}
            onStartXiangqi={() => {
              soundEngine.resumeIfNeeded();
              setActiveGame('xiangqi');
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
          initialTutorial={mjStartTutorial}
          initialCoachOnly={demoInit.coach}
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

      {activeGame === 'uno' && (
        <UnoSession
          settings={settings}
          balance={stats.balance}
          trainerOpen={trainerOpen}
          onCloseTrainer={() => setTrainerOpen(false)}
          onUpdateSettings={updateSettings}
          onUpdateCheats={updateCheats}
          onSetBalance={handleSetBalance}
          onExitToLobby={() => setActiveGame('lobby')}
          onOpenRules={() => setRulesGame('uno')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onMatchFinished={handleUnoFinished}
        />
      )}

      {activeGame === 'xiangqi' && (
        <XiangqiSession
          settings={settings}
          balance={stats.balance}
          trainerOpen={trainerOpen}
          onCloseTrainer={() => setTrainerOpen(false)}
          onUpdateSettings={updateSettings}
          onUpdateCheats={updateCheats}
          onSetBalance={handleSetBalance}
          onExitToLobby={() => setActiveGame('lobby')}
          onOpenRules={() => setRulesGame('xiangqi')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onMatchFinished={handleXqFinished}
        />
      )}

      {rulesGame === 'doudizhu' && <RulesModal onClose={() => setRulesGame(null)} />}
      {rulesGame === 'mahjong' && <MahjongRulesModal onClose={() => setRulesGame(null)} />}
      {rulesGame === 'uno' && <UnoRulesModal onClose={() => setRulesGame(null)} />}
      {rulesGame === 'xiangqi' && <XiangqiRulesModal onClose={() => setRulesGame(null)} />}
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
