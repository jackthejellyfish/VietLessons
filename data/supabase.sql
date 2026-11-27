-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists kv (
  key text primary key,
  value jsonb not null,
  updated bigint not null
);

alter table kv enable row level security;

-- No sign-in: the site's key can read and write this one table.
drop policy if exists "signed-in only" on kv;
drop policy if exists "open" on kv;
create policy "open" on kv for all to anon using (true) with check (true);

grant select, insert, update, delete on public.kv to anon;
