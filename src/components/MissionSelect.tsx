import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Play,
  Ticket,
  Clock,
  AlertTriangle,
  X,
  Star,
  Footprints,
  Mountain,
  ArrowLeftRight,
  Disc,
  KeyRound,
  Hourglass,
  Sparkles,
  Compass,
  Crosshair,
  Flame,
  Swords,
  Crown,
  MapPin,
  Flag,
  Route,
  RotateCcw,
} from 'lucide-react';
import { MISSIONS } from '../game/levels';
import { MissionDef, SaveState } from '../types/game';
import { getDifficultyKey, t } from '../i18n/translations';
import { formatDuration, getMissionStars } from '../services/storage';
import { soundEngine } from '../services/audio';
import { PlayerAvatar } from './PlayerAvatar';
import { estimateMissionDistance } from '../game3d/navigation';

interface MissionSelectProps {
  save: SaveState;
  onStartMission: (mission: MissionDef, resumeFromCheckpoint?: boolean) => void;
  onStartFreeRoam: () => void;
  onBack: () => void;
}

function getMissionIcon(id: number): React.ReactNode {
  const cls = 'w-7 h-7 sm:w-8 sm:h-8';
  switch (id) {
    case 1:
      return <Footprints className={cls} />;
    case 2:
      return <Mountain className={cls} />;
    case 3:
      return <ArrowLeftRight className={cls} />;
    case 4:
      return <Disc className={cls} />;
    case 5:
      return <KeyRound className={cls} />;
    case 6:
      return <Hourglass className={cls} />;
    case 7:
      return <Sparkles className={cls} />;
    case 8:
      return <Compass className={cls} />;
    case 9:
      return <Crosshair className={cls} />;
    case 10:
      return <Flame className={cls} />;
    case 11:
      return <Swords className={cls} />;
    case 12:
    default:
      return <Crown className={cls} />;
  }
}

