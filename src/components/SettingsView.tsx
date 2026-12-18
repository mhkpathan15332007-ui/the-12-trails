import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  RotateCcw,
  Languages,
} from 'lucide-react';
import { GameSettings } from '../types/game';
import { t } from '../i18n/translations';
import { soundEngine } from '../services/audio';

interface SettingsViewProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetSettings: () => void;
  onBack: () => void;
  backLabel?: string;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetSettings,
  onBack,
  backLabel,
}) => {
  const lang = settings.language;
  const [isFullscreen, setIsFullscreen] = useState(
    Boolean(typeof document !== 'undefined' && document.fullscreenElement)
  );
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    soundEngine.playClick();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked by iframe policy
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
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
          {backLabel ?? t(lang, 'backToMenu')}
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'settingsTitle')}
        </h1>
      </div>

      {/* Appearance */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'appearanceSection')}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onUpdateSettings({ theme: 'dark' });
            }}
            className={`py-3 px-4 rounded-xl border-2 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              settings.theme === 'dark'
                ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Moon className="w-4 h-4" />
            {t(lang, 'themeDark')}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onUpdateSettings({ theme: 'light' });
            }}
            className={`py-3 px-4 rounded-xl border-2 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              settings.theme === 'light'
                ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Sun className="w-4 h-4" />
            {t(lang, 'themeLight')}
          </button>
        </div>
      </section>

      {/* Sound */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'soundSection')}
        </h2>

        {/* BGM */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t(lang, 'bgmLabel')}
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onUpdateSettings({ musicEnabled: !settings.musicEnabled });
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                settings.musicEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {settings.musicEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {settings.musicEnabled ? t(lang, 'onLabel') : t(lang, 'offLabel')}
            </button>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400 w-28">
              {t(lang, 'bgmVolume')}
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.musicVolume * 100)}
              onChange={(e) =>
                onUpdateSettings({ musicVolume: Number(e.target.value) / 100 })
              }
              className="flex-1 accent-amber-500 cursor-pointer"
            />
            <span className="text-xs font-mono-tabular w-10 text-end text-slate-600 dark:text-slate-300">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>
        </div>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* SFX */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t(lang, 'sfxLabel')}
            </span>
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({ sfxEnabled: !settings.sfxEnabled });
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                settings.sfxEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {settings.sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {settings.sfxEnabled ? t(lang, 'onLabel') : t(lang, 'offLabel')}
            </button>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400 w-28">
              {t(lang, 'sfxVolume')}
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) => {
                onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 });
              }}
              onMouseUp={() => soundEngine.playClick()}
              onTouchEnd={() => soundEngine.playClick()}
              className="flex-1 accent-amber-500 cursor-pointer"
            />
            <span className="text-xs font-mono-tabular w-10 text-end text-slate-600 dark:text-slate-300">
              {Math.round(settings.sfxVolume * 100)}%
            </span>
          </div>
        </div>
      </section>

      {/* Display & Language */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'otherSection')}
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {t(lang, 'fullscreenLabel')}
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            {isFullscreen ? t(lang, 'exitFullscreen') : t(lang, 'enterFullscreen')}
          </button>
        </div>

        <hr className="border-slate-200 dark:border-slate-800" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <Languages className="w-4 h-4 text-amber-500" />
            {t(lang, 'languageLabel')}
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onUpdateSettings({ language: 'en' });
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                settings.language === 'en'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onUpdateSettings({ language: 'ur' });
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                settings.language === 'ur'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              اردو (Urdu)
            </button>
          </div>
        </div>
      </section>

      {/* Reset Settings */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setConfirmReset(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          {t(lang, 'resetSettingsBtn')}
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-bold text-xs cursor-pointer"
        >
          {backLabel ?? t(lang, 'backToMenu')}
        </button>
      </div>

      {confirmReset && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 animate-pop-in">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {t(lang, 'resetSettingsBtn')}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t(lang, 'resetSettingsConfirm')}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                {t(lang, 'cancelBtn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetSettings();
                  setConfirmReset(false);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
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
