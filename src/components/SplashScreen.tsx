import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';

interface SplashScreenProps {
  authReady: boolean;
  durationMs?: number;
  onComplete: () => void;
}

export function SplashScreen({
  authReady,
  durationMs = 2000,
  onComplete,
}: SplashScreenProps) {
  const [elapsedDone, setElapsedDone] = useState(false);
  const [reducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const effectiveMs = reducedMotion ? Math.min(durationMs, 500) : durationMs;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setElapsedDone(true);
    }, effectiveMs);
    return () => window.clearTimeout(timer);
  }, [effectiveMs]);

  useEffect(() => {
    if (elapsedDone && authReady) {
      onComplete();
    }
  }, [elapsedDone, authReady, onComplete]);

  return (
    <motion.div
      data-testid="splash-screen"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: reducedMotion ? 0.1 : 0.28, ease: 'easeOut' } }}
      role="status"
      aria-live="polite"
      aria-label="Loading SyncBoard"
      className="rb-app-shell fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 select-none"
    >
      <motion.div
        initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.9, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0.1 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
      >
        <div className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-[26px] sm:h-28 sm:w-28 rb-surface-elevated">
          <img
            src="/icon.svg"
            alt="SyncBoard logo"
            width={112}
            height={112}
            className="h-full w-full rounded-[26px]"
          />
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          SyncBoard
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Your boards, ready in a moment
        </p>

        <div
          aria-hidden="true"
          className="mt-7 h-1 w-44 overflow-hidden rounded-full bg-slate-200/70"
        >
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: Math.max(0.35, effectiveMs / 1000 - 0.12),
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{ transformOrigin: '0% 50%' }}
            className="h-full w-full rounded-full bg-gradient-to-r from-[#00f0ff] via-[#e040fb] to-[#00ff9d]"
          />
        </div>
      </motion.div>
    </motion.div>
  );
}
