import { registerSW } from 'virtual:pwa-register';

// Register service worker with auto-update in supported environments
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onNeedRefresh() {
        console.log('New PWA version available');
      },
      onOfflineReady() {
        console.log('App ready to work offline');
      },
    });
  } catch (err) {
    console.warn('SW registration bypassed:', err);
  }
}
