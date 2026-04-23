create extension if not exists "pgcrypto";

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  due_date timestamptz,
  priority text not null default 'MEDIUM' check (priority in ('LOW', 'MEDIUM', 'HIGH')),
  status text not null default 'TODO' check (status in ('TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists tasks_user_id_idx on public.tasks (user_id);
create index if not exists tasks_user_id_status_idx on public.tasks (user_id, status);
create index if not exists tasks_due_date_idx on public.tasks (due_date);

create or replace function public.set_tasks_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists tasks_set_updated_at on public.tasks;

create trigger tasks_set_updated_at
before update on public.tasks
for each row
execute function public.set_tasks_updated_at();

alter table public.tasks enable row level security;

drop policy if exists "Users can view their own tasks" on public.tasks;
create policy "Users can view their own tasks"
on public.tasks
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own tasks" on public.tasks;
create policy "Users can insert their own tasks"
on public.tasks
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own tasks" on public.tasks;
create policy "Users can update their own tasks"
on public.tasks
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own tasks" on public.tasks;
create policy "Users can delete their own tasks"
on public.tasks
for delete
to authenticated
using (auth.uid() = user_id);

create table if not exists public.labels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  color text not null default '#CDC9F9',
  created_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists labels_user_id_name_idx
on public.labels (user_id, lower(name));

alter table public.labels enable row level security;

drop policy if exists "Users can view their own labels" on public.labels;
create policy "Users can view their own labels"
on public.labels
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own labels" on public.labels;
create policy "Users can insert their own labels"
on public.labels
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own labels" on public.labels;
create policy "Users can update their own labels"
on public.labels
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own labels" on public.labels;
create policy "Users can delete their own labels"
on public.labels
for delete
to authenticated
using (auth.uid() = user_id);

create table if not exists public.task_labels (
  task_id uuid not null references public.tasks(id) on delete cascade,
  label_id uuid not null references public.labels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (task_id, label_id)
);

create index if not exists task_labels_user_id_idx on public.task_labels (user_id);
create index if not exists task_labels_task_id_idx on public.task_labels (task_id);
create index if not exists task_labels_label_id_idx on public.task_labels (label_id);

alter table public.task_labels enable row level security;

drop policy if exists "Users can view their own task labels" on public.task_labels;
create policy "Users can view their own task labels"
on public.task_labels
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own task labels" on public.task_labels;
create policy "Users can insert their own task labels"
on public.task_labels
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own task labels" on public.task_labels;
create policy "Users can delete their own task labels"
on public.task_labels
for delete
to authenticated
using (auth.uid() = user_id);

create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists task_comments_task_id_idx on public.task_comments (task_id);
create index if not exists task_comments_user_id_idx on public.task_comments (user_id);
create index if not exists task_comments_created_at_idx on public.task_comments (created_at);

alter table public.task_comments enable row level security;

drop policy if exists "Users can view their own comments" on public.task_comments;
create policy "Users can view their own comments"
on public.task_comments
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own comments" on public.task_comments;
create policy "Users can insert their own comments"
on public.task_comments
for insert
to authenticated
with check (auth.uid() = user_id);

create table if not exists public.task_activity (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null default 'UPDATED' check (
    action_type in ('CREATED', 'UPDATED', 'STATUS_CHANGED', 'COMMENTED', 'LABEL_UPDATED')
  ),
  message text not null check (char_length(trim(message)) > 0),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists task_activity_task_id_idx on public.task_activity (task_id);
create index if not exists task_activity_user_id_idx on public.task_activity (user_id);
create index if not exists task_activity_created_at_idx on public.task_activity (created_at);

alter table public.task_activity enable row level security;

drop policy if exists "Users can view their own activity" on public.task_activity;
create policy "Users can view their own activity"
on public.task_activity
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own activity" on public.task_activity;
create policy "Users can insert their own activity"
on public.task_activity
for insert
to authenticated
with check (auth.uid() = user_id);
