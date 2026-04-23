import { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import type { Task } from '../types';

type TaskCardProps = {
  task: Task;
  onOpenTask?: (taskId: string) => void;
  onEditTask?: (
    taskId: string,
    updates: Partial<Pick<Task, 'title' | 'description' | 'priority' | 'dueDate'>>,
  ) => void;
};

function formatDateInputValue(dueDate: string | null) {
  if (!dueDate) return '';

  const parsedDate = new Date(dueDate);

  if (Number.isNaN(parsedDate.getTime())) {
    return '';
  }

  return parsedDate.toISOString().slice(0, 10);
}

function formatDueDate(dueDate: string | null) {
  if (!dueDate) return null;

  const parsedDate = new Date(dueDate);

  if (Number.isNaN(parsedDate.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(parsedDate);
}

function getDueDateState(dueDate: string | null) {
  if (!dueDate) {
    return 'base' as const;
  }

  const parsedDate = new Date(dueDate);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'base' as const;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDay = new Date(parsedDate);
  dueDay.setHours(0, 0, 0, 0);

  const diffInDays = Math.ceil(
    (dueDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffInDays < 0) {
    return 'overdue' as const;
  }

  if (diffInDays <= 2) {
    return 'soon' as const;
  }

  return 'base' as const;
}

function getDueDateTone(dueState: ReturnType<typeof getDueDateState>) {
  return {
    base: 'bg-[color:rgb(205, 201, 249)] text-[var(--color-cream)] border border-[color:rgba(205,201,249,0.28)]',
    soon: 'bg-[color:rgb(168, 176, 94)] text-[var(--color-cream)] border border-[color:rgba(168,176,94,0.42)]',
    overdue: 'bg-[color:rgb(124, 56, 49)] text-[var(--color-cream)] border border-[color:rgba(124,56,49,0.52)]',
  }[dueState];
}

function getCardTone(dueState: ReturnType<typeof getDueDateState>) {
  return {
    base: 'border-[color:rgba(205,201,249,0.3)] bg-[linear-gradient(180deg,rgba(205,201,249,0.22),rgba(20,29,54,0.82))]',
    soon: 'border-[color:rgba(168,176,94,0.48)] bg-[linear-gradient(180deg,rgba(168,176,94,0.28),rgba(20,29,54,0.84))]',
    overdue: 'border-[color:rgba(124,56,49,0.56)] bg-[linear-gradient(180deg,rgba(124,56,49,0.34),rgba(24,20,33,0.88))]',
  }[dueState];
}

function getPriorityTone(priority: Task['priority']) {
  return {
    LOW: 'bg-[color:rgba(43,85,145,0.34)] text-[var(--color-cream)] border border-[color:rgba(43,85,145,0.44)]',
    MEDIUM: 'bg-[color:rgba(168,176,94,0.34)] text-[var(--color-cream)] border border-[color:rgba(168,176,94,0.42)]',
    HIGH: 'bg-[color:rgba(124,56,49,0.42)] text-[var(--color-cream)] border border-[color:rgba(124,56,49,0.5)]',
  }[priority];
}

function getStatusTone(status: Task['status']) {
  return {
    TODO: 'var(--color-blue)',
    IN_PROGRESS: 'var(--color-sage)',
    IN_REVIEW: 'var(--color-lilac)',
    DONE: 'var(--color-rust)',
  }[status];
}

function TaskCardShell({
  task,
  className = '',
}: TaskCardProps & { className?: string }) {
  const statusTone = getStatusTone(task.status);
  const formattedDueDate = formatDueDate(task.dueDate);
  const dueState = getDueDateState(task.dueDate);

  return (
    <div
      className={`rounded-[22px] border p-4 shadow-[0_14px_30px_rgba(9,16,31,0.22)] ${getCardTone(dueState)} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <h3 className="font-medium text-[var(--color-cream)]">{task.title}</h3>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="mt-1 h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: statusTone }}
          />
        </div>
      </div>
      <p className="mt-2 text-sm leading-6 text-[color:rgba(245,241,255,0.9)]">
        {task.description}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {task.labels.slice(0, 2).map((label) => (
          <span
            key={label.id}
            className="rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-cream)]"
            style={{ backgroundColor: label.color }}
          >
            {label.name}
          </span>
        ))}
        <span
          className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${getPriorityTone(task.priority)}`}
        >
          {task.priority}
        </span>
        {formattedDueDate ? (
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] ${getDueDateTone(dueState)}`}
          >
            Due {formattedDueDate}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function TaskCard({ task, onOpenTask, onEditTask }: TaskCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(task.title);
  const [draftDescription, setDraftDescription] = useState(task.description);
  const [draftPriority, setDraftPriority] = useState(task.priority);
  const [draftDueDate, setDraftDueDate] = useState(formatDateInputValue(task.dueDate));
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: task.id,
    });

  function handleSave() {
    if (!onEditTask) return;

    onEditTask(task.id, {
      title: draftTitle.trim() || task.title,
      description: draftDescription.trim() || task.description,
      priority: draftPriority,
      dueDate: draftDueDate || null,
    });
    setIsEditing(false);
  }

  function handleCancel() {
    setDraftTitle(task.title);
    setDraftDescription(task.description);
    setDraftPriority(task.priority);
    setDraftDueDate(formatDateInputValue(task.dueDate));
    setIsEditing(false);
  }

  const style = {
    transform: transform ? CSS.Translate.toString(transform) : undefined,
    opacity: isDragging ? 0 : 1,
    pointerEvents: isDragging ? 'none' : undefined,
    visibility: isDragging ? 'hidden' : 'visible',
    zIndex: 1,
  } as const;

  return (
    <div
      ref={setNodeRef}
      {...(isEditing ? {} : listeners)}
      {...(isEditing ? {} : attributes)}
      className={`will-change-transform transition-[box-shadow,transform,opacity] duration-150 ${
        isEditing
          ? 'cursor-default'
          : 'cursor-grab hover:-translate-y-1 active:cursor-grabbing'
      }`}
      style={style}
    >
      <div
        className={`rounded-[22px] border p-4 shadow-[0_14px_30px_rgba(9,16,31,0.22)] ${getCardTone(
          getDueDateState(task.dueDate),
        )}`}
      >
        {isEditing ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: getStatusTone(task.status) }}
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => onOpenTask?.(task.id)}
                  className="rounded-full border border-[color:rgba(43,85,145,0.36)] bg-[color:rgba(43,85,145,0.18)] px-3 py-1 text-xs font-medium text-[var(--color-cream)] transition-colors hover:bg-[color:rgba(43,85,145,0.28)]"
                >
                  Open
                </button>
                <button
                  type="button"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={handleCancel}
                  className="rounded-full border border-[color:rgba(205,201,249,0.24)] bg-[color:rgba(8,14,30,0.6)] px-3 py-1 text-xs font-medium text-[color:rgba(245,241,255,0.84)] transition-colors hover:bg-[color:rgba(205,201,249,0.16)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={handleSave}
                  className="rounded-full border border-[color:rgba(205,201,249,0.3)] bg-[color:rgba(205,201,249,0.18)] px-3 py-1 text-xs font-medium text-[var(--color-cream)] transition-colors hover:bg-[color:rgba(205,201,249,0.26)]"
                >
                  Save
                </button>
              </div>
            </div>
            <input
              value={draftTitle}
              onPointerDown={(event) => event.stopPropagation()}
              onChange={(event) => setDraftTitle(event.target.value)}
              className="w-full rounded-xl border border-[color:rgba(205,201,249,0.32)] bg-[color:rgba(7,13,28,0.82)] px-4 py-3 text-base font-semibold text-[var(--color-cream)] outline-none"
            />
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <h3 className="font-medium text-[var(--color-cream)]">
                {task.title}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="mt-1 h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: getStatusTone(task.status) }}
              />
              {onEditTask ? (
                <>
                  <button
                    type="button"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => onOpenTask?.(task.id)}
                    className="rounded-full border border-[color:rgba(43,85,145,0.36)] bg-[color:rgba(43,85,145,0.18)] px-3 py-1 text-xs font-medium text-[var(--color-cream)] transition-colors hover:bg-[color:rgba(43,85,145,0.28)]"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => setIsEditing(true)}
                    className="rounded-full border border-[color:rgba(205,201,249,0.3)] bg-[color:rgba(205,201,249,0.18)] px-3 py-1 text-xs font-medium text-[var(--color-cream)] transition-colors hover:bg-[color:rgba(205,201,249,0.26)]"
                  >
                    Edit
                  </button>
                </>
              ) : null}
            </div>
          </div>
        )}
        {isEditing ? (
          <div className="mt-3 flex flex-col gap-3">
            <textarea
              value={draftDescription}
              onPointerDown={(event) => event.stopPropagation()}
              onChange={(event) => setDraftDescription(event.target.value)}
              rows={4}
              className="w-full resize-none rounded-xl border border-[color:rgba(205,201,249,0.32)] bg-[color:rgba(7,13,28,0.82)] px-4 py-3 text-base leading-7 text-[color:rgba(245,241,255,0.92)] outline-none"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-[0.18em] text-[color:rgba(245,241,255,0.82)]">
                Priority
                <select
                  value={draftPriority}
                  onPointerDown={(event) => event.stopPropagation()}
                  onChange={(event) =>
                    setDraftPriority(event.target.value as Task['priority'])
                  }
                  className="rounded-xl border border-[color:rgba(205,201,249,0.28)] bg-[color:rgba(7,13,28,0.72)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-[0.18em] text-[color:rgba(245,241,255,0.82)]">
                Due Date
                <input
                  type="date"
                  value={draftDueDate}
                  onPointerDown={(event) => event.stopPropagation()}
                  onChange={(event) => setDraftDueDate(event.target.value)}
                  className="rounded-xl border border-[color:rgba(205,201,249,0.28)] bg-[color:rgba(7,13,28,0.72)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
                />
              </label>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm leading-6 text-[color:rgba(245,241,255,0.9)]">
              {task.description}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${getPriorityTone(task.priority)}`}
              >
                {task.priority}
              </span>
              {formatDueDate(task.dueDate) ? (
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] ${getDueDateTone(
                    getDueDateState(task.dueDate),
                  )}`}
                >
                  Due {formatDueDate(task.dueDate)}
                </span>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function TaskCardPreview({ task }: TaskCardProps) {
  return (
    <TaskCardShell
      task={task}
      className="rotate-1 cursor-grabbing shadow-[0_24px_50px_rgba(9,16,31,0.34)]"
    />
  );
}
