-- What the dictionary says about the word on a card: pronunciation, meanings,
-- examples and synonyms. Null: the word was not looked up. It is kept here so that studying
-- does not need the dictionary, also without a connection.
alter table public.cards add column if not exists entry jsonb
  check (pg_column_size(entry) < 40000);
