create table public.decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text check (char_length(title) between 1 and 120),
  study_date date not null,
  front_lang text not null default 'en-US',
  back_lang text not null default 'vi-VN',
  created_at timestamptz not null default now()
);
create index decks_user_date_idx on public.decks (user_id, study_date desc);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks (id) on delete cascade,
  front text not null check (char_length(front) between 1 and 2000),
  back text not null check (char_length(back) between 1 and 2000),
  interval_days integer not null default 0,
  ease double precision not null default 2.5,
  due_on date not null,
  created_at timestamptz not null default now()
);
create index cards_deck_due_idx on public.cards (deck_id, due_on);

-- ASVS 8.2.2: Supabase exposes public tables over its own REST API with the
-- browser key. RLS on with no policies closes that door; only FastAPI, which
-- connects as the table owner, can read these tables.
alter table public.decks enable row level security;
alter table public.cards enable row level security;

-- Remove a user's data with their account. auth.users exists only on Supabase.
do $$
begin
  if to_regclass('auth.users') is not null then
    alter table public.decks add constraint decks_user_fk
      foreign key (user_id) references auth.users (id) on delete cascade;
  end if;
end $$;
