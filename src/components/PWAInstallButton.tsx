import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-light-primary hover:bg-light-primary-container text-light-on-primary font-label text-label-sm whitespace-nowrap shrink-0 transition-colors"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm whitespace-nowrap shrink-0 hover:bg-light-surface-container-low"
        >
          <Share className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Install</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
                <br />
                3. Tap <strong>Add</strong> to launch SnapCatalog as a full-screen app.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[42px] w-full rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
