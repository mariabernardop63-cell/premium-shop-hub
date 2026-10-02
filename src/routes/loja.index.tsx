import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { LikeButton } from "@/components/like-button";
import { ProductPhoto } from "@/components/product-photo";
import { useCatalog } from "@/components/catalog-provider";
import { phoneCardImage, searchPhoneList, type PhoneCondition } from "@/lib/catalog";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/loja/")({
  head: () => ({
    meta: [
      { title: "Loja — AlphaGamer" },
      {
        name: "description",
        content: "Telemóveis em stock na AlphaGamer, com entrega para todas as províncias.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/loja` }],
  }),
  validateSearch: (search: Record<string, unknown>): { cond?: string } =>
    typeof search["cond"] === "string" ? { cond: search["cond"] } : {},
  component: StorePage,
});

const PAGE_SIZE = 10;

function StorePage() {
  const { cond } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { phones } = useCatalog();
  const condition: PhoneCondition = cond === "2mao" ? "2mao" : "tudo";
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [query, condition]);

  const results = searchPhoneList(phones, query, condition);
  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, totalPages - 1);
  const items = results.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  const clearCondition = () => {
    setPage(0);
    void navigate({ search: {}, replace: true });
  };

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-accent">Loja</p>
            <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
              Telemóveis em stock
            </h1>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            Entregamos para todas as províncias e distritos
          </span>
        </div>

        <div className="mt-6 flex items-center gap-2 rounded-xl border border-border bg-surface p-2 sm:p-2.5">
          <Search size={17} className="ml-2 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar telemóvel, marca ou modelo…"
            aria-label="Pesquisar na loja"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar pesquisa"
              className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="font-mono text-xs text-muted-foreground">
            {results.length} {results.length === 1 ? "produto" : "produtos"} ·{" "}
            {query ? `pesquisa por “${query}”` : "stock atualizado"}
          </p>
          {condition === "2mao" && (
            <button
              type="button"
              onClick={clearCondition}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-400/15 px-3 py-1 font-mono text-[11px] text-amber-300 transition-colors hover:bg-amber-400/25"
            >
              2ª mão <X size={12} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          {items.map((phone) => (
            <Link
              key={phone.id}
              to="/loja/$productId"
              params={{ productId: phone.id }}
              className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-primary/60"
            >
              <div className="relative aspect-[4/3] bg-surface-2">
                <ProductPhoto
                  src={phoneCardImage(phone)}
                  alt={`${phone.name}, telemóvel à venda`}
                />
                {phone.condition === "2mao" && (
                  <span className="absolute right-2 top-2 rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-black">
                    2ª mão
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col p-3 sm:p-4">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {phone.brand} · Smartphone
                </span>
                <h2 className="mt-1.5 font-display text-sm font-semibold sm:text-lg">
                  {phone.name}
                </h2>
                <p className="mt-1 font-mono text-[10px] leading-snug text-muted-foreground sm:text-[11px]">
                  {phone.detail}
                </p>
                <div className="mt-auto flex items-end justify-between gap-2 pt-3 sm:pt-4">
                  <p className="font-display text-base font-bold sm:text-xl">{phone.price}</p>
                  <span className="flex items-center gap-1">
                    <LikeButton targetType="produto" targetId={phone.id} className="px-1" />
                    <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1.5 text-[11px] font-semibold text-primary-foreground transition-opacity group-hover:opacity-90 sm:px-3 sm:text-xs">
                      Ver <ArrowRight size={13} />
                    </span>
                  </span>
                </div>
              </div>
            </Link>
          ))}

          {results.length === 0 && (
            <div className="col-span-2 rounded-xl border border-dashed border-border bg-surface px-5 py-12 text-center lg:col-span-4">
              <p className="font-display text-lg font-semibold">Nenhum telemóvel encontrado</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Tenta outro nome, marca ou modelo — por exemplo “Oppo” ou “Samsung”.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  clearCondition();
                }}
                className="mt-5 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                Limpar pesquisa
              </button>
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-col items-center gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={() => setPage((value) => Math.max(0, value - 1))}
            disabled={current === 0}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium transition-colors hover:border-primary/60 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
          >
            <ChevronLeft size={16} /> Voltar
          </button>

          <span className="order-first font-mono text-xs text-muted-foreground sm:order-none">
            Sessão {current + 1} de {totalPages}
          </span>

          <button
            type="button"
            onClick={() => setPage((value) => Math.min(totalPages - 1, value + 1))}
            disabled={current >= totalPages - 1}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
          >
            Ver mais <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </>
  );
}
