import { Check, Copy, Globe, Lock, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Board, BoardMember, LinkAccess } from '../types/board';
import { Avatar } from './Avatar';

interface ShareModalProps {
  open: boolean;
  board: Board;
  members: BoardMember[];
  shareUrl: string;
  isPreviewMode: boolean;
  isOwner: boolean;
  onClose: () => void;
  onUpdateLinkAccess: (access: LinkAccess) => Promise<void> | void;
  onSignIn: () => void;
}

export function ShareModal({
  open,
  board,
  members,
  shareUrl,
  isPreviewMode,
  isOwner,
  onClose,
  onUpdateLinkAccess,
  onSignIn,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback selection inside input
      const el = document.getElementById('share-board-url') as HTMLInputElement | null;
      if (el) {
        el.select();
        document.execCommand?.('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  const handleToggleAccess = async (next: LinkAccess) => {
    if (next === board.linkAccess || (!isOwner && !isPreviewMode)) return;
    setUpdating(true);
    try {
      await onUpdateLinkAccess(next);
    } finally {
      setUpdating(false);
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
        aria-labelledby="share-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="share-modal-title" className="text-base font-semibold text-slate-900">
              Share “{board.title}”
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Send this link to teammates so everyone can update task status live.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {isPreviewMode && (
            <div className="rounded-lg bg-blue-50/80 border border-blue-200/80 p-3.5 text-xs text-slate-700 leading-relaxed">
              You are viewing a local preview board.{' '}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignIn();
                }}
                className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Sign in with Google
              </button>{' '}
              to create a synced link teammates can open and update together.
            </div>
          )}

          {/* Share link input */}
          <div>
            <label htmlFor="share-board-url" className="block text-xs font-medium text-slate-700">
              Shareable link
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="share-board-url"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-700 focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy link
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Access mode */}
          <div>
            <p className="text-xs font-medium text-slate-700">Link access</p>
            <div className="mt-2 space-y-2">
              <button
                type="button"
                disabled={updating || (!isOwner && !isPreviewMode)}
                onClick={() => handleToggleAccess('open')}
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer disabled:cursor-default ${
                  board.linkAccess === 'open'
                    ? 'border-[#2563EB] bg-blue-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Globe className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900">
                      Anyone with link can update
                    </span>
                    {board.linkAccess === 'open' && (
                      <span className="text-xs font-medium text-[#2563EB]">Active</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Signed-in teammates with the link can join and move tasks.
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={updating || (!isOwner && !isPreviewMode)}
                onClick={() => handleToggleAccess('restricted')}
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer disabled:cursor-default ${
                  board.linkAccess === 'restricted'
                    ? 'border-[#2563EB] bg-blue-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900">
                      Existing members only
                    </span>
                    {board.linkAccess === 'restricted' && (
                      <span className="text-xs font-medium text-[#2563EB]">Active</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Blocks new joins via link while keeping current members active.
                  </p>
                </div>
              </button>
            </div>
            {!isOwner && !isPreviewMode && (
              <p className="mt-2 text-xs text-slate-500">
                Only the board owner can change link access settings.
              </p>
            )}
          </div>

          {/* Current members */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-700">Members on this board</p>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {members.length}
              </span>
            </div>
            <ul className="mt-2.5 max-h-40 divide-y divide-slate-100 overflow-y-auto">
              {members.map((member) => (
                <li key={member.uid} className="flex items-center justify-between gap-3 py-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={member.displayName} photoURL={member.photoURL} size="sm" />
                    <span className="truncate text-sm text-slate-800">{member.displayName}</span>
                  </div>
                  <span className="text-xs text-slate-500 capitalize shrink-0">
                    {member.role}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
