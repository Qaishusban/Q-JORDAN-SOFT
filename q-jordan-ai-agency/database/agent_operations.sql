begin;
create table ai_agency.agent_jobs (
 id uuid primary key,
 owner_id uuid not null references ai_agency.workspaces(owner_id),
 agent text not null check(agent in ('ADAM','LUNA','LEO','MAYA','NOVA','MAX','ARIA','ALEX','SARA','OMAR','ATLAS')),
 company_id text not null, company_name text not null, brief text not null check(length(brief) between 1 and 4000),
 status text not null default 'queued' check(status in ('queued','review','approved','rejected')),
 output jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index agent_jobs_owner_created_idx on ai_agency.agent_jobs(owner_id,created_at desc);
create table ai_agency.agent_events (
 id bigint generated always as identity primary key,
 owner_id uuid not null references ai_agency.workspaces(owner_id),
 job_id uuid not null references ai_agency.agent_jobs(id),
 event text not null, occurred_at timestamptz not null default now()
);
create index agent_events_owner_job_idx on ai_agency.agent_events(owner_id,job_id);
alter table ai_agency.agent_jobs enable row level security;
alter table ai_agency.agent_events enable row level security;
revoke all on ai_agency.agent_jobs,ai_agency.agent_events from public,anon,authenticated;
grant select on ai_agency.agent_jobs,ai_agency.agent_events to authenticated;
create policy owner_read on ai_agency.agent_jobs for select to authenticated using(owner_id=(select auth.uid()));
create policy owner_read on ai_agency.agent_events for select to authenticated using(owner_id=(select auth.uid()));
-- Privileged writes confined to the private schema; every call validates current owner.
create function ai_agency.agent_command(p_action text,p_job uuid,p_agent text default null,p_company text default null,p_brief text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); j ai_agency.agent_jobs%rowtype; c jsonb; st jsonb; v jsonb; result jsonb;
begin
 if u is null or not exists(select 1 from ai_agency.workspaces where owner_id=u) then raise exception 'Agency access denied' using errcode='42501'; end if;
 if p_action='create' then
  if p_job is null or p_agent is null or p_company is null or nullif(trim(p_brief),'') is null or length(p_brief)>4000 then raise exception 'Invalid job'; end if;
  select x into c from ai_agency.workspace_sections s cross join lateral jsonb_array_elements(s.payload) x where s.owner_id=u and s.section='companies' and x->>'id'=p_company;
  if c is null then raise exception 'Company not found'; end if;
  select payload into st from ai_agency.workspace_sections where owner_id=u and section='staff';
  if coalesce(st->p_agent->>'enabled','true')='false' then raise exception 'Agent disabled'; end if;
  insert into ai_agency.agent_jobs(id,owner_id,agent,company_id,company_name,brief) values(p_job,u,p_agent,p_company,c->>'name',trim(p_brief)) on conflict(id) do nothing;
  if found then insert into ai_agency.agent_events(owner_id,job_id,event) values(u,p_job,'created'); end if;
 end if;
 select * into j from ai_agency.agent_jobs where id=p_job and owner_id=u for update;
 if not found then raise exception 'Job not found' using errcode='42501'; end if;
 if p_action='create' then return to_jsonb(j); end if;
 if p_action='run' then
  if j.status='review' then return to_jsonb(j); end if;
  if j.status<>'queued' then raise exception 'Invalid transition'; end if;
  select payload into st from ai_agency.workspace_sections where owner_id=u and section='staff';
  if coalesce(st->j.agent->>'enabled','true')='false' then raise exception 'Agent disabled'; end if;
  select x into c from ai_agency.workspace_sections s cross join lateral jsonb_array_elements(s.payload) x where s.owner_id=u and s.section='companies' and x->>'id'=j.company_id;
  if c is null then raise exception 'Company not found'; end if;
  case j.agent
   when 'ADAM' then
    select jsonb_build_object('queued',count(*) filter(where status='queued'),'awaiting_review',count(*) filter(where status='review'),'approved',count(*) filter(where status='approved')) into v from ai_agency.agent_jobs where owner_id=u and company_id=j.company_id;
    result:=jsonb_build_object('title','Operations review / مراجعة العمليات','findings',v,'next','Review pending jobs and assign owners; no automatic publication.');
   when 'MAX' then
    select jsonb_build_object('currency',c->>'currency','company_budget',c->'budget','active_allocated',coalesce(sum((x->>'budget')::numeric) filter(where x->>'status'='active'),0),'sample_spend',coalesce(sum((x->>'spent')::numeric),0)) into v from ai_agency.workspace_sections s cross join lateral jsonb_array_elements(s.payload) x where s.owner_id=u and s.section='campaigns' and x->>'company'=j.company_id;
    result:=jsonb_build_object('title','Budget review / مراجعة الميزانية','findings',v,'next','Confirm a separate media budget and approval before any external spend; figures are agency records, not platform data.');
   when 'OMAR' then
    select coalesce(jsonb_agg(q),'[]'::jsonb) into v from (select x->>'currency' currency,coalesce(sum((x->>'amount')::numeric) filter(where x->>'kind'='income'),0) income,coalesce(sum((x->>'amount')::numeric) filter(where x->>'kind'='expense'),0) expense,coalesce(sum((x->>'amount')::numeric) filter(where x->>'kind'='deposit'),0) client_funds from ai_agency.workspace_sections s cross join lateral jsonb_array_elements(s.payload) x where s.owner_id=u and s.section='ledger' and x->>'company'=j.company_id group by x->>'currency') q;
    result:=jsonb_build_object('title','Ledger summary / ملخص دفتر الحسابات','findings',v,'next','Keep client funds separate; no foreign currency conversion.');
   when 'ALEX' then
    select coalesce(jsonb_agg(q),'[]'::jsonb) into v from(select x->>'status' status,count(*) count from ai_agency.workspace_sections s cross join lateral jsonb_array_elements(s.payload) x where s.owner_id=u and s.section='leads' and x->>'company'=j.company_id group by x->>'status') q;
    result:=jsonb_build_object('title','Sales pipeline / مسار المبيعات','findings',v,'next','Review new leads and contact only through approved channels.');
   when 'ARIA' then
    select coalesce(jsonb_agg(jsonb_build_object('platform',x->>'platform','date',x->>'date','status',x->>'status')),'[]'::jsonb) into v from ai_agency.workspace_sections s cross join lateral jsonb_array_elements(s.payload) x where s.owner_id=u and s.section='posts' and x->>'company'=j.company_id;
    result:=jsonb_build_object('title','Publishing queue / قائمة النشر','findings',v,'next','Review schedule and creative; nothing is published externally.');
   when 'ATLAS' then
    result:=jsonb_build_object('title','Quality checklist / تدقيق الجودة','findings',jsonb_build_object('brief_present',length(j.brief)>0,'company_present',c is not null,'requires_manual_review',jsonb_build_array('claims','prices','rights','brand','platform policy','budget')),'next','Owner must confirm facts and permissions before approval.');
   when 'LUNA' then
    result:=jsonb_build_object('title','Strategy brief / موجز الاستراتيجية','findings',jsonb_build_object('sector',c->>'sector','budget',c->'budget','currency',c->>'currency','steps',jsonb_build_array('define measurable objective','identify audience from client evidence','test creative variants','compare cost per qualified lead')),'next','Validate audience and market evidence; no external market research performed.');
   when 'NOVA' then
    result:=jsonb_build_object('title','Copy draft / مسودة محتوى','findings',jsonb_build_array('اكتشف خدمات '||j.company_name||' وتواصل معنا لمعرفة التفاصيل.','Discover '||j.company_name||' and contact us for details.'),'next','Edit factual offer and call to action before approval.');
   when 'LEO' then
    result:=jsonb_build_object('title','Creative brief / موجز التصميم','findings',jsonb_build_array('1:1 feed: clear headline and approved logo','9:16 story: product visual + CTA','16:9 banner: consistent brand palette'),'next','Use Creative Studio to make and export actual images; no generated image.');
   when 'MAYA' then
    result:=jsonb_build_object('title','Storyboard / لوحة المشاهد','findings',jsonb_build_array('Scene 1: introduce approved product (0–3 s)','Scene 2: demonstrate verified benefit (3–8 s)','Scene 3: CTA (8–15 s)'),'next','Approve script and asset rights; no rendered video.');
   when 'SARA' then
    result:=jsonb_build_object('title','Reply draft / مسودة رد','findings',jsonb_build_array('شكراً لتواصلكم مع '||j.company_name||'. كيف يمكننا مساعدتكم؟','Thanks for contacting '||j.company_name||'. How can we help?'),'next','Review reply; do not send automatically.');
  end case;
  update ai_agency.agent_jobs set status='review',output=result||jsonb_build_object('engine','server_rules','external_calls',0,'brief',j.brief),updated_at=now() where id=j.id;
  insert into ai_agency.agent_events(owner_id,job_id,event) values(u,j.id,'executed_server_rules');
 elsif p_action in ('approve','reject') then
  if j.status<> 'review' then raise exception 'Invalid transition'; end if;
  update ai_agency.agent_jobs set status=case when p_action='approve' then 'approved' else 'rejected' end,updated_at=now() where id=j.id;
  insert into ai_agency.agent_events(owner_id,job_id,event) values(u,j.id,p_action);
 else raise exception 'Invalid action';
 end if;
 select * into j from ai_agency.agent_jobs where id=p_job and owner_id=u;
 return to_jsonb(j);
end $$;
revoke all on function ai_agency.agent_command(text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function ai_agency.agent_command(text,uuid,text,text,text) to authenticated;
create function public.qja_agent_command(p_action text,p_job uuid,p_agent text default null,p_company text default null,p_brief text default null) returns jsonb language sql security invoker set search_path='' as $$ select ai_agency.agent_command(p_action,p_job,p_agent,p_company,p_brief) $$;
create function public.qja_agent_jobs() returns jsonb language sql security invoker set search_path='' as $$ select coalesce(jsonb_agg(to_jsonb(j) order by j.created_at desc),'[]'::jsonb) from (select * from ai_agency.agent_jobs where owner_id=auth.uid() order by created_at desc limit 100) j $$;
create function public.qja_agent_events(p_job uuid) returns jsonb language sql security invoker set search_path='' as $$ select coalesce(jsonb_agg(to_jsonb(e) order by e.id),'[]'::jsonb) from ai_agency.agent_events e where owner_id=auth.uid() and job_id=p_job $$;
revoke all on function public.qja_agent_command(text,uuid,text,text,text),public.qja_agent_jobs(),public.qja_agent_events(uuid) from public,anon,authenticated;
grant execute on function public.qja_agent_command(text,uuid,text,text,text),public.qja_agent_jobs(),public.qja_agent_events(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
