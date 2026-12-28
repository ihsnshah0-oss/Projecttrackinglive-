import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Compass, Loader2, SquarePlus, X } from 'lucide-react';
import { useEffect } from 'react';

interface WelcomeModalProps {
  open: boolean;
  signingIn: boolean;
  authError: string | null;
  hasSharedBoardLink?: boolean;
  canDismiss?: boolean;
  onDismiss?: () => void;
  onSignInGoogle: () => void;
  onContinueFresh: () => void;
  onExploreDemo: () => void;
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.4 14.7 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.4-1.1 2.5-2.2 3.2l3.4 2.6c2-1.8 2.4-4.5 2.4-8.1z"
      />
      <path
        fill="#FBBC05"
        d="M6 12c0-.7.1-1.3.3-1.9L2.9 7.5C2.3 8.9 2 10.4 2 12s.3 3.1.9 4.5l3.4-2.6c-.2-.6-.3-1.2-.3-1.9z"
      />
      <path
        fill="#34A853"
        d="M12 21.5c2.7 0 4.9-.9 6.6-2.4l-3.4-2.6c-.9.6-2 .9-3.2.9-2.6 0-4.8-1.7-5.6-4.1l-3.4 2.6c1.7 3.4 5.1 5.6 9 5.6z"
      />
    </svg>
  );
}

export function WelcomeModal({
  open,
  signingIn,
  authError,
  hasSharedBoardLink = false,
  canDismiss = false,
  onDismiss,
  onSignInGoogle,
  onContinueFresh,
  onExploreDemo,
}: WelcomeModalProps) {
  useEffect(() => {
    if (!open || !canDismiss || !onDismiss) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, canDismiss, onDismiss]);

  if (!open) return null;

  return (
    <motion.div
      data-testid="welcome-modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={canDismiss ? onDismiss : undefined}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 p-4"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-modal-title"
        data-testid="welcome-modal"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 rb-surface-elevated"
      >
        {canDismiss && onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close welcome modal"
            className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <div className="flex flex-col items-center text-center">
          <img
            src="/icon.svg"
            alt="SyncBoard logo"
            width={56}
            height={56}
            className="mb-4 h-14 w-14 rounded-2xl"
          />
          <h1
            id="welcome-modal-title"
            className="text-2xl font-bold tracking-tight text-slate-900"
            style={{ textWrap: 'balance' }}
          >
            Welcome to SyncBoard
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            {hasSharedBoardLink
              ? 'Sign in with Google to open the shared board, or start locally right away.'
              : 'Choose how you want to start your workspace.'}
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-left text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {/* Option 1: Sign in with Google */}
          <button
            type="button"
            data-testid="welcome-option-google"
            disabled={signingIn}
            onClick={onSignInGoogle}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl bg-[#2563EB] px-4 py-3 text-left text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-65 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white">
                {signingIn ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" aria-hidden="true" />
                ) : (
                  <GoogleMark />
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">
                  {signingIn ? 'Signing in...' : 'Sign in with Google'}
                </span>
                <span className="block text-[11px] text-blue-100">
                  Sync across devices &amp; share live boards
                </span>
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
          </button>

          {/* Option 2: Fresh blank local board */}
          <button
            type="button"
            data-testid="welcome-option-fresh"
            onClick={onContinueFresh}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-slate-900 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                <SquarePlus className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">Continue with a fresh board</span>
                <span className="block text-[11px] text-slate-500">
                  Empty canvas — saved automatically in this browser
                </span>
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          </button>

          {/* Option 3: Explore pre-filled demo version */}
          <button
            type="button"
            data-testid="welcome-option-demo"
            onClick={onExploreDemo}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-slate-900 hover:border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">Explore demo version</span>
                <span className="block text-[11px] text-slate-500">
                  Pre-filled sample tasks &amp; guided tour
                </span>
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
