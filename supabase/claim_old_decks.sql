-- Gives everything from before there were accounts to one account. Run it once, after
-- signing up in the app. Put the email of that account between the quotes.
do $$
declare
  my_email text := 'EMAIL_CUA_BAN';
  me uuid;
begin
  select id into me from auth.users where lower(email) = lower(trim(my_email));
  if me is null then
    raise exception 'Chưa có tài khoản nào dùng email %', my_email;
  end if;
  update public.decks set user_id = me where user_id is null;
  -- A device that already sent its progress to this account must not count twice.
  delete from public.progress old
  where old.user_id is null and exists (
    select from public.progress mine
    where mine.user_id = me and mine.device_id = old.device_id
  );
  update public.progress set user_id = me where user_id is null;
end
$$;
select count(*) as so_bo_the_cua_ban from public.decks d
join auth.users u on u.id = d.user_id;
