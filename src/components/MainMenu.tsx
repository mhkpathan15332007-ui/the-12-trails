import React, { useState } from 'react';
import {
  Play,
  ShoppingBag,
  Settings,
  User,
  HelpCircle,
  Coins,
  Ticket,
  Heart,
  Flag,
  Clock,
  Plus,
  X,
  Pencil,
  Check,
  Gift,
  Menu,
  Compass,
} from 'lucide-react';
import { Language, SaveState } from '../types/game';
import { t } from '../i18n/translations';
import {
  formatCountdown,
  getStartingLives,
  MAX_LIFE_LIMIT,
  SKINS,
} from '../services/storage';
import { soundEngine } from '../services/audio';
import { CentralHero } from './CentralHero';
import { PlayerAvatar } from './PlayerAvatar';

interface MainMenuProps {
  save: SaveState;
  dailyRemainingMs: number;
  dailyRewardBanner: string | null;
  onDismissDailyBanner: () => void;
  onCreateProfile: (name: string) => void;
  onRenameProfile: (name: string) => void;
  onNavigate: (
    screen: 'missions' | 'shop' | 'settings' | 'profile' | 'howToPlay'
  ) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  save,
  dailyRemainingMs,
  dailyRewardBanner,
  onDismissDailyBanner,
  onCreateProfile,
  onRenameProfile,
  onNavigate,
}) => {
  const lang: Language = save.settings.language;
  const [nameInput, setNameInput] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [renameValue, setRenameValue] = useState(save.profile?.name ?? '');
  const [showEarnModal, setShowEarnModal] = useState(false);
  const [bgError, setBgError] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const livesCount = getStartingLives(save);
  const countdownText = formatCountdown(dailyRemainingMs);
  const equippedSkin = SKINS.find((s) => s.id === save.selectedSkin) ?? SKINS[0];

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    soundEngine.unlockAudio();
    soundEngine.playPurchase();
    onCreateProfile(trimmed);
  };

  const handleSaveRename = () => {
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    soundEngine.playClick();
    onRenameProfile(trimmed);
    setEditingName(false);
  };

  const navWithSound = (
    screen: 'missions' | 'shop' | 'settings' | 'profile' | 'howToPlay'
  ) => {
    soundEngine.unlockAudio();
    soundEngine.playClick();
    setMobileMenuOpen(false);
    onNavigate(screen);
  };

  const secondaryNavItems: Array<{
    id: 'profile' | 'shop' | 'settings' | 'howToPlay';
    labelKey: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'profile',
      labelKey: 'menuProfile',
      icon: <User className="w-5 h-5" />,
    },
    {
      id: 'shop',
      labelKey: 'menuShop',
      icon: <ShoppingBag className="w-5 h-5" />,
    },
    {
      id: 'settings',
      labelKey: 'menuSettings',
      icon: <Settings className="w-5 h-5" />,
    },
    {
      id: 'howToPlay',
      labelKey: 'menuHowToPlay',
      icon: <HelpCircle className="w-5 h-5" />,
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between p-5 gap-6">
      <div className="space-y-6">
        {/* Game Brand Crest */}
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-amber-500/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-amber-400 shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-extrabold tracking-wider text-amber-400 truncate">
                {t(lang, 'gameTitle')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
            aria-label={t(lang, 'closeBtn')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Prominent PLAY Button */}
        <button
          type="button"
          disabled={!save.profile}
          onClick={() => navWithSound('missions')}
          className="w-full py-4 px-5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-extrabold text-base tracking-wider flex items-center justify-center gap-3 shadow-[0_0_24px_rgba(245,158,11,0.38)] transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current shrink-0" />
          <span className="whitespace-nowrap">{t(lang, 'menuPlay')}</span>
        </button>

        {/* Vertical Navigation Options (Exact 4 Existing Secondary Routes) */}
        <nav className="flex flex-col gap-2.5" aria-label={t(lang, 'menuNavigationLabel')}>
          {secondaryNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={!save.profile && item.id !== 'settings' && item.id !== 'howToPlay'}
              onClick={() => navWithSound(item.id)}
              className="group w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl bg-slate-900/60 hover:bg-amber-500/15 border border-slate-700/50 hover:border-amber-400/60 text-slate-100 hover:text-amber-300 font-semibold text-sm transition-all duration-200 hover:translate-x-1 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <span className="w-9 h-9 rounded-lg bg-slate-800/90 group-hover:bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 transition-colors">
                {item.icon}
              </span>
              <span className="truncate">{t(lang, item.labelKey)}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Subtle Equipped Skin Indicator at Sidebar Base */}
      {save.profile && (
        <div className="pt-4 border-t border-slate-800/80 flex items-center gap-3">
          <PlayerAvatar
            avatarDataUrl={save.profile.avatarDataUrl}
            playerName={save.profile.name}
            sizeClass="w-10 h-10"
            roundedClass="rounded-lg"
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-100 truncate">
              {save.profile.name}
            </div>
            <div className="text-[11px] font-mono-tabular text-amber-400/90 truncate">
              {t(lang, equippedSkin.nameKey)}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-slate-950 text-slate-100">
      {/* Full-Screen Ancient Castle, Mountains & Atmospheric Lighting Backdrop */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        {!bgError ? (
          <img
            src="/src/assets/images/hero_trials_citadel_1797586315154.jpg"
            alt="Ancient Citadel Environment"
            referrerPolicy="no-referrer"
            onError={() => setBgError(true)}
            className="w-full h-full object-cover object-center opacity-70 dark:opacity-55"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950" />
        )}
        {/* Atmospheric Dark-Fantasy Gradient Vignette */}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/45 to-slate-950/85" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/70" />
      </div>

      {/* AREA A: LEFT SIDEBAR (Fixed on Desktop) */}
      <aside className="hidden lg:block fixed inset-y-0 start-0 w-72 z-30 bg-slate-950/82 backdrop-blur-xl border-e border-amber-500/20 shadow-2xl">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Compact Header Bar + Collapsible Slide-Out Drawer */}
      <header className="lg:hidden relative z-30 flex items-center justify-between gap-3 px-4 py-3 bg-slate-950/85 backdrop-blur-md border-b border-amber-500/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setMobileMenuOpen(true);
            }}
            aria-label={t(lang, 'menuNavigationLabel')}
            className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-amber-400 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display text-base font-extrabold tracking-wider text-amber-400 truncate">
            {t(lang, 'gameTitle')}
          </span>
        </div>

        {save.profile && (
          <button
            type="button"
            onClick={() => navWithSound('missions')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-xs tracking-wide shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {t(lang, 'menuPlay')}
          </button>
        )}
      </header>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full bg-slate-950/95 border-e border-amber-500/25 shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area Offset by Fixed Left Sidebar on Desktop */}
      <main className="relative z-10 lg:ps-72 min-h-[calc(100vh-58px)] lg:min-h-screen flex flex-col justify-between p-4 sm:p-6 lg:p-8 gap-6">
        {/* Top Title Banner & Daily Reward Claimed Toast */}
        <div className="space-y-3">
          {dailyRewardBanner && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-600/95 text-white shadow-lg animate-pop-in">
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                <Gift className="w-5 h-5 shrink-0" />
                <span>{dailyRewardBanner}</span>
              </div>
              <button
                type="button"
                onClick={onDismissDailyBanner}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
                aria-label={t(lang, 'closeBtn')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-wider text-amber-400 drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)]">
                {t(lang, 'gameTitle')}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-200/90 max-w-xl">
                {t(lang, 'gameSubtitle')}
              </p>
            </div>
          </div>
        </div>

        {/* First-Time Profile Creation OR 2-Column Center Character + Player Information Area */}
        {!save.profile ? (
          <div className="my-auto max-w-xl mx-auto w-full bg-white/95 dark:bg-slate-900/92 backdrop-blur-md border border-amber-500/35 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5 animate-pop-in text-slate-900 dark:text-slate-100">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                {t(lang, 'createProfileTitle')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(lang, 'createProfileDesc')}
              </p>
            </div>

            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <input
                type="text"
                maxLength={24}
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={t(lang, 'enterNamePlaceholder')}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-base focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                className="w-full py-3.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base tracking-wide transition-colors cursor-pointer shadow-lg"
              >
                {t(lang, 'createPlayerIdBtn')}
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
            {/* AREA B: CENTER CHARACTER AREA (Largest Visual Focus) */}
            <div className="xl:col-span-7 flex flex-col items-center justify-center relative py-4 min-h-[300px] sm:min-h-[380px]">
              {/* Soft Citadel Halo behind Hero */}
              <div className="absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-amber-500/12 blur-3xl pointer-events-none" />
              <CentralHero skin={equippedSkin} />
            </div>

            {/* AREA C: PLAYER INFORMATION AND PLAY AREA */}
            <div className="xl:col-span-5 space-y-4">
              <div className="bg-white/95 dark:bg-slate-900/88 backdrop-blur-xl border border-slate-200 dark:border-amber-500/25 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5 text-slate-900 dark:text-slate-100">
                {/* Player Identity Row with Uploaded Avatar */}
                <div className="flex items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <PlayerAvatar
                    avatarDataUrl={save.profile.avatarDataUrl}
                    playerName={save.profile.name}
                    sizeClass="w-16 h-16"
                    roundedClass="rounded-xl"
                  />

                  <div className="flex-1 min-w-0 space-y-1">
                    {editingName ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          maxLength={24}
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="px-2.5 py-1 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-36 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                        <button
                          type="button"
                          onClick={handleSaveRename}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {t(lang, 'saveNameBtn')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingName(false)}
                          className="px-2 py-1 text-xs text-slate-500 cursor-pointer"
                        >
                          {t(lang, 'cancelBtn')}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-bold truncate">
                          {save.profile.name}
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setRenameValue(save.profile?.name ?? '');
                            setEditingName(true);
                          }}
                          aria-label={t(lang, 'renameBtn')}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                      {t(lang, 'playerIdLabel')}: {save.profile.id}
                    </div>
                  </div>
                </div>

                {/* Currencies, Lives & Missions Completed Grid */}
                <div className="grid grid-cols-2 gap-3.5">
                  <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-amber-500" />
                      <span>{t(lang, 'goldCoins')}</span>
                    </div>
                    <div className="mt-1 text-xl font-bold font-mono-tabular text-amber-600 dark:text-amber-400">
                      {save.goldCoins}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5 text-sky-500" />
                      <span>{t(lang, 'entryCoins')}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-xl font-bold font-mono-tabular text-sky-600 dark:text-sky-400">
                        {save.entryCoins}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setShowEarnModal(true);
                        }}
                        aria-label={t(lang, 'earnEntryCoinsTitle')}
                        className="w-7 h-7 rounded-lg bg-sky-500 hover:bg-sky-400 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-rose-500" />
                      <span>{t(lang, 'availableLives')}</span>
                    </div>
                    <div className="mt-1 text-xl font-bold font-mono-tabular">
                      {livesCount} / {MAX_LIFE_LIMIT}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Flag className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{t(lang, 'missionsCompleted')}</span>
                    </div>
                    <div className="mt-1 text-xl font-bold font-mono-tabular text-emerald-600 dark:text-emerald-400">
                      {save.completedMissions.length} / 12
                    </div>
                  </div>
                </div>

                {/* Daily Reward Countdown */}
                <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>{t(lang, 'dailyRewardTimer')}</span>
                  </div>
                  <div className="text-base font-bold font-mono-tabular text-amber-600 dark:text-amber-400">
                    {countdownText}
                  </div>
                </div>

                {/* Direct Play Launch Button */}
                <button
                  type="button"
                  onClick={() => navWithSound('missions')}
                  className="w-full py-3.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base tracking-wide flex items-center justify-center gap-2.5 shadow-lg transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  {t(lang, 'menuPlay')}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Earn Entry Coins Modal ("+" button) */}
      {showEarnModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl animate-pop-in space-y-5 text-slate-900 dark:text-slate-100">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">
                  {t(lang, 'earnEntryCoinsTitle')}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {t(lang, 'earnEntryCoinsSubtitle')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEarnModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between">
              <span className="text-sm font-medium">
                {t(lang, 'currentBalance')}
              </span>
              <span className="text-2xl font-bold font-mono-tabular text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                <Ticket className="w-5 h-5" />
                {save.entryCoins}
              </span>
            </div>

            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">
                    {t(lang, 'dailyRewardCardTitle')}
                  </span>
                  <span className="font-mono-tabular text-sm font-bold text-amber-500">
                    {countdownText}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t(lang, 'dailyRewardCardDesc')}
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="font-semibold text-sm">
                  {t(lang, 'replayCompletedCardTitle')}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t(lang, 'replayCompletedCardDesc')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowEarnModal(false);
                    navWithSound('missions');
                  }}
                  className="w-full py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {t(lang, 'goToMissionsBtn')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
