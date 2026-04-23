import { useEffect, useState } from 'react';
import { DndContext, DragOverlay } from '@dnd-kit/core';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { Column } from './components/Column';
import { TaskCardPreview } from './components/TaskCard';
import { TaskDetailPanel } from './components/TaskDetailPanel';
import { hasSupabaseEnv, supabase } from './supabase';
import type {
  Column as ColumnType,
  CreateTaskInput,
  Label,
  Task,
  TaskActivity,
  TaskComment,
  TaskPriority,
} from './types';

type SupabaseTaskRow = {
  id: string;
  user_id: string;
  title: string | null;
  description: string | null;
  priority: TaskPriority | null;
  due_date: string | null;
  status: Task['status'] | null;
  created_at: string | null;
};

type SupabaseLabelRow = {
  id: string;
  user_id: string;
  name: string | null;
  color: string | null;
  created_at: string | null;
};

type SupabaseTaskLabelRow = {
  task_id: string;
  label_id: string;
};

type SupabaseCommentRow = {
  id: string;
  task_id: string;
  body: string | null;
  created_at: string | null;
};

type SupabaseActivityRow = {
  id: string;
  task_id: string;
  message: string | null;
  created_at: string | null;
};

type PriorityFilter = 'ALL' | TaskPriority;

const COLUMNS: ColumnType[] = [
  { id: 'TODO', title: 'To Do' },
  { id: 'IN_PROGRESS', title: 'In Progress' },
  { id: 'IN_REVIEW', title: 'In Review' },
  { id: 'DONE', title: 'Done' },
];

const LABEL_COLORS = ['#2B5591', '#A8B05E', '#CDC9F9', '#7C3831', '#3A6B78', '#A65D8D'];

