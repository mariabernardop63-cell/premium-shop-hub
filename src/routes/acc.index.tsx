import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import { useState } from "react";
import { OptionModal, type ModalOption } from "@/components/option-modal";
import { LikeButton } from "@/components/like-button";
import { SellAccountButton } from "@/components/sell-account";
import { useCatalog } from "@/components/catalog-provider";
import { cn } from "@/lib/utils";
import {
  accountCardImage,
  filterAccountList,
  games,
  type Account,
  type AccountFilters,
} from "@/lib/catalog";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/acc/")({
  head: () => ({
    meta: [
      { title: "Contas — AlphaGamer" },
      {
        name: "description",
        content: "Conta de jogos à venda na AlphaGamer, com filtros por nível, ano e região.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/acc` }],
  }),
  component: AccountsPage,
});

const FILTERS: {
  key: keyof AccountFilters;
  label: string;
  options: ModalOption[];
}[] = [
  {
    key: "game",
    label: "Jogo",
    options: [
      { value: "tudo", label: "Todos" },
      { value: "free-fire", label: "Free Fire" },
      { value: "free-fire-br", label: "Free Fire Brasil" },
      { value: "pubg", label: "PUBG Mobile" },
      { value: "roblox", label: "Roblox" },
    ],
  },
  {
    key: "level",
    label: "Nível da conta",
    options: [
      { value: "tudo", label: "Qualquer" },
      { value: "50", label: "50 ou mais" },
      { value: "70", label: "70 ou mais" },
    ],
  },
  {
    key: "year",
    label: "Ano de criação",
    options: [
      { value: "tudo", label: "Qualquer" },
      { value: "2021", label: "2021" },
      { value: "2022", label: "2022" },
      { value: "2024", label: "2024" },
    ],
  },
  {
    key: "region",
    label: "Região",
    options: [
      { value: "tudo", label: "Qualquer" },
      { value: "África", label: "África" },
      { value: "América", label: "América" },
      { value: "Brasil", label: "Brasil" },
      { value: "Europa", label: "Europa" },
    ],
  },
];

const EMPTY_FILTERS: AccountFilters = { game: "tudo", level: "tudo", year: "tudo", region: "tudo" };

