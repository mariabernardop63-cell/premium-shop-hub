-- ============================================================
-- AlphaGamer · Schema Supabase (perfis, pedidos e avatar)
-- Como executar:
--   1. Abre o Supabase Dashboard -> SQL Editor -> New query
--   2. Copia TODO o conteúdo deste ficheiro (profile.sql)
--   3. Clica em Run
-- Depois de correres este SQL, confirma também no dashboard:
--   Authentication -> Email templates: os modelos
--   "Confirm signup" e "Reset password" têm de conter {{ .Token }}
--   (é o código de 6 dígitos que enviamos no registo/recuperação).
-- Nota: o perfil só é criado DEPOIS de o email ser confirmado;
-- contas nunca confirmadas são apagadas automaticamente ao fim de 1h.
-- ============================================================

-- 1) Tabela de perfis ----------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  email text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = id);

-- 2) O perfil só nasce quando o email é confirmado
-- (no registo fica apenas a linha "pendente" em auth.users, sem sessão
--  e sem perfil; se nunca for confirmada, é apagada ao fim de 1 hora)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Só cria perfil se o email já vier confirmado (autoconfirm ligado).
  if new.email_confirmed_at is not null then
    insert into public.profiles (id, full_name, avatar_url, email)
    values (
      new.id,
      coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
      new.raw_user_meta_data ->> 'avatar_url',
      new.email
    )
    on conflict (id) do update set email = excluded.email;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_confirmed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    new.email
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_user_confirmed();

-- 2b) Limpeza automática: apaga contas nunca confirmadas (a cada 30 min)
create extension if not exists pg_cron;
do $$
begin
  perform cron.unschedule('purge-unconfirmed-users');
exception when others then
  null;
end $$;
select cron.schedule(
  'purge-unconfirmed-users',
  '*/30 * * * *',
  $$delete from auth.users where email_confirmed_at is null and created_at < now() - interval '1 hour'$$
);

-- 2c) Janela de 2 dias do chat de grupo: apaga mensagens com mais de 48h
-- (o cliente já deixa de as mostrar — janela ontem+hoje — e isto evita
-- acumulação de mensagens na tabela)
do $$
begin
  perform cron.unschedule('purge-old-chat-messages');
exception when others then
  null;
end $$;
select cron.schedule(
  'purge-old-chat-messages',
  '45 1 * * *',
  $$delete from public.chat_messages where created_at < now() - interval '48 hours'$$
);

-- 3) Histórico de pedidos (usado no perfil: histórico + total gasto)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  amount numeric(12, 2) not null default 0,
  status text not null default 'pendente',
  created_at timestamptz not null default now()
);

create index if not exists orders_user_created_idx
  on public.orders (user_id, created_at desc);

alter table public.orders enable row level security;

drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own"
  on public.orders for select
  using (auth.uid() = user_id);

drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own"
  on public.orders for insert
  with check (auth.uid() = user_id);

-- 4) Bucket público para a foto de perfil
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars_read" on storage.objects;
create policy "avatars_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- 5) (Opcional) actualiza o updated_at do perfil
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- FIM ---------------------------------------------------------

-- Negociações (propostas de valor em contas ACC) + avaliações de produtos
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  user_name text not null default '',
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create index if not exists product_reviews_product_idx
  on public.product_reviews (product_id, created_at desc);

alter table public.product_reviews enable row level security;

drop policy if exists "reviews_select_all" on public.product_reviews;
create policy "reviews_select_all" on public.product_reviews for select using (true);

drop policy if exists "reviews_insert_own" on public.product_reviews;
create policy "reviews_insert_own" on public.product_reviews for insert
  with check (auth.uid() = user_id);

drop policy if exists "reviews_update_own" on public.product_reviews;
create policy "reviews_update_own" on public.product_reviews for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.negotiations (
  id uuid primary key default gen_random_uuid(),
  account_id text,
  account_name text not null,
  offer_amount numeric(12, 2) not null,
  whatsapp text not null,
  user_id uuid,
  status text not null default 'novo',
  created_at timestamptz not null default now()
);

create index if not exists negotiations_created_idx
  on public.negotiations (created_at desc);

alter table public.negotiations enable row level security;

drop policy if exists "negotiations_select_all" on public.negotiations;
create policy "negotiations_select_all" on public.negotiations for select using (true);

drop policy if exists "negotiations_insert_all" on public.negotiations;
create policy "negotiations_insert_all" on public.negotiations for insert with check (true);

drop policy if exists "negotiations_update_all" on public.negotiations;
create policy "negotiations_update_all" on public.negotiations for update
  using (true) with check (true);

drop policy if exists "negotiations_delete_all" on public.negotiations;
create policy "negotiations_delete_all" on public.negotiations for delete using (true);

do $$
begin
  begin
    alter publication supabase_realtime add table public.negotiations;
  exception
    when duplicate_object then null;
    when undefined_object then null;
  end;
end $$;

-- Contas sem negociação: o detalhe mostra aviso de compra directa e esconde o
-- botão "Negociar".
alter table public.accounts add column if not exists negotiable boolean not null default true;
