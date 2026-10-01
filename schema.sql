create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  title text not null,
  amount numeric(12, 2) not null default 0,
  status text not null default 'pendente',
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists last_seen timestamptz;
alter table public.profiles add column if not exists username text;

update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Perfil só nasce se o email já vier confirmado (autoconfirm).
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

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sync_profile_email();

-- RLS activa: sem isto o Supabase deixa a tabela aberta a qualquer visitante,
-- mesmo existindo políticas (o profile.sql já o faz, mas o schema.sql é o ficheiro
-- que o painel manda correr).
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all"
  on public.profiles for select
  using (true);

drop policy if exists "profiles_touch" on public.profiles;
create policy "profiles_touch"
  on public.profiles for update
  using (true)
  with check (true);

alter table public.orders
  add column if not exists ref text,
  add column if not exists kind text not null default 'produto',
  add column if not exists item_id text,
  add column if not exists item_name text,
  add column if not exists item_image text,
  add column if not exists item_subtitle text,
  add column if not exists qty integer not null default 1,
  add column if not exists unit_price numeric(12, 2) not null default 0,
  add column if not exists freight numeric(12, 2) not null default 0,
  add column if not exists buyer_name text,
  add column if not exists buyer_email text,
  add column if not exists buyer_phone text,
  add column if not exists country text default 'Moçambique',
  add column if not exists province text,
  add column if not exists district text,
  add column if not exists neighbourhood text,
  add column if not exists game_id text,
  add column if not exists zone_id text,
  add column if not exists payment_method text,
  add column if not exists proof_message text,
  add column if not exists proof_file_name text,
  add column if not exists proof_image_url text,
  add column if not exists note text,
  add column if not exists admin_note text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.orders alter column user_id drop not null;
alter table public.orders alter column status set default 'pendente';

create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_ref_idx on public.orders (ref);
create index if not exists orders_kind_idx on public.orders (kind);

alter table public.orders enable row level security;

drop policy if exists "orders_select_all" on public.orders;
create policy "orders_select_all"
  on public.orders for select
  using (true);

drop policy if exists "orders_insert_all" on public.orders;
create policy "orders_insert_all"
  on public.orders for insert
  with check (true);

drop policy if exists "orders_update_all" on public.orders;
create policy "orders_update_all"
  on public.orders for update
  using (true)
  with check (true);

drop policy if exists "orders_delete_all" on public.orders;
create policy "orders_delete_all"
  on public.orders for delete
  using (true);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists orders_touch_updated_at on public.orders;
create trigger orders_touch_updated_at
  before update on public.orders
  for each row execute function public.touch_updated_at();

