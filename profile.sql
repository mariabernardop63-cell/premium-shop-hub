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

-- Contas sem negociação: o detalhe mostra aviso de compra directa; o botão
-- "Negociar" continua visível e, ao clicar, explica que só é permitida compra
-- directa.
alter table public.accounts add column if not exists negotiable boolean not null default true;

-- Curtidas (corações) em produtos e contas ACC.
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  target_type text not null,
  target_id text not null,
  user_id text not null,
  created_at timestamptz not null default now(),
  unique (target_type, target_id, user_id)
);

create index if not exists likes_target_idx on public.likes (target_type, target_id);

alter table public.likes enable row level security;

drop policy if exists "likes_select_all" on public.likes;
create policy "likes_select_all" on public.likes for select using (true);

drop policy if exists "likes_insert_all" on public.likes;
create policy "likes_insert_all" on public.likes for insert with check (true);

drop policy if exists "likes_delete_all" on public.likes;
create policy "likes_delete_all" on public.likes for delete using (true);

-- Perfis falsos para mensagens do grupo criadas pelo admin.
create table if not exists public.fake_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null default 'membro',
  created_at timestamptz not null default now()
);

alter table public.fake_profiles enable row level security;

drop policy if exists "fake_profiles_select_all" on public.fake_profiles;
create policy "fake_profiles_select_all" on public.fake_profiles for select using (true);

drop policy if exists "fake_profiles_insert_all" on public.fake_profiles;
create policy "fake_profiles_insert_all" on public.fake_profiles for insert with check (true);

drop policy if exists "fake_profiles_delete_all" on public.fake_profiles;
create policy "fake_profiles_delete_all" on public.fake_profiles for delete using (true);

-- Mensagens do grupo publicadas pelo admin como perfis fictícios.
alter table public.chat_messages add column if not exists fake boolean not null default false;

-- Moderação do grupo (Painel → Grupo · Moderação): o admin edita, elimina ou
-- restringe qualquer mensagem; a restringida aparece no grupo com o aviso
-- "Esta mensagem foi restringida pela nossa equipe…".
alter table public.chat_messages add column if not exists restricted boolean not null default false;

-- Contactos e horário do rodapé, editáveis pelo admin.
create table if not exists public.site_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

drop policy if exists "site_settings_select_all" on public.site_settings;
create policy "site_settings_select_all" on public.site_settings for select using (true);

drop policy if exists "site_settings_insert_all" on public.site_settings;
create policy "site_settings_insert_all" on public.site_settings for insert with check (true);

drop policy if exists "site_settings_update_all" on public.site_settings;
create policy "site_settings_update_all" on public.site_settings for update
  using (true) with check (true);

drop policy if exists "site_settings_delete_all" on public.site_settings;
create policy "site_settings_delete_all" on public.site_settings for delete using (true);

insert into public.site_settings (key, value) values
  ('phone', '+258 83 503 0915'),
  ('email', 'suporte@alphagamer.co.mz'),
  ('hours', 'Seg – Sáb a partir das 8h · suporte sempre disponível'),
  ('address', 'Maputo, Moçambique')
on conflict (key) do nothing;

-- Sementes: likes iniciais, membros de teste, avaliações de exemplo, perfis
-- falsos do grupo e mensagens iniciais do grupo.
insert into public.likes (target_type, target_id, user_id)
select 'produto', t.id, 'ag-seed-' || lpad(g::text, 3, '0')
from (values ('oppo-r11s', 101), ('oppo-r15', 167), ('galaxy-s10', 130), ('oppo-a5s', 57)) as t(id, n)
cross join lateral generate_series(1, t.n) g on conflict do nothing;

insert into public.likes (target_type, target_id, user_id)
select 'acc', t.id, 'ag-seed-' || lpad(g::text, 3, '0')
from (values ('acc-1790845529669', 45), ('acc-1790710713880', 13), ('acc-1790841658907', 11)) as t(id, n)
cross join lateral generate_series(1, t.n) g on conflict do nothing;

with seed(id, name, days) as (values
  ('00000000-0000-4000-8000-000000000001', 'Margarida Chirindza', 27),
  ('00000000-0000-4000-8000-000000000002', 'Nelson Matsinhe', 24),
  ('00000000-0000-4000-8000-000000000003', 'Aida Cumbe', 21),
  ('00000000-0000-4000-8000-000000000004', 'Edson Bila', 18),
  ('00000000-0000-4000-8000-000000000005', 'Fátima Sitoe', 15),
  ('00000000-0000-4000-8000-000000000006', 'Gito Mondlane', 13),
  ('00000000-0000-4000-8000-000000000007', 'Helena Zungu', 11),
  ('00000000-0000-4000-8000-000000000008', 'Ivan Mucavele', 9),
  ('00000000-0000-4000-8000-000000000009', 'Júlia Tembe', 7),
  ('00000000-0000-4000-8000-000000000010', 'Kelson Nhantumbo', 5),
  ('00000000-0000-4000-8000-000000000011', 'Laura Cossa', 3),
  ('00000000-0000-4000-8000-000000000012', 'Mauro Simango', 1)
)
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select id::uuid, 'authenticated', 'authenticated', null, md5(id),
  now() - (days || ' days')::interval,
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', name),
  now() - (days || ' days')::interval,
  now() - (days || ' days')::interval
