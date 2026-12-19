create extension if not exists pgcrypto;
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default '知忆同学', avatar_url text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.knowledge_cards (
  id text not null, user_id uuid not null references auth.users(id) on delete cascade, data jsonb not null, updated_at timestamptz not null default now(), primary key (id, user_id)
);
create table if not exists public.review_records (
  id text not null, user_id uuid not null references auth.users(id) on delete cascade, card_id text not null, data jsonb not null, created_at timestamptz not null default now(), primary key (id, user_id)
);
create table if not exists public.courses (id text not null, user_id uuid not null references auth.users(id) on delete cascade, data jsonb not null, primary key (id, user_id));
create table if not exists public.tags (id text not null, user_id uuid not null references auth.users(id) on delete cascade, data jsonb not null, primary key (id, user_id));
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.profiles(id, username) values (new.id, coalesce(new.raw_user_meta_data->>'username', '知忆同学')); return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

do $$ declare table_name text; begin
  foreach table_name in array array['profiles','knowledge_cards','review_records','courses','tags'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists own_select on public.%I', table_name);
    execute format('drop policy if exists own_insert on public.%I', table_name);
    execute format('drop policy if exists own_update on public.%I', table_name);
    execute format('drop policy if exists own_delete on public.%I', table_name);
  end loop;
end $$;
create policy own_select on public.profiles for select using (auth.uid() = id);
create policy own_update on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy own_select on public.knowledge_cards for select using (auth.uid() = user_id);
create policy own_insert on public.knowledge_cards for insert with check (auth.uid() = user_id);
create policy own_update on public.knowledge_cards for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_delete on public.knowledge_cards for delete using (auth.uid() = user_id);
create policy own_select on public.review_records for select using (auth.uid() = user_id);
create policy own_insert on public.review_records for insert with check (auth.uid() = user_id);
revoke update, delete on public.review_records from authenticated;
create policy own_select on public.courses for select using (auth.uid() = user_id);
create policy own_insert on public.courses for insert with check (auth.uid() = user_id);
create policy own_update on public.courses for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_delete on public.courses for delete using (auth.uid() = user_id);
create policy own_select on public.tags for select using (auth.uid() = user_id);
create policy own_insert on public.tags for insert with check (auth.uid() = user_id);
create policy own_update on public.tags for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_delete on public.tags for delete using (auth.uid() = user_id);
