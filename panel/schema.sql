-- =============================================================================
-- اتریش‌نشین — اسکیمای پنل پرونده‌محور (Supabase / Postgres)
-- فاز ۱ — نسخهٔ ۱ (۴ دسامبر ۲۰۲۶)
--
-- اجرا: Supabase Dashboard → SQL Editor → این فایل را کامل بچسبانید و Run کنید.
-- این اسکریپت idempotent است (اگر جدولی از قبل باشد، دست نمی‌زند).
--
-- یادداشت‌های معماری:
--   * داده‌های خبر و خبرنامه در مونگو می‌مانند؛ این‌جا جدول خبری وجود ندارد.
--   * بخش پرداخت عمداً حذف شده است.
--   * کاربران با Supabase Auth ساخته می‌شوند؛ public.users.id همان auth.uid() است.
--   * پنل سمت سرور با کلید service_role کار می‌کند (RLS را دور می‌زند)؛
--     سیاست‌های RLS برای دسترسی مستقیم مرورگر/توکن کاربر نوشته شده‌اند.
-- =============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- -----------------------------------------------------------------------------
-- تابع به‌روزرسانی updated_at
-- -----------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- هویت و دسترسی
-- -----------------------------------------------------------------------------
create table if not exists public.users (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         citext not null unique,
  full_name     text,
  phone         text,
  is_active     boolean not null default true,
  mfa_enabled   boolean not null default false,
  last_login_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.roles (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique check (key in ('super_admin', 'expert', 'author', 'applicant')),
  label      text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id    uuid not null references public.users(id) on delete cascade,
  role_id    uuid not null references public.roles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

-- -----------------------------------------------------------------------------
-- پرونده
-- -----------------------------------------------------------------------------
create table if not exists public.applicants (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null unique references public.users(id) on delete cascade,
  nationality     text,
  birth_date      date,
  passport_no     text,          -- رمزنگاری‌شده در لایهٔ برنامه (AES-256-GCM)
  current_country text,
  target_route    text,
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.applications (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique,
  applicant_id       uuid not null references public.applicants(id) on delete restrict,
  route_key          text not null,
  status             text not null default 'draft'
                     check (status in ('draft', 'submitted', 'in_review', 'awaiting_documents',
                                       'approved', 'rejected', 'withdrawn', 'closed')),
  priority           smallint not null default 2 check (priority between 1 and 3),
  submitted_at       timestamptz,
  decided_at         timestamptz,
  assigned_expert_id uuid,
  deleted_at         timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.application_statuses (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  from_status    text,
  to_status      text not null,
  changed_by     uuid references public.users(id) on delete set null,
  reason         text,
  created_at     timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- کارشناس و تخصیص
-- -----------------------------------------------------------------------------
create table if not exists public.experts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null unique references public.users(id) on delete cascade,
  specialties     text[] not null default '{}',
  max_active_cases smallint not null default 20,
  is_available    boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.applications
  drop constraint if exists applications_assigned_expert_fk;
alter table public.applications
  add constraint applications_assigned_expert_fk
  foreign key (assigned_expert_id) references public.experts(id) on delete set null;

create table if not exists public.assignments (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  expert_id      uuid not null references public.experts(id) on delete cascade,
  assigned_by    uuid references public.users(id) on delete set null,
  assigned_at    timestamptz not null default now(),
  unassigned_at  timestamptz,
  role_in_case   text not null default 'lead' check (role_in_case in ('lead', 'reviewer', 'observer'))
);

-- -----------------------------------------------------------------------------
-- مدارک
-- -----------------------------------------------------------------------------
create table if not exists public.documents (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  uploaded_by    uuid references public.users(id) on delete set null,
  kind           text not null,
  storage_path   text not null,
  mime_type      text,
  size_bytes     bigint check (size_bytes is null or size_bytes >= 0),
  checksum       text,
  status         text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by    uuid references public.users(id) on delete set null,
  review_note    text,
  expires_at     timestamptz,
  deleted_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- جلسات
-- -----------------------------------------------------------------------------
create table if not exists public.appointments (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  expert_id      uuid references public.experts(id) on delete set null,
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  mode           text not null default 'online' check (mode in ('online', 'in_person')),
  meeting_url    text,
  status         text not null default 'scheduled'
                 check (status in ('scheduled', 'completed', 'cancelled', 'no_show')),
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- -----------------------------------------------------------------------------
-- ارتباطات و ردگیری
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  channel    text not null default 'in_app' check (channel in ('in_app', 'email', 'sms')),
  title      text not null,
  body       text,
  read_at    timestamptz,
  sent_at    timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.users(id) on delete set null,
  actor_role  text,
  action      text not null,
  entity_type text not null,
  entity_id   uuid,
  ip          inet,
  user_agent  text,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid references public.applications(id) on delete set null,
  created_by     uuid references public.users(id) on delete set null,
  assigned_to    uuid references public.users(id) on delete set null,
  subject        text not null,
  status         text not null default 'open'
                 check (status in ('open', 'pending', 'answered', 'closed')),
  priority       smallint not null default 2 check (priority between 1 and 3),
  closed_at      timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- تریگرهای updated_at
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['users', 'applicants', 'applications', 'experts', 'documents',
                            'appointments', 'support_tickets']
  loop
    execute format('drop trigger if exists trg_touch_%1$s on public.%1$I', t);
    execute format('create trigger trg_touch_%1$s before update on public.%1$I
                    for each row execute function public.touch_updated_at()', t);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- ایندکس‌ها
-- -----------------------------------------------------------------------------
create index if not exists applications_status_updated_idx
  on public.applications (status, updated_at desc);
create index if not exists applications_applicant_idx
  on public.applications (applicant_id);
create index if not exists applications_expert_idx
  on public.applications (assigned_expert_id) where deleted_at is null;
create index if not exists documents_application_status_idx
  on public.documents (application_id, status) where deleted_at is null;
create index if not exists assignments_expert_active_idx
  on public.assignments (expert_id, unassigned_at);
create index if not exists assignments_application_idx
  on public.assignments (application_id);
create index if not exists activity_logs_entity_idx
  on public.activity_logs (entity_type, entity_id, created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, read_at);
create index if not exists appointments_application_idx
  on public.appointments (application_id, starts_at desc);
create index if not exists statuses_application_idx
  on public.application_statuses (application_id, created_at desc);

-- -----------------------------------------------------------------------------
-- نقش‌های پایه
-- -----------------------------------------------------------------------------
insert into public.roles (key, label) values
  ('super_admin', 'مدیر کل'),
  ('expert', 'کارشناس'),
  ('author', 'نویسنده'),
  ('applicant', 'متقاضی')
on conflict (key) do nothing;

-- نقش «نویسنده» بعداً اضافه شد؛ برای دیتابیس‌هایی که از قبل ساخته شده‌اند.
-- نویسنده فقط «سئو نما» را می‌بیند و به پرونده‌های متقاضیان دسترسی ندارد.
alter table public.roles drop constraint if exists roles_key_check;
alter table public.roles add constraint roles_key_check
  check (key in ('super_admin', 'expert', 'author', 'applicant'));

-- -----------------------------------------------------------------------------
-- توابع کمکی برای RLS
-- -----------------------------------------------------------------------------
create or replace function public.current_role_keys()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(r.key), '{}'::text[])
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  where ur.user_id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
as $$
  select public.current_role_keys() && array['super_admin', 'expert']::text[];
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select 'super_admin' = any(public.current_role_keys());
$$;

create or replace function public.my_applicant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.applicants where user_id = auth.uid();
$$;

create or replace function public.is_assigned_expert(application uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.assignments a
    join public.experts e on e.id = a.expert_id
    where a.application_id = application
      and a.unassigned_at is null
      and e.user_id = auth.uid()
  );
$$;

create or replace function public.can_see_application(application uuid)
returns boolean
language sql
stable
as $$
  select public.is_admin()
      or public.is_assigned_expert(application)
      or exists (
        select 1
        from public.applications ap
        join public.applicants p on p.id = ap.applicant_id
        where ap.id = application and p.user_id = auth.uid()
      );
$$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.users               enable row level security;
alter table public.roles               enable row level security;
alter table public.user_roles          enable row level security;
alter table public.applicants          enable row level security;
alter table public.applications        enable row level security;
alter table public.application_statuses enable row level security;
alter table public.experts             enable row level security;
alter table public.assignments         enable row level security;
alter table public.documents           enable row level security;
alter table public.appointments        enable row level security;
alter table public.notifications       enable row level security;
alter table public.activity_logs       enable row level security;
alter table public.support_tickets     enable row level security;

do $$
declare
  item record;
begin
  for item in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('users','roles','user_roles','applicants','applications',
                        'application_statuses','experts','assignments','documents',
                        'appointments','notifications','activity_logs','support_tickets')
  loop
    execute format('drop policy if exists %I on %I.%I', item.policyname, item.schemaname, item.tablename);
  end loop;
end;
$$;

-- users: هر کس رکورد خودش؛ کارکنان همه را می‌بینند
create policy users_self_read on public.users
  for select using (id = auth.uid() or public.is_staff());
create policy users_self_update on public.users
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy roles_read on public.roles
  for select using (true);

create policy user_roles_self_read on public.user_roles
  for select using (user_id = auth.uid() or public.is_staff());

-- applicants
create policy applicants_self_read on public.applicants
  for select using (user_id = auth.uid() or public.is_staff());
create policy applicants_self_update on public.applicants
  for update using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- applications
create policy applications_read on public.applications
  for select using (public.can_see_application(id));
create policy applications_staff_write on public.applications
  for all using (public.is_staff()) with check (public.is_staff());

-- statuses: خواندن از راه دسترسی پرونده، نوشتن فقط کارکنان
create policy statuses_read on public.application_statuses
  for select using (public.can_see_application(application_id));
create policy statuses_staff_insert on public.application_statuses
  for insert with check (public.is_staff());

-- experts
create policy experts_read on public.experts
  for select using (user_id = auth.uid() or public.is_staff());

-- assignments
create policy assignments_read on public.assignments
  for select using (public.can_see_application(application_id));
create policy assignments_admin_write on public.assignments
  for all using (public.is_admin()) with check (public.is_admin());

-- documents
create policy documents_read on public.documents
  for select using (public.can_see_application(application_id));
create policy documents_owner_insert on public.documents
  for insert with check (
    public.is_staff()
    or exists (
      select 1 from public.applications ap
      join public.applicants p on p.id = ap.applicant_id
      where ap.id = application_id and p.user_id = auth.uid()
    )
  );
create policy documents_staff_update on public.documents
  for update using (public.is_staff()) with check (public.is_staff());

-- appointments
create policy appointments_read on public.appointments
  for select using (public.can_see_application(application_id));
create policy appointments_staff_write on public.appointments
  for all using (public.is_staff()) with check (public.is_staff());

-- notifications: فقط صاحب پیام
create policy notifications_own_read on public.notifications
  for select using (user_id = auth.uid() or public.is_admin());
create policy notifications_own_update on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- activity_logs: append-only؛ فقط مدیر می‌خواند
create policy activity_admin_read on public.activity_logs
  for select using (public.is_admin());
create policy activity_insert_actor on public.activity_logs
  for insert with check (actor_id is null or actor_id = auth.uid() or public.is_staff());

-- support_tickets
create policy tickets_read on public.support_tickets
  for select using (created_by = auth.uid() or public.is_staff());
create policy tickets_owner_insert on public.support_tickets
  for insert with check (created_by = auth.uid() or public.is_staff());
create policy tickets_staff_update on public.support_tickets
  for update using (public.is_staff()) with check (public.is_staff());

-- -----------------------------------------------------------------------------
-- هیچ‌کس با نقش anon/authenticated حق حذف ندارد (حذف فقط با service_role)
-- -----------------------------------------------------------------------------
revoke delete on all tables in schema public from anon, authenticated;
grant select, insert, update on all tables in schema public to authenticated;
grant select on public.roles to anon;