from seed on conflict (id) do nothing;

with seed(id, name, days) as (values
  ('00000000-0000-4000-8000-000000000001', 'Margarida Chirindza', 27),
  ('00000000-0000-4000-8000-000000000002', 'Nelson Matsinhe', 24),
  ('00000000-0000-4000-8000-000000000003', 'Aida Cumbe', 21),
  ('00000000-0000-4000-8000-000000000004', 'Edson Bila', 18),
  ('00000000-0000-4000-8000-000000000005', 'Fátima Sitoe', 15),
  ('00000000-0000-4000-8000-000000000006', 'Gito Mondlane', 13),
  ('00000000-0000-4000-8000-000000000007', 'Helena Zungu', 11),
  ('00000000-0000-4000-8000-000000000008', 'Ivan Mucavele', 9),
  ('00000000-0000-4000-8000-000000000009', 'Júlia Tembe', 7),
  ('00000000-0000-4000-8000-000000000010', 'Kelson Nhantumbo', 5),
  ('00000000-0000-4000-8000-000000000011', 'Laura Cossa', 3),
  ('00000000-0000-4000-8000-000000000012', 'Mauro Simango', 1)
)
insert into public.profiles (id, full_name, email, last_seen, created_at)
select id::uuid, name, null,
  case when days <= 3 then now() - (days * 6 || ' hours')::interval
       else now() - (days || ' days')::interval end,
  now() - (days || ' days')::interval
from seed on conflict (id) do nothing;


-- Sem mensagens/perfis falsos semente: o admin cria e apaga os perfis e as
-- mensagens pelo painel "Fake grupo" quando quiser.

-- ============================================================================
-- Campanha de convites (ronda 10)
-- ----------------------------------------------------------------------------
-- O perfil mostra um link /?ref=CODIGO por utilizador. Quem se registar por
-- esse link cria uma linha em referrals; quando o convidado cria um pedido de
-- recarga (kind = 'recarga') o convite fica qualificado. Aos 10 convidados
-- qualificados o gatilho concede o prémio de 100 diamantes: marca
-- profiles.campaign_rewarded_at e cria o pedido "🏆 Prémio" que a equipa
-- entrega pelo painel Compras.
-- ============================================================================

alter table public.profiles add column if not exists invite_code text;
alter table public.profiles add column if not exists campaign_rewarded_at timestamptz;

create unique index if not exists profiles_invite_code_key
  on public.profiles (invite_code)
  where invite_code is not null;

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  qualified_at timestamptz,
  unique (invitee_id)
);

alter table public.referrals enable row level security;

drop policy if exists "referrals_select_own" on public.referrals;
create policy "referrals_select_own"
  on public.referrals for select
  using (inviter_id = auth.uid());

-- Reclama o convite depois do registo/login do convidado. O cliente nunca
-- escreve em referrals: só estas funções security definer.
create or replace function public.claim_referral(p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inviter uuid;
  v_me uuid := auth.uid();
begin
  if v_me is null or p_code is null then
    return;
  end if;
  select id into v_inviter
    from public.profiles
   where invite_code = upper(trim(p_code))
     and id <> v_me;
  if v_inviter is null then
    return;
  end if;
  insert into public.referrals (inviter_id, invitee_id)
  values (v_inviter, v_me)
  on conflict (invitee_id) do nothing;
end;
$$;

-- Recarga do convidado qualifica o convite; aos 10, prémio automático.
create or replace function public.touch_referral_on_recharge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inviter uuid;
  v_count integer;
begin
  if new.kind is distinct from 'recarga' or new.user_id is null then
    return new;
  end if;

  update public.referrals
     set qualified_at = coalesce(qualified_at, now())
   where invitee_id = new.user_id
     and qualified_at is null
  returning inviter_id into v_inviter;

  if v_inviter is null then
    return new; -- não é convidado da campanha (ou já estava qualificado)
  end if;

  select count(*) into v_count
    from public.referrals
   where inviter_id = v_inviter
     and qualified_at is not null;

  if v_count >= 10 then
    update public.profiles
       set campaign_rewarded_at = coalesce(campaign_rewarded_at, now())
     where id = v_inviter
       and campaign_rewarded_at is null;
    if found then
      insert into public.orders (
        user_id, kind, title, ref, amount, status, buyer_name, payment_method
      ) values (
        v_inviter,
        'premio',
        '🏆 Prémio: 100 diamantes — campanha de convites',
        'AG-CAMPAIGN-' || substr(replace(v_inviter::text, '-', ''), 1, 8),
        0,
        'pendente',
        coalesce(
          (select full_name from public.profiles where id = v_inviter),
          'Cliente AlphaGamer'
        ),
        'campanha'
      );
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_touch_referral on public.orders;
create trigger orders_touch_referral
  after insert on public.orders
  for each row execute function public.touch_referral_on_recharge();
