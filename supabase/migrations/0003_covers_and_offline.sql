-- The cover the user chose for a deck. Null: the app picks one from the id.
alter table public.decks add column if not exists color smallint check (color between 0 and 5);
alter table public.decks add column if not exists picture smallint check (picture between 0 and 5);
-- The last rating that was applied. A phone that was offline can send it twice.
alter table public.cards add column if not exists last_review uuid;
