import { lazy, useCallback, useEffect, useRef, useState } from 'react';
import { getRole, type GameState } from './games/doudizhu/engine/types';
import { useDouDizhuGame } from './games/doudizhu/hooks/useDouDizhuGame';
import { RulesModal } from './games/doudizhu/ui/RulesModal';
import { isAction } from './games/arcade/catalog';
import type { MahjongState } from './games/mahjong/engine/types';
import { useMahjongGame } from './games/mahjong/hooks/useMahjongGame';
import { MahjongRulesModal } from './games/mahjong/ui/MahjongRulesModal';
import { MahjongTutorialModal } from './games/mahjong/ui/MahjongTutorialModal';
import type { UnoState } from './games/uno/engine/types';
import { useUnoGame } from './games/uno/hooks/useUnoGame';
import { UnoRulesModal } from './games/uno/ui/UnoRulesModal';
import type { XqState } from './games/xiangqi/engine/types';
import { useXiangqiGame } from './games/xiangqi/hooks/useXiangqiGame';
import { XiangqiRulesModal } from './games/xiangqi/ui/XiangqiRulesModal';
import { clearPatternTimers, setHapticStrength, initNativeMobile, setGameOrientation } from './platform/nativeBridge';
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
import { GameStreakContext } from './ui/GameStreak';
import type { AppSettings, CheatSettings, GameId, PlayerStats } from './platform/types';
import { useGameBack } from './ui/useGameBack';
import { AppleInstallModal } from './ui/AppleInstallModal';
import { LobbyScreen, type Category } from './ui/LobbyScreen';
import { rememberStart } from './platform/recent';
import { SettingsModal } from './ui/SettingsModal';
import { TrainerModal } from './ui/TrainerModal';
import { readDemoParams, type ActiveGame } from './ui/demoParams';
import { exitCopy } from './ui/gameRegistry';
import { useCardGameSession } from './ui/CardGameSession';

const DouDizhuTable = lazy(() =>
  import('./games/doudizhu/ui/DouDizhuTable').then((m) => ({ default: m.DouDizhuTable })),
);
const RedFiveTable = lazy(() => import('./games/redfive/RedFiveTable'));
const RangerTable = lazy(() =>
  import('./games/ranger/RangerTable').then((m) => ({ default: m.RangerTable })),
);
const TrioTable = lazy(() => import('./games/trio/TrioTable').then((m) => ({ default: m.TrioTable })));
const SquadTable = lazy(() => import('./games/squad/SquadTable').then((m) => ({ default: m.SquadTable })));
const MeadowTable = lazy(() =>
  import('./games/meadow/MeadowTable').then((m) => ({ default: m.MeadowTable })),
);
const PlumpTable = lazy(() =>
  import('./games/plump/PlumpTable').then((m) => ({ default: m.PlumpTable })),
);
const Practice = lazy(() => import('./games/practice/Practice'));
const Survivor = lazy(() => import('./games/survivor/Survivor').then(m=>({default:m.Survivor})));
const RookeryTable = lazy(() => import('./games/rookery/Rookery').then(m=>({default:m.RookeryTable})));
const ChessTable = lazy(() => import('./games/chess/ChessTable').then(m=>({default:m.ChessTable})));
const ArkTable = lazy(() => import('./games/arkbirds/ArkTable').then((m) => ({ default: m.ArkTable })));
const ArcadeTable = lazy(() =>
  import('./games/arcade/ArcadeTable').then((m) => ({ default: m.ArcadeTable })),
);
const WatchTable = lazy(() => import('./games/watch/WatchTable').then((m) => ({ default: m.WatchTable })));
const LianliankanTable = lazy(() =>
  import('./games/lianliankan/ui/LianliankanTable').then((m) => ({ default: m.LianliankanTable })),
);
const LudoTable = lazy(() => import('./games/ludo/ui/LudoTable').then((m) => ({ default: m.LudoTable })));
const MahjongTable = lazy(() =>
  import('./games/mahjong/ui/MahjongTable').then((m) => ({ default: m.MahjongTable })),
);
const Match3Table = lazy(() =>
  import('./games/match3/ui/Match3Table').then((m) => ({ default: m.Match3Table })),
);
const MonopolyTable = lazy(() =>
  import('./games/monopoly/ui/MonopolyTable').then((m) => ({ default: m.MonopolyTable })),
);
const SpiderTable = lazy(() =>
  import('./games/spider/ui/SpiderTable').then((m) => ({ default: m.SpiderTable })),
);
const UnoTable = lazy(() => import('./games/uno/ui/UnoTable').then((m) => ({ default: m.UnoTable })));
const XiangqiTable = lazy(() =>
  import('./games/xiangqi/ui/XiangqiTable').then((m) => ({ default: m.XiangqiTable })),
);

