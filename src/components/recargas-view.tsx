import { Link } from "@tanstack/react-router";
import { Check, Search, ShoppingCart, Star, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useChrome } from "@/components/chrome-context";
import { CartDialog, GameThumb, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { games, packages } from "@/lib/catalog";
import type { CheckoutItem } from "@/lib/checkout";
import { currencyIconForGame } from "@/lib/cart";

export function RecargasView({
  selectedGame,
  onSelectGame,
}: {
  selectedGame: string;
  onSelectGame: (gameId: string) => void;
}) {
  const { openCheckout } = useChrome();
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

  const activeGame = games.some((item) => item.id === selectedGame) ? selectedGame : "tudo";
  const currentGameInfo = games.find((item) => item.id === activeGame) ?? games[0]!;

  const filteredPackages = useMemo(() => {
    const term = query.trim().toLowerCase();
    return packages.filter((pkg) => {
      if (activeGame !== "tudo" && pkg.game !== activeGame) return false;
      if (!term) return true;
      const gameName = games.find((g) => g.id === pkg.game)?.name ?? "";
      return (
        pkg.name.toLowerCase().includes(term) ||
        pkg.group.toLowerCase().includes(term) ||
        gameName.toLowerCase().includes(term)
      );
    });
  }, [activeGame, query]);

  return (
    <div
      style={{ fontFamily: "var(--font-welcome), var(--font-body), sans-serif" }}
      className="bg-[#F6F7FC] text-slate-900"
    >
      <WelcomeHeaderShell
        activeNav="/jogos"
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      >
        <div className="flex flex-wrap items-end justify-between gap-3 pt-0.5">
          <div className="min-w-0">
            <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl">
              {activeGame === "tudo" ? "Recargas de Jogos" : currentGameInfo.name}
            </h1>
            <p className="mt-1 text-sm font-medium text-white/80">
              Entrega rápida em minutos por M-Pesa ou e-Mola.
            </p>
          </div>
          <Link
            to="/jogos"
            className="shrink-0 whitespace-nowrap rounded-full border border-white/35 bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25"
          >
            Ver jogos
          </Link>
        </div>

        {/* Barra de pesquisa */}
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
            placeholder="Pesquisar recarga, diamantes, UC, CP, V-Bucks..."
            aria-label="Pesquisar recargas"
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

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] pb-12 pt-6 md:rounded-t-[32px] md:pt-8">
        <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-10 xl:px-12">
          {/* Filtro por jogo: Tudo, Free Fire África, etc. */}
          <div
            role="tablist"
            aria-label="Filtrar recargas por jogo"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
          >
            {games.map((item) => {
              const active = item.id === activeGame;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectGame(item.id)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#5A67F5] bg-[#5A67F5] text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#5A67F5]/40 hover:text-slate-900"
                  }`}
                >
                  {item.flag ? <span aria-hidden="true">{item.flag}</span> : null}
                  <span>{item.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">
              {activeGame === "tudo" ? "Todos os pacotes" : `Pacotes · ${currentGameInfo.name}`}
            </h2>
            <span className="shrink-0 whitespace-nowrap text-xs font-medium text-slate-500 tabular-nums">
              {filteredPackages.length} {filteredPackages.length === 1 ? "pacote" : "pacotes"}
            </span>
          </div>

          {filteredPackages.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-bold text-slate-900">Nenhum pacote encontrado</p>
              <p className="mt-1 text-xs text-slate-500">
                Experimenta limpar a pesquisa ou escolher outro jogo no filtro acima.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  onSelectGame("tudo");
                }}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-[#5A67F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4956E4]"
              >
                Mostrar tudo
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredPackages.map((pkg) => {
                const gameName = games.find((g) => g.id === pkg.game)?.name ?? pkg.detail;
                const iconAsset = currencyIconForGame(pkg.game);
                const added = recentlyAddedId === pkg.id;
                const checkoutItem: CheckoutItem = {
                  kind: "recharge",
                  id: pkg.id,
                  name: pkg.name,
                  price: pkg.price,
                  subtitle: gameName,
                  detail: pkg.detail,
                  gameId: pkg.game,
                  group: pkg.group,
                  image: iconAsset.src,
                };

                return (
                  <article
                    key={pkg.id}
                    className="flex flex-col justify-between gap-3.5 rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_6px_22px_rgba(24,35,89,0.05)] transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <div className="flex items-start gap-3">
                      <GameThumb gameId={pkg.game} />

                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold leading-snug text-slate-900">
                          {pkg.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">{gameName}</p>
                        <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                          <span
                            aria-label="Avaliação 5 de 5"
                            className="inline-flex items-center gap-0.5 text-amber-400"
                          >
                            {[0, 1, 2, 3, 4].map((star) => (
                              <Star key={star} size={11} fill="currentColor" aria-hidden="true" />
                            ))}
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">5.0</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {pkg.price}
                      </span>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => addToCart(checkoutItem)}
                          aria-label={`Adicionar ${pkg.name} ao carrinho`}
                          className={`grid size-9 shrink-0 place-items-center rounded-full border transition-colors ${
                            added
                              ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#5A67F5]/40 hover:text-[#5A67F5]"
                          }`}
                        >
                          {added ? (
                            <Check size={15} aria-hidden="true" />
                          ) : (
                            <ShoppingCart size={15} aria-hidden="true" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openCheckout(checkoutItem)}
                          className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full bg-[#5A67F5] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#4956E4]"
                        >
                          Comprar
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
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
