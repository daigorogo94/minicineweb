-- Entertainment Land: run this in Supabase SQL Editor before deploying the function.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.access_codes (
  code_hash text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.episode_assets (
  episode_no smallint primary key check (episode_no between 1 and 12),
  storage_path text not null
);

create table if not exists public.download_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  episode_no smallint not null check (episode_no between 1 and 12),
  status text not null default 'requested' check (status in ('requested','completed','incomplete','failed')),
  created_at timestamptz not null default now(),
  reported_at timestamptz,
  report_detail text
);

create schema if not exists private;
create or replace function private.issue_access_code()
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_code text := upper(encode(gen_random_bytes(16), 'hex'));
begin
  insert into public.access_codes (code_hash)
  values (encode(digest(v_code, 'sha256'), 'hex'));
  return v_code;
end;
$$;
revoke all on function private.issue_access_code() from public, anon, authenticated;

alter table public.access_codes enable row level security;
alter table public.episode_assets enable row level security;
alter table public.download_events enable row level security;

drop policy if exists "Users can read their download events" on public.download_events;
create policy "Users can read their download events"
  on public.download_events for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.redeem_access_code(p_code_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then return false; end if;
  perform 1 from public.access_codes where code_hash = p_code_hash for update;
  if not found then return false; end if;
  update public.access_codes
    set redeemed_by = v_user_id, redeemed_at = now()
    where code_hash = p_code_hash and redeemed_by is null;
  if found then return true; end if;
  return exists (
    select 1 from public.access_codes
    where code_hash = p_code_hash and redeemed_by = v_user_id
  );
end;
$$;

revoke all on function public.redeem_access_code(text) from public, anon;
grant execute on function public.redeem_access_code(text) to authenticated;
revoke all on public.access_codes, public.episode_assets, public.download_events from anon, authenticated;
grant select on public.download_events to authenticated;

-- Crea un bucket PRIVADO llamado "episodes" desde Storage.
-- Después inserta aquí el número de capítulo y la ruta del objeto subido.
-- Ejemplo: insert into public.episode_assets (episode_no, storage_path) values (1, 'season-1/episode-01.mp4');
-- Para emitir un código desde SQL Editor: select private.issue_access_code();
-- Copia el valor devuelto y entrégalo a una persona; no vuelvas a mostrarlo.

