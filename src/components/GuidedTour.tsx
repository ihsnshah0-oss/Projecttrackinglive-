import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Compass, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SYNCBOARD_TOUR_STEPS, clampTourStepIndex } from '../utils/tour';

interface GuidedTourProps {
  open: boolean;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function GuidedTour({ open, stepIndex, onStepChange, onClose }: GuidedTourProps) {
  const safeIndex = clampTourStepIndex(stepIndex);
  const step = SYNCBOARD_TOUR_STEPS[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === SYNCBOARD_TOUR_STEPS.length - 1;

  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  useEffect(() => {
    if (!open) return;

    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
      if (!el) {
        setRect(null);
        return;
      }
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) {
        setRect(null);
        return;
      }
      const pad = 6;
      setRect({
        top: Math.max(4, box.top - pad),
        left: Math.max(4, box.left - pad),
        width: Math.min(window.innerWidth - 8, box.width + pad * 2),
        height: Math.min(window.innerHeight - 8, box.height + pad * 2),
      });
    };

    const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
    if (el) {
      const box = el.getBoundingClientRect();
      const headerClearance = 68;
      const isOutOfView = box.top < headerClearance || box.bottom > window.innerHeight - 16;
      if (isOutOfView && box.height < window.innerHeight - headerClearance) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    }
    const raf = window.requestAnimationFrame(measure);
    const t1 = window.setTimeout(measure, 160);
    const t2 = window.setTimeout(measure, 360);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, step.target]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isLast) onClose();
        else onStepChange(safeIndex + 1);
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault();
        onStepChange(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, safeIndex, isFirst, isLast, onClose, onStepChange]);

  // Compute safe popover coordinates that never clip outside viewport
  const cardWidth = Math.min(370, viewport.w - 24);
  const estimatedHeight = 250;
  let cardTop = Math.max(16, Math.round((viewport.h - estimatedHeight) / 2));
  let cardLeft = Math.round((viewport.w - cardWidth) / 2);

  if (rect && viewport.w >= 640) {
    const spaceBelow = viewport.h - (rect.top + rect.height);
    const spaceAbove = rect.top;
    if (rect.height > viewport.h * 0.52) {
      // Tall target (e.g. columns grid): float cleanly near upper center
      cardTop = Math.max(88, Math.round(viewport.h * 0.28));
      cardLeft = Math.round((viewport.w - cardWidth) / 2);
    } else if (spaceBelow >= estimatedHeight + 18) {
      cardTop = rect.top + rect.height + 14;
      cardLeft = rect.left + rect.width / 2 - cardWidth / 2;
    } else if (spaceAbove >= estimatedHeight + 18) {
      cardTop = rect.top - estimatedHeight - 14;
      cardLeft = rect.left + rect.width / 2 - cardWidth / 2;
    } else {
      cardTop = Math.max(16, viewport.h - estimatedHeight - 20);
      cardLeft = Math.round((viewport.w - cardWidth) / 2);
    }
    cardLeft = Math.max(16, Math.min(cardLeft, viewport.w - cardWidth - 16));
    cardTop = Math.max(16, Math.min(cardTop, viewport.h - estimatedHeight - 16));
  } else if (viewport.w < 640) {
    // Mobile: dock cleanly near the bottom so the board stays readable above
    cardTop = Math.max(16, viewport.h - estimatedHeight - 16);
    cardLeft = 12;
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] pointer-events-none"
          aria-live="polite"
        >
          {/* Dimmed backdrop */}
          <motion.div
            key="tour-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="pointer-events-auto fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
          />

          {/* Glowing neon spotlight frame around active target */}
          {rect && (
            <motion.div
              key="tour-spotlight"
              aria-hidden="true"
              initial={false}
              animate={{
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height,
              }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="pointer-events-none fixed z-[71] rounded-2xl rb-tour-spotlight"
            />
          )}

          {/* Guided tour popover card */}
          <motion.div
            key={`tour-card-${step.id}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="guided-tour-title"
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            style={{ top: cardTop, left: cardLeft, width: cardWidth }}
            className="pointer-events-auto fixed z-[72] rounded-2xl border border-slate-200 bg-white p-5 rb-surface-elevated rb-tour-card"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB] rb-accent-badge">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-medium text-slate-500 tabular-nums">
                    Step {safeIndex + 1} of {SYNCBOARD_TOUR_STEPS.length}
                  </p>
                  <h2
                    id="guided-tour-title"
                    className="text-sm font-semibold text-slate-900 leading-tight"
                  >
                    {step.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close guided tour"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {step.description}
            </p>

            {step.tip && (
              <p className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 leading-snug">
                {step.tip}
              </p>
            )}

            {/* Progress dots */}
            <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-1.5" role="group" aria-label="Tour steps">
                {SYNCBOARD_TOUR_STEPS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to step ${idx + 1}: ${s.title}`}
                    onClick={() => onStepChange(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === safeIndex
                        ? 'w-5 bg-[#2563EB] rb-tour-dot-active'
                        : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  Skip
                </button>
                {!isFirst && (
                  <button
                    type="button"
                    onClick={() => onStepChange(safeIndex - 1)}
                    aria-label="Previous tour step"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => (isLast ? onClose() : onStepChange(safeIndex + 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#2563EB] px-3 text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                >
                  {isLast ? 'Finish' : 'Next'}
                  {!isLast && <ArrowRight className="h-3 w-3" aria-hidden="true" />}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
