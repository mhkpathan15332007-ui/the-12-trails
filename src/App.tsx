import { useEffect, useState, useCallback } from 'react';
import {
  BASE_LIVES,
  calculateMissionStars,
  createInitialSaveState,
  DAILY_REWARD_MS,
  DEFAULT_SETTINGS,
  evaluateAchievements,
  generatePlayerId,
  getStartingLives,
  loadSaveState,
  MAX_LIFE_LIMIT,
  persistSaveState,
  SKINS,
} from './services/storage';
import {
  GameSettings,
  MissionCheckpointSave,
  MissionDef,
  MissionRunResult,
  SaveState,
  ScreenId,
  SkinId,
} from './types/game';
import { MISSIONS } from './game/levels';
import { soundEngine } from './services/audio';
import { t } from './i18n/translations';
import { MainMenu } from './components/MainMenu';
import { MissionSelect } from './components/MissionSelect';
import { ShopView } from './components/ShopView';
import { SettingsView } from './components/SettingsView';
import { HowToPlayView, ProfileView } from './components/ProfileAndHowToPlay';
import { ThreeWorldCanvas } from './game3d/ThreeWorldCanvas';
import { MissionOutcomeModal } from './components/MissionOutcomeModal';
import { initNativeAndroidShell } from './services/nativeApp';

