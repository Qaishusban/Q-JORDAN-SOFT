-- STAGED FOR REVIEW ONLY. Do not execute against production until the owner has
-- verified a Supabase Auth administrator, approved the coordinated cutover,
-- reviewed other applications sharing the project, and tested a rollback plan.
-- Scope: company website tables and its two image buckets only. No rows deleted.
-- Existing admin_users passwords are not copied; rotate legacy credentials.
begin;

create schema if not exists qjs_website_private;
revoke all on schema qjs_website_private from public, anon, authenticated;

create table public.qjs_website_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.qjs_website_admins enable row level security;
revoke all on public.qjs_website_admins from public, anon, authenticated;
grant select on public.qjs_website_admins to authenticated;
create policy qjs_admin_self on public.qjs_website_admins for select to authenticated
  using (user_id = (select auth.uid()));

create table public.qjs_portal_settings (
  id integer primary key check (id = 1),
  customer_enabled boolean not null default false
);
insert into public.qjs_portal_settings(id) values (1);
alter table public.qjs_portal_settings enable row level security;
revoke all on public.qjs_portal_settings from public, anon, authenticated;
grant select on public.qjs_portal_settings to anon, authenticated;
create policy qjs_portal_settings_read on public.qjs_portal_settings for select to anon, authenticated using (true);

alter table public.quote_requests
  add column customer_id uuid references auth.users(id) on delete set null;
alter table public.quote_requests alter column customer_id set default auth.uid();
create index qjs_quote_customer_idx on public.quote_requests(customer_id,created_at desc);

create table public.qjs_customer_events (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users(id) on delete cascade,
  kind text not null check (kind in ('quote_received','quote_status','catalogue_added')),
  reference_id uuid not null,
  status text check (status in ('new','contacted','approved','rejected')),
  subject_ar text,
  subject_en text,
  created_at timestamptz not null default now(),
  check ((kind='catalogue_added' and customer_id is null and status is null)
      or (kind in ('quote_received','quote_status') and customer_id is not null and status is not null))
);
create index qjs_customer_events_owner_idx on public.qjs_customer_events(customer_id,created_at desc);
alter table public.qjs_customer_events enable row level security;
revoke all on public.qjs_customer_events from public, anon, authenticated;
grant select on public.qjs_customer_events to authenticated;
create policy qjs_customer_event_read on public.qjs_customer_events for select to authenticated
 using ((select auth.uid()) is not null and (customer_id is null or customer_id=(select auth.uid())));

create table public.qjs_event_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.qjs_customer_events(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key(user_id,event_id)
);
alter table public.qjs_event_reads enable row level security;
revoke all on public.qjs_event_reads from public, anon, authenticated;
grant select, insert on public.qjs_event_reads to authenticated;
create policy qjs_event_reads_select on public.qjs_event_reads for select to authenticated
  using (user_id=(select auth.uid()));
create policy qjs_event_reads_insert on public.qjs_event_reads for insert to authenticated
  with check (user_id=(select auth.uid()) and exists (
    select 1 from public.qjs_customer_events e where e.id=event_id
      and (e.customer_id is null or e.customer_id=(select auth.uid()))));

-- Replace all permissive policies on the six existing website tables.
-- Abort if the table list differs from the reviewed schema before execution.
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_catalog.pg_policies
    where schemaname='public' and tablename in
      ('admin_users','quote_requests','projects','services','packages','footer_settings','project_screenshots')
  loop
    execute format('drop policy %I on public.%I',p.policyname,p.tablename);
  end loop;
end $$;
alter table public.admin_users enable row level security;
revoke all on public.admin_users from public,anon,authenticated;
-- Legacy credentials remain inaccessible to API roles. Do not use them.

alter table public.quote_requests enable row level security;
revoke all on public.quote_requests from public,anon,authenticated;
grant insert(full_name,email,phone,project_type,message,status) on public.quote_requests to anon,authenticated;
grant select on public.quote_requests to authenticated;
grant update(status) on public.quote_requests to authenticated;
create policy qjs_guest_quote_insert on public.quote_requests for insert to anon
  with check (customer_id is null and status='new');
