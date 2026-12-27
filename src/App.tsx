import { useCallback, useEffect, useRef, useState } from 'react';
import { getRole, type GameState } from './games/doudizhu/engine/types';
import { useDouDizhuGame } from './games/doudizhu/hooks/useDouDizhuGame';
import { DouDizhuTable } from './games/doudizhu/ui/DouDizhuTable';
import { RulesModal } from './games/doudizhu/ui/RulesModal';
import { DressUpStudio } from './games/dressup/DressUpStudio';
import { LianliankanTable } from './games/lianliankan/ui/LianliankanTable';
import { LudoTable } from './games/ludo/ui/LudoTable';
import type { MahjongState } from './games/mahjong/engine/types';
import { useMahjongGame } from './games/mahjong/hooks/useMahjongGame';
import { MahjongRulesModal } from './games/mahjong/ui/MahjongRulesModal';
import { MahjongTable } from './games/mahjong/ui/MahjongTable';
import { MahjongTutorialModal } from './games/mahjong/ui/MahjongTutorialModal';
import { Match3Table } from './games/match3/ui/Match3Table';
import { MonopolyTable } from './games/monopoly/ui/MonopolyTable';
import { SpiderTable } from './games/spider/ui/SpiderTable';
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
import { soundEngine, type BgmTheme } from './platform/soundEngine';
import {
  DEFAULT_STATS,
  loadSettings,
  loadStats,
  recordMatchStats,
  saveSettings,
  saveStats,
  setPlayerBalance,
} from './platform/storage';
import type { AppSettings, CheatSettings, GameId, PlayerStats } from './platform/types';
import { AppleInstallModal } from './ui/AppleInstallModal';
import { LobbyScreen } from './ui/LobbyScreen';
import { SettingsModal } from './ui/SettingsModal';
import { TrainerModal } from './ui/TrainerModal';

type ActiveGame = 'lobby' | GameId;

const VALID_GAMES: ActiveGame[] = [
  'lobby',
  'doudizhu',
  'mahjong',
  'uno',
  'xiangqi',
  'spider',
  'match3',
  'lianliankan',
  'ludo',
  'monopoly',
  'dressup',
];

function gameToBgm(g: ActiveGame): BgmTheme {
  if (g === 'lobby') return null;
  if (g === 'doudizhu' || g === 'mahjong' || g === 'uno' || g === 'xiangqi') return g;
  if (g === 'spider' || g === 'match3' || g === 'lianliankan') return 'casual';
  if (g === 'ludo' || g === 'monopoly') return 'party';
  return 'fashion';
}

