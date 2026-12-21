begin;
create schema ai_agency;
revoke all on schema ai_agency from public, anon, authenticated;
grant usage on schema ai_agency to authenticated;
create table ai_agency.workspaces (
 owner_id uuid primary key references auth.users(id) on delete restrict,
 revision bigint not null default 0 check(revision>=0),
 updated_at timestamptz not null default now()
);
create table ai_agency.workspace_sections (
 owner_id uuid not null references ai_agency.workspaces(owner_id) on delete cascade,
 section text not null check(section in ('lang','light','brand','logo','currency','companies','tasks','staff','campaigns','leads','posts','ledger','connections','chats','plans','designs','audit')),
 payload jsonb not null,
 updated_at timestamptz not null default now(),
 primary key(owner_id,section)
);
alter table ai_agency.workspaces enable row level security;
alter table ai_agency.workspace_sections enable row level security;
revoke all on all tables in schema ai_agency from public,anon,authenticated;
grant select,update(revision,updated_at) on ai_agency.workspaces to authenticated;
grant select,insert,update(payload,updated_at) on ai_agency.workspace_sections to authenticated;
create policy owner_select on ai_agency.workspaces for select to authenticated using ((select auth.uid())=owner_id);
create policy owner_update on ai_agency.workspaces for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
create policy owner_select on ai_agency.workspace_sections for select to authenticated using ((select auth.uid())=owner_id);
create policy owner_insert on ai_agency.workspace_sections for insert to authenticated with check ((select auth.uid())=owner_id);
create policy owner_update on ai_agency.workspace_sections for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
create function public.qja_load_workspace() returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_revision bigint; v_state jsonb;
begin
 select revision into v_revision from ai_agency.workspaces where owner_id=(select auth.uid());
 if not found then raise exception 'Agency access denied' using errcode='42501'; end if;
 select coalesce(jsonb_object_agg(section,payload),'{}'::jsonb) into v_state from ai_agency.workspace_sections where owner_id=(select auth.uid());
 return jsonb_build_object('revision',v_revision,'state',v_state);
end $$;
create function public.qja_save_workspace(p_revision bigint,p_state jsonb) returns bigint language plpgsql security invoker set search_path='' as $$
declare v_revision bigint; v_sections text[]:=array['lang','light','brand','logo','currency','companies','tasks','staff','campaigns','leads','posts','ledger','connections','chats','plans','designs','audit'];
begin
 if auth.uid() is null then raise exception 'Agency access denied' using errcode='42501'; end if;
 if jsonb_typeof(p_state) is distinct from 'object' or pg_column_size(p_state)>8388608 or not (p_state ?& v_sections) or exists(select 1 from jsonb_object_keys(p_state) k where not(k=any(v_sections))) then raise exception 'Invalid or oversized workspace'; end if;
 if exists(select 1 from unnest(array['companies','tasks','campaigns','leads','posts','ledger','plans','designs','audit']) s where jsonb_typeof(p_state->s) is distinct from 'array') or exists(select 1 from unnest(array['staff','connections','chats']) s where jsonb_typeof(p_state->s) is distinct from 'object') then raise exception 'Invalid workspace sections'; end if;
 update ai_agency.workspaces set revision=revision+1,updated_at=now() where owner_id=(select auth.uid()) and revision=p_revision returning revision into v_revision;
 if not found then raise exception 'Workspace conflict or access denied' using errcode='40001'; end if;
 insert into ai_agency.workspace_sections(owner_id,section,payload) select auth.uid(),key,value from jsonb_each(p_state)
 on conflict(owner_id,section) do update set payload=excluded.payload,updated_at=now();
 return v_revision;
end $$;
revoke all on function public.qja_load_workspace() from public,anon,authenticated;
revoke all on function public.qja_save_workspace(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.qja_load_workspace() to authenticated;
grant execute on function public.qja_save_workspace(bigint,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;