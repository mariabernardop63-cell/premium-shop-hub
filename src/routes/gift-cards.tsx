import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Gift, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { DigitalProductCard } from "@/components/digital-product-card";
import { CartDialog, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { GIFT_CARDS } from "@/lib/digital-store";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/gift-cards")({
  head: () => ({
    meta: [
      { title: "Gift Cards — AlphaGamer" },
      {
        name: "description",
        content:
          "Compre gift cards digitais Apple, Google Play, PlayStation PSN, Steam e Roblox com entrega rápida em Moçambique.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/gift-cards` }],
  }),
  component: GiftCardsPage,
});

const BRANDS = ["Tudo", "Apple", "Google Play", "PlayStation", "Steam", "Roblox"];

function GiftCardsPage() {
  const {
    cart,
    cartCount,
    cartTotal,
    recentlyAddedId,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
  } = useCart();

  const [cartOpen, setCartOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("Tudo");

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return GIFT_CARDS.filter((item) => {
      if (brand !== "Tudo" && item.brand !== brand) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        item.subtitle.toLowerCase().includes(term) ||
        item.keywords.includes(term)
      );
    });
  }, [brand, query]);

  return (
    <div
      style={{ fontFamily: "var(--font-welcome), var(--font-body), sans-serif" }}
      className="bg-[#F6F7FC] text-slate-900"
    >
      <WelcomeHeaderShell
        activeNav="/loja"
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      >
        <div className="flex flex-wrap items-end justify-between gap-3 pt-0.5">
          <div className="min-w-0">
            <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl">
              Gift Cards
            </h1>
            <p className="mt-1 text-sm font-medium text-white/80">
              Códigos digitais oficiais Apple, Google Play, PlayStation, Steam e Roblox.
            </p>
          </div>
          <Link
            to="/loja"
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/35 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Voltar à Loja</span>
          </Link>
        </div>

        <form
          onSubmit={(event) => event.preventDefault()}
          role="search"
          className="mt-5 flex items-center gap-2 rounded-2xl bg-white p-1.5 pl-4 shadow-[0_14px_30px_rgba(22,32,102,0.22)]"
        >
          <Search size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar Apple, Google Play, PSN, Steam, Roblox…"
            aria-label="Pesquisar gift cards"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar pesquisa"
              className="grid min-h-[40px] min-w-[40px] shrink-0 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={16} />
            </button>
          )}
        </form>
      </WelcomeHeaderShell>

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] px-4 pb-12 pt-6 sm:px-6 md:rounded-t-[32px] md:pt-8 lg:px-10 xl:px-12">
        <div className="mx-auto w-full max-w-[1440px] space-y-6">
          <div
            role="tablist"
            aria-label="Filtrar gift cards por marca"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
          >
            {BRANDS.map((item) => {
              const active = brand === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setBrand(item)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#5A67F5] bg-[#5A67F5] text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#5A67F5]/40 hover:text-slate-900"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Gift size={18} className="text-[#5A67F5]" aria-hidden="true" />
              <span>{brand === "Tudo" ? "Todos os Gift Cards" : brand}</span>
            </h2>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {filtered.length} {filtered.length === 1 ? "opção" : "opções"}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-bold text-slate-900">Nenhum gift card encontrado</p>
              <p className="mt-1 text-xs text-slate-500">
                Experimenta limpar a pesquisa ou selecionar outra marca acima.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setBrand("Tudo");
                }}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-[#5A67F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4956E4]"
              >
                Mostrar todos
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((product) => (
                <DigitalProductCard
                  key={product.id}
                  product={product}
                  added={recentlyAddedId === product.id}
                  onAdd={addToCart}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <CartDialog
        open={cartOpen}
        onOpenChange={setCartOpen}
        cart={cart}
        cartCount={cartCount}
        cartTotal={cartTotal}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onClear={clearCart}
      />
    </div>
  );
}
