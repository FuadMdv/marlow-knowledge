-- Company search. The rule that matters lives here as well as in the app: a row of text can be selected only by someone
-- who may open its document. Row level security adds that condition to every query, before any ranking.

create type source as enum ('drive', 'notion', 'slack');

create table people (
  id uuid primary key,                       -- the user id from Supabase Auth
  name text not null check (length(name) between 2 and 120),
  email text not null unique,
  is_admin boolean not null default false    -- runs syncs; gives no right to read documents
);

create table groups (id text primary key, name text not null);

create table group_members (
  group_id text not null references groups on delete cascade,
  person_id uuid not null references people on delete cascade,
  primary key (group_id, person_id)
);
create index on group_members (person_id);

create table documents (
  id text primary key,                       -- "drive-travel-policy"
  source source not null,
  external_id text not null,
  title text not null,
  url text not null,
  owner_id uuid references people on delete set null,
  updated_at timestamptz not null,
  content_hash text not null,
  access_checked_at timestamptz not null,    -- the last time the source confirmed who may open it
  unique (source, external_id)
);
create index on documents (owner_id);

create table document_groups (
  document_id text not null references documents on delete cascade,
  group_id text not null references groups on delete cascade,
  primary key (document_id, group_id)
);
create index on document_groups (group_id);

create table document_people (
  document_id text not null references documents on delete cascade,
  person_id uuid not null references people on delete cascade,
  primary key (document_id, person_id)
);
create index on document_people (person_id);

create table chunks (
  id text primary key,
  document_id text not null references documents on delete cascade,
  position integer not null check (position >= 0),
  heading text not null,
  body text not null,
  written_at timestamptz not null,
  is_suspicious boolean not null default false,
  words tsvector generated always as (setweight(to_tsvector('english', heading), 'A') || to_tsvector('english', body)) stored
);
create index on chunks (document_id);
create index on chunks using gin (words);

create table statements (
  id text primary key,
  document_id text not null references documents on delete cascade,
  chunk_id text not null references chunks on delete cascade,
  fact_key text not null,
  scope text not null,
  value numeric not null,
  quote text not null
);
create index on statements (fact_key, scope);
create index on statements (document_id);
create index on statements (chunk_id);

create table rulings (
  id bigint generated always as identity primary key,
  fact_key text not null,
  scope text not null,
  statement_ids text[] not null,             -- everything the ruling was made on
  document_ids text[] not null,
  correct_statement_id text not null check (correct_statement_id = any (statement_ids)),
  decided_by uuid not null references people on delete restrict,
  decided_at timestamptz not null default now(),
  note text not null check (length(trim(note)) between 5 and 500)
);
create index on rulings (fact_key, scope, decided_at desc);

create table questions (
  id bigint generated always as identity primary key,
  person_id uuid not null references people on delete cascade,
  question text not null check (length(question) between 3 and 400),
  asked_at timestamptz not null default now(),
  state text not null check (state in ('answered', 'not_found', 'passages')),
  mode text not null check (mode in ('live', 'saved', 'none')),
  claims jsonb not null default '[]' check (jsonb_typeof(claims) = 'array'),
  nearest_document_id text,                  -- no reference: the document may be gone, and then the question stays hidden
  cost numeric check (cost >= 0)
);
create index on questions (person_id, asked_at desc);
create index on questions (nearest_document_id);

create table feedback (
  question_id bigint primary key references questions on delete cascade,
  is_helpful boolean not null,
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now()
);

create table sync_cursors (source source primary key, cursor text not null, saved_at timestamptz not null default now());

create table sync_runs (
  id bigint generated always as identity primary key,
  source source not null,
  started_at timestamptz not null default now(),
  status text not null check (status in ('ok', 'partial', 'failed')),
  cursor_before text,
  cursor_after text,
  check (status = 'ok' or cursor_after is not distinct from cursor_before)
);
create index on sync_runs (source, started_at desc);

create table sync_changes (
  id bigint generated always as identity primary key,
  run_id bigint not null references sync_runs on delete cascade,
  kind text not null check (kind in ('added', 'edited', 'access', 'removed')),
  document_id text not null,                 -- no reference: the document may be gone
  title text not null
);
create index on sync_changes (run_id);

-- These run as the table owner, because the access lists themselves are closed to readers.
create function is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from people where id = auth.uid()), false)
$$;

create function is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from people where id = auth.uid())
$$;

