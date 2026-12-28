import { FileJson, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { ColumnDef, TaskCategory } from '../types/board';
import { parseBoardImport, type ParsedBoardImport } from '../utils/boardImport';

interface ImportModalProps {
  open: boolean;
  boardId: string;
  columns: ColumnDef[];
  categories: TaskCategory[];
  creatorUid: string;
  creatorName: string;
  allowCreateNewBoard: boolean;
  onClose: () => void;
  onImportTasks: (
    parsed: ParsedBoardImport,
    mode: 'merge' | 'new_board'
  ) => Promise<void> | void;
}

export function ImportModal({
  open,
  boardId,
  columns,
  categories,
  creatorUid,
  creatorName,
  allowCreateNewBoard,
  onClose,
  onImportTasks,
}: ImportModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [filename, setFilename] = useState<string>('');
  const [parsed, setParsed] = useState<ParsedBoardImport | null>(null);
  const [mode, setMode] = useState<'merge' | 'new_board'>('merge');
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFilename('');
    setParsed(null);
    setMode('merge');
    setError(null);
    setImporting(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFilename(file.name);
    try {
      const content = await file.text();
      const result = parseBoardImport(
        content,
        file.name,
        boardId,
        columns,
        categories,
        creatorUid,
        creatorName
      );
      setParsed(result);
    } catch (err) {
      setParsed(null);
      setError(err instanceof Error ? err.message : 'Could not parse file.');
    }
  };

  const handleConfirm = async () => {
    if (!parsed) return;
    setImporting(true);
    setError(null);
    try {
      await onImportTasks(parsed, mode);
      onClose();
    } catch {
      setError('Could not import tasks. Please try again.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Upload className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
            <div>
              <h2 id="import-modal-title" className="text-base font-semibold text-slate-900">
                Import backup
              </h2>
              <p className="text-xs text-slate-500">
                Restore a SyncBoard JSON backup or CSV task export.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Upload className="h-6 w-6 text-[#2563EB]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              {filename || 'Choose a .json or .csv file'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports subtasks, due dates, custom columns, templates &amp; recurrence.
            </p>
          </button>

          {parsed && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div className="flex items-center gap-2 text-slate-800 font-semibold">
                {parsed.format === 'json' ? (
                  <FileJson className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                )}
                <span>Ready to import {parsed.format.toUpperCase()}</span>
              </div>
              <p className="text-slate-600">
                {parsed.tasks.length} {parsed.tasks.length === 1 ? 'task' : 'tasks'}
                {parsed.columns ? ` · ${parsed.columns.length} columns` : ''}
                {parsed.categories ? ` · ${parsed.categories.length} categories` : ''}
                {parsed.templates.length > 0 ? ` · ${parsed.templates.length} templates` : ''}
              </p>

              {parsed.warnings.length > 0 && (
                <p className="text-amber-700">
                  {parsed.warnings.length} row(s) skipped due to missing titles.
                </p>
              )}

              {allowCreateNewBoard && (
                <div className="flex flex-col gap-2 pt-1">
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="import-mode"
                      checked={mode === 'merge'}
                      onChange={() => setMode('merge')}
                      className="text-[#2563EB]"
                    />
                    Add tasks into this board
                  </label>
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="import-mode"
                      checked={mode === 'new_board'}
                      onChange={() => setMode('new_board')}
                      className="text-[#2563EB]"
                    />
                    Create a new board
                    {parsed.boardTitle ? ` ("${parsed.boardTitle}")` : ''}
                  </label>
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!parsed || importing}
            onClick={() => void handleConfirm()}
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-45 cursor-pointer"
          >
            {importing ? 'Importing...' : mode === 'new_board' ? 'Create & import' : 'Import tasks'}
          </button>
        </div>
      </div>
    </div>
  );
}
