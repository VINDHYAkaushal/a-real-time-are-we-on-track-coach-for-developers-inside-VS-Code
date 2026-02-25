-- DevPulse core schema + Prompt Leverage telemetry tables.
-- This migration is designed to be idempotent (safe to re-run).

create extension if not exists pgcrypto;

-- Core app tables ------------------------------------------------------------

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  github_id text unique,
  username text unique,
  name text,
  email text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create index if not exists users_username_idx on public.users (username);
create index if not exists users_github_id_idx on public.users (github_id);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  ai_summary text,
  leetcode_username text,
  school text,
  role text,
  updated_at timestamptz not null default now()
);

create index if not exists profiles_user_id_idx on public.profiles (user_id);

create table if not exists public.github_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  raw_repos jsonb,
  raw_commits jsonb,
  raw_languages jsonb,
  raw_prs jsonb,
  ingested_at timestamptz not null default now()
);

create index if not exists github_data_user_id_ingested_at_idx on public.github_data (user_id, ingested_at desc);

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  total integer,
  consistency integer,
  velocity integer,
  depth integer,
  breadth integer,
  community integer,
  calculated_at timestamptz not null default now()
);

create index if not exists scores_user_id_calculated_at_idx on public.scores (user_id, calculated_at desc);

-- Prompt Leverage extension telemetry ---------------------------------------

create table if not exists public.intent_extension_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  label text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists intent_extension_tokens_user_id_idx on public.intent_extension_tokens (user_id);
create index if not exists intent_extension_tokens_last_used_at_idx on public.intent_extension_tokens (last_used_at desc);

create table if not exists public.intent_sessions (
  id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  repo_root text,
  started_at timestamptz not null default now()
);

create index if not exists intent_sessions_user_id_started_at_idx on public.intent_sessions (user_id, started_at desc);

create table if not exists public.intent_events (
  id bigserial primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  session_id text not null references public.intent_sessions(id) on delete cascade,
  ts timestamptz not null,
  type text not null,
  payload jsonb not null default '{}'::jsonb
);

create index if not exists intent_events_user_id_ts_idx on public.intent_events (user_id, ts desc);
create index if not exists intent_events_session_id_ts_idx on public.intent_events (session_id, ts desc);
create index if not exists intent_events_user_id_type_ts_idx on public.intent_events (user_id, type, ts desc);

