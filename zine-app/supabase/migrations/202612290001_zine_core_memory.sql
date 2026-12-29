-- Zine Core central memory schema (staging migration only).
-- This file is intentionally NOT applied to the connected Supabase project.
-- Apply only after reviewing the schema and confirming the target environment.

create table if not exists public.zine_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'محادثة جديدة',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.zine_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.zine_conversations(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'zine', 'system')),
  content text not null check (char_length(content) <= 50000),
  provider_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.zine_memory_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  memory_key text not null,
  memory_value jsonb not null,
  source text not null default 'conversation',
  confidence numeric(4,3) not null default 1.000
    check (confidence >= 0 and confidence <= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, memory_key)
);

create index if not exists zine_conversations_owner_updated_idx
  on public.zine_conversations (owner_id, updated_at desc);
create index if not exists zine_messages_conversation_created_idx
  on public.zine_messages (conversation_id, created_at);
create index if not exists zine_messages_owner_created_idx
  on public.zine_messages (owner_id, created_at desc);
create index if not exists zine_memory_items_owner_updated_idx
  on public.zine_memory_items (owner_id, updated_at desc);

alter table public.zine_conversations enable row level security;
alter table public.zine_messages enable row level security;
alter table public.zine_memory_items enable row level security;

drop policy if exists "Users manage their Zine conversations" on public.zine_conversations;
create policy "Users manage their Zine conversations"
  on public.zine_conversations for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "Users manage their Zine messages" on public.zine_messages;
create policy "Users manage their Zine messages"
  on public.zine_messages for all
  to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1 from public.zine_conversations c
      where c.id = conversation_id and c.owner_id = auth.uid()
    )
  )
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.zine_conversations c
      where c.id = conversation_id and c.owner_id = auth.uid()
    )
  );

drop policy if exists "Users manage their Zine memory" on public.zine_memory_items;
create policy "Users manage their Zine memory"
  on public.zine_memory_items for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- No provider credentials, billing settings, or Aplite tokens are stored here.
-- Provider configuration belongs in server-side secrets/config, never client data.
