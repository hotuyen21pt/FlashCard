drop index if exists public.decks_user_date_idx;
alter table public.decks drop constraint if exists decks_user_fk;
alter table public.decks drop column if exists user_id;
create index if not exists decks_study_date_idx on public.decks (study_date desc);
