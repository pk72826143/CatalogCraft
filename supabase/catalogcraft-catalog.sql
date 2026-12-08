begin;
create table if not exists public.catalogcraft_catalog (
  id integer primary key check (id = 1),
  snapshot jsonb not null,
  published_at timestamptz not null default now()
);
alter table public.catalogcraft_catalog enable row level security;
revoke all on public.catalogcraft_catalog from public, anon, authenticated;
grant select, insert, update on public.catalogcraft_catalog to service_role;
commit;
