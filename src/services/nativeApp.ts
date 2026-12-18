import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeAndroidApp(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function initNativeAndroidShell(onBackPress: () => boolean): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  void (async () => {
    try {
      await StatusBar.setOverlaysWebView({ overlay: true });
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.hide();
    } catch {
      // Ignore on unsupported devices
    }
    try {
      await SplashScreen.hide({ fadeOutDuration: 350 });
    } catch {
      // Ignore if already hidden
    }
  })();

  let removeListener: (() => Promise<void>) | null = null;
  void CapApp.addListener('backButton', () => {
    const handled = onBackPress();
    if (!handled) {
      void CapApp.exitApp();
    }
  }).then((handle) => {
    removeListener = () => handle.remove();
  });

  return () => {
    if (removeListener) {
      void removeListener();
    }
  };
}
