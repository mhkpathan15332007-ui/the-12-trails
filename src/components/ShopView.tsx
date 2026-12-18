import React, { useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Heart,
  Shield,
  Zap,
  Magnet,
  Check,
} from 'lucide-react';
import { SaveState, SkinId } from '../types/game';
import { t } from '../i18n/translations';
import { getStartingLives, MAX_LIFE_LIMIT, SKINS } from '../services/storage';
import { soundEngine } from '../services/audio';
import { PlayerAvatar } from './PlayerAvatar';

interface ShopViewProps {
  save: SaveState;
  onBuyLife: (amount: number, price: number) => boolean;
  onBuyShield: (price: number) => boolean;
  onBuySwift: (price: number) => boolean;
  onBuyMagnet: (price: number) => boolean;
  onBuyOrEquipSkin: (skinId: SkinId, price: number) => boolean;
  onBack: () => void;
}

export const ShopView: React.FC<ShopViewProps> = ({
  save,
  onBuyLife,
  onBuyShield,
  onBuySwift,
  onBuyMagnet,
  onBuyOrEquipSkin,
  onBack,
}) => {
  const lang = save.settings.language;
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const currentLives = getStartingLives(save);
  const atMaxLives = currentLives >= MAX_LIFE_LIMIT;

  const showNotice = (text: string, ok: boolean) => {
    setNotice({ text, ok });
    window.setTimeout(() => setNotice(null), 2400);
  };

  const handleLifePurchase = (amount: number, price: number) => {
    if (atMaxLives) {
      showNotice(t(lang, 'maxLivesReached'), false);
      return;
    }
    if (save.goldCoins < price) {
      showNotice(t(lang, 'notEnoughGold'), false);
      return;
    }
    if (onBuyLife(amount, price)) {
      soundEngine.playPurchase();
      showNotice(t(lang, 'purchaseSuccess'), true);
    }
  };

  const handlePowerUpPurchase = (price: number, action: () => boolean) => {
    if (save.goldCoins < price) {
      showNotice(t(lang, 'notEnoughGold'), false);
      return;
    }
    if (action()) {
      soundEngine.playPurchase();
      showNotice(t(lang, 'purchaseSuccess'), true);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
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
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            {t(lang, 'shopTitle')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t(lang, 'shopSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono-tabular text-sm">
          {save.profile && (
            <>
              <PlayerAvatar
                avatarDataUrl={save.profile.avatarDataUrl}
                playerName={save.profile.name}
                sizeClass="w-7 h-7"
                roundedClass="rounded-lg"
              />
              <span className="text-slate-300 dark:text-slate-700">|</span>
            </>
          )}
          <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold">
            <Coins className="w-4 h-4" />
            {save.goldCoins}
          </span>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-bold">
            <Heart className="w-4 h-4 fill-current" />
            {currentLives}/{MAX_LIFE_LIMIT}
          </span>
        </div>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-xl border text-sm font-semibold animate-pop-in ${
            notice.ok
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/40 text-rose-700 dark:text-rose-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Lives & Shield Section */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'shopLivesSection')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* +1 Life */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Heart className="w-6 h-6 text-rose-500 fill-rose-500" />
                <span className="text-sm font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                  40 {t(lang, 'goldCoins')}
                </span>
              </div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                {t(lang, 'shopItem_life1_name')}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t(lang, 'shopItem_life1_desc')}
              </p>
            </div>
            <button
              type="button"
              disabled={atMaxLives || save.goldCoins < 40}
              onClick={() => handleLifePurchase(1, 40)}
              className="w-full py-2 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {atMaxLives ? t(lang, 'maxLivesReached') : t(lang, 'buyBtn')}
            </button>
          </div>

          {/* Life Pack +2 */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
                  <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
                </div>
                <span className="text-sm font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                  75 {t(lang, 'goldCoins')}
                </span>
              </div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                {t(lang, 'shopItem_lifePack_name')}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t(lang, 'shopItem_lifePack_desc')}
              </p>
            </div>
            <button
              type="button"
              disabled={atMaxLives || save.goldCoins < 75}
              onClick={() => handleLifePurchase(2, 75)}
              className="w-full py-2 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {atMaxLives ? t(lang, 'maxLivesReached') : t(lang, 'buyBtn')}
            </button>
          </div>

          {/* Protective Shield */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Shield className="w-6 h-6 text-sky-500" />
                <span className="text-sm font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                  50 {t(lang, 'goldCoins')}
                </span>
              </div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                {t(lang, 'shopItem_shield_name')}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t(lang, 'shopItem_shield_desc')}
              </p>
              <div className="text-xs font-mono-tabular text-sky-600 dark:text-sky-400">
                {t(lang, 'ownedLabel')}: {save.powerUps.shields} / 3
              </div>
            </div>
            <button
              type="button"
              disabled={save.powerUps.shields >= 3 || save.goldCoins < 50}
              onClick={() => handlePowerUpPurchase(50, () => onBuyShield(50))}
              className="w-full py-2 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {t(lang, 'buyBtn')}
            </button>
          </div>
        </div>
      </section>

      {/* Temporary Power-Ups */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'shopPowerUpsSection')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-emerald-500" />
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  {t(lang, 'shopItem_swift_name')}
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t(lang, 'shopItem_swift_desc')}
              </p>
              <div className="text-xs font-mono-tabular text-emerald-600 dark:text-emerald-400">
                {t(lang, 'ownedLabel')}: {save.powerUps.swiftBootsCharges}
              </div>
            </div>
            <div className="text-end shrink-0 space-y-2">
              <div className="text-xs font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                45 {t(lang, 'goldCoins')}
              </div>
              <button
                type="button"
                disabled={save.goldCoins < 45}
                onClick={() => handlePowerUpPurchase(45, () => onBuySwift(45))}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {t(lang, 'buyBtn')}
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Magnet className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  {t(lang, 'shopItem_magnet_name')}
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t(lang, 'shopItem_magnet_desc')}
              </p>
              <div className="text-xs font-mono-tabular text-amber-600 dark:text-amber-400">
                {t(lang, 'ownedLabel')}: {save.powerUps.coinMagnetCharges}
              </div>
            </div>
            <div className="text-end shrink-0 space-y-2">
              <div className="text-xs font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                55 {t(lang, 'goldCoins')}
              </div>
              <button
                type="button"
                disabled={save.goldCoins < 55}
                onClick={() => handlePowerUpPurchase(55, () => onBuyMagnet(55))}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {t(lang, 'buyBtn')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Skins & Colors */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'shopSkinsSection')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SKINS.map((skin) => {
            const owned = save.ownedSkins.includes(skin.id);
            const equipped = save.selectedSkin === skin.id;

            return (
              <div
                key={skin.id}
                className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                  equipped
                    ? 'border-emerald-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  {/* Live Character Swatch Preview */}
                  <div
                    className="w-12 h-12 rounded-xl shrink-0 border border-slate-300 dark:border-slate-700 flex items-center justify-center relative overflow-hidden"
                    style={{ backgroundColor: skin.bodyColor }}
                  >
                    <div
                      className="w-6 h-7 rounded-t-md"
                      style={{
                        backgroundColor: skin.cloakColor,
                        borderBottom: `3px solid ${skin.trimColor}`,
                      }}
                    />
                    <div
                      className="absolute top-2.5 w-7 h-1.5 rounded-full"
                      style={{ backgroundColor: skin.scarfColor }}
                    />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-bold text-slate-900 dark:text-slate-100">
                      {t(lang, skin.nameKey)}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {t(lang, skin.descKey)}
                    </p>
                    {!owned && (
                      <div className="text-xs font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                        {skin.price} {t(lang, 'goldCoins')}
                      </div>
                    )}
                  </div>
                </div>

                {equipped ? (
                  <div className="w-full py-2 px-4 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    {t(lang, 'equippedLabel')}
                  </div>
                ) : owned ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onBuyOrEquipSkin(skin.id, 0);
                    }}
                    className="w-full py-2 px-4 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer"
                  >
                    {t(lang, 'equipBtn')}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={save.goldCoins < skin.price}
                    onClick={() => {
                      if (save.goldCoins < skin.price) {
                        showNotice(t(lang, 'notEnoughGold'), false);
                        return;
                      }
                      if (onBuyOrEquipSkin(skin.id, skin.price)) {
                        soundEngine.playPurchase();
                        showNotice(t(lang, 'purchaseSuccess'), true);
                      }
                    }}
                    className="w-full py-2 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {t(lang, 'buyBtn')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
