import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

/**
 * In-app PWA installation control mounted in the workspace header.
 * Automatically hides when already running in standalone mode.
 */
export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install Taskflow app"
        title="Install Taskflow for offline access"
        className="liquid-btn inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-indigo-300"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install Taskflow on iOS"
          title="Install on iPhone or iPad"
          className="liquid-btn inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 dark:text-slate-200"
        >
          <Smartphone className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <span className="hidden sm:inline">Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] dark:bg-slate-950/75"
              onClick={() => setShowIOSGuide(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="ios-install-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Install Taskflow on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close installation guide"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <li>
                  1. Tap the <strong className="font-semibold text-slate-900 dark:text-white">Share</strong> button in Safari&rsquo;s toolbar.
                </li>
                <li>
                  2. Scroll down and tap{' '}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    Add to Home Screen
                  </strong>
                  .
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="liquid-btn mt-5 inline-flex min-h-[40px] w-full items-center justify-center px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

/**
 * Non-intrusive connectivity indicator shown when offline so users know
 * edits are queued locally via Firestore persistentLocalCache.
 */
export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-300/80 bg-amber-50/95 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-lg backdrop-blur-md dark:border-amber-700/70 dark:bg-amber-950/90 dark:text-amber-200"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <span>Offline mode — changes queued locally and will sync automatically.</span>
    </div>
  );
}
