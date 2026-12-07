-- Run in your own Supabase SQL editor. No demo rows are inserted.
create table if not exists public.robot_telemetry (
 id bigint generated always as identity primary key,
 robot_id text not null check (robot_id = 'rc-01'),
 payload jsonb not null,
 received_at bigint not null
);
create index if not exists robot_telemetry_latest on public.robot_telemetry (robot_id, received_at desc);
alter table public.robot_telemetry enable row level security;
-- No anon/user policies: only the server's service role may access this table.
-- A scheduled maintenance query may prune packets older than your chosen retention.

create table if not exists public.waterguard_profiles (
 id uuid primary key,
 provider text not null check (provider in ('google', 'password')),
 email text not null,
 display_name text check (char_length(display_name) between 1 and 100),
 password_salt text,
 password_hash text,
 legacy_account boolean not null default false,
 created_at timestamptz not null default now(),
 unique (provider, email),
 check (
   (provider = 'password' and password_salt is not null and password_hash is not null)
   or (provider = 'google' and password_salt is null and password_hash is null and not legacy_account)
 )
);

alter table public.waterguard_profiles enable row level security;
revoke all on public.waterguard_profiles, public.robot_telemetry from public, anon, authenticated;
grant select, insert, update on public.waterguard_profiles to service_role;
grant select, insert on public.robot_telemetry to service_role;
grant usage, select on sequence public.robot_telemetry_id_seq to service_role;
