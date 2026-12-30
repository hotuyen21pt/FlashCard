-- What each device has studied: answers per day, finished decks and badges. A device
-- always sends all of its own progress, so sending it twice changes nothing. The app
-- adds the devices together.
create table if not exists public.progress (
  device_id uuid primary key,
  data jsonb not null check (pg_column_size(data) < 200000),
  updated_at timestamptz not null default now()
);
create index if not exists progress_updated_idx on public.progress (updated_at desc);

-- ASVS 8.2.2: as for the other tables, only FastAPI may read this one.
alter table public.progress enable row level security;
