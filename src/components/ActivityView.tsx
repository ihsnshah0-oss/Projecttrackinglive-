import type { BoardActivity } from '../types/board';
import { formatRelativeTime } from '../utils/boardLogic';
import { Avatar } from './Avatar';

interface ActivityViewProps {
  items: BoardActivity[];
  loading: boolean;
}

const ACTION_LABEL: Record<BoardActivity['action'], string> = {
  created: 'Created',
  moved: 'Moved',
  updated: 'Updated',
  deleted: 'Deleted',
  joined: 'Joined',
  archived: 'Archived',
  commented: 'Commented on',
  duplicated: 'Duplicated',
};

export function ActivityView({ items, loading }: ActivityViewProps) {
  return (
    <section aria-label="Board activity" className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-baseline justify-between border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Recent activity</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Status updates, new tasks, and teammates joining this board.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {items.length} {items.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      {loading ? (
        <div className="space-y-3 py-4">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="h-14 animate-pulse rounded-lg bg-slate-200/70" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-700">No activity yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Move a card or add a task to start tracking updates here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-3 px-5 py-4">
              <Avatar name={item.actorName} size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-800">
                  <span className="font-semibold text-slate-900">{item.actorName}</span>{' '}
                  <span className="text-slate-600">{ACTION_LABEL[item.action].toLowerCase()}</span>{' '}
                  {item.taskTitle ? (
                    <span className="font-medium text-slate-900">“{item.taskTitle}”</span>
                  ) : (
                    <span>the board</span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {item.detail}
                  <span aria-hidden="true" className="mx-1.5 text-slate-300">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