function AccountsPage() {
  const { accounts, accountsSource, refetch } = useCatalog();
  const [filters, setFilters] = useState<AccountFilters>(EMPTY_FILTERS);
  const [activeFilter, setActiveFilter] = useState<keyof AccountFilters | null>(null);
  const results = filterAccountList(accounts, filters);
  const isFiltered = Object.values(filters).some((value) => value !== "tudo");
  const gameLabel = (id: string) => games.find((game) => game.id === id)?.name ?? id;
  const labelFor = (group: { key: keyof AccountFilters; options: ModalOption[] }) =>
    group.options.find((option) => option.value === filters[group.key])?.label ?? "Qualquer";

  return (
    <>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-10 xl:px-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-accent">ACC</p>
            <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
              Contas prontas a jogar
            </h1>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <span className="font-mono text-xs text-muted-foreground">
              {accountsSource === "loading"
                ? "a carregar contas…"
                : results.length === 1
                  ? "1 conta disponível"
                  : `${results.length} contas disponíveis`}
            </span>
            <SellAccountButton className="ml-auto inline-flex items-center gap-2 rounded-md bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90" />
          </div>
        </div>

        <section
          aria-label="Pesquisar contas"
          className="mt-6 rounded-xl border border-border bg-surface p-3 sm:p-4"
        >
          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
            {FILTERS.map((group) => {
              const value = labelFor(group);
              const active = filters[group.key] !== "tudo";
              return (
                <button
                  key={group.key}
                  type="button"
                  onClick={() => setActiveFilter(group.key)}
                  aria-haspopup="dialog"
                  className={`flex min-w-0 flex-col items-start gap-0.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors sm:flex-row sm:items-center sm:gap-2 sm:px-3 sm:py-2 ${
                    active
                      ? "border-primary/60 bg-primary/10"
                      : "border-border bg-background hover:border-primary/40"
                  }`}
                >
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    {group.label}
                  </span>
                  <span className="flex w-full items-center justify-between gap-1.5 text-[13px] font-medium sm:w-auto sm:text-sm">
                    <span className="truncate">{value}</span>
                    <ChevronDown
                      size={13}
                      className="shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setFilters(EMPTY_FILTERS)}
              disabled={!isFiltered}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-45 sm:col-span-1 sm:ml-auto sm:py-2"
            >
              <RotateCcw size={13} /> Limpar
            </button>
          </div>
        </section>

        {FILTERS.map((group) => (
          <OptionModal
            key={group.key}
            open={activeFilter === group.key}
            title={group.label}
            options={group.options}
            value={filters[group.key]}
            onSelect={(value) => setFilters((current) => ({ ...current, [group.key]: value }))}
            onClose={() => setActiveFilter(null)}
          />
        ))}

        {accountsSource === "erro" && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-destructive/70 bg-destructive/10 px-4 py-3">
            <p className="text-sm text-destructive">
              Não foi possível carregar as contas de momento.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="ml-auto rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Tentar novamente
            </button>
          </div>
        )}

        <div className="mt-6 space-y-4">
          {accountsSource === "loading" && <AccountsSkeleton />}

          {accountsSource !== "loading" &&
            results.map((account) => (
              <AccountRow key={account.id} account={account} gameLabel={gameLabel} />
            ))}

          {accountsSource !== "loading" && (
            <AccountsNotice
              sold={
                accounts.length -
                accounts.filter((entry) => entry.status.trim().toLowerCase() === "vendida").length
              }
              total={accounts.length}
            />
          )}

          {results.length === 0 && accountsSource !== "erro" && accountsSource !== "loading" && (
            <div className="rounded-xl border border-dashed border-border bg-surface px-5 py-12 text-center">
              <p className="font-display text-lg font-semibold">Nenhuma conta encontrada</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Experimenta outro nível, ano ou região para ver mais contas.
              </p>
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="mt-5 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                Limpar filtros
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function AccountRow({
  account,
  gameLabel,
}: {
  account: Account;
  gameLabel: (game: string) => string;
}) {
  const sold = account.status.trim().toLowerCase() === "vendida";
  return (
    <Link
      to="/acc/$accountId"
      params={{ accountId: account.id }}
      className="group block overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-primary/60"
    >
      <div className="flex flex-col gap-4 p-3 sm:flex-row sm:items-center sm:p-4">
        <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:aspect-[4/3] sm:w-40 lg:w-48">
          <img
            src={accountCardImage(account)}
            alt={`${account.name}, conta ${account.gameLabel} à venda`}
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
          <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-white backdrop-blur">
            {account.gameLabel}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="min-w-0 break-words font-display text-lg font-semibold leading-snug line-clamp-2">
              {account.name}
            </h2>
            <span
              className={
                sold
                  ? "rounded-md bg-destructive/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-destructive"
                  : "rounded-md bg-primary/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-accent"
              }
            >
              {sold ? "vendida" : account.status}
            </span>
          </div>
          <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
            {gameLabel(account.game)} · {account.summary}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] text-muted-foreground sm:grid-cols-4">
            <span>Nível {account.level}</span>
            <span>Criada {account.created}</span>
            <span>{account.region}</span>
            <span>Prime {account.prime}</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-center">
          <p
            className={cn(
              "font-display text-xl font-bold",
              sold && "text-muted-foreground line-through",
            )}
          >
            {account.price}
          </p>
          <LikeButton targetType="acc" targetId={account.id} />
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-3 py-2 text-xs font-semibold transition-opacity",
              sold
                ? "bg-muted-foreground/30 text-white"
                : "bg-primary text-primary-foreground group-hover:opacity-90",
            )}
          >
            {sold ? "Conta vendida" : "Ver conta"} <ChevronRight size={14} />
          </span>
        </div>
      </div>
    </Link>
  );
}

function AccountsSkeleton() {
  return (
    <ul aria-hidden="true" className="space-y-4">
      {[0, 1, 2].map((index) => (
        <li
          key={index}
          className="animate-pulse overflow-hidden rounded-xl border border-border bg-surface p-4"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="aspect-[16/9] w-full shrink-0 rounded-lg bg-surface-2 sm:aspect-[4/3] sm:w-40 lg:w-48" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-5 w-40 rounded bg-surface-2" />
              <div className="h-3 w-full max-w-sm rounded bg-surface-2" />
              <div className="grid grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((cell) => (
                  <div key={cell} className="h-3 rounded bg-surface-2" />
                ))}
              </div>
            </div>
            <div className="space-y-2 sm:w-24">
              <div className="ml-auto h-6 w-20 rounded bg-surface-2" />
              <div className="ml-auto h-8 w-24 rounded bg-surface-2" />
            </div>
          </div>
        </li>
      ))}
      <p className="text-center font-mono text-xs text-muted-foreground">
        A carregar contas disponíveis…
      </p>
    </ul>
  );
}

function AccountsNotice({ sold, total }: { sold: number; total: number }) {
  const soldOut = sold === 0 && total > 0;
  const soldCount = total - sold;
  const soldLabel = soldCount > 30 ? `${soldCount} vendidas` : "mais de 30 vendidas";
  return (
    <section className="rounded-xl border border-accent/35 bg-accent/10 p-4 sm:p-5">
      <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
        Informação da equipa
      </p>
      <p className="mt-1.5 font-display text-base font-semibold">
        {soldOut ? "Todas as contas foram vendidas" : "Já vendemos mais de 30 contas"}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        {total > 0
          ? `Já entregámos mais de 30 contas a clientes — de momento restam apenas ${sold} ${
              sold === 1 ? "conta disponível" : "contas disponíveis"
            }.`
          : "Estamos a repor o catálogo."}{" "}
        Amanhã acrescentamos mais <strong className="text-foreground">20 contas Free Fire</strong>{" "}
        que ainda estão a ser validadas e verificadas, por isso volta em breve ou fala connosco no
        chat para reservares a tua.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <span className="rounded-full border border-accent/40 bg-background px-3 py-1 font-mono text-[11px] text-muted-foreground">
          {sold} {sold === 1 ? "disponível" : "disponíveis"}
        </span>
        <span className="rounded-full border border-border bg-background px-3 py-1 font-mono text-[11px] text-muted-foreground">
          {soldLabel}
        </span>
      </div>
    </section>
  );
}
