import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useChrome } from "@/components/chrome-context";
import { games, gameFlag, packagesByPage } from "@/lib/catalog";

export const Route = createFileRoute("/explorar")({
  head: () => ({
    meta: [
      { title: "Explorar — AlphaGamer" },
      {
        name: "description",
        content: "Explora recargas, gift cards e pacotes de todos os jogos na AlphaGamer.",
      },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { game?: string } =>
    typeof search["game"] === "string" ? { game: search["game"] } : {},
  component: ExplorarPage,
});

const PAGE_SIZE = 6;

function ExplorarPage() {
  return <ExplorarContent />;
}

function ExplorarContent() {
  const { game: rawGame } = Route.useSearch();
  const game = rawGame && games.some((item) => item.id === rawGame) ? rawGame : "tudo";
  const navigate = useNavigate({ from: Route.fullPath });
  const [page, setPage] = useState(0);
  const { openCheckout } = useChrome();

  useEffect(() => {
    setPage(0);
  }, [game]);

  const { totalPages, items, filtered } = packagesByPage(game, page, PAGE_SIZE);
  const currentGame = games.find((item) => item.id === game) ?? games[0]!;

  const selectGame = (id: string) => {
    setPage(0);
    void navigate({ search: { game: id }, replace: true });
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">Explorar</p>
          <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
            {currentGame.id === "tudo" ? "Todos os pacotes" : currentGame.name}
          </h1>
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {filtered.length} pacotes · {totalPages} {totalPages === 1 ? "sessão" : "sessões"}
        </span>
      </div>

      <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {games.map((item) => {
          const active = item.id === game;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectGame(item.id)}
              aria-pressed={active}
              aria-label={item.name}
              title={item.name}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm transition-colors ${
                active
                  ? "border-primary/60 bg-surface-2 font-semibold text-foreground shadow-sm"
                  : "border-border bg-surface text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              <span className="grid h-6 w-9 shrink-0 place-items-center overflow-hidden">
                {(item.chipLogo ?? item.logo) ? (
                  <img
                    src={item.chipLogo ?? item.logo}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    className={`max-h-6 w-auto max-w-full object-contain ${
                      item.chipLogo ? (item.chipLogoClass ?? "") : (item.logoClass ?? "")
                    }`}
                  />
                ) : (
                  <Icon size={16} aria-hidden="true" />
                )}
              </span>
              {item.flag ? <span aria-hidden="true">{item.flag}</span> : null}
              {item.name}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ icon: Icon, ...item }) => (
          <article
            key={item.id}
            className="flex flex-col rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary/60"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                {gameFlag(item.game) ? `${gameFlag(item.game)} ${item.group}` : item.group}
              </span>
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-2 text-accent">
                <Icon size={17} aria-hidden="true" />
              </span>
            </div>
            <h3 className="mt-3 font-display text-lg font-semibold">{item.name}</h3>
            <p className="font-mono text-xs text-muted-foreground">{item.detail}</p>
            <div className="mt-5 flex items-end justify-between gap-3">
              <p className="font-display text-2xl font-bold">{item.price}</p>
              <button
                onClick={() =>
                  openCheckout({
                    kind: "recharge",
                    id: item.id,
                    name: item.name,
                    price: item.price,
                    subtitle: games.find((game) => game.id === item.game)?.name ?? item.detail,
                    detail: item.detail,
                    gameId: item.game,
                    group: item.group,
                  })
                }
                className="rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Comprar
              </button>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-8 flex flex-col items-center gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={() => setPage((current) => Math.max(0, current - 1))}
          disabled={page === 0}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium transition-colors hover:border-primary/60 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
        >
          <ChevronLeft size={16} /> Voltar
        </button>

        <span className="order-first font-mono text-xs text-muted-foreground sm:order-none">
          Sessão {page + 1} de {totalPages}
        </span>

        <button
          type="button"
          onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
          disabled={page >= totalPages - 1}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
        >
          Ver mais <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