function gameToBgm(g: ActiveGame): BgmTheme {
  if (g === 'blaster' || g === 'uno' || g === 'arkbirds' || g === 'rookery') return 'orbit';
  if (g === 'squad' || g==='survivor' || g === 'flap' || g === 'slice' || g === 'ludo' || g === 'meadow') return 'flight';
  if (
    g === 'redfive' ||
    g === 'ranger' ||
    g === 'xiangqi' || g==='chess' ||
    g === 'mahjong' ||
    g === 'spider' ||
    g === 'trio' ||
    g === 'plump'
  )
    return 'trail';
  return 'marsh';
}

interface SessionProps {
  paused: boolean;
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
  const game = useDouDizhuGame(props.settings, props.onMatchFinished, props.paused);
  const handleReset = useCardGameSession(game.startMatch, game.resetToLobby, props.onExitToLobby);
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
    props.paused || tutorialModalOpen,
  );
  const handleReset = useCardGameSession(game.startMatch, game.resetToLobby, props.onExitToLobby);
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
  const game = useUnoGame(props.settings, props.onMatchFinished, props.paused);
  const handleReset = useCardGameSession(game.startMatch, game.resetToLobby, props.onExitToLobby);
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
  const game = useXiangqiGame(props.settings, props.onMatchFinished, props.paused);
  const handleReset = useCardGameSession(game.startMatch, game.resetToLobby, props.onExitToLobby);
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
  const [practice,openPractice]=useState<import('./games/practice/progress').Study>();
  const [category, setCategory] = useState<Category>('all');
  const [activeGame, setActiveGame] = useState<ActiveGame>(demoInit.game);
  const [daily,setDaily]=useState<import('./platform/daily').Challenge>();
  const [focusBird, setFocusBird] = useState<number>();
  const [mjStartTutorial, setMjStartTutorial] = useState(demoInit.coach);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const loaded = loadSettings();
    if (demoInit.xray) {
      return { ...loaded, powerMode: 'standard', cheats: { ...loaded.cheats, xrayVision: true } };
    }
    if (demoInit.game !== 'lobby') {
      return { ...loaded, powerMode: 'standard' };
    }
    return loaded;
  });
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [rulesGame, setRulesGame] = useState<'doudizhu' | 'mahjong' | 'uno' | 'xiangqi' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useGameBack(activeGame, () => setLeaving(true));
  const [trainerOpen, setTrainerOpen] = useState(demoInit.trainer);
  const [appleOpen, setAppleOpen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const cheatSignalRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const cleanupPower = powerManager.init();
    const unsubBg = powerManager.subscribe((bg) => {
      if (bg) {
        clearPatternTimers();
        soundEngine.suspendNow();
      } else soundEngine.onForeground();
    });
    let disposed = false;
    let cleanupNative = () => {};
    void initNativeMobile().then((fn) => {
      if (disposed) fn();
      else cleanupNative = fn;
    });
    return () => {
      disposed = true;
      unsubBg();
      cleanupPower();
      cleanupNative();
    };
  }, []);

  useEffect(() => {
    powerManager.setPowerMode(settings.powerMode);
    setHapticStrength(settings.hapticStrength);
    soundEngine.setEnabled(settings.soundEnabled);
    soundEngine.setBgmEnabled(settings.bgmEnabled);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!settings.hapticsEnabled || settings.powerMode !== 'standard') clearPatternTimers();
  }, [settings.hapticsEnabled, settings.powerMode]);

  useEffect(() => {
    void setGameOrientation(activeGame === 'squad' || activeGame === 'survivor');
    soundEngine.stopCall();
    soundEngine.setBgmTheme(gameToBgm(activeGame));
    return clearPatternTimers;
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
    (game: GameId, won: boolean, score: number, deltaCoins: number, awayPoints?: number, draw?:boolean) => {
      setStats((prev) =>
        recordMatchStats(prev, {
          id: Date.now(),
          timestamp: Date.now(),
          game,
          role: game,
          won,
          netDelta: deltaCoins,
          score,
          awayPoints, draw,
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
        draw: s.winnerSeat === null,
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
        draw: s.winner === 'draw',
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
    meadow: '☀️ +500露珠＋全卡冷却归零',
    plump: '✨ 满羽能＋放飞3只小鸟',
    arkbirds: '⚡ +50费用＋全员满技力',
  };

  const exitLobby = () => {
    setLeaving(false);
    setActiveGame('lobby');
  };
  const paused =
    leaving ||
    settingsOpen ||
    trainerOpen ||
    !!rulesGame ||
    (activeGame !== 'squad' && activeGame !== 'survivor' && isPortrait && !portraitDismissed);

  return (
    <GameStreakContext.Provider value={activeGame === 'lobby' ? null : stats.arcadeStats?.[activeGame]}>
      <div className="app-shell" data-game={activeGame}>
        {activeGame === 'lobby' && practice && <Practice game={practice} close={()=>openPractice(undefined)}/>}
        {activeGame === 'lobby' && !practice && (
          <LobbyScreen
            onPractice={openPractice}
            category={category}
            setCategory={setCategory}
            settings={settings}
            stats={stats}
            onUpdateSettings={updateSettings}
            onStartGame={(g, opts) => {
              soundEngine.resumeIfNeeded();
              if (g === 'mahjong') setMjStartTutorial(Boolean(opts?.mjTutorial));
              setDaily(opts?.daily);setFocusBird(opts?.focusBird);
              rememberStart(g);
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
            paused={paused}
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
            paused={paused}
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
            paused={paused}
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
            paused={paused}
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
            daily={daily}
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
            paused={paused}
            daily={daily}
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
            paused={paused}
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
            paused={paused}
            settings={settings}
            balance={stats.balance}
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenTrainer={() => setTrainerOpen(true)}
            onGameReward={(w, s, d) => handleArcadeReward('monopoly', w, s, d)}
            cheatSignalRef={cheatSignalRef}
          />
        )}

        {activeGame === 'watch' && (
          <WatchTable
            focusBird={focusBird}
            settings={settings}
            paused={paused}
            best={stats.arcadeStats?.watch?.bestScore ?? 0}
            onGameReward={(won, score, coins) => handleArcadeReward('watch', won, score, coins)}
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeGame === 'redfive' && (
          <RedFiveTable
            settings={settings}
            paused={paused}
            onGameReward={(won, progress, coins, awayPoints) =>
              handleArcadeReward('redfive', won, progress, coins, awayPoints)
            }
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
        {activeGame === 'ranger' && (
          <RangerTable
            settings={settings}
            balance={stats.balance}
            best={stats.arcadeStats?.ranger?.bestScore ?? 0}
            onGameReward={(won, score, coins) => handleArcadeReward('ranger', won, score, coins)}
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenTrainer={() => setTrainerOpen(true)}
          />
        )}
        {activeGame === 'trio' && (
          <TrioTable
            daily={daily}
            settings={settings}
            balance={stats.balance}
            best={stats.arcadeStats?.trio?.bestScore ?? 0}
            onGameReward={(won, score, coins) => handleArcadeReward('trio', won, score, coins)}
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenTrainer={() => setTrainerOpen(true)}
          />
        )}
        {activeGame === 'squad' && (
          <SquadTable
            settings={settings}
            paused={paused}
            best={stats.arcadeStats?.squad?.bestScore ?? 0}
            onGameReward={(won, score, coins) => handleArcadeReward('squad', won, score, coins)}
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
        {activeGame === 'meadow' && (
          <MeadowTable
            settings={settings}
            balance={stats.balance}
            paused={paused}
            best={stats.arcadeStats?.meadow?.bestScore ?? 0}
            onGameReward={(won, score, coins) => handleArcadeReward('meadow', won, score, coins)}
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenTrainer={() => setTrainerOpen(true)}
            cheatSignalRef={cheatSignalRef}
          />
        )}
        {activeGame === 'plump' && (
          <PlumpTable
            daily={daily}
            settings={settings}
            balance={stats.balance}
            paused={paused}
            best={stats.arcadeStats?.plump?.bestScore ?? 0}
            onGameReward={(won, score, coins) => handleArcadeReward('plump', won, score, coins)}
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenTrainer={() => setTrainerOpen(true)}
            cheatSignalRef={cheatSignalRef}
          />
        )}
        {activeGame === 'survivor' && (
          <Survivor settings={settings} paused={paused} balance={stats.balance} onExitToLobby={exitLobby}
            best={stats.arcadeStats?.survivor?.bestScore??0} onOpenSettings={()=>setSettingsOpen(true)} onOpenTrainer={()=>setTrainerOpen(true)}
            onGameReward={(won,score,coins)=>handleArcadeReward('survivor',won,score,coins)}/>
        )}
        {activeGame === 'rookery' && (
          <RookeryTable settings={settings} paused={paused} balance={stats.balance} onExitToLobby={exitLobby}
            best={stats.arcadeStats?.rookery?.bestScore??0} onOpenSettings={()=>setSettingsOpen(true)} onOpenTrainer={()=>setTrainerOpen(true)}
            onGameReward={(won,score,coins)=>handleArcadeReward('rookery',won,score,coins)}/>
        )}
        {activeGame === 'chess' && (
          <ChessTable settings={settings} paused={paused} onExitToLobby={exitLobby}
            onOpenSettings={()=>setSettingsOpen(true)} onOpenTrainer={()=>setTrainerOpen(true)}
            reward={(won,draw,coins)=>handleArcadeReward('chess',won,coins,coins,undefined,draw)}/>
        )}
        {activeGame === 'arkbirds' && (
          <ArkTable
            settings={settings}
            balance={stats.balance}
            paused={paused}
            best={stats.arcadeStats?.arkbirds?.bestScore ?? 0}
            onGameReward={(won, score, coins) => handleArcadeReward('arkbirds', won, score, coins)}
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenTrainer={() => setTrainerOpen(true)}
            cheatSignalRef={cheatSignalRef}
          />
        )}
        {isAction(activeGame) && activeGame !== 'squad' && (
          <ArcadeTable
            game={activeGame}
            best={stats.arcadeStats?.[activeGame]?.bestScore ?? 0}
            paused={paused}
            settings={settings}
            balance={stats.balance}
            onExitToLobby={exitLobby}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenTrainer={() => setTrainerOpen(true)}
            onGameReward={(won, score, coins) => handleArcadeReward(activeGame, won, score, coins)}
          />
        )}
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

        {leaving && activeGame !== 'lobby' && (
          <div className="modal-backdrop" role="dialog" aria-label="返回大厅" aria-modal>
            <div className="modal-card prefs-confirm">
              <div className="modal-header">
                <h2 className="modal-title">返回大厅？</h2>
              </div>
              <div className="modal-body">
                {exitCopy(activeGame)}
              </div>
              <div className="modal-footer">
                <button className="btn" data-dismiss onClick={() => setLeaving(false)}>
                  留下
                </button>
                <button className="btn btn-gold" onClick={exitLobby}>
                  返回大厅
                </button>
              </div>
            </div>
          </div>
        )}
        {isPortrait && activeGame !== 'squad' && activeGame !== 'survivor' && activeGame !== 'lobby' && !portraitDismissed && (
          <div className="portrait-overlay">
            <div style={{ fontSize: 40 }} aria-hidden="true">
              📱↻
            </div>
            <h2 style={{ margin: 0, color: 'var(--gold-bright)' }}>建议横屏游玩</h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
              横握手机，能看到完整棋盘和更宽的游戏区域。
            </p>
            <button type="button" className="btn btn-gold" onClick={() => setPortraitDismissed(true)}>
              继续游玩
            </button>
          </div>
        )}
      </div>
    </GameStreakContext.Provider>
  );
}
export default App;