export const MissionSelect: React.FC<MissionSelectProps> = ({
  save,
  onStartMission,
  onStartFreeRoam,
  onBack,
}) => {
  const lang = save.settings.language;
  const [selectedMission, setSelectedMission] = useState<MissionDef | null>(null);

  const canEnterMission = (m: MissionDef): boolean => {
    if (m.id > save.unlockedMission) return false;
    const isCompleted = save.completedMissions.includes(m.id);
    if (m.id === 1 || isCompleted) return true;
    return save.entryCoins >= 1;
  };

  const totalStarsEarned = MISSIONS.reduce(
    (sum, m) => sum + getMissionStars(save, m.id),
    0
  );

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 relative overflow-hidden">
      {/* Subtle Starry / Citadel Atmospheric Backdrop */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.12),_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.14),_transparent_60%)]" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-amber-500 transition-colors cursor-pointer mb-2"
            >
              <ArrowLeft className="w-4 h-4" />
              {t(lang, 'backToMenu')}
            </button>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-wide text-slate-900 dark:text-amber-400">
              {t(lang, 'missionSelectTitle')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t(lang, 'missionSelectSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onStartFreeRoam();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              {t(lang, 'freeRoamBtn')}
            </button>

            <div className="flex items-center gap-3.5 px-4 py-2.5 rounded-xl bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 font-mono-tabular text-sm shadow-sm">
              {save.profile && (
                <>
                  <PlayerAvatar
                    avatarDataUrl={save.profile.avatarDataUrl}
                    playerName={save.profile.name}
                    sizeClass="w-8 h-8"
                    roundedClass="rounded-lg"
                  />
                  <span className="text-slate-300 dark:text-slate-700">|</span>
                </>
              )}
              <span className="flex items-center gap-1.5 text-sky-600 dark:text-sky-400 font-bold">
                <Ticket className="w-4 h-4" />
                {save.entryCoins}
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className="flex items-center gap-1 text-amber-500 font-bold">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                {totalStarsEarned}/36
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                {save.completedMissions.length}/12
              </span>
            </div>
          </div>
        </div>

        {/* 12 Mission Cards Grid: 2-3 cols on mobile, 4 cols x 3 rows on desktop */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {MISSIONS.map((m) => {
            const isCompleted = save.completedMissions.includes(m.id);
            const isUnlocked = m.id <= save.unlockedMission;
            const isSelected = selectedMission?.id === m.id;
            const stars = getMissionStars(save, m.id);
            const bestTime = save.stats.bestTimes[m.id];

            // Status colors: GREEN for completed, RED for not completed (locked or unlocked)
            const cardStyle = isCompleted
              ? 'border-emerald-500/80 bg-gradient-to-b from-emerald-50 to-emerald-100/80 dark:from-emerald-950/60 dark:to-slate-900/95 shadow-[0_0_20px_rgba(16,185,129,0.16)] hover:border-emerald-400 hover:shadow-[0_0_26px_rgba(16,185,129,0.28)]'
              : isUnlocked
                ? 'border-rose-500/85 bg-gradient-to-b from-rose-50 to-rose-100/70 dark:from-rose-950/55 dark:to-slate-900/95 shadow-[0_0_20px_rgba(244,63,94,0.16)] hover:border-amber-400 hover:shadow-[0_0_26px_rgba(245,158,11,0.26)]'
                : 'border-rose-500/40 bg-gradient-to-b from-rose-50/40 to-slate-100/80 dark:from-rose-950/30 dark:to-slate-950/90 opacity-80';

            const iconBadgeStyle = isCompleted
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40'
              : isUnlocked
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40'
                : 'bg-rose-500/10 text-rose-500/75 dark:text-rose-400/75 border-rose-500/30';

            return (
              <button
                key={m.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => {
                  if (!isUnlocked) return;
                  soundEngine.playClick();
                  setSelectedMission(m);
                }}
                className={`group relative text-start rounded-2xl border-2 p-3.5 sm:p-5 transition-all duration-200 flex flex-col justify-between min-h-[196px] sm:min-h-[218px] ${cardStyle} ${
                  isSelected ? 'ring-2 ring-amber-400 scale-[1.01]' : ''
                } ${isUnlocked ? 'cursor-pointer hover:-translate-y-1' : 'cursor-not-allowed'}`}
              >
                {/* Top Row: Large Mission Number + Status/Lock Icon */}
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`font-display text-2xl sm:text-3xl font-extrabold leading-none ${
                      isCompleted
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {String(m.id).padStart(2, '0')}
                  </span>

                  {isCompleted ? (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
                      title={t(lang, 'statusCompleted')}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">{t(lang, 'statusCompleted')}</span>
                    </span>
                  ) : isUnlocked ? (
                    <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                      {t(lang, 'statusUnlocked')}
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400"
                      title={t(lang, 'statusLocked')}
                    >
                      <Lock className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">{t(lang, 'statusLocked')}</span>
                    </span>
                  )}
                </div>

                {/* Center Emblem & Mission Name */}
                <div className="my-2 flex flex-col items-center text-center gap-2">
                  <div
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border flex items-center justify-center transition-transform duration-200 ${
                      isUnlocked ? 'group-hover:scale-105' : ''
                    } ${iconBadgeStyle}`}
                  >
                    {isUnlocked ? getMissionIcon(m.id) : <Lock className="w-6 h-6" />}
                  </div>

                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-tight line-clamp-2">
                    {t(lang, m.nameKey)}
                  </h2>
                </div>

                {/* Bottom: 3-Star Achievement Display + Difficulty Indicator */}
                <div className="pt-2.5 border-t border-slate-300/60 dark:border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-center gap-1.5" aria-label={`${stars} / 3 ${t(lang, 'starsEarnedLabel')}`}>
                    {[1, 2, 3].map((idx) => {
                      const earned = idx <= stars;
                      return (
                        <Star
                          key={idx}
                          className={`w-4 h-4 transition-transform ${
                            earned
                              ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.65)]'
                              : 'text-slate-400/60 dark:text-slate-600'
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                    <span className="truncate font-medium">
                      {t(lang, getDifficultyKey(m.difficulty))}
                    </span>
                    <span className="font-mono-tabular shrink-0">
                      {bestTime !== undefined ? formatDuration(bestTime) : '—'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mission Information & Route Briefing Modal */}
        {selectedMission && (() => {
          const savedCp = save.missionCheckpoints?.[selectedMission.id];
          const isCompleted = save.completedMissions.includes(selectedMission.id);
          const expectedGold = isCompleted
            ? Math.round(selectedMission.completionGoldReward * 0.4)
            : selectedMission.completionGoldReward;
          const estDistance = estimateMissionDistance(selectedMission);
          const canEnter = canEnterMission(selectedMission);

          return (
            <div className="fixed inset-0 bg-slate-950/82 flex items-center justify-center p-4 z-40 overflow-y-auto">
              <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-amber-500/30 rounded-2xl p-5 sm:p-6 shadow-2xl animate-pop-in space-y-4 my-auto">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-500 flex items-center justify-center shrink-0">
                      {getMissionIcon(selectedMission.id)}
                    </div>
                    <div>
                      <div className="text-xs font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                        {t(lang, 'missionLabel')} {selectedMission.id} ·{' '}
                        {t(lang, getDifficultyKey(selectedMission.difficulty))}
                      </div>
                      <h2 className="mt-0.5 text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {t(lang, selectedMission.nameKey)}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMission(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t(lang, selectedMission.descKey)}
                </p>

                {/* Route Start -> Final Destination & Distance */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                  <div>
                    <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wide text-[10px]">
                      <MapPin className="w-3.5 h-3.5 text-amber-500" />
                      {t(lang, 'gpsStartLabel')}
                    </div>
                    <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                      {t(lang, selectedMission.startNameKey)}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wide text-[10px]">
                      <Flag className="w-3.5 h-3.5 text-emerald-500" />
                      {t(lang, 'gpsDestinationLabel')}
                    </div>
                    <div className="mt-1 font-semibold text-emerald-600 dark:text-emerald-400">
                      {t(lang, selectedMission.destinationNameKey)}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wide text-[10px]">
                      <Route className="w-3.5 h-3.5 text-sky-500" />
                      {t(lang, 'gpsEstDistanceLabel')}
                    </div>
                    <div className="mt-1 font-mono-tabular font-bold text-sky-600 dark:text-sky-400">
                      {estDistance}m
                    </div>
                  </div>
                </div>

                {/* Numbered Mission Objectives List */}
                <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t(lang, 'gpsObjectivesLabel')} ({selectedMission.stages.length})
                  </div>
                  <ol className="space-y-1.5 max-h-36 overflow-y-auto pe-1">
                    {selectedMission.stages.map((st, idx) => (
                      <li
                        key={st.id}
                        className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                      >
                        <span className="w-5 h-5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-300 font-mono-tabular font-bold text-[11px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="pt-0.5 leading-snug">{t(lang, st.titleKey)}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Rewards, Entry Cost, Mechanics & Best Time */}
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Entry Cost</div>
                    <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                      {selectedMission.id === 1 || isCompleted
                        ? t(lang, 'freeEntry')
                        : t(lang, 'costsOneEntry')}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">{t(lang, 'gpsExpectedRewardLabel')}</div>
                    <div className="mt-0.5 font-semibold font-mono-tabular text-emerald-600 dark:text-emerald-400">
                      +{expectedGold} Gold · +5 Entry
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Mechanics</div>
                    <div className="mt-0.5 font-medium text-slate-700 dark:text-slate-300">
                      {t(lang, selectedMission.mechanicSummaryKey)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">{t(lang, 'bestTimeLabel')}</div>
                    <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      {save.stats.bestTimes[selectedMission.id] !== undefined
                        ? formatDuration(save.stats.bestTimes[selectedMission.id])
                        : t(lang, 'noTimeYet')}
                    </div>
                  </div>
                </div>

                {savedCp && (
                  <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/35 flex items-center justify-between gap-2 text-xs text-sky-700 dark:text-sky-300">
                    <span className="font-semibold">
                      {t(lang, 'savedCheckpointBadge')} — {t(lang, 'hudProgress')}{' '}
                      {Math.min(selectedMission.stages.length, savedCp.stageIndex + 1)}/{selectedMission.stages.length}
                    </span>
                  </div>
                )}

                {!canEnter && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{t(lang, 'needEntryCoinWarning')}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {savedCp ? (
                    <>
                      <button
                        type="button"
                        disabled={!canEnter}
                        onClick={() => {
                          const target = selectedMission;
                          setSelectedMission(null);
                          soundEngine.playClick();
                          onStartMission(target, true);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs sm:text-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        {t(lang, 'resumeCheckpointBtn')}
                      </button>
                      <button
                        type="button"
                        disabled={!canEnter}
                        onClick={() => {
                          const target = selectedMission;
                          setSelectedMission(null);
                          soundEngine.playClick();
                          onStartMission(target, false);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 py-3 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        {t(lang, 'startFreshBtn')}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={!canEnter}
                      onClick={() => {
                        const target = selectedMission;
                        setSelectedMission(null);
                        soundEngine.playClick();
                        onStartMission(target, false);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      {t(lang, 'startMissionBtn')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedMission(null)}
                    className="py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {t(lang, 'cancelBtn')}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
