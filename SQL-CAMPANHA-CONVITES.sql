-- ============================================================================
-- CAMPANHA DE CONVITES — executar no Supabase (SQL Editor)
-- ----------------------------------------------------------------------------
-- O que este ficheiro faz:
--   1) O convite de uma recarga só é CONTADO quando o admin marca a recarga
--      como paga (pendente e recusado não contam; recusa desqualifica).
--   2) Quando o admin marca o prémio da campanha como pago, o progresso do
--      convidador reinicia (0/10) para um novo ciclo de convites.
--   3) Limpa qualificações antigas que não têm nenhuma recarga paga.
--
-- É seguro executar várias vezes (tudo idempotente).
-- Como executar: Supabase → SQL Editor → New query → colar todo o conteúdo
-- deste ficheiro → Run (deve dizer "Success. No rows returned").
-- ============================================================================

-- ============================================================================
-- Campanha de convites (ronda 10)
-- ----------------------------------------------------------------------------
-- O perfil mostra um link /?ref=CODIGO por utilizador. Quem se registar por
-- esse link cria uma linha em referrals. O convite só FICA QUALIFICADO quando
-- a administração marca a recarga do convidado como paga (pendente e recusado
-- não contam). Ao chegar a 10 qualificados, o utilizador submete o pedido de
-- prémio pelo perfil (ID do jogo + WhatsApp), que aparece no painel Compras
-- com a etiqueta de campanha. Quando a equipa marca esse pedido como pago, o
-- progresso do convidador reinicia e ele pode começar um novo ciclo.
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

-- Qualificação do convite: só quando a recarga é MARCADA COMO PAGA pela
-- administração (pendente e recusado não contam). Quando o pedido de prémio da
-- campanha é pago, o progresso do convidador reinicia para novo ciclo.
create or replace function public.touch_referral_on_recharge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_paid boolean;
begin
  v_paid := new.status in ('pago', 'enviado', 'concluido', 'verificado');

  -- Pedido de prémio da campanha pago → limpa o progresso para um novo ciclo.
  if new.kind = 'premio'
     and new.payment_method = 'campanha'
     and v_paid
     and new.user_id is not null then
    if tg_op = 'UPDATE' and old.status is not distinct from new.status then
      return new; -- sem mudança de estado não há nada a reiniciar
    end if;
    update public.profiles
       set campaign_rewarded_at = null
     where id = new.user_id;
    update public.referrals
       set qualified_at = null
     where inviter_id = new.user_id;
    return new;
  end if;

  if new.kind is distinct from 'recarga' or new.user_id is null then
    return new;
  end if;

  -- Recarga paga → qualifica o convite do convidado (uma única vez).
  if v_paid then
    if tg_op = 'INSERT' then
      update public.referrals
         set qualified_at = coalesce(qualified_at, now())
       where invitee_id = new.user_id
         and qualified_at is null;
    elsif old.status is distinct from new.status then
      update public.referrals
         set qualified_at = coalesce(qualified_at, now())
       where invitee_id = new.user_id
         and qualified_at is null;
    end if;
    return new;
  end if;

  -- Recusa → tira a qualificação, salvo se o convidado tiver outra recarga
  -- já paga (essa continua a contar).
  if tg_op = 'UPDATE' and new.status = 'recusado' then
    update public.referrals r
       set qualified_at = null
     where r.invitee_id = new.user_id
       and r.qualified_at is not null
       and not exists (
         select 1
           from public.orders o
          where o.user_id = r.invitee_id
            and o.kind = 'recarga'
            and o.status in ('pago', 'enviado', 'concluido', 'verificado')
       );
  end if;
  return new;
end;
$$;

drop trigger if exists orders_touch_referral on public.orders;
create trigger orders_touch_referral
  after insert or update on public.orders
  for each row execute function public.touch_referral_on_recharge();

-- Correcção de dados: só mantêm como qualificadas as recargas já pagas (as
-- pendentes ou recusadas deixam de contar para o total de 10).
update public.referrals r
   set qualified_at = null
 where r.qualified_at is not null
   and not exists (
     select 1
       from public.orders o
      where o.user_id = r.invitee_id
        and o.kind = 'recarga'
        and o.status in ('pago', 'enviado', 'concluido', 'verificado')
   );
