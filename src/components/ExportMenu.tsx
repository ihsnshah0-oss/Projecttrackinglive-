import { Check, ChevronDown, Download, FileJson, FileSpreadsheet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ExportFormat } from '../utils/boardExport';

interface ExportMenuProps {
  activeCount: number;
  archivedCount: number;
  onExport: (format: ExportFormat) => void;
}

export function ExportMenu({ activeCount, archivedCount, onExport }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [recentFormat, setRecentFormat] = useState<ExportFormat | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleChoose = (format: ExportFormat) => {
    onExport(format);
    setOpen(false);
    setRecentFormat(format);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setRecentFormat(null), 2200);
  };

  const countLabel =
    archivedCount > 0
      ? `Includes ${activeCount} active and ${archivedCount} archived`
      : `Includes ${activeCount} ${activeCount === 1 ? 'task' : 'tasks'}`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Export board"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
      >
        {recentFormat ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            <span className="text-emerald-800">Exported {recentFormat.toUpperCase()}</span>
          </>
        ) : (
          <>
            <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Export</span>
            <ChevronDown className="h-3 w-3 text-slate-400" aria-hidden="true" />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Export format options"
          className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-40"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleChoose('json')}
            className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <FileJson className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900">Export as JSON</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Full backup with subtasks & metadata
              </p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleChoose('csv')}
            className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900">Export as CSV</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Spreadsheet-ready table for Excel & Sheets
              </p>
            </div>
          </button>

          <div className="mt-1 border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-400">
            {countLabel}
          </div>
        </div>
      )}
    </div>
  );
}
