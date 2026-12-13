-- Mild Education App Schema (Classes 1-7, Profiles, Teacher Classes, Posts, Attachments, Storage)
-- Applied to Supabase project xckafvfyufmgitxpivhi

create schema if not exists private;

create table if not exists public.classes (
  id smallint primary key check (id between 1 and 7),
  name text not null unique,
  grade_number smallint not null unique check (grade_number between 1 and 7),
  created_at timestamptz not null default now()
);

insert into public.classes (id, name, grade_number) values
  (1, 'Class 1', 1),
  (2, 'Class 2', 2),
  (3, 'Class 3', 3),
  (4, 'Class 4', 4),
  (5, 'Class 5', 5),
  (6, 'Class 6', 6),
  (7, 'Class 7', 7)
on conflict (id) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null check (role in ('student', 'teacher')),
  student_class_id smallint references public.classes(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_role_class_consistency check (
    (role = 'student' and student_class_id is not null)
    or (role = 'teacher' and student_class_id is null)
  )
);

create index if not exists idx_profiles_student_class_id
  on public.profiles (student_class_id)
  where student_class_id is not null;

create table if not exists public.teacher_classes (
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id smallint not null references public.classes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (teacher_id, class_id)
);

create index if not exists idx_teacher_classes_class_id
  on public.teacher_classes (class_id, teacher_id);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('homework', 'notes', 'news')),
  content_type text not null check (content_type in ('text', 'video', 'audio', 'document')),
  title text not null check (char_length(trim(title)) > 0),
  body text not null default '',
  class_id smallint not null references public.classes(id),
  author_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null default '',
  due_date timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_posts_class_category_created
  on public.posts (class_id, category, created_at desc);

create index if not exists idx_posts_author_created
  on public.posts (author_id, created_at desc);

create table if not exists public.post_attachments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  storage_bucket text not null default 'learning-materials',
  storage_path text not null unique,
  file_name text not null check (char_length(trim(file_name)) > 0),
  mime_type text not null,
  file_type text not null check (file_type in ('video', 'audio', 'document', 'text', 'image', 'other')),
  file_size_bytes bigint,
  created_at timestamptz not null default now()
);

create index if not exists idx_post_attachments_post_id
  on public.post_attachments (post_id);