export default function App() {
  const [save, setSave] = useState<SaveState>(() => loadSaveState());
  const [screen, setScreen] = useState<ScreenId>('home');
  const [activeMission, setActiveMission] = useState<MissionDef | null>(null);
  const [runNonce, setRunNonce] = useState(0);
  const [runResult, setRunResult] = useState<MissionRunResult | null>(null);
  const [showPauseSettings, setShowPauseSettings] = useState(false);

  // Active mission power-up snapshot & checkpoint consumed at mission start
  const [runSwiftActive, setRunSwiftActive] = useState(false);
  const [runMagnetActive, setRunMagnetActive] = useState(false);
  const [runStartingLives, setRunStartingLives] = useState(BASE_LIVES);
  const [runInitialShields, setRunInitialShields] = useState(0);
  const [runResumeCheckpoint, setRunResumeCheckpoint] =
    useState<MissionCheckpointSave | null>(null);

  // Daily 24h countdown
  const [dailyRemainingMs, setDailyRemainingMs] = useState(() =>
    Math.max(0, save.nextDailyRewardAt - Date.now())
  );
  const [dailyRewardBanner, setDailyRewardBanner] = useState<string | null>(null);

  // Persist save changes automatically
  useEffect(() => {
    persistSaveState(save);
  }, [save]);

  // Sync theme, RTL language, and sound settings to DOM & audio engine
  useEffect(() => {
    const root = document.documentElement;
    if (save.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dir = save.settings.language === 'ur' ? 'rtl' : 'ltr';
    root.lang = save.settings.language;

    soundEngine.updateSettings(save.settings);
  }, [save.settings]);

  // Native Android Fullscreen, Splash & Back Button integration
  useEffect(() => {
    return initNativeAndroidShell(() => {
      if (showPauseSettings) {
        setShowPauseSettings(false);
        return true;
      }
      if (runResult) {
        setRunResult(null);
        setActiveMission(null);
        setScreen('missions');
        return true;
      }
      if (screen === 'play') {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
        return true;
      }
      if (screen !== 'home') {
        setScreen('home');
        return true;
      }
      return false;
    });
  }, [screen, showPauseSettings, runResult]);

  // 24-hour daily reward ticker (checks immediately & every 1s)
  useEffect(() => {
    const checkDailyReward = () => {
      if (!save.profile) {
        setDailyRemainingMs(DAILY_REWARD_MS);
        return;
      }
      const now = Date.now();
      const diff = save.nextDailyRewardAt - now;
      if (diff <= 0) {
        setSave((prev) => ({
          ...prev,
          entryCoins: prev.entryCoins + 1,
          nextDailyRewardAt: now + DAILY_REWARD_MS,
        }));
        setDailyRewardBanner(t(save.settings.language, 'dailyRewardClaimedMsg'));
        soundEngine.playPurchase();
        setDailyRemainingMs(DAILY_REWARD_MS);
      } else {
        setDailyRemainingMs(diff);
      }
    };

    checkDailyReward();
    const timer = window.setInterval(checkDailyReward, 1000);
    return () => window.clearInterval(timer);
  }, [save.profile, save.nextDailyRewardAt, save.settings.language]);

  const handleCreateProfile = (name: string) => {
    const now = Date.now();
    setSave((prev) => ({
      ...prev,
      profile: {
        id: generatePlayerId(),
        name,
        createdAt: now,
      },
      nextDailyRewardAt: now + DAILY_REWARD_MS,
    }));
  };

  const handleRenameProfile = (name: string) => {
    setSave((prev) =>
      prev.profile
        ? { ...prev, profile: { ...prev.profile, name } }
        : prev
    );
  };

  const handleUpdateAvatar = (avatarDataUrl: string | null) => {
    setSave((prev) =>
      prev.profile
        ? { ...prev, profile: { ...prev.profile, avatarDataUrl } }
        : prev
    );
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleResetSettings = () => {
    setSave((prev) => ({
      ...prev,
      settings: { ...DEFAULT_SETTINGS },
    }));
  };

  const handleResetAllProgress = () => {
    const fresh = createInitialSaveState();
    setSave(fresh);
    setActiveMission(null);
    setRunResult(null);
    setScreen('home');
  };

  // Start or Retry a mission (handles Entry Coin deduction, checkpoint resume & power-up activation)
  const startMissionRun = useCallback(
    (mission: MissionDef, resumeFromCheckpoint = false) => {
      const isAlreadyCompleted = save.completedMissions.includes(mission.id);
      const costsEntry = mission.id >= 2 && !isAlreadyCompleted;

      if (mission.id > save.unlockedMission || (costsEntry && save.entryCoins < 1)) {
        return;
      }

      soundEngine.unlockAudio();

      const swiftUsed = save.powerUps.swiftBootsCharges > 0;
      const magnetUsed = save.powerUps.coinMagnetCharges > 0;
      const startLives = getStartingLives(save);
      const shieldsAvailable = save.powerUps.shields;
      const cpToLoad =
        resumeFromCheckpoint && save.missionCheckpoints?.[mission.id]
          ? save.missionCheckpoints[mission.id]
          : null;

      setSave((prev) => {
        const nextCheckpoints = { ...(prev.missionCheckpoints ?? {}) };
        if (!resumeFromCheckpoint) {
          delete nextCheckpoints[mission.id];
        }
        return {
          ...prev,
          entryCoins: costsEntry ? Math.max(0, prev.entryCoins - 1) : prev.entryCoins,
          powerUps: {
            ...prev.powerUps,
            swiftBootsCharges: swiftUsed
              ? Math.max(0, prev.powerUps.swiftBootsCharges - 1)
              : prev.powerUps.swiftBootsCharges,
            coinMagnetCharges: magnetUsed
              ? Math.max(0, prev.powerUps.coinMagnetCharges - 1)
              : prev.powerUps.coinMagnetCharges,
          },
          missionCheckpoints: nextCheckpoints,
          stats: {
            ...prev.stats,
            totalAttempts: prev.stats.totalAttempts + 1,
          },
        };
      });

      setRunSwiftActive(swiftUsed);
      setRunMagnetActive(magnetUsed);
      setRunStartingLives(startLives);
      setRunInitialShields(shieldsAvailable);
      setRunResumeCheckpoint(cpToLoad);
      setActiveMission(mission);
      setRunResult(null);
      setShowPauseSettings(false);
      setRunNonce((n) => n + 1);
      setScreen('play');
    },
    [save]
  );

  const startFreeRoamRun = useCallback(() => {
    soundEngine.unlockAudio();
    setRunSwiftActive(false);
    setRunMagnetActive(false);
    setRunStartingLives(getStartingLives(save));
    setRunInitialShields(save.powerUps.shields);
    setRunResumeCheckpoint(null);
    setActiveMission(null);
    setRunResult(null);
    setShowPauseSettings(false);
    setRunNonce((n) => n + 1);
    setScreen('play');
  }, [save]);

  // Live coin pickup during run
  const handleGoldCoinCollected = useCallback((amount: number) => {
    setSave((prev) => {
      const updated: SaveState = {
        ...prev,
        goldCoins: prev.goldCoins + amount,
        stats: {
          ...prev.stats,
          totalCoinsCollected: prev.stats.totalCoinsCollected + amount,
        },
      };
      const newAch = evaluateAchievements(updated);
      if (newAch.length > 0) {
        updated.achievements = [...updated.achievements, ...newAch];
      }
      return updated;
    });
  }, []);

  const handleShieldConsumed = useCallback(() => {
    setSave((prev) => ({
      ...prev,
      powerUps: {
        ...prev.powerUps,
        shields: Math.max(0, prev.powerUps.shields - 1),
      },
    }));
  }, []);

  const handleSaveCheckpoint = useCallback(
    (missionId: number, checkpoint: MissionCheckpointSave) => {
      setSave((prev) => ({
        ...prev,
        missionCheckpoints: {
          ...(prev.missionCheckpoints ?? {}),
          [missionId]: checkpoint,
        },
      }));
    },
    []
  );

  const handleCompleteOptionalActivity = useCallback(
    (activityId: string, goldReward: number) => {
      setSave((prev) => {
        const existing = prev.optionalActivities ?? [];
        if (existing.includes(activityId)) return prev;
        const updated: SaveState = {
          ...prev,
          goldCoins: prev.goldCoins + goldReward,
          optionalActivities: [...existing, activityId],
          stats: {
            ...prev.stats,
            totalCoinsCollected: prev.stats.totalCoinsCollected + goldReward,
          },
        };
        const newAch = evaluateAchievements(updated);
        if (newAch.length > 0) {
          updated.achievements = [...updated.achievements, ...newAch];
        }
        return updated;
      });
    },
    []
  );

  const handleMissionComplete = useCallback(
    (stats: {
      coinsEarned: number;
      timeTakenSeconds: number;
      livesRemaining: number;
      livesLost: number;
    }) => {
      if (!activeMission) return;

      const isFirstCompletion = !save.completedMissions.includes(activeMission.id);
      const completedMissions = isFirstCompletion
        ? [...save.completedMissions, activeMission.id]
        : save.completedMissions;

      const unlockedMission = Math.min(
        12,
        Math.max(save.unlockedMission, activeMission.id + 1)
      );

      const entryReward = 5;
      const completionBonusGold = isFirstCompletion
        ? activeMission.completionGoldReward
        : Math.round(activeMission.completionGoldReward * 0.4);

      const prevBest = save.stats.bestTimes[activeMission.id];
      const newBest =
        prevBest === undefined
          ? stats.timeTakenSeconds
          : Math.min(prevBest, stats.timeTakenSeconds);

      const remainingBonus = Math.max(0, stats.livesRemaining - BASE_LIVES);
      const earnedStars = calculateMissionStars(
        activeMission.id,
        stats.timeTakenSeconds,
        stats.livesLost
      );

      const nextSnapshot: SaveState = {
        ...save,
        goldCoins: save.goldCoins + completionBonusGold,
        entryCoins: save.entryCoins + entryReward,
        bonusLives: Math.min(MAX_LIFE_LIMIT - BASE_LIVES, remainingBonus),
        unlockedMission,
        completedMissions,
        stats: {
          ...save.stats,
          totalCoinsCollected:
            save.stats.totalCoinsCollected + completionBonusGold,
          totalDeaths: save.stats.totalDeaths + stats.livesLost,
          perfectRuns:
            stats.livesLost === 0
              ? save.stats.perfectRuns + 1
              : save.stats.perfectRuns,
          bestTimes: {
            ...save.stats.bestTimes,
            [activeMission.id]: newBest,
          },
          missionStars: {
            ...(save.stats.missionStars ?? {}),
            [activeMission.id]: Math.max(
              save.stats.missionStars?.[activeMission.id] ?? 0,
              earnedStars
            ),
          },
        },
      };

      const newlyUnlocked = evaluateAchievements(nextSnapshot);

      setSave((prev) => {
        const nextCheckpoints = { ...(prev.missionCheckpoints ?? {}) };
        delete nextCheckpoints[activeMission.id];
        const merged: SaveState = {
          ...prev,
          goldCoins: prev.goldCoins + completionBonusGold,
          entryCoins: prev.entryCoins + entryReward,
          bonusLives: Math.min(MAX_LIFE_LIMIT - BASE_LIVES, remainingBonus),
          unlockedMission: Math.min(12, Math.max(prev.unlockedMission, activeMission.id + 1)),
          completedMissions: prev.completedMissions.includes(activeMission.id)
            ? prev.completedMissions
            : [...prev.completedMissions, activeMission.id],
          missionCheckpoints: nextCheckpoints,
          stats: {
            ...prev.stats,
            totalCoinsCollected:
              prev.stats.totalCoinsCollected + completionBonusGold,
            totalDeaths: prev.stats.totalDeaths + stats.livesLost,
            perfectRuns:
              stats.livesLost === 0
                ? prev.stats.perfectRuns + 1
                : prev.stats.perfectRuns,
            bestTimes: {
              ...prev.stats.bestTimes,
              [activeMission.id]:
                prev.stats.bestTimes[activeMission.id] === undefined
                  ? stats.timeTakenSeconds
                  : Math.min(prev.stats.bestTimes[activeMission.id], stats.timeTakenSeconds),
            },
            missionStars: {
              ...(prev.stats.missionStars ?? {}),
              [activeMission.id]: Math.max(
                prev.stats.missionStars?.[activeMission.id] ?? 0,
                earnedStars
              ),
            },
          },
        };
        const ach = evaluateAchievements(merged);
        if (ach.length > 0) {
          merged.achievements = [...merged.achievements, ...ach];
        }
        return merged;
      });

      setRunResult({
        missionId: activeMission.id,
        won: true,
        coinsEarned: stats.coinsEarned,
        completionBonusGold,
        entryCoinsAwarded: entryReward,
        isFirstCompletion,
        timeTakenSeconds: stats.timeTakenSeconds,
        livesRemaining: stats.livesRemaining,
        livesLost: stats.livesLost,
        newlyUnlockedAchievements: newlyUnlocked,
      });
    },
    [activeMission, save]
  );

  const handleGameOver = useCallback(
    (livesLost: number, failReason?: string) => {
      if (!activeMission) return;
      setSave((prev) => ({
        ...prev,
        bonusLives: 0, // all carried lives were lost
        stats: {
          ...prev.stats,
          totalDeaths: prev.stats.totalDeaths + livesLost,
        },
      }));
      setRunResult({
        missionId: activeMission.id,
        won: false,
        coinsEarned: 0,
        completionBonusGold: 0,
        entryCoinsAwarded: 0,
        isFirstCompletion: false,
        timeTakenSeconds: 0,
        livesRemaining: 0,
        livesLost,
        newlyUnlockedAchievements: [],
        failReason,
      });
    },
    [activeMission]
  );

  // Shop handlers
  const handleBuyLife = (amount: number, price: number): boolean => {
    const currentTotal = getStartingLives(save);
    if (currentTotal >= MAX_LIFE_LIMIT || save.goldCoins < price) return false;
    const nextTotal = Math.min(MAX_LIFE_LIMIT, currentTotal + amount);
    setSave((prev) => ({
      ...prev,
      goldCoins: prev.goldCoins - price,
      bonusLives: nextTotal - BASE_LIVES,
    }));
    return true;
  };

  const handleBuyShield = (price: number): boolean => {
    if (save.goldCoins < price || save.powerUps.shields >= 3) return false;
    setSave((prev) => ({
      ...prev,
      goldCoins: prev.goldCoins - price,
      powerUps: { ...prev.powerUps, shields: prev.powerUps.shields + 1 },
    }));
    return true;
  };

  const handleBuySwift = (price: number): boolean => {
    if (save.goldCoins < price) return false;
    setSave((prev) => ({
      ...prev,
      goldCoins: prev.goldCoins - price,
      powerUps: {
        ...prev.powerUps,
        swiftBootsCharges: prev.powerUps.swiftBootsCharges + 1,
      },
    }));
    return true;
  };

  const handleBuyMagnet = (price: number): boolean => {
    if (save.goldCoins < price) return false;
    setSave((prev) => ({
      ...prev,
      goldCoins: prev.goldCoins - price,
      powerUps: {
        ...prev.powerUps,
        coinMagnetCharges: prev.powerUps.coinMagnetCharges + 1,
      },
    }));
    return true;
  };

  const handleBuyOrEquipSkin = (skinId: SkinId, price: number): boolean => {
    const owned = save.ownedSkins.includes(skinId);
    if (owned) {
      setSave((prev) => ({ ...prev, selectedSkin: skinId }));
      return true;
    }
    if (save.goldCoins < price) return false;
    setSave((prev) => ({
      ...prev,
      goldCoins: prev.goldCoins - price,
      ownedSkins: [...prev.ownedSkins, skinId],
      selectedSkin: skinId,
    }));
    return true;
  };

  const equippedSkin =
    SKINS.find((s) => s.id === save.selectedSkin) ?? SKINS[0];

  const canAffordActiveRestart = activeMission
    ? activeMission.id === 1 ||
      save.completedMissions.includes(activeMission.id) ||
      save.entryCoins >= 1
    : false;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {screen === 'home' && (
        <MainMenu
          save={save}
          dailyRemainingMs={dailyRemainingMs}
          dailyRewardBanner={dailyRewardBanner}
          onDismissDailyBanner={() => setDailyRewardBanner(null)}
          onCreateProfile={handleCreateProfile}
          onRenameProfile={handleRenameProfile}
          onNavigate={(target) => setScreen(target)}
        />
      )}

      {screen === 'missions' && (
        <MissionSelect
          save={save}
          onStartMission={startMissionRun}
          onStartFreeRoam={startFreeRoamRun}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'shop' && (
        <ShopView
          save={save}
          onBuyLife={handleBuyLife}
          onBuyShield={handleBuyShield}
          onBuySwift={handleBuySwift}
          onBuyMagnet={handleBuyMagnet}
          onBuyOrEquipSkin={handleBuyOrEquipSkin}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'settings' && (
        <SettingsView
          settings={save.settings}
          onUpdateSettings={handleUpdateSettings}
          onResetSettings={handleResetSettings}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'profile' && (
        <ProfileView
          save={save}
          onRenameProfile={handleRenameProfile}
          onUpdateAvatar={handleUpdateAvatar}
          onMarkContactChallenged={(resourceName) =>
            setSave((prev) =>
              prev.challengedContacts.includes(resourceName)
                ? prev
                : {
                    ...prev,
                    challengedContacts: [...prev.challengedContacts, resourceName],
                  }
            )
          }
          onResetAllProgress={handleResetAllProgress}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'howToPlay' && (
        <HowToPlayView save={save} onBack={() => setScreen('home')} />
      )}

      {screen === 'play' && (
        <>
          <ThreeWorldCanvas
            key={`${activeMission?.id ?? 'freeroam'}-${runNonce}`}
            save={save}
            mission={activeMission}
            resumeCheckpoint={runResumeCheckpoint}
            skin={equippedSkin}
            lang={save.settings.language}
            settings={save.settings}
            startingLives={runStartingLives}
            initialShields={runInitialShields}
            swiftActive={runSwiftActive}
            magnetActive={runMagnetActive}
            canRestart={activeMission ? canAffordActiveRestart : true}
            isFirstClearPending={
              activeMission
                ? !save.completedMissions.includes(activeMission.id)
                : false
            }
            onGoldCoinCollected={handleGoldCoinCollected}
            onShieldConsumed={handleShieldConsumed}
            onSaveCheckpoint={handleSaveCheckpoint}
            onCompleteOptionalActivity={handleCompleteOptionalActivity}
            onMissionComplete={handleMissionComplete}
            onGameOver={handleGameOver}
            onStartMissionFromWorld={(m) => startMissionRun(m, Boolean(save.missionCheckpoints?.[m.id]))}
            onRestartRequested={() =>
              activeMission ? startMissionRun(activeMission, false) : startFreeRoamRun()
            }
            onOpenSettings={() => setShowPauseSettings(true)}
            onReturnToMissions={() => {
              setActiveMission(null);
              setRunResult(null);
              setScreen('missions');
            }}
          />

          {/* Settings Drawer while Paused */}
          {showPauseSettings && (
            <div className="fixed inset-0 bg-slate-950/90 z-50 overflow-y-auto">
              <SettingsView
                settings={save.settings}
                onUpdateSettings={handleUpdateSettings}
                onResetSettings={handleResetSettings}
                onBack={() => setShowPauseSettings(false)}
                backLabel={t(save.settings.language, 'resumeBtn')}
              />
            </div>
          )}

          {/* Completion / Game Over / Mission 12 Victory Modal */}
          {runResult && activeMission && (
            <MissionOutcomeModal
              result={runResult}
              lang={save.settings.language}
              canRetry={canAffordActiveRestart}
              totalAchievements={save.achievements.length}
              onNextMission={() => {
                const next = MISSIONS.find((m) => m.id === activeMission.id + 1);
                if (next) {
                  startMissionRun(next, false);
                } else {
                  setRunResult(null);
                  setScreen('missions');
                }
              }}
              onReplayMission={() =>
                startMissionRun(
                  activeMission,
                  !runResult.won && Boolean(save.missionCheckpoints?.[activeMission.id])
                )
              }
              onReturnToMissions={() => {
                setRunResult(null);
                setActiveMission(null);
                setScreen('missions');
              }}
              onMainMenu={() => {
                setRunResult(null);
                setActiveMission(null);
                setScreen('home');
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
