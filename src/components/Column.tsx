import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { TaskCard } from './TaskCard';
import type { Column as ColumnType, CreateTaskInput, Task } from '../types';

type ColumnProps = {
  column: ColumnType;
  tasks: Task[];
  onCreateTask: (input: CreateTaskInput) => void | Promise<void>;
  onOpenTask: (taskId: string) => void;
  onEditTask: (
    taskId: string,
    updates: Partial<Pick<Task, 'title' | 'description' | 'priority' | 'dueDate'>>,
  ) => void | Promise<void>;
  isLoading: boolean;
};

export function Column({
  column,
  tasks,
  onCreateTask,
  onOpenTask,
  onEditTask,
  isLoading,
}: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
  });
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Task['priority']>('MEDIUM');
  const [dueDate, setDueDate] = useState('');

  const columnAccent = {
    TODO: 'var(--color-blue)',
    IN_PROGRESS: 'var(--color-sage)',
    IN_REVIEW: 'var(--color-lilac)',
    DONE: 'var(--color-rust)',
  }[column.id];

  function resetComposer() {
    setTitle('');
    setDescription('');
    setPriority('MEDIUM');
    setDueDate('');
    setIsComposerOpen(false);
  }

  async function handleCreateTask() {
    if (!title.trim()) return;

    await onCreateTask({
      status: column.id,
      title,
      description,
      priority,
      dueDate: dueDate || null,
    });

    resetComposer();
  }

  return (
    <section className="flex min-h-[24rem] w-[min(84vw,22rem)] min-w-[min(84vw,22rem)] flex-1 flex-col rounded-[28px] border border-[color:rgba(205,201,249,0.22)] bg-[color:rgba(15,24,45,0.72)] p-3 shadow-[0_24px_60px_rgba(12,18,34,0.28)] backdrop-blur sm:min-h-[26rem] sm:w-[min(70vw,22rem)] sm:min-w-[min(70vw,22rem)] sm:p-4 md:w-[clamp(15.5rem,30vw,21rem)] md:min-w-[clamp(15.5rem,30vw,21rem)] xl:w-[clamp(17rem,29vw,24rem)] xl:min-w-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: columnAccent }}
          />
          <h2 className="font-semibold text-[var(--color-cream)]">
            {column.title}
          </h2>
        </div>
        <span className="rounded-full bg-[color:rgba(205,201,249,0.12)] px-3 py-1 text-xs font-medium text-[var(--color-lilac)]">
          {tasks.length}
        </span>
      </div>
      <div
        ref={setNodeRef}
        className={`flex flex-1 flex-col gap-4 rounded-[22px] p-1 transition-colors ${
          isOver
            ? 'bg-[color:rgba(205,201,249,0.18)]'
            : 'bg-[color:rgba(7,12,25,0.2)]'
        }`}
      >
        {isLoading ? (
          <div className="rounded-[20px] border border-dashed border-[color:rgba(205,201,249,0.2)] px-4 py-6 text-sm text-[color:rgba(241,238,255,0.72)]">
            Loading tasks for this guest account...
          </div>
        ) : null}

        {!isLoading && tasks.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-[color:rgba(205,201,249,0.2)] px-4 py-6 text-sm text-[color:rgba(241,238,255,0.72)]">
            No tasks here yet. Add one to get this column moving.
          </div>
        ) : null}

        {tasks.map((task) => {
          return (
            <TaskCard
              key={task.id}
              task={task}
              onOpenTask={onOpenTask}
              onEditTask={onEditTask}
            />
          );
        })}

        {isComposerOpen ? (
          <div className="rounded-[20px] border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(12,20,40,0.42)] p-4">
            <div className="flex flex-col gap-3">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Task title"
                className="w-full rounded-xl border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(6,12,26,0.5)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
              />
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                placeholder="Description (optional)"
                className="w-full resize-none rounded-xl border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(6,12,26,0.5)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-medium uppercase tracking-[0.18em] text-[color:rgba(241,238,255,0.72)]">
                  Priority
                  <select
                    value={priority}
                    onChange={(event) =>
                      setPriority(event.target.value as Task['priority'])
                    }
                    className="rounded-xl border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(6,12,26,0.5)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium uppercase tracking-[0.18em] text-[color:rgba(241,238,255,0.72)]">
                  Due Date
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    className="rounded-xl border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(6,12,26,0.5)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
                  />
                </label>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={resetComposer}
                  className="rounded-full border border-[color:rgba(205,201,249,0.12)] bg-[color:rgba(12,20,40,0.3)] px-4 py-2 text-xs font-medium uppercase tracking-[0.18em] text-[color:rgba(241,238,255,0.72)] transition-colors hover:bg-[color:rgba(205,201,249,0.1)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleCreateTask();
                  }}
                  className="rounded-full border border-[color:rgba(168,176,94,0.24)] bg-[color:rgba(168,176,94,0.18)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-cream)] transition-colors hover:bg-[color:rgba(168,176,94,0.28)]"
                >
                  Create Task
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsComposerOpen(true)}
            className="rounded-[18px] border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(205,201,249,0.08)] px-4 py-3 text-sm font-medium text-[var(--color-cream)] transition-colors hover:bg-[color:rgba(205,201,249,0.16)]"
          >
            Add task
          </button>
        )}
      </div>
    </section>
  );
}