-- Access that the source has not confirmed for a day does not count.
create function readable_documents() returns setof text language sql stable security definer set search_path = public as $$
  select d.id from documents d
  where d.access_checked_at >= now() - interval '24 hours' and (
    exists (select 1 from document_people p where p.document_id = d.id and p.person_id = auth.uid())
    or exists (
      select 1 from document_groups g join group_members m on m.group_id = g.group_id
      where g.document_id = d.id and m.person_id = auth.uid()
    )
  )
$$;

alter table people enable row level security;
alter table groups enable row level security;
alter table group_members enable row level security;
alter table documents enable row level security;
alter table document_groups enable row level security;
alter table document_people enable row level security;
alter table chunks enable row level security;
alter table statements enable row level security;
alter table rulings enable row level security;
alter table questions enable row level security;
alter table feedback enable row level security;
alter table sync_cursors enable row level security;
alter table sync_runs enable row level security;
alter table sync_changes enable row level security;

create policy people_read on people for select to authenticated using (is_staff());
create policy documents_read on documents for select to authenticated using (id in (select readable_documents()));
create policy chunks_read on chunks for select to authenticated using (document_id in (select readable_documents()));
create policy statements_read on statements for select to authenticated using (document_id in (select readable_documents()));

-- A ruling names documents, so it is visible only to someone who may open every one of them.
create policy rulings_read on rulings for select to authenticated
  using (not exists (select unnest(document_ids) except select readable_documents()));

create policy questions_read on questions for select to authenticated using (person_id = auth.uid());
create policy feedback_read on feedback for select to authenticated
  using (exists (select 1 from questions q where q.id = question_id and q.person_id = auth.uid()));
create policy feedback_add on feedback for insert to authenticated
  with check (exists (select 1 from questions q where q.id = question_id and q.person_id = auth.uid()));

create policy runs_read on sync_runs for select to authenticated using (is_admin());
-- An admin sees the titles of documents they may open. A removed document has no access list left, so it stays hidden here.
create policy changes_read on sync_changes for select to authenticated
  using (is_admin() and document_id in (select readable_documents()));

-- Search by words. It runs with the rights of the caller, so row level security has already removed every closed chunk.
create function search_chunks(search_text text, max_results integer default 8)
returns table (id text, document_id text, heading text, body text, rank real)
language sql stable security invoker set search_path = public as $$
  select c.id, c.document_id, c.heading, c.body, ts_rank(c.words, websearch_to_tsquery('english', search_text)) as rank
  from chunks c
  where c.words @@ websearch_to_tsquery('english', search_text)
  order by rank desc, c.id
  limit least(greatest(max_results, 1), 50)
$$;

-- The only way to rule. It collects the statements itself, so a caller cannot leave one out.
create function rule_on_contradiction(p_fact_key text, p_scope text, p_correct_statement_id text, p_note text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  found_ids text[];
  found_documents text[];
  new_id bigint;
begin
  select array_agg(s.id order by s.id), array_agg(distinct s.document_id) into found_ids, found_documents
  from statements s
  where s.fact_key = p_fact_key and s.scope = p_scope and s.document_id in (select readable_documents());

  if found_ids is null or cardinality(found_documents) < 2 or not p_correct_statement_id = any (found_ids) then
    raise exception 'There is no such contradiction';
  end if;
  if not exists (select 1 from documents d where d.id = any (found_documents) and d.owner_id = auth.uid()) then
    raise exception 'Only an owner of one of these documents can decide';
  end if;

  insert into rulings (fact_key, scope, statement_ids, document_ids, correct_statement_id, decided_by, note)
  values (p_fact_key, p_scope, found_ids, found_documents, p_correct_statement_id, auth.uid(), p_note)
  returning id into new_id;
  return new_id;
end $$;

-- Questions without an answer, for the knowledge manager and for the owner of the closest document. No names of askers.
-- A question asked next to a document the reader may not open is left out: its words could describe that document.
create function unanswered_questions() returns table (question text, times_asked bigint, last_asked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select min(q.question), count(*), max(q.asked_at) from questions q
  left join documents d on d.id = q.nearest_document_id
  where q.state = 'not_found' and (is_admin() or d.owner_id = auth.uid())
    and (q.nearest_document_id is null or q.nearest_document_id in (select readable_documents()))
  group by lower(trim(q.question))
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant select on people, documents, chunks, statements, rulings, feedback, sync_runs, sync_changes to authenticated;
-- The stored claims quote documents that may be closed by now. Only the server reads them, and checks them again.
grant select (id, person_id, question, asked_at, state, mode) on questions to authenticated;
grant insert on feedback to authenticated;
-- The sync and the answer log write with the service role, which is never sent to a browser.