function mapTaskRow(row: SupabaseTaskRow): Omit<Task, 'labels'> {
  return {
    id: row.id,
    title: row.title ?? 'Untitled task',
    description: row.description ?? '',
    priority: row.priority ?? 'MEDIUM',
    dueDate: row.due_date,
    status: row.status ?? 'TODO',
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

function mapLabelRow(row: SupabaseLabelRow): Label {
  return {
    id: row.id,
    name: row.name ?? 'Label',
    color: row.color ?? '#CDC9F9',
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

function mapCommentRow(row: SupabaseCommentRow): TaskComment {
  return {
    id: row.id,
    taskId: row.task_id,
    body: row.body ?? '',
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

function mapActivityRow(row: SupabaseActivityRow): TaskActivity {
  return {
    id: row.id,
    taskId: row.task_id,
    message: row.message ?? 'Updated task',
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

function attachLabelsToTasks(
  taskRows: SupabaseTaskRow[],
  labels: Label[],
  taskLabelRows: SupabaseTaskLabelRow[],
) {
  const labelsById = new Map(labels.map((label) => [label.id, label]));
  const taskLabelsByTaskId = taskLabelRows.reduce<Record<string, Label[]>>(
    (accumulator, row) => {
      const label = labelsById.get(row.label_id);
      if (!label) return accumulator;

      accumulator[row.task_id] = [...(accumulator[row.task_id] ?? []), label];
      return accumulator;
    },
    {},
  );

  return taskRows.map((taskRow) => ({
    ...mapTaskRow(taskRow),
    labels: taskLabelsByTaskId[taskRow.id] ?? [],
  }));
}

function formatErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return 'Something went wrong. Please try again.';
}

function createLabelColor(name: string) {
  const hash = [...name].reduce(
    (accumulator, character) => accumulator + character.charCodeAt(0),
    0,
  );

  return LABEL_COLORS[hash % LABEL_COLORS.length];
}

function isTaskOverdue(task: Task) {
  if (!task.dueDate || task.status === 'DONE') return false;

  const dueDate = new Date(task.dueDate);
  if (Number.isNaN(dueDate.getTime())) return false;

  const dueDay = new Date(dueDate);
  dueDay.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return dueDay.getTime() < today.getTime();
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [labels, setLabels] = useState<Label[]>([]);
  const [commentsByTask, setCommentsByTask] = useState<Record<string, TaskComment[]>>({});
  const [activitiesByTask, setActivitiesByTask] = useState<
    Record<string, TaskActivity[]>
  >({});
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [detailErrorMessage, setDetailErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('ALL');
  const [labelFilter, setLabelFilter] = useState<string>('ALL');

  const activeTask = tasks.find((task) => task.id === activeTaskId) ?? null;
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? null;
  const selectedComments = selectedTaskId ? commentsByTask[selectedTaskId] ?? [] : [];
  const selectedActivities = selectedTaskId
    ? activitiesByTask[selectedTaskId] ?? []
    : [];

  const visibleTasks = tasks.filter((task) => {
    const matchesSearch = task.title
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    const matchesPriority =
      priorityFilter === 'ALL' || task.priority === priorityFilter;
    const matchesLabel =
      labelFilter === 'ALL' ||
      task.labels.some((label) => label.id === labelFilter);

    return matchesSearch && matchesPriority && matchesLabel;
  });

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((task) => task.status === 'DONE').length;
  const overdueTasks = tasks.filter((task) => isTaskOverdue(task)).length;

  async function loadBoard(guestUserId: string) {
    if (!supabase) return;

    const [tasksResponse, labelsResponse, taskLabelsResponse] = await Promise.all([
      supabase.from('tasks').select('*').order('created_at', { ascending: false }),
      supabase.from('labels').select('*').order('name', { ascending: true }),
      supabase.from('task_labels').select('task_id,label_id'),
    ]);

    if (tasksResponse.error) throw tasksResponse.error;
    if (labelsResponse.error) throw labelsResponse.error;
    if (taskLabelsResponse.error) throw taskLabelsResponse.error;

    const labelItems = (labelsResponse.data ?? []).map((row) =>
      mapLabelRow(row as SupabaseLabelRow),
    );

    setUserId(guestUserId);
    setLabels(labelItems);
    setTasks(
      attachLabelsToTasks(
        (tasksResponse.data ?? []) as SupabaseTaskRow[],
        labelItems,
        (taskLabelsResponse.data ?? []) as SupabaseTaskLabelRow[],
      ),
    );
  }

  async function logActivity(taskId: string, message: string, actionType = 'UPDATED') {
    if (!supabase || !userId) return;

    const { data, error } = await supabase
      .from('task_activity')
      .insert({
        task_id: taskId,
        user_id: userId,
        action_type: actionType,
        message,
      })
      .select('*')
      .single();

    if (error) {
      return;
    }

    setActivitiesByTask((current) => ({
      ...current,
      [taskId]: [mapActivityRow(data as SupabaseActivityRow), ...(current[taskId] ?? [])],
    }));
  }

  async function loadTaskDetails(taskId: string) {
    if (!supabase) return;

    setIsDetailLoading(true);
    setDetailErrorMessage(null);

    try {
      const [commentsResponse, activitiesResponse] = await Promise.all([
        supabase
          .from('task_comments')
          .select('*')
          .eq('task_id', taskId)
          .order('created_at', { ascending: true }),
        supabase
          .from('task_activity')
          .select('*')
          .eq('task_id', taskId)
          .order('created_at', { ascending: false }),
      ]);

      if (commentsResponse.error) throw commentsResponse.error;
      if (activitiesResponse.error) throw activitiesResponse.error;

      setCommentsByTask((current) => ({
        ...current,
        [taskId]: (commentsResponse.data ?? []).map((row) =>
          mapCommentRow(row as SupabaseCommentRow),
        ),
      }));

      setActivitiesByTask((current) => ({
        ...current,
        [taskId]: (activitiesResponse.data ?? []).map((row) =>
          mapActivityRow(row as SupabaseActivityRow),
        ),
      }));
    } catch (error) {
      setDetailErrorMessage(formatErrorMessage(error));
    } finally {
      setIsDetailLoading(false);
    }
  }

  useEffect(() => {
    let isMounted = true;

    async function bootstrapBoard() {
      if (!hasSupabaseEnv || !supabase) {
        if (!isMounted) return;

        setErrorMessage(
          'Missing Supabase environment variables. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to connect guest accounts.',
        );
        setIsBootstrapping(false);
        return;
      }

      try {
        setPendingMessage('Starting your guest board...');
        setErrorMessage(null);

        const { data: sessionData, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        let session = sessionData.session;

        if (!session) {
          const { data: anonymousData, error: anonymousError } =
            await supabase.auth.signInAnonymously();

          if (anonymousError) throw anonymousError;

          session = anonymousData.session;
        }

        const guestUserId = session?.user?.id;
        if (!guestUserId) {
          throw new Error('Unable to create a guest account for this session.');
        }

        if (!isMounted) return;
        await loadBoard(guestUserId);
      } catch (error) {
        if (!isMounted) return;
        setErrorMessage(formatErrorMessage(error));
      } finally {
        if (isMounted) {
          setPendingMessage(null);
          setIsBootstrapping(false);
        }
      }
    }

    void bootstrapBoard();

    if (!supabase) {
      return () => {
        isMounted = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      setUserId(session?.user?.id ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!selectedTaskId) return;
    void loadTaskDetails(selectedTaskId);
  }, [selectedTaskId]);

  function handleDragStart(event: DragStartEvent) {
    setActiveTaskId(event.active.id as string);
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveTaskId(null);

    if (!over || !supabase || !userId) return;

    const taskId = active.id as string;
    const newStatus = over.id as Task['status'];
    const previousTasks = tasks;
    const taskToMove = previousTasks.find((task) => task.id === taskId);

    if (!taskToMove || taskToMove.status === newStatus) return;

    setErrorMessage(null);
    setPendingMessage('Updating task status...');
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId ? { ...task, status: newStatus } : task,
      ),
    );

    const { error } = await supabase
      .from('tasks')
      .update({ status: newStatus })
      .eq('id', taskId)
      .eq('user_id', userId);

    if (error) {
      setTasks(previousTasks);
      setErrorMessage(formatErrorMessage(error));
    } else {
      await logActivity(
        taskId,
        `Moved from ${
          COLUMNS.find((column) => column.id === taskToMove.status)?.title ?? taskToMove.status
        } -> ${COLUMNS.find((column) => column.id === newStatus)?.title ?? newStatus}`,
        'STATUS_CHANGED',
      );
    }

    setPendingMessage(null);
  }

  function handleDragCancel() {
    setActiveTaskId(null);
  }

  async function handleCreateTask(input: CreateTaskInput) {
    if (!supabase || !userId) {
      setErrorMessage('Guest session not ready yet. Please try again in a moment.');
      return;
    }

    setErrorMessage(null);
    setPendingMessage('Creating task...');

    const { data, error } = await supabase
      .from('tasks')
      .insert({
        user_id: userId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        priority: input.priority ?? 'MEDIUM',
        due_date: input.dueDate || null,
        status: input.status,
      })
      .select('*')
      .single();

    if (error) {
      setErrorMessage(formatErrorMessage(error));
      setPendingMessage(null);
      return;
    }

    const newTask: Task = {
      ...mapTaskRow(data as SupabaseTaskRow),
      labels: [],
    };

    setTasks((currentTasks) => [newTask, ...currentTasks]);
    await logActivity(newTask.id, 'Created task', 'CREATED');
    setPendingMessage(null);
  }

  async function handleEditTask(
    taskId: string,
    updates: Partial<Pick<Task, 'title' | 'description' | 'priority' | 'dueDate'>>,
  ) {
    if (!supabase || !userId) {
      setErrorMessage('Guest session not ready yet. Please try again in a moment.');
      return;
    }

    const previousTasks = tasks;
    const previousTask = tasks.find((task) => task.id === taskId);

    setErrorMessage(null);
    setPendingMessage('Saving task...');
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId ? { ...task, ...updates } : task,
      ),
    );

    const { error } = await supabase
      .from('tasks')
      .update({
        title: updates.title?.trim(),
        description: updates.description?.trim() || null,
        priority: updates.priority,
        due_date: updates.dueDate || null,
      })
      .eq('id', taskId)
      .eq('user_id', userId);

    if (error) {
      setTasks(previousTasks);
      setErrorMessage(formatErrorMessage(error));
    } else if (previousTask) {
      const changes: string[] = [];
      if (updates.title && updates.title !== previousTask.title) changes.push('renamed task');
      if (
        updates.description !== undefined &&
        updates.description !== previousTask.description
      ) {
        changes.push('updated description');
      }
      if (updates.priority && updates.priority !== previousTask.priority) {
        changes.push(`set priority to ${updates.priority}`);
      }
      if (updates.dueDate !== undefined && updates.dueDate !== previousTask.dueDate) {
        changes.push(updates.dueDate ? 'changed due date' : 'cleared due date');
      }

      if (changes.length > 0) {
        await logActivity(taskId, changes.join(' · '), 'EDITED');
      }
    }

    setPendingMessage(null);
  }

  async function handleCreateLabel(name: string) {
    if (!supabase || !userId) return;

    const { data, error } = await supabase
      .from('labels')
      .insert({
        user_id: userId,
        name: name.trim(),
        color: createLabelColor(name.trim()),
      })
      .select('*')
      .single();

    if (error) {
      setDetailErrorMessage(formatErrorMessage(error));
      return;
    }

    setLabels((current) =>
      [...current, mapLabelRow(data as SupabaseLabelRow)].sort((left, right) =>
        left.name.localeCompare(right.name),
      ),
    );
  }

  async function handleToggleLabel(
    taskId: string,
    label: Label,
    shouldAssign: boolean,
  ) {
    if (!supabase || !userId) return;

    const previousTasks = tasks;

    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== taskId) return task;

        return {
          ...task,
          labels: shouldAssign
            ? [...task.labels, label]
            : task.labels.filter((taskLabel) => taskLabel.id !== label.id),
        };
      }),
    );

    const response = shouldAssign
      ? await supabase.from('task_labels').insert({
          task_id: taskId,
          label_id: label.id,
          user_id: userId,
        })
      : await supabase
          .from('task_labels')
          .delete()
          .eq('task_id', taskId)
          .eq('label_id', label.id)
          .eq('user_id', userId);

    if (response.error) {
      setTasks(previousTasks);
      setDetailErrorMessage(formatErrorMessage(response.error));
      return;
    }

    await logActivity(
      taskId,
      `${shouldAssign ? 'Added' : 'Removed'} label ${label.name}`,
      'LABEL_UPDATED',
    );
  }

  async function handleAddComment(taskId: string, body: string) {
    if (!supabase || !userId) return;

    const { data, error } = await supabase
      .from('task_comments')
      .insert({
        task_id: taskId,
        user_id: userId,
        body: body.trim(),
      })
      .select('*')
      .single();

    if (error) {
      setDetailErrorMessage(formatErrorMessage(error));
      return;
    }

    const comment = mapCommentRow(data as SupabaseCommentRow);
    setCommentsByTask((current) => ({
      ...current,
      [taskId]: [...(current[taskId] ?? []), comment],
    }));
    await logActivity(taskId, 'Added a comment', 'COMMENTED');
  }

  return (
    <div className="min-h-screen px-3 py-6 sm:px-5 sm:py-8 lg:px-8 xl:px-10">
      <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-6">
        <header className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="mt-2 text-[clamp(2rem,5vw,3.5rem)] font-semibold tracking-tight text-[var(--color-cream)]">
                Kanban Planner
              </h1>
              <p className="mt-2 max-w-3xl text-sm text-[color:rgba(205,201,249,0.82)] sm:text-base">
                Search, label, and track tasks with comments and activity history
                for every guest workspace.
              </p>
            </div>
            <div className="rounded-full border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(12,20,40,0.34)] px-4 py-2 text-xs font-medium uppercase tracking-[0.2em] text-[var(--color-lilac)]">
              {userId ? `Guest ${userId.slice(0, 8)}` : 'Connecting guest session'}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[22px] border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(205,201,249,0.08)] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-lilac)]">
                Total Tasks
              </p>
              <p className="mt-2 text-3xl font-semibold text-[var(--color-cream)]">
                {totalTasks}
              </p>
            </div>
            <div className="rounded-[22px] border border-[color:rgba(168,176,94,0.24)] bg-[color:rgba(168,176,94,0.12)] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-sage)]">
                Completed
              </p>
              <p className="mt-2 text-3xl font-semibold text-[var(--color-cream)]">
                {completedTasks}
              </p>
            </div>
            <div className="rounded-[22px] border border-[color:rgba(124,56,49,0.24)] bg-[color:rgba(124,56,49,0.12)] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:rgba(255,214,210,0.82)]">
                Overdue
              </p>
              <p className="mt-2 text-3xl font-semibold text-[var(--color-cream)]">
                {overdueTasks}
              </p>
            </div>
            <div className="rounded-[22px] border border-[color:rgba(43,85,145,0.24)] bg-[color:rgba(43,85,145,0.14)] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:rgba(222,232,255,0.88)]">
                Showing
              </p>
              <p className="mt-2 text-3xl font-semibold text-[var(--color-cream)]">
                {visibleTasks.length}
              </p>
            </div>
          </div>

          <div className="grid gap-3 rounded-[24px] border border-[color:rgba(205,201,249,0.18)] bg-[color:rgba(7,12,25,0.24)] p-4 md:grid-cols-[minmax(0,1.4fr)_200px_220px]">
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search tasks by title"
              className="rounded-xl border border-[color:rgba(205,201,249,0.2)] bg-[color:rgba(7,13,28,0.72)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
            />
            <select
              value={priorityFilter}
              onChange={(event) =>
                setPriorityFilter(event.target.value as PriorityFilter)
              }
              className="rounded-xl border border-[color:rgba(205,201,249,0.2)] bg-[color:rgba(7,13,28,0.72)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
            >
              <option value="ALL">All priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
            <select
              value={labelFilter}
              onChange={(event) => setLabelFilter(event.target.value)}
              className="rounded-xl border border-[color:rgba(205,201,249,0.2)] bg-[color:rgba(7,13,28,0.72)] px-3 py-2 text-sm text-[var(--color-cream)] outline-none"
            >
              <option value="ALL">All labels</option>
              {labels.map((label) => (
                <option key={label.id} value={label.id}>
                  {label.name}
                </option>
              ))}
            </select>
          </div>
        </header>

        {pendingMessage ? (
          <div className="rounded-[22px] border border-[color:rgba(168,176,94,0.3)] bg-[color:rgba(168,176,94,0.12)] px-4 py-3 text-sm text-[var(--color-cream)]">
            {pendingMessage}
          </div>
        ) : null}

        {errorMessage ? (
          <div className="rounded-[22px] border border-[color:rgba(124,56,49,0.42)] bg-[color:rgba(124,56,49,0.18)] px-4 py-3 text-sm text-[var(--color-cream)]">
            {errorMessage}
          </div>
        ) : null}

        <DndContext
          onDragStart={handleDragStart}
          onDragEnd={(event) => {
            void handleDragEnd(event);
          }}
          onDragCancel={handleDragCancel}
        >
          <div className="board-scroll flex gap-4 overflow-x-auto pb-4 lg:gap-5">
            {COLUMNS.map((column) => (
              <Column
                key={column.id}
                column={column}
                tasks={visibleTasks.filter((task) => task.status === column.id)}
                onCreateTask={handleCreateTask}
                onEditTask={handleEditTask}
                onOpenTask={(taskId) => setSelectedTaskId(taskId)}
                isLoading={isBootstrapping}
              />
            ))}
          </div>
          <DragOverlay>
            {activeTask ? <TaskCardPreview task={activeTask} /> : null}
          </DragOverlay>
        </DndContext>
      </div>

      <TaskDetailPanel
        task={selectedTask}
        allLabels={labels}
        comments={selectedComments}
        activities={selectedActivities}
        isLoading={isDetailLoading}
        errorMessage={detailErrorMessage}
        onClose={() => {
          setSelectedTaskId(null);
          setDetailErrorMessage(null);
        }}
        onAddComment={handleAddComment}
        onToggleLabel={handleToggleLabel}
        onCreateLabel={handleCreateLabel}
      />
    </div>
  );
}