function readDemoParams() {
  if (typeof window === 'undefined') {
    return { game: 'lobby' as ActiveGame, coach: false, xray: false, trainer: false };
  }
  const sp = new URLSearchParams(window.location.search);
  const d = sp.get('demo') as ActiveGame | null;
  return {
    game: d && VALID_GAMES.includes(d) ? d : ('lobby' as ActiveGame),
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

function DouDizhuSession(props: SessionProps & { onMatchFinished: (s: GameState) => void }) {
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
    onMatchFinished: (s: MahjongState) => void;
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

function UnoSession(props: SessionProps & { onMatchFinished: (s: UnoState) => void }) {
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

function XiangqiSession(props: SessionProps & { onMatchFinished: (s: XqState) => void }) {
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
      return { ...loaded, powerMode: 'standard', cheats: { ...loaded.cheats, xrayVision: true } };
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
  const [appleOpen, setAppleOpen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const cheatSignalRef = useRef<(() => void) | null>(null);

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
    soundEngine.setBgmTheme(gameToBgm(activeGame));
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
    setSettings((prev) => ({ ...prev, cheats: { ...prev.cheats, ...patch } }));
  }, []);

  const handleSetBalance = useCallback((newBalance: number) => {
    setStats((prev) => setPlayerBalance(prev, newBalance));
  }, []);

  const handleArcadeReward = useCallback(
    (game: GameId, won: boolean, _score: number, deltaCoins: number) => {
      setStats((prev) =>
        recordMatchStats(prev, {
          id: Date.now(),
          timestamp: Date.now(),
          game,
          role: game,
          won,
          netDelta: deltaCoins,
          multiplier: settings.cheats.multiplierBoost,
          difficulty: settings.difficulty,
        }),
      );
    },
    [settings.cheats.multiplierBoost, settings.difficulty],
  );

  const handleDdzFinished = useCallback((finishedState: GameState) => {
    if (!finishedState.settlement) return;
    const playerRole = getRole(0, finishedState.landlordSeat);
    const playerSeat = finishedState.settlement.seats[0];
    setStats((prev) =>
      recordMatchStats(prev, {
        id: finishedState.matchId,
        timestamp: Date.now(),
        game: 'doudizhu',
        role: playerRole,
        won: playerRole === finishedState.settlement!.winnerRole,
        netDelta: playerSeat.netDelta,
        multiplier: finishedState.settlement!.breakdown.tableMultiplier,
        difficulty: finishedState.difficulty,
      }),
    );
  }, []);

  const handleMjFinished = useCallback((finishedState: MahjongState) => {
    const s = finishedState.settlement;
    if (!s) return;
    setStats((prev) =>
      recordMatchStats(prev, {
        id: finishedState.matchId,
        timestamp: Date.now(),
        game: 'mahjong',
        role: 'mahjong',
        won: s.winnerSeat === 0,
        netDelta: s.seats[0].netDelta,
        multiplier: (s.huResult?.totalFan ?? 1) * s.cheatMultiplier,
        difficulty: finishedState.difficulty,
      }),
    );
  }, []);

  const handleUnoFinished = useCallback((finishedState: UnoState) => {
    const s = finishedState.settlement;
    if (!s) return;
    setStats((prev) =>
      recordMatchStats(prev, {
        id: finishedState.matchId,
        timestamp: Date.now(),
        game: 'uno',
        role: 'uno',
        won: s.winnerSeat === 0,
        netDelta: s.seats[0].netDelta,
        multiplier: s.scale * s.cheatMultiplier,
        difficulty: finishedState.difficulty,
      }),
    );
  }, []);

  const handleXqFinished = useCallback((finishedState: XqState) => {
    const s = finishedState.settlement;
    if (!s) return;
    setStats((prev) =>
      recordMatchStats(prev, {
        id: finishedState.matchId,
        timestamp: Date.now(),
        game: 'xiangqi',
        role: 'xiangqi',
        won: s.winner === 'red',
        netDelta: s.netDelta,
        multiplier: s.fastFactor * s.cheatMultiplier,
        difficulty: finishedState.difficulty,
      }),
    );
  }, []);

  const handleResetStats = useCallback(() => {
    const fresh: PlayerStats = { ...DEFAULT_STATS, history: [], arcadeStats: {} };
    saveStats(fresh);
    setStats(fresh);
  }, []);

  const specialLabels: Partial<Record<GameId, string>> = {
    spider: '✨ 自动收齐一组 K→A',
    match3: '🌈 投放双彩清屏球',
    lianliankan: '⚡ 瞬间消除 3 对',
    monopoly: '🎁 领取全套道具卡+¥1万',
  };

  const exitLobby = () => setActiveGame('lobby');

  return (
    <div className="app-shell">
      {activeGame === 'lobby' && (
        <LobbyScreen
          settings={settings}
          stats={stats}
          onUpdateSettings={updateSettings}
          onStartGame={(g, opts) => {
            soundEngine.resumeIfNeeded();
            if (g === 'mahjong') setMjStartTutorial(Boolean(opts?.mjTutorial));
            setActiveGame(g);
          }}
          onOpenRules={(g) => setRulesGame(g)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onOpenAppleInstall={() => setAppleOpen(true)}
        />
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
          onExitToLobby={exitLobby}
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
          onExitToLobby={exitLobby}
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
          onExitToLobby={exitLobby}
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
          onExitToLobby={exitLobby}
          onOpenRules={() => setRulesGame('xiangqi')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onMatchFinished={handleXqFinished}
        />
      )}

      {activeGame === 'spider' && (
        <SpiderTable
          settings={settings}
          balance={stats.balance}
          onExitToLobby={exitLobby}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onGameReward={(w, s, d) => handleArcadeReward('spider', w, s, d)}
          cheatSignalRef={cheatSignalRef}
        />
      )}

      {activeGame === 'match3' && (
        <Match3Table
          settings={settings}
          balance={stats.balance}
          onExitToLobby={exitLobby}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onGameReward={(w, s, d) => handleArcadeReward('match3', w, s, d)}
          cheatSignalRef={cheatSignalRef}
        />
      )}

      {activeGame === 'lianliankan' && (
        <LianliankanTable
          settings={settings}
          balance={stats.balance}
          onExitToLobby={exitLobby}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onGameReward={(w, s, d) => handleArcadeReward('lianliankan', w, s, d)}
          cheatSignalRef={cheatSignalRef}
        />
      )}

      {activeGame === 'ludo' && (
        <LudoTable
          settings={settings}
          balance={stats.balance}
          onExitToLobby={exitLobby}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onGameReward={(w, s, d) => handleArcadeReward('ludo', w, s, d)}
        />
      )}

      {activeGame === 'monopoly' && (
        <MonopolyTable
          settings={settings}
          balance={stats.balance}
          onExitToLobby={exitLobby}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onGameReward={(w, s, d) => handleArcadeReward('monopoly', w, s, d)}
          cheatSignalRef={cheatSignalRef}
        />
      )}

      {activeGame === 'dressup' && (
        <DressUpStudio
          settings={settings}
          balance={stats.balance}
          onExitToLobby={exitLobby}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTrainer={() => setTrainerOpen(true)}
          onGameReward={(w, s, d) => handleArcadeReward('dressup', w, s, d)}
        />
      )}

      {/* Shared Trainer Modal for Lobby + 6 new arcade games */}
      {trainerOpen &&
        activeGame !== 'doudizhu' &&
        activeGame !== 'mahjong' &&
        activeGame !== 'uno' &&
        activeGame !== 'xiangqi' && (
          <TrainerModal
            context={activeGame}
            cheats={settings.cheats}
            balance={stats.balance}
            onUpdateCheats={updateCheats}
            onSetBalance={handleSetBalance}
            onSpecialAction={
              activeGame !== 'lobby' && specialLabels[activeGame]
                ? () => cheatSignalRef.current?.()
                : undefined
            }
            specialActionLabel={activeGame !== 'lobby' ? specialLabels[activeGame] : undefined}
            onClose={() => setTrainerOpen(false)}
          />
        )}

      {rulesGame === 'doudizhu' && <RulesModal onClose={() => setRulesGame(null)} />}
      {rulesGame === 'mahjong' && <MahjongRulesModal onClose={() => setRulesGame(null)} />}
      {rulesGame === 'uno' && <UnoRulesModal onClose={() => setRulesGame(null)} />}
      {rulesGame === 'xiangqi' && <XiangqiRulesModal onClose={() => setRulesGame(null)} />}
      {appleOpen && <AppleInstallModal onClose={() => setAppleOpen(false)} />}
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
          <h2 style={{ margin: 0, color: 'var(--gold-bright)' }}>建议横屏游玩</h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
            旋转手机至横屏可获得最佳十合一游乐厅视野与操控手感。
          </p>
          <button type="button" className="btn btn-gold" onClick={() => setPortraitDismissed(true)}>
            继续游玩
          </button>
        </div>
      )}
    </div>
  );
}
export default App;
