import { useState } from 'react';
import type { Label, Task, TaskActivity, TaskComment } from '../types';

type TaskDetailPanelProps = {
  task: Task | null;
  allLabels: Label[];
  comments: TaskComment[];
  activities: TaskActivity[];
  isLoading: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onAddComment: (taskId: string, body: string) => void | Promise<void>;
  onToggleLabel: (
    taskId: string,
    label: Label,
    shouldAssign: boolean,
  ) => void | Promise<void>;
  onCreateLabel: (name: string) => void | Promise<void>;
};

function formatTimestamp(timestamp: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

function formatRelativeTime(timestamp: string) {
  const delta = Date.now() - new Date(timestamp).getTime();
  const minutes = Math.round(delta / (1000 * 60));

  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;

  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export function TaskDetailPanel({
  task,
  allLabels,
  comments,
  activities,
  isLoading,
  errorMessage,
  onClose,
  onAddComment,
  onToggleLabel,
  onCreateLabel,
}: TaskDetailPanelProps) {
  const [commentDraft, setCommentDraft] = useState('');
  const [labelDraft, setLabelDraft] = useState('');

  if (!task) return null;
  const openTask = task;

  async function handleCommentSubmit() {
    if (!commentDraft.trim()) return;

    await onAddComment(openTask.id, commentDraft);
    setCommentDraft('');
  }

  async function handleCreateLabel() {
    if (!labelDraft.trim()) return;

    await onCreateLabel(labelDraft);
    setLabelDraft('');
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[color:rgba(3,8,20,0.62)] backdrop-blur-sm">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[color:rgba(205,201,249,0.18)] bg-[linear-gradient(180deg,rgba(18,28,54,0.98),rgba(11,18,35,0.98))] shadow-[-24px_0_50px_rgba(3,8,20,0.35)]">
        <div className="flex items-start justify-between gap-4 border-b border-[color:rgba(205,201,249,0.12)] px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--color-sage)]">
              Task Detail
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-[var(--color-cream)]">
              {task.title}
            </h2>
            <p className="mt-2 text-sm text-[color:rgba(245,241,255,0.74)]">
              {task.description || 'No description yet.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(205,201,249,0.08)] px-3 py-1 text-sm text-[var(--color-cream)] transition-colors hover:bg-[color:rgba(205,201,249,0.16)]"
          >
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {isLoading ? (
            <div className="rounded-[18px] border border-dashed border-[color:rgba(205,201,249,0.18)] px-4 py-5 text-sm text-[color:rgba(245,241,255,0.72)]">
              Loading task details...
            </div>
          ) : null}

          {errorMessage ? (
            <div className="rounded-[18px] border border-[color:rgba(124,56,49,0.4)] bg-[color:rgba(124,56,49,0.18)] px-4 py-3 text-sm text-[var(--color-cream)]">
              {errorMessage}
            </div>
          ) : null}

          <section className="mt-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--color-lilac)]">
                Labels
              </h3>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {allLabels.map((label) => {
                const isAssigned = openTask.labels.some(
                  (taskLabel) => taskLabel.id === label.id,
                );

                return (
                  <button
                    key={label.id}
                    type="button"
                    onClick={() => {
                      void onToggleLabel(openTask.id, label, !isAssigned);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] transition-colors ${
                      isAssigned
                        ? 'border-transparent text-[var(--color-cream)]'
                        : 'border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(205,201,249,0.06)] text-[color:rgba(245,241,255,0.74)]'
                    }`}
                    style={
                      isAssigned
                        ? {
                            backgroundColor: label.color,
                          }
                        : undefined
                    }
                  >
                    {label.name}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={labelDraft}
                onChange={(event) => setLabelDraft(event.target.value)}
                placeholder="Create label"
                className="min-w-0 flex-1 rounded-xl border border-[color:rgba(205,201,249,0.22)] bg-[color:rgba(7,13,28,0.72)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  void handleCreateLabel();
                }}
                className="rounded-xl border border-[color:rgba(205,201,249,0.22)] bg-[color:rgba(205,201,249,0.14)] px-4 py-2 text-sm font-medium text-[var(--color-cream)]"
              >
                Add
              </button>
            </div>
          </section>

          <section className="mt-8">
            <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--color-lilac)]">
              Comments
            </h3>
            <div className="mt-3 flex flex-col gap-3">
              <textarea
                value={commentDraft}
                onChange={(event) => setCommentDraft(event.target.value)}
                rows={3}
                placeholder="Write a comment..."
                className="w-full resize-none rounded-xl border border-[color:rgba(205,201,249,0.22)] bg-[color:rgba(7,13,28,0.72)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    void handleCommentSubmit();
                  }}
                  className="rounded-xl border border-[color:rgba(168,176,94,0.3)] bg-[color:rgba(168,176,94,0.18)] px-4 py-2 text-sm font-medium text-[var(--color-cream)]"
                >
                  Post comment
                </button>
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-3">
              {comments.length === 0 ? (
                <div className="rounded-[18px] border border-dashed border-[color:rgba(205,201,249,0.18)] px-4 py-4 text-sm text-[color:rgba(245,241,255,0.72)]">
                  No comments yet.
                </div>
              ) : (
                comments.map((comment) => (
                  <article
                    key={comment.id}
                    className="rounded-[18px] border border-[color:rgba(205,201,249,0.14)] bg-[color:rgba(205,201,249,0.06)] px-4 py-3"
                  >
                    <p className="text-sm leading-6 text-[var(--color-cream)]">
                      {comment.body}
                    </p>
                    <p className="mt-2 text-xs uppercase tracking-[0.18em] text-[color:rgba(245,241,255,0.58)]">
                      {formatTimestamp(comment.createdAt)}
                    </p>
                  </article>
                ))
              )}
            </div>
          </section>

          <section className="mt-8">
            <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--color-lilac)]">
              Activity
            </h3>
            <div className="mt-4 flex flex-col gap-4 border-l border-[color:rgba(205,201,249,0.14)] pl-4">
              {activities.length === 0 ? (
                <div className="text-sm text-[color:rgba(245,241,255,0.72)]">
                  No activity yet.
                </div>
              ) : (
                activities.map((activity) => (
                  <div key={activity.id} className="relative">
                    <span className="absolute -left-[1.125rem] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--color-sage)]" />
                    <p className="text-sm text-[var(--color-cream)]">
                      {activity.message}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[color:rgba(245,241,255,0.58)]">
                      {formatRelativeTime(activity.createdAt)} ·{' '}
                      {formatTimestamp(activity.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
