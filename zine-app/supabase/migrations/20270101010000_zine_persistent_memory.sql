-- Zine persistent conversation memory.
-- Apply only after review; this file is not applied to production automatically.

create table if not exists public.zine_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_message_id text not null check (client_message_id ~ '^[0-9]{1,20}$'),
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(btrim(content)) between 1 and 6000),
  created_at timestamptz not null default now(),
  unique (user_id, client_message_id)
);

create index if not exists zine_messages_user_created_idx
  on public.zine_messages (user_id, created_at asc);

alter table public.zine_messages enable row level security;

drop policy if exists "Users can read their own Zine messages" on public.zine_messages;
create policy "Users can read their own Zine messages"
  on public.zine_messages
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can add their own Zine messages" on public.zine_messages;
create policy "Users can add their own Zine messages"
  on public.zine_messages
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

grant select, insert on public.zine_messages to authenticated;
revoke all on public.zine_messages from anon;

drop policy if exists "Users can delete their own Zine messages" on public.zine_messages;
create policy "Users can delete their own Zine messages"
  on public.zine_messages
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.zine_messages from anon, authenticated;
grant select, insert, delete on public.zine_messages to authenticated;
