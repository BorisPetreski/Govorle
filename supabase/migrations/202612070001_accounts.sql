begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 40));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();
insert into public.profiles(id, display_name)
select id, left(coalesce(raw_user_meta_data ->> 'display_name', ''), 40) from auth.users
on conflict (id) do nothing;

create table public.game_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  puzzle_date date not null,
  schedule_version text not null default 'v1' check (schedule_version = 'v1'),
  guesses text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, puzzle_date, schedule_version),
  check (cardinality(guesses) between 0 and 6)
);

alter table public.profiles enable row level security;
alter table public.game_progress enable row level security;
revoke all on public.profiles, public.game_progress from anon, authenticated;
grant select on public.profiles, public.game_progress to authenticated;
grant update (display_name) on public.profiles to authenticated;
create policy profiles_read_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated
using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy progress_read_own on public.game_progress for select to authenticated using ((select auth.uid()) = user_id);

-- Writes are append-only and serialized per puzzle to prevent stale devices
-- from shortening or replacing an existing attempt sequence.
create function public.save_game_progress(entries jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  item jsonb;
  incoming text[];
  puzzle_day date;
begin
  if owner_id is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries) > 10000 then
    raise exception 'Invalid progress payload';
  end if;
  for item in select value from jsonb_array_elements(entries) order by value ->> 'puzzle_date' loop
    puzzle_day := (item ->> 'puzzle_date')::date;
    if puzzle_day is null or puzzle_day < date '2026-12-07' or puzzle_day > (now() at time zone 'Europe/Skopje')::date then
      raise exception 'Invalid puzzle date';
    end if;
    if jsonb_typeof(item -> 'guesses') is distinct from 'array' then raise exception 'Invalid guesses'; end if;
    incoming := array(select jsonb_array_elements_text(item -> 'guesses'));
    if cardinality(incoming) not between 0 and 6 or exists (
      select 1 from unnest(incoming) as guess where guess is null or guess !~ '^[абвгдѓежзѕијклљмнњопрстќуфхцчџш]{5}$'
    ) then raise exception 'Invalid guesses'; end if;
    insert into public.game_progress(user_id, puzzle_date, schedule_version, guesses)
      values (owner_id, puzzle_day, 'v1', incoming)
    on conflict (user_id, puzzle_date, schedule_version) do update
      set guesses = excluded.guesses, updated_at = now()
      where cardinality(excluded.guesses) > cardinality(public.game_progress.guesses)
        and (cardinality(public.game_progress.guesses) = 0 or
          excluded.guesses[1:cardinality(public.game_progress.guesses)] = public.game_progress.guesses);
  end loop;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.save_game_progress(jsonb) from public, anon;
grant execute on function public.save_game_progress(jsonb) to authenticated;
commit;
