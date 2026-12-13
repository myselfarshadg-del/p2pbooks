import React, { useState } from 'react';
import { Download, MonitorDown, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Download PWA app"
        className="r-surface r-border eink-bordered inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[var(--r-surface-alt)] focus-visible:ring-2 focus-visible:ring-[var(--r-primary)]"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="r-bg r-border eink-bordered w-full max-w-sm rounded-xl border p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                {isIOS ? (
                  <Share className="h-5 w-5 text-[var(--r-primary)]" aria-hidden="true" />
                ) : (
                  <MonitorDown className="h-5 w-5 text-[var(--r-primary)]" aria-hidden="true" />
                )}
                <h3 id="pwa-install-title" className="text-base font-semibold">
                  Install Readest App
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="r-muted flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[var(--r-surface)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="r-muted mt-4 space-y-2 text-sm leading-relaxed">
                <li>1. Tap the Share button in Safari's toolbar.</li>
                <li>2. Scroll down and tap Add to Home Screen.</li>
                <li>3. Launch Readest anytime offline from your home screen.</li>
              </ol>
            ) : (
              <ol className="r-muted mt-4 space-y-2 text-sm leading-relaxed">
                <li>1. Open your browser's address bar install icon or menu (⋮).</li>
                <li>2. Choose Install Readest or Add to Home Screen.</li>
                <li>3. Readest will install as a standalone offline app with synced books.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="r-contrast-btn mt-5 w-full rounded-lg py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
