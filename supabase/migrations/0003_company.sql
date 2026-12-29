-- What the app keeps beside the documents, and sign-in with an email and a password.

alter table people add column title text not null default '';
alter table documents add column kind text not null default 'page' check (kind in ('page', 'thread'));
alter table documents add column added bigint generated always as identity;
alter table chunks add column kind text not null default 'page' check (kind in ('page', 'thread'));
alter table chunks add column embedding real[];
alter table questions add column passage_ids text[] not null default '{}';
alter table questions add column dropped_claims integer not null default 0 check (dropped_claims >= 0);
alter table sync_runs add column problems jsonb not null default '[]' check (jsonb_typeof(problems) = 'array');
alter table sync_changes add column details jsonb not null default '{}'; -- how many passages changed, and who could open it before and after

create table owner_questions (
  id bigint generated always as identity primary key,
  contradiction_id text not null,
  statement_ids text[] not null,
  asked_by uuid not null references people on delete cascade,
  asked_at timestamptz not null
);

create table gap_decisions (
  id bigint generated always as identity primary key,
  question_key text not null,
  status text not null check (status in ('answered', 'dismissed', 'open')),
  document_id text,                          -- no reference: the document may be gone
  by uuid not null references people on delete restrict,
  at timestamptz not null,
  check ((status = 'answered') = (document_id is not null))
);

-- One sync of a source at a time, on all servers together. A lock left by a crash runs out.
create table sync_locks (source source primary key, until timestamptz not null);

create table accounts (
  person_id uuid primary key references people on delete cascade,
  email text not null unique check (email = lower(email) and email like '%_@_%'),
  password_hash text not null,               -- scrypt, with a salt of its own
  failed_tries integer not null default 0 check (failed_tries >= 0),
  locked_until timestamptz
);

create table sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'), -- the token itself is only in the browser
  person_id uuid not null references accounts on delete cascade,
  expires_at timestamptz not null
);
create index on sessions (person_id);

-- Only the server reads these: there are no policies and no grants.
alter table owner_questions enable row level security;
alter table gap_decisions enable row level security;
alter table sync_locks enable row level security;
alter table accounts enable row level security;
alter table sessions enable row level security;
revoke all on owner_questions, gap_decisions, sync_locks, accounts, sessions from anon, authenticated;
