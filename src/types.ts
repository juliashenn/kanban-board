export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export type Label = {
  id: string;
  name: string;
  color: string;
  createdAt: string;
};

export type TaskComment = {
  id: string;
  taskId: string;
  body: string;
  createdAt: string;
};

export type TaskActivity = {
  id: string;
  taskId: string;
  message: string;
  createdAt: string;
};

export type Task = {
  id: string;
  status: TaskStatus;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string | null;
  createdAt: string;
  labels: Label[];
};

export type Column = {
  id: TaskStatus;
  title: string;
};

export type CreateTaskInput = {
  status: TaskStatus;
  title: string;
  description?: string;
  priority?: TaskPriority;
  dueDate?: string | null;
};
