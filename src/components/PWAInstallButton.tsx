import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  const handleInstallClick = async () => {
    const accepted = await install();
    if (accepted) setJustInstalled(true);
  };

  if (variant === 'compact') {
    if (isInstalled) return null;

    if (isInstallable) {
      return (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Install App
        </button>
      );
    }

    if (isIOS) {
      return (
        <>
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Share className="h-3.5 w-3.5" aria-hidden="true" />
            Install on iOS
          </button>
          {showGuide && <InstallGuideModal isIOS onClose={() => setShowGuide(false)} />}
        </>
      );
    }

    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <Smartphone className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          How to install
        </button>
        {showGuide && <InstallGuideModal isIOS={false} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  // Card variant for the Android Widget Studio
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <img
          src="/pwa-192x192.png"
          alt="SyncBoard app icon"
          className="h-11 w-11 shrink-0 rounded-xl border border-slate-200"
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-slate-900">Install SyncBoard</h3>
          <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
            Pin SyncBoard to your Android home screen with offline shell caching and quick-add launcher shortcuts.
          </p>
        </div>
      </div>

      <div className="mt-3.5">
        {isInstalled || justInstalled ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            SyncBoard is installed as a standalone app.
          </div>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Install App
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Smartphone className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
            {isIOS ? 'Add to iPhone Home Screen' : 'Add to Android Home Screen'}
          </button>
        )}
      </div>

      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </div>
  );
}

function InstallGuideModal({ isIOS, onClose }: { isIOS: boolean; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-install-guide-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="pwa-install-guide-title" className="text-base font-semibold text-slate-900">
              {isIOS ? 'Install on iPhone / iPad' : 'Install on Android'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Follow these steps in your mobile browser to launch SyncBoard full screen.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install guide"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-4 space-y-2.5 text-xs text-slate-700 leading-relaxed">
          {isIOS ? (
            <>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 font-mono text-[11px] font-semibold text-[#2563EB]">
                  1
                </span>
                <span>
                  Open SyncBoard in Safari and tap the <strong>Share</strong> button.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 font-mono text-[11px] font-semibold text-[#2563EB]">
                  2
                </span>
                <span>
                  Scroll down and choose <strong>Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 font-mono text-[11px] font-semibold text-[#2563EB]">
                  3
                </span>
                <span>
                  Tap <strong>Add</strong> to keep SyncBoard on your home screen.
                </span>
              </li>
            </>
          ) : (
            <>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 font-mono text-[11px] font-semibold text-[#2563EB]">
                  1
                </span>
                <span>
                  Open this page in Chrome on Android and tap the <strong>⋮ menu</strong>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 font-mono text-[11px] font-semibold text-[#2563EB]">
                  2
                </span>
                <span>
                  Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 font-mono text-[11px] font-semibold text-[#2563EB]">
                  3
                </span>
                <span>
                  Long-press the SyncBoard icon anytime for <strong>Widget Preview</strong> or <strong>Quick Add</strong> shortcuts.
                </span>
              </li>
            </>
          )}
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#2563EB] text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
