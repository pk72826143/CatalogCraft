create table if not exists public.catalogcraft_visits (
  id bigint generated always as identity primary key,
  visited_at timestamptz not null default now(),
  page text not null check (length(page) <= 86),
  ip inet,
  device text not null check (length(device) <= 140),
  event_key text not null unique
);
alter table public.catalogcraft_visits enable row level security;
revoke all on table public.catalogcraft_visits from public, anon, authenticated;
grant select, insert on table public.catalogcraft_visits to service_role;
grant usage on sequence public.catalogcraft_visits_id_seq to service_role;
create index if not exists catalogcraft_visits_recent on public.catalogcraft_visits (visited_at desc);

create extension if not exists pg_cron;
select cron.schedule('catalogcraft-delete-old-visits', '27 3 * * *',
  $$delete from public.catalogcraft_visits where visited_at < now() - interval '30 days'$$);
