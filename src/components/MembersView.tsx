import { Link2, UserMinus } from 'lucide-react';
import type { BoardMember, BoardTask } from '../types/board';
import { Avatar } from './Avatar';

interface MembersViewProps {
  members: BoardMember[];
  tasks: BoardTask[];
  currentUserId: string | null;
  isOwner: boolean;
  isPreviewMode: boolean;
  onOpenShare: () => void;
  onRemoveMember: (memberUid: string) => Promise<void> | void;
}

export function MembersView({
  members,
  tasks,
  currentUserId,
  isOwner,
  isPreviewMode,
  onOpenShare,
  onRemoveMember,
}: MembersViewProps) {
  const countsByMember = new Map<string, { open: number; done: number }>();
  for (const task of tasks) {
    if (task.archived) continue;
    const key = task.assigneeUid || task.assigneeName;
    if (!key) continue;
    const prev = countsByMember.get(key) ?? { open: 0, done: 0 };
    if (task.status === 'done') prev.done += 1;
    else prev.open += 1;
    countsByMember.set(key, prev);
  }

  return (
    <section aria-label="Board members" className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Members</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Teammates with access to update task status on this board.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenShare}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          Invite with link
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
              <th className="py-3 px-5">Member</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4 text-right">Active tasks</th>
              <th className="py-3 px-4 text-right">Completed</th>
              <th className="py-3 px-5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {members.map((member) => {
              const counts =
                countsByMember.get(member.uid) ??
                countsByMember.get(member.displayName) ?? { open: 0, done: 0 };
              const canRemove =
                !isPreviewMode &&
                member.role !== 'owner' &&
                (isOwner || member.uid === currentUserId);

              return (
                <tr key={member.uid} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-5">
                    <div className="flex items-center gap-3">
                      <Avatar name={member.displayName} photoURL={member.photoURL} size="md" />
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">
                          {member.displayName}
                          {member.uid === currentUserId ? ' (You)' : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 capitalize">{member.role}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {counts.open}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums">
                    {counts.done}
                  </td>
                  <td className="py-3 px-5 text-right">
                    {canRemove ? (
                      <button
                        type="button"
                        onClick={() => onRemoveMember(member.uid)}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                      >
                        <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                        {member.uid === currentUserId ? 'Leave' : 'Remove'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
