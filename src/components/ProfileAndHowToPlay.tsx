import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Trophy,
  Award,
  Trash2,
  Pencil,
  Check,
  Keyboard,
  Smartphone,
  Coins,
  Compass,
  Upload,
  Save,
  RefreshCw,
  Star,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { SaveState } from '../types/game';
import { t } from '../i18n/translations';
import {
  ACHIEVEMENT_DEFS,
  formatDuration,
  getMissionStars,
  resizeAvatarImage,
} from '../services/storage';
import { MISSIONS } from '../game/levels';
import { soundEngine } from '../services/audio';
import { ContactsPanel } from './ContactsPanel';
import { PlayerAvatar } from './PlayerAvatar';

interface ProfileViewProps {
  save: SaveState;
  onRenameProfile: (name: string) => void;
  onUpdateAvatar: (avatarDataUrl: string | null) => void;
  onMarkContactChallenged: (resourceName: string) => void;
  onResetAllProgress: () => void;
  onBack: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  save,
  onRenameProfile,
  onUpdateAvatar,
  onMarkContactChallenged,
  onResetAllProgress,
  onBack,
}) => {
  const lang = save.settings.language;
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(save.profile?.name ?? '');
  const [confirmFullReset, setConfirmFullReset] = useState(false);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const [avatarNotice, setAvatarNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showAvatarNotice = (text: string, ok: boolean) => {
    setAvatarNotice({ text, ok });
    window.setTimeout(() => setAvatarNotice(null), 3200);
  };

  const handleSaveName = () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    soundEngine.playClick();
    onRenameProfile(trimmed);
    setEditing(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const resized = await resizeAvatarImage(file);
      soundEngine.playClick();
      setPendingPreview(resized);
      setAvatarNotice(null);
    } catch {
      soundEngine.playDamage();
      showAvatarNotice(t(lang, 'avatarInvalidFormat'), false);
    }
  };

  const handleSaveAvatar = () => {
    if (!pendingPreview) return;
    onUpdateAvatar(pendingPreview);
    setPendingPreview(null);
    soundEngine.playPurchase();
    showAvatarNotice(t(lang, 'avatarSavedMsg'), true);
  };

  const handleRemoveAvatar = () => {
    onUpdateAvatar(null);
    setPendingPreview(null);
    soundEngine.playClick();
    showAvatarNotice(t(lang, 'avatarRemovedMsg'), true);
  };

  const hasSavedAvatar = Boolean(save.profile?.avatarDataUrl);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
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
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'profileTitle')}
        </h1>
      </div>

      {/* Adventurer ID Card & Profile Picture Upload */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-amber-500/25 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <ShieldCheck className="w-4 h-4" />
            {t(lang, 'playerIdCardLabel')}
          </div>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {save.completedMissions.length}/12 {t(lang, 'missionsCompleted')}
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-5">
          {/* Avatar Preview */}
          <div className="relative self-start shrink-0">
            <PlayerAvatar
              avatarDataUrl={pendingPreview ?? save.profile?.avatarDataUrl}
              playerName={save.profile?.name ?? 'Explorer'}
              sizeClass="w-24 h-24 sm:w-28 sm:h-28"
              roundedClass="rounded-2xl"
              className={pendingPreview ? 'ring-4 ring-emerald-500/40' : ''}
            />
            {pendingPreview && (
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wider shadow">
                {t(lang, 'avatarPreviewLabel')}
              </span>
            )}
          </div>

          {/* Name, ID & Upload Controls */}
          <div className="flex-1 min-w-0 space-y-3">
            <div className="space-y-1">
              {editing ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleSaveName}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {t(lang, 'saveNameBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-2.5 py-1.5 text-xs text-slate-500 cursor-pointer"
                  >
                    {t(lang, 'cancelBtn')}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                    {save.profile?.name ?? 'Explorer'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(save.profile?.name ?? '');
                      setEditing(true);
                    }}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label={t(lang, 'renameBtn')}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                {t(lang, 'playerIdLabel')}: <span className="font-semibold text-amber-600 dark:text-amber-400">{save.profile?.id ?? '—'}</span>
              </div>
            </div>

            {/* File Input & Picture Actions */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {pendingPreview ? (
                <>
                  <button
                    type="button"
                    onClick={handleSaveAvatar}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {t(lang, 'saveProfilePictureBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      fileInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {t(lang, 'changePictureBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setPendingPreview(null);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {t(lang, 'cancelBtn')}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      fileInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer shadow-sm"
                  >
                    {hasSavedAvatar ? (
                      <RefreshCw className="w-3.5 h-3.5" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {hasSavedAvatar
                      ? t(lang, 'changePictureBtn')
                      : t(lang, 'uploadProfilePicture')}
                  </button>

                  {hasSavedAvatar && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t(lang, 'removePictureBtn')}
                    </button>
                  )}
                </>
              )}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(lang, 'avatarFormatHint')}
            </p>

            {avatarNotice && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold animate-pop-in ${
                  avatarNotice.ok
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/40 text-rose-700 dark:text-rose-300'
                }`}
              >
                {avatarNotice.ok ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" />
                )}
                {avatarNotice.text}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Statistics */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'statsSection')}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'missionsCompleted')}</div>
            <div className="mt-1 text-2xl font-bold font-mono-tabular text-emerald-600 dark:text-emerald-400">
              {save.completedMissions.length}/12
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'statAttempts')}</div>
            <div className="mt-1 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
              {save.stats.totalAttempts}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'statCoins')}</div>
            <div className="mt-1 text-2xl font-bold font-mono-tabular text-amber-600 dark:text-amber-400">
              {save.stats.totalCoinsCollected}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'statDeaths')}</div>
            <div className="mt-1 text-2xl font-bold font-mono-tabular text-rose-600 dark:text-rose-400">
              {save.stats.totalDeaths}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 col-span-2 sm:col-span-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'statPerfect')}</div>
            <div className="mt-1 text-2xl font-bold font-mono-tabular text-sky-600 dark:text-sky-400">
              {save.stats.perfectRuns}
            </div>
          </div>
        </div>
      </section>

      {/* Achievements */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-500" />
          {t(lang, 'achievementsSection')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ACHIEVEMENT_DEFS.map((ach) => {
            const unlocked = save.achievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-xl border p-4 flex items-start gap-3 ${
                  unlocked
                    ? 'bg-amber-500/10 border-amber-500/50'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-60'
                }`}
              >
                <Award
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    unlocked ? 'text-amber-500' : 'text-slate-400'
                  }`}
                />
                <div className="space-y-0.5">
                  <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    {t(lang, ach.titleKey)}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {t(lang, ach.descKey)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Best Completion Times */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'bestTimesSection')}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {MISSIONS.map((m) => {
            const bt = save.stats.bestTimes[m.id];
            const stars = getMissionStars(save, m.id);
            return (
              <div
                key={m.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                    {m.id}. {t(lang, m.nameKey)}
                  </div>
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {[1, 2, 3].map((idx) => (
                      <Star
                        key={idx}
                        className={`w-3 h-3 ${
                          idx <= stars
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-300 dark:text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <span className="font-mono-tabular font-bold text-amber-600 dark:text-amber-400 shrink-0">
                  {bt !== undefined ? formatDuration(bt) : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Google Contacts — Challenge Friends */}
      <ContactsPanel
        lang={lang}
        profile={save.profile}
        completedCount={save.completedMissions.length}
        goldCoins={save.goldCoins}
        challengedContacts={save.challengedContacts}
        onMarkChallenged={onMarkContactChallenged}
      />

      {/* Reset All Progress */}
      <section className="bg-white dark:bg-slate-900 border border-rose-500/30 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-bold text-sm text-rose-600 dark:text-rose-400">
            {t(lang, 'dangerZoneTitle')}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t(lang, 'dangerZoneDesc')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setConfirmFullReset(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          {t(lang, 'resetProgressBtn')}
        </button>
      </section>

      {confirmFullReset && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 animate-pop-in">
            <h3 className="text-lg font-bold text-rose-600 dark:text-rose-400">
              {t(lang, 'resetProgressConfirmTitle')}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t(lang, 'resetProgressConfirmBody')}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmFullReset(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                {t(lang, 'cancelBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmFullReset(false);
                  onResetAllProgress();
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                {t(lang, 'confirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface HowToPlayViewProps {
  save: SaveState;
  onBack: () => void;
}

export const HowToPlayView: React.FC<HowToPlayViewProps> = ({ save, onBack }) => {
  const lang = save.settings.language;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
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
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'howToPlayTitle')}
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
            <Keyboard className="w-5 h-5 text-amber-500" />
            <h2>{t(lang, 'controlsDesktopTitle')}</h2>
          </div>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li>• {t(lang, 'ruleMove')}</li>
            <li>• {t(lang, 'ruleJump')}</li>
            <li>• {t(lang, 'ruleSlide')}</li>
            <li>• {t(lang, 'rulePause')}</li>
          </ul>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
            <Smartphone className="w-5 h-5 text-sky-500" />
            <h2>{t(lang, 'controlsMobileTitle')}</h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t(lang, 'ruleTouch')}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5">
        <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
          <Coins className="w-5 h-5 text-amber-500" />
          <h2>{t(lang, 'currenciesTitle')}</h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {t(lang, 'currenciesExplain')}
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5">
        <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
          <Compass className="w-5 h-5 text-emerald-500" />
          <h2>{t(lang, 'mechanicsTitle')}</h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {t(lang, 'mechanicsExplain')}
        </p>
      </div>
    </div>
  );
};
