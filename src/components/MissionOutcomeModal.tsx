import React, { useState } from 'react';
import {
  RotateCcw,
  Map,
  ArrowRight,
  Home,
  Coins,
  Ticket,
  Clock,
  Heart,
  Award,
  Skull,
  CheckCircle2,
} from 'lucide-react';
import { Language, MissionRunResult } from '../types/game';
import { t } from '../i18n/translations';
import { formatDuration } from '../services/storage';
import { soundEngine } from '../services/audio';

interface MissionOutcomeModalProps {
  result: MissionRunResult;
  lang: Language;
  canRetry: boolean;
  totalAchievements: number;
  onNextMission: () => void;
  onReplayMission: () => void;
  onReturnToMissions: () => void;
  onMainMenu: () => void;
}

export const MissionOutcomeModal: React.FC<MissionOutcomeModalProps> = ({
  result,
  lang,
  canRetry,
  totalAchievements,
  onNextMission,
  onReplayMission,
  onReturnToMissions,
  onMainMenu,
}) => {
  const [badgeError, setBadgeError] = useState(false);

  if (!result.won) {
    return (
      <div className="fixed inset-0 bg-slate-950/88 flex items-center justify-center p-4 z-50">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-rose-500/40 rounded-2xl p-6 sm:p-7 shadow-2xl animate-pop-in space-y-5 text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center">
            <Skull className="w-7 h-7" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {t(lang, 'gameOverTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t(lang, 'gameOverSubtitle')}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm">
            <span className="text-slate-600 dark:text-slate-400">{t(lang, 'livesLostLabel')}</span>
            <span className="font-mono-tabular font-bold text-rose-600 dark:text-rose-400">
              {result.livesLost}
            </span>
          </div>

          {!canRetry && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              {t(lang, 'needEntryCoinWarning')}
            </p>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!canRetry}
              onClick={() => {
                soundEngine.playClick();
                onReplayMission();
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {t(lang, 'retryMissionBtn')}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onReturnToMissions();
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm cursor-pointer"
            >
              <Map className="w-4 h-4" />
              {t(lang, 'returnToMissionsBtn')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isGrandVictory = result.missionId === 12;

  return (
    <div className="fixed inset-0 bg-slate-950/88 flex items-center justify-center p-4 z-50 overflow-y-auto">
      {/* Celebration confetti pieces for Mission 12 */}
      {isGrandVictory && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          {Array.from({ length: 24 }).map((_, i) => (
            <div
              key={i}
              className="absolute w-2.5 h-4 rounded-sm"
              style={{
                left: `${(i * 4.3) % 100}%`,
                top: `-20px`,
                backgroundColor: ['#fbbf24', '#10b981', '#38bdf8', '#f43f5e'][i % 4],
                animation: `confettiFall ${2.2 + (i % 4) * 0.5}s linear ${(i % 5) * 0.2}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-emerald-500/50 rounded-2xl p-6 sm:p-8 shadow-2xl animate-pop-in space-y-5">
        <div className="text-center space-y-3">
          {isGrandVictory ? (
            <div className="space-y-3">
              {!badgeError ? (
                <img
                  src="/src/assets/images/victory_crown_badge_1797586315220.jpg"
                  alt={t(lang, 'finalBadgeLabel')}
                  referrerPolicy="no-referrer"
                  onError={() => setBadgeError(true)}
                  className="w-28 h-28 mx-auto rounded-2xl object-cover border-2 border-amber-400 shadow-lg animate-float-slow"
                />
              ) : (
                <div className="w-24 h-24 mx-auto rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-400">
                  <Award className="w-12 h-12" />
                </div>
              )}
              <div className="text-xs font-bold uppercase tracking-widest text-amber-500">
                {t(lang, 'finalBadgeLabel')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-amber-500">
                {t(lang, 'victory12Title')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t(lang, 'victory12Subtitle')}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="text-xs font-mono-tabular font-bold text-emerald-600 dark:text-emerald-400">
                {t(lang, 'missionLabel')} {result.missionId}
              </div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {t(lang, 'missionCompleteTitle')}
              </h2>
            </div>
          )}
        </div>

        {/* Rewards & Run Summary */}
        <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-sm">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-amber-500" />
              {t(lang, 'goldEarnedLabel')}
            </div>
            <div className="mt-0.5 font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
              +{result.coinsEarned + result.completionBonusGold}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Ticket className="w-3.5 h-3.5 text-sky-500" />
              {t(lang, 'entryAwardedLabel')}
            </div>
            <div className="mt-0.5 font-mono-tabular font-bold text-sky-600 dark:text-sky-400">
              +{result.entryCoinsAwarded}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {t(lang, 'timeTakenLabel')}
            </div>
            <div className="mt-0.5 font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
              {formatDuration(result.timeTakenSeconds)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 text-rose-500" />
              {t(lang, 'livesRemainingLabel')}
            </div>
            <div className="mt-0.5 font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
              {result.livesRemaining}
            </div>
          </div>
        </div>

        {(isGrandVictory || result.newlyUnlockedAchievements.length > 0) && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5 text-xs">
            <div className="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              {t(lang, 'unlockedAchievementsLabel')}: {totalAchievements} / 6
            </div>
            {result.newlyUnlockedAchievements.map((id) => (
              <div key={id} className="text-slate-700 dark:text-slate-200 font-medium">
                ★ {t(lang, `ach_${id}_title`)}
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          {result.missionId < 12 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNextMission();
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
            >
              {t(lang, 'nextMissionBtn')}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onReplayMission();
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {t(lang, 'replayMissionBtn')}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onMainMenu();
            }}
            className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            {t(lang, 'mainMenuBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