create policy qjs_customer_quote_insert on public.quote_requests for insert to authenticated
  with check (customer_id=(select auth.uid()) and status='new' and
    (exists(select 1 from public.qjs_portal_settings where id=1 and customer_enabled)
     or exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid()))));
create policy qjs_quote_own_or_admin on public.quote_requests for select to authenticated
  using (customer_id=(select auth.uid()) or exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid())));
create policy qjs_admin_quote_status on public.quote_requests for update to authenticated
  using (exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid())))
  with check (exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid()))
    and status in ('new','contacted','approved','rejected'));

do $$
declare t text;
begin
  foreach t in array array['projects','services','packages','footer_settings','project_screenshots']
  loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select on public.%I to anon,authenticated',t);
    execute format('grant insert,update,delete on public.%I to authenticated',t);
    execute format('create policy qjs_catalogue_read on public.%I for select to anon,authenticated using (true)',t);
    execute format('create policy qjs_catalogue_admin_insert on public.%I for insert to authenticated with check (exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid())))',t);
    execute format('create policy qjs_catalogue_admin_update on public.%I for update to authenticated using (exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid())))',t);
    execute format('create policy qjs_catalogue_admin_delete on public.%I for delete to authenticated using (exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid())))',t);
  end loop;
end $$;

-- Only reviewed policies for the two company-site image buckets are removed.
drop policy if exists "Public delete screenshots" on storage.objects;
drop policy if exists "Public read screenshots" on storage.objects;
drop policy if exists "Public update screenshots" on storage.objects;
drop policy if exists "Public upload screenshots" on storage.objects;
drop policy if exists "allow public read project images" on storage.objects;
drop policy if exists "allow public upload project images" on storage.objects;
create policy qjs_website_images_read on storage.objects for select to anon,authenticated
 using (bucket_id in ('projects-1','project-screenshots'));
create policy qjs_website_images_insert on storage.objects for insert to authenticated
 with check (bucket_id in ('projects-1','project-screenshots') and exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid())));
create policy qjs_website_images_update on storage.objects for update to authenticated
 using (bucket_id in ('projects-1','project-screenshots') and exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid())))
 with check (bucket_id in ('projects-1','project-screenshots') and exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid())));
create policy qjs_website_images_delete on storage.objects for delete to authenticated
 using (bucket_id in ('projects-1','project-screenshots') and exists(select 1 from public.qjs_website_admins a where a.user_id=(select auth.uid())));

-- The trigger functions never expose a callable API. They have to run with
-- elevated rights to insert immutable events that clients cannot forge.
create function qjs_website_private.record_quote_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.customer_id is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.status='new' then
      insert into public.qjs_customer_events(customer_id,kind,reference_id,status)
      values(new.customer_id,'quote_received',new.id,new.status);
    end if;
  elsif old.status is distinct from new.status and new.status in ('new','contacted','approved','rejected') then
    insert into public.qjs_customer_events(customer_id,kind,reference_id,status)
    values(new.customer_id,'quote_status',new.id,new.status);
  end if;
  return new;
end $$;
revoke all on function qjs_website_private.record_quote_event() from public,anon,authenticated;
create trigger qjs_quote_notification after insert or update of status on public.quote_requests
 for each row execute function qjs_website_private.record_quote_event();

create function qjs_website_private.record_catalogue_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.qjs_customer_events(kind,reference_id,subject_ar,subject_en)
  values('catalogue_added',new.id,coalesce(new.title_ar,new.title,new.title_en),coalesce(new.title_en,new.title,new.title_ar));
  return new;
end $$;
revoke all on function qjs_website_private.record_catalogue_event() from public,anon,authenticated;
create trigger qjs_project_notification after insert on public.projects
 for each row execute function qjs_website_private.record_catalogue_event();
create trigger qjs_service_notification after insert on public.services
 for each row execute function qjs_website_private.record_catalogue_event();
create trigger qjs_package_notification after insert on public.packages
 for each row execute function qjs_website_private.record_catalogue_event();

commit;
-- AFTER independently creating and confirming the intended administrator in Auth:
-- insert into public.qjs_website_admins(user_id) values ('verified-auth-user-uuid');
-- AFTER role/ownership tests and approved rollout:
-- update public.qjs_portal_settings set customer_enabled=true where id=1;
