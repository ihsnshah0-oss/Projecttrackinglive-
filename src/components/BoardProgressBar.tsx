interface BoardProgressBarProps {
  total: number;
  done: number;
  inProgress: number;
  blocked: number;
  archived: number;
  wipLimit: number;
  completionPercent: number;
  onFilterBlocked: () => void;
}

export function BoardProgressBar({
  total,
  done,
  inProgress,
  blocked,
  archived,
  wipLimit,
  completionPercent,
  onFilterBlocked,
}: BoardProgressBarProps) {
  const overWip = wipLimit > 0 && inProgress > wipLimit;

  return (
    <div
      aria-label="Board progress summary"
      data-tour="progress-bar"
      className="flex w-full flex-col gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 sm:ml-auto sm:w-fit"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] leading-tight text-slate-600">
        <span className="font-semibold text-slate-900 font-mono tabular-nums">
          {completionPercent}% complete
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-slate-300">
          ·
        </span>
        <span className="font-mono tabular-nums">
          {done} of {total} done
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-slate-300">
          ·
        </span>
        <span className={`font-mono tabular-nums ${overWip ? 'font-semibold text-amber-700' : ''}`}>
          {inProgress}
          {wipLimit > 0 ? `/${wipLimit}` : ''} in progress
          {overWip ? ' (over WIP)' : ''}
        </span>
        {blocked > 0 && (
          <>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">
              ·
            </span>
            <button
              type="button"
              onClick={onFilterBlocked}
              className="font-mono font-semibold text-amber-700 tabular-nums hover:underline cursor-pointer"
            >
              {blocked} blocked
            </button>
          </>
        )}
        {archived > 0 && (
          <>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">
              ·
            </span>
            <span className="font-mono text-slate-500 tabular-nums">
              {archived} archived
            </span>
          </>
        )}
      </div>

      {/* Hairline progress track spanning cleanly beneath the stats */}
      <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          role="progressbar"
          aria-valuenow={completionPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${completionPercent}% of active tasks completed`}
          style={{ width: `${completionPercent}%` }}
          className="h-full rounded-full bg-emerald-700 transition-[width] duration-200"
        />
      </div>
    </div>
  );
}
