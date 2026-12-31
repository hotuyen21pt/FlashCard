-- Accounts, and reminders on the phone. Safe to run more than once.

-- Everyone has their own decks. Null: from before there were accounts, so nobody sees it
-- until supabase/claim_old_decks.sql gives it to someone.
alter table public.decks add column if not exists user_id uuid;
create index if not exists decks_user_date_idx on public.decks (user_id, study_date desc);

-- Two people can use the app on one device, one after the other.
alter table public.progress add column if not exists user_id uuid;
alter table public.progress drop constraint if exists progress_pkey;
create unique index if not exists progress_user_device_idx
  on public.progress (user_id, device_id);

-- The short reviews on the day a card is learned: which one is next, and when.
-- Null: only the date in due_on counts.
alter table public.cards add column if not exists recall_step smallint;
alter table public.cards add column if not exists recall_at timestamptz;
create index if not exists cards_recall_idx on public.cards (recall_at)
  where recall_at is not null;

-- The devices that asked for reminders. The browser makes the address and the keys.
create table if not exists public.push_devices (
  endpoint text primary key check (length(endpoint) <= 1000),
  user_id uuid not null,
  p256dh text not null check (length(p256dh) <= 100),
  auth text not null check (length(auth) <= 40),
  -- Reminders come from the first hour until the second one, in the app's time zone.
  from_hour smallint not null default 7,
  to_hour smallint not null default 22,
  last_sent timestamptz not null default now(),
  -- The last day with a reminder, and how many there were on it.
  sent_on date,
  sent_count smallint not null default 0,
  -- The last day on which the cards of that day were looked at.
  daily_on date,
  created_at timestamptz not null default now(),
  check (0 <= from_hour and from_hour < to_hour and to_hour <= 24)
);

create index if not exists push_devices_user_idx on public.push_devices (user_id);

-- Deleting an account deletes what it owns. Only Supabase has auth.users.
do $owner$
declare
  owned text;
begin
  if to_regclass('auth.users') is null then
    return;
  end if;
  foreach owned in array array['decks', 'progress', 'push_devices'] loop
    execute format('alter table public.%I drop constraint if exists %I', owned, owned || '_user_fk');
    execute format(
      'alter table public.%I add constraint %I foreign key (user_id)
         references auth.users (id) on delete cascade',
      owned, owned || '_user_fk'
    );
  end loop;
end
$owner$;

-- Keys that the server and the timer below share. They are made here or by the server,
-- so nobody has to copy them.
create table if not exists public.app_secrets (
  name text primary key,
  value text not null
);
insert into public.app_secrets (name, value)
values ('cron', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (name) do nothing;

-- ASVS 8.2.2, 13.3.2: as for the other tables, only FastAPI may read these.
alter table public.push_devices enable row level security;
alter table public.app_secrets enable row level security;

-- The timer. It only exists on Supabase; a local database skips this part.
do $timer$
begin
  if not exists (select from pg_available_extensions where name = 'pg_cron')
    or not exists (select from pg_available_extensions where name = 'pg_net') then
    raise notice 'No pg_cron or pg_net here: reminders are not sent by themselves.';
    return;
  end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net;

  -- Every five minutes, but only when some device wants reminders.
  perform cron.schedule('flashcard-reminders', '*/5 * * * *', $job$
    select net.http_post(
      url := 'https://flash-card-ebon.vercel.app/api/push/tick',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select value from public.app_secrets where name = 'cron')
      ),
      timeout_milliseconds := 30000
    )
    where exists (select from public.push_devices)
  $job$);

  -- The log of the timer would grow for ever.
  perform cron.schedule('flashcard-reminders-log', '0 20 * * 0', $job$
    delete from cron.job_run_details
    where end_time < now() - interval '7 days'
      and jobid in (select jobid from cron.job where jobname like 'flashcard-reminders%')
  $job$);
end
$timer$;
