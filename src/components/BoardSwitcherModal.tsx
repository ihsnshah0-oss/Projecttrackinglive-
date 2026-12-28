import { Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { BoardRef, LinkAccess } from '../types/board';
import { FIELD_LIMITS } from '../types/board';
import { validateBoardTitle } from '../utils/boardLogic';

interface BoardSwitcherModalProps {
  open: boolean;
  boardRefs: BoardRef[];
  activeBoardId: string | null;
  isLocalMode?: boolean;
  onClose: () => void;
  onSelectBoard: (boardId: string) => void;
  onDeleteBoard?: (boardId: string) => void;
  onCreateBoard: (input: {
    title: string;
    description: string;
    linkAccess: LinkAccess;
    seedSamples: boolean;
  }) => Promise<void>;
}

export function BoardSwitcherModal({
  open,
  boardRefs,
  activeBoardId,
  isLocalMode = false,
  onClose,
  onSelectBoard,
  onDeleteBoard,
  onCreateBoard,
}: BoardSwitcherModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [linkAccess, setLinkAccess] = useState<LinkAccess>('open');
  const [seedSamples, setSeedSamples] = useState(!isLocalMode);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErr = validateBoardTitle(title);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreateBoard({
        title: title.trim(),
        description: description.trim(),
        linkAccess,
        seedSamples,
      });
      setTitle('');
      setDescription('');
      setLinkAccess('open');
      setSeedSamples(true);
      onClose();
    } catch {
      setError('Could not create board. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="boards-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="boards-modal-title" className="text-base font-semibold text-slate-900">
            Your boards
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close boards dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {boardRefs.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-600">Switch board</p>
              <ul className="max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {boardRefs.map((ref) => {
                  const isCurrent = ref.boardId === activeBoardId;
                  return (
                    <li key={ref.boardId} className="flex items-center">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBoard(ref.boardId);
                          onClose();
                        }}
                        className={`flex flex-1 items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-50/70 font-semibold text-[#2563EB]'
                            : 'text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{ref.title}</span>
                        <span className="ml-3 text-xs font-normal text-slate-500 capitalize shrink-0">
                          {isLocalMode ? 'Local' : ref.role}
                        </span>
                      </button>
                      {isLocalMode && onDeleteBoard && boardRefs.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteBoard(ref.boardId)}
                          aria-label={`Delete local board "${ref.title}"`}
                          title="Delete local board"
                          className="mr-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-200 pt-4">
            <p className="text-xs font-medium text-slate-700">Create a new board</p>
            <div>
              <label htmlFor="new-board-title" className="sr-only">
                Board name
              </label>
              <input
                id="new-board-title"
                type="text"
                maxLength={FIELD_LIMITS.boardTitleMax}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Board name (e.g. Q2 Roadmap)"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
            <div>
              <label htmlFor="new-board-desc" className="sr-only">
                Board description
              </label>
              <input
                id="new-board-desc"
                type="text"
                maxLength={FIELD_LIMITS.boardDescriptionMax}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description (optional)"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={seedSamples}
                onChange={(e) => setSeedSamples(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              Start with sample tasks to get going quickly
            </label>
            <div className="flex items-center justify-between pt-1">
              {isLocalMode ? (
                <span className="text-[11px] text-slate-500">Saved locally in this browser</span>
              ) : (
                <select
                  aria-label="Default link sharing access"
                  value={linkAccess}
                  onChange={(e) => setLinkAccess(e.target.value as LinkAccess)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="open">Anyone with link can update</option>
                  <option value="restricted">Members only</option>
                </select>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {submitting ? 'Creating...' : 'Create board'}
              </button>
            </div>
            {error && (
              <p role="alert" className="text-xs text-red-700">
                {error}
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