create table if not exists public.products (
  id text primary key,
  name text not null default '',
  brand text not null default '',
  price text not null default '',
  condition text not null default 'novo',
  origin text not null default 'nacional',
  description text not null default '',
  bio text not null default '',
  card_image text not null default '',
  hero_image text not null default '',
  gallery text[] not null default '{}',
  specs jsonb not null default '[]',
  features text[] not null default '{}',
  featured boolean not null default false,
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "products_all" on public.products;
create policy "products_all"
  on public.products for all
  using (true)
  with check (true);

drop trigger if exists products_touch_updated_at on public.products;
create trigger products_touch_updated_at
  before update on public.products
  for each row execute function public.touch_updated_at();

create table if not exists public.accounts (
  id text primary key,
  name text not null default '',
  game text not null default 'free-fire',
  game_label text not null default 'Free Fire',
  account_id text not null default '',
  level integer not null default 0,
  created_year integer not null default 0,
  region text not null default '',
  prime text not null default '',
  price text not null default '',
  status text not null default '',
  summary text not null default '',
  description text not null default '',
  highlights text[] not null default '{}',
  card_image text not null default '',
  hero_image text not null default '',
  gallery text[] not null default '{}',
  featured boolean not null default false,
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Base de dados já existentes: garante a coluna do ID da conta (visível no
-- detalhe da ACC e preenchido no painel admin).
alter table public.accounts
  add column if not exists account_id text not null default '';

alter table public.accounts enable row level security;

drop policy if exists "accounts_all" on public.accounts;
create policy "accounts_all"
  on public.accounts for all
  using (true)
  with check (true);

drop trigger if exists accounts_touch_updated_at on public.accounts;
create trigger accounts_touch_updated_at
  before update on public.accounts
  for each row execute function public.touch_updated_at();

create table if not exists public.notes (
  id text primary key,
  name text not null default '',
  email text not null default '',
  password text not null default '',
  extra text not null default '',
  saved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notes enable row level security;

drop policy if exists "notes_all" on public.notes;
create policy "notes_all"
  on public.notes for all
  using (true)
  with check (true);

drop trigger if exists notes_touch_updated_at on public.notes;
create trigger notes_touch_updated_at
  before update on public.notes
  for each row execute function public.touch_updated_at();

-- Notas: o painel admin guarda o conteúdo cifrado (AES-GCM) no cliente — mesmo
-- com a política "open", a base de dados só contém texto ilegível sem a chave.

create table if not exists public.settings (
  id text primary key,
  value jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.settings enable row level security;

drop policy if exists "settings_all" on public.settings;
create policy "settings_all"
  on public.settings for all
  using (true)
  with check (true);

drop trigger if exists settings_touch_updated_at on public.settings;
create trigger settings_touch_updated_at
  before update on public.settings
  for each row execute function public.touch_updated_at();

-- Números de pagamento por omissão; editáveis no painel (aba Pagamentos).
insert into public.settings (id, value)
values (
  'payment',
  '{"mpesaNumber":"+258 888 888 888","mpesaHolder":"YINA JOAO","emolaNumber":"+258 888 888 888","emolaHolder":"YINA JOAO"}'::jsonb
)
on conflict (id) do nothing;

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  author_id uuid,
  author_name text not null default 'Membro',
  author_role text not null default 'membro',
  author_avatar text,
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.chat_messages enable row level security;

drop policy if exists "chat_messages_all" on public.chat_messages;
create policy "chat_messages_all"
  on public.chat_messages for all
  using (true)
  with check (true);

drop trigger if exists chat_messages_touch_updated_at on public.chat_messages;
create trigger chat_messages_touch_updated_at
  before update on public.chat_messages
  for each row execute function public.touch_updated_at();

create index if not exists chat_messages_created_idx on public.chat_messages (created_at desc);

alter table public.chat_messages replica identity full;

-- Janela de 2 dias do chat de grupo: o cliente mostra só ontem + hoje e este
-- job apaga do que tiver mais de 48h, para a tabela não acumular mensagens.
create extension if not exists pg_cron;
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

create table if not exists public.support_sessions (
  id text primary key,
  user_id uuid,
  user_name text not null default 'Visitante',
  user_email text,
  user_avatar text,
  subject text not null default 'Suporte geral',
  ai_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.support_sessions enable row level security;

drop policy if exists "support_sessions_all" on public.support_sessions;
create policy "support_sessions_all"
  on public.support_sessions for all
  using (true)
  with check (true);

drop trigger if exists support_sessions_touch_updated_at on public.support_sessions;
create trigger support_sessions_touch_updated_at
  before update on public.support_sessions
  for each row execute function public.touch_updated_at();

create index if not exists support_sessions_updated_idx on public.support_sessions (updated_at desc);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  session_id text not null references public.support_sessions (id) on delete cascade,
  sender text not null default 'user',
  body text not null default '',
  created_at timestamptz not null default now()
);

alter table public.support_messages enable row level security;

drop policy if exists "support_messages_all" on public.support_messages;
create policy "support_messages_all"
  on public.support_messages for all
  using (true)
  with check (true);

create index if not exists support_messages_session_idx on public.support_messages (session_id, created_at);

alter table public.support_messages replica identity full;

create or replace function public.touch_support_session()
returns trigger
language plpgsql
as $$
begin
  update public.support_sessions
  set updated_at = now()
  where id = new.session_id;
  return new;
end;
$$;

drop trigger if exists support_messages_touch_session on public.support_messages;
create trigger support_messages_touch_session
  after insert on public.support_messages
  for each row execute function public.touch_support_session();

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('proofs', 'proofs', true)
on conflict (id) do nothing;

drop policy if exists "proofs_read" on storage.objects;
create policy "proofs_read"
  on storage.objects for select
  using (bucket_id = 'proofs');

drop policy if exists "proofs_insert" on storage.objects;
create policy "proofs_insert"
  on storage.objects for insert
  with check (bucket_id = 'proofs');

drop policy if exists "proofs_update" on storage.objects;
create policy "proofs_update"
  on storage.objects for update
  using (bucket_id = 'proofs')
  with check (bucket_id = 'proofs');

-- Dados de exemplo (telemóveis e contas de demonstração).
-- Só entram na primeira instalação e ficam marcados em public.settings: voltar
-- a correr o schema.sql nunca re-insere uma linha que já tenha sido apagada no
-- painel admin (era isso que fazia as contas "ACC 1111/2222/3333" ressuscitar).
do $$
begin
  if not exists (select 1 from public.settings where id = 'seed.v1') then
    if not exists (select 1 from public.products) then
      insert into public.products (id, name, brand, price, condition, origin, description, bio, card_image, hero_image, gallery, specs, features, position)
      values
        ('oppo-r11s', 'Oppo R11s', 'Oppo', '5.500 MT', 'novo', 'nacional', 'Oppo R11s em condição de loja, com ecrã de 6 polegadas e câmara dupla. Testado peça a peça na AlphaGamer antes de sair da loja.', 'novo · garantia da loja', '/r11s.png', '/r11s.png', '{}',
         '[{"label":"Memória RAM","value":"4 GB"},{"label":"Armazenamento","value":"64 GB"},{"label":"Ecrã","value":"6,0\" AMOLED"},{"label":"Bateria","value":"3200 mAh"},{"label":"Processador","value":"Snapdragon 660"},{"label":"Estado","value":"Novo · garantia da loja"}]'::jsonb,
         array['Garantia de 12 meses na loja','Entrega para todas as províncias e distritos','Apoio pós-venda no chat AlphaGamer'], 1),
        ('oppo-r15', 'Oppo R15', 'Oppo', '6.500 MT', 'novo', 'nacional', 'Oppo R15 com ecrã Notch de 6,28 polegadas e 6 GB de RAM. Um dos modelos mais pedidos da loja, ideal para jogar e criar conteúdo.', 'novo · garantia da loja', '/r15.png', '/r15.png', '{}',
         '[{"label":"Memória RAM","value":"6 GB"},{"label":"Armazenamento","value":"128 GB"},{"label":"Ecrã","value":"6,28\" AMOLED"},{"label":"Bateria","value":"3415 mAh"},{"label":"Processador","value":"Helio P60"},{"label":"Estado","value":"Novo · garantia da loja"}]'::jsonb,
         array['Garantia de 12 meses na loja','Entrega para todas as províncias e distritos','Apoio pós-venda no chat AlphaGamer'], 2),
        ('galaxy-s10', 'Samsung Galaxy S10', 'Samsung', '8.900 MT', 'novo', 'nacional', 'Samsung Galaxy S10, o topo de gama da série S com câmara tripla e ecrã Dynamic AMOLED. Desempenho forte para jogar e multitasking.', 'novo · garantia da loja', '/s10.png', '/s10.png', '{}',
         '[{"label":"Memória RAM","value":"8 GB"},{"label":"Armazenamento","value":"128 GB"},{"label":"Ecrã","value":"6,1\" Dynamic AMOLED"},{"label":"Bateria","value":"3400 mAh"},{"label":"Processador","value":"Exynos 9820"},{"label":"Estado","value":"Novo · garantia da loja"}]'::jsonb,
         array['Garantia de 12 meses na loja','Entrega para todas as províncias e distritos','Apoio pós-venda no chat AlphaGamer'], 3),
        ('oppo-a5s', 'Oppo A5s', 'Oppo', '3.900 MT', '2mao', 'nacional', 'Oppo A5s em segunda mão, com bateria de 4230 mAh e ecrã de 6,2 polegadas. Testado peça a peça na AlphaGamer e com garantia da loja.', '2ª mão · garantia da loja', '/a5s.png', '/a5s.png', '{}',
         '[{"label":"Memória RAM","value":"3 GB"},{"label":"Armazenamento","value":"32 GB"},{"label":"Ecrã","value":"6,2\" IPS"},{"label":"Bateria","value":"4230 mAh"},{"label":"Processador","value":"Helio P35"},{"label":"Estado","value":"2ª mão · testado na loja"}]'::jsonb,
         array['Testado peça a peça antes de sair da loja','Entrega para todas as províncias e distritos','Apoio pós-venda no chat AlphaGamer'], 4)
      on conflict (id) do nothing;
    end if;

    if not exists (select 1 from public.accounts) then
      insert into public.accounts (id, name, game, game_label, level, created_year, region, prime, price, status, summary, description, highlights, card_image, hero_image, gallery, featured, position)
      values
        ('acc-1111', 'ACC 1111', 'free-fire', 'Free Fire', 62, 2022, 'África', 'Nível 3', '500 MT', 'pronta a jogar', 'conta Free Fire · pronta a jogar', 'Conta Free Fire ativa, com coleção de skins equipadas e progresso regular. Entregamos com acesso completo e apoio na troca de e-mail após a compra.',
         array['Skins permanentes de arma equipadas','Troca de e-mail e senha acompanhada','Sem sanções nem bloqueios ativos'], '/acc-1111.jpg', '/acc-1111.jpg', array['/acc-1111.jpg'], true, 1),
        ('acc-2222', 'ACC 2222', 'pubg', 'PUBG Mobile', 72, 2021, 'América', 'Nível 5', '1600 MT', 'nível 72', 'PUBG Mobile · nível 72', 'Conta PUBG Mobile de alto nível, com clã ativo, arsenal completo e histórico limpo. Ideal para quem quer entrar direto em partidas competitivas.',
         array['Arsenal com armas e skins raras','Clã ativo e histórico limpo','Transferência de conta verificada'], '/acc-1600.jpg', '/acc-1600.jpg', array['/acc-1600.jpg'], true, 2),
        ('acc-3333', 'ACC 3333', 'free-fire', 'Free Fire', 58, 2024, 'Brasil', 'Sem prime', '950 MT', 'pronta a jogar', 'conta Free Fire · pronta a jogar', 'Conta Free Fire recente, criada em 2024, com personagens desbloqueados e progresso acelerado. Boa entrada para quem procura uma conta jovem e estável.',
         array['Personagens e emotes desbloqueados','Conta jovem, sem histórico de baniu','Apoio na recuperação incluído'], '/acc-3.jpg', '/acc-3.jpg', array['/acc-3.jpg'], true, 3)
      on conflict (id) do nothing;
    end if;
  end if;

  insert into public.settings (id, value)
  values ('seed.v1', '{"seeded": true}'::jsonb)
  on conflict (id) do nothing;
end $$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'public.profiles',
    'public.orders',
    'public.products',
    'public.accounts',
    'public.notes',
    'public.chat_messages',
    'public.support_sessions',
    'public.support_messages'
  ]
  loop
    begin
      execute format('alter publication supabase_realtime add table %s', table_name);
    exception
      when duplicate_object then null;
      when undefined_object then null;
    end;
  end loop;
end $$;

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
