import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Check, Search, ShoppingCart, Star, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { useCatalog } from "@/components/catalog-provider";
import { useChrome } from "@/components/chrome-context";
import { EarnIcon, GamesIcon, StoreIcon, SupportIcon } from "@/components/welcome-icons";
import { CartDialog, GameThumb, WelcomeHeaderShell } from "@/components/welcome-shell";
import { currencyIconForGame, useCart } from "@/lib/cart";
import { accountCardImage, games, packages, phoneCardImage } from "@/lib/catalog";
import type { CheckoutItem } from "@/lib/checkout";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AlphaGamer — Recargas, contas de jogos e telemóveis em Moçambique" },
      {
        name: "description",
        content:
          "Loja moçambicana de gaming com compra protegida: recargas e gift cards, contas de jogos e telemóveis novos e usados. Paga por M-Pesa ou e-Mola.",
      },
      {
        property: "og:title",
        content: "AlphaGamer — Recargas, contas de jogos e telemóveis em Moçambique",
      },
      {
        property: "og:description",
        content:
          "Loja moçambicana de gaming com compra protegida: recargas, contas de jogos e telemóveis. Pagamento por M-Pesa e e-Mola.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
  }),
  component: Storefront,
});

const FEATURED_PACKAGE_IDS = [
  "ff-100",
  "pubg-300",
  "rbx-10",
  "ef-300",
  "ff-530",
  "pubg-600",
  "rbx-20",
  "ef-550",
];
const FEATURED_PACKAGES = FEATURED_PACKAGE_IDS.map((id) =>
  packages.find((item) => item.id === id),
).filter((item): item is NonNullable<typeof item> => Boolean(item));

function Storefront() {
  return <HomeContent />;
}

function HomeContent() {
  const { user, profile } = useAuth();
  const { openChat, openCheckout } = useChrome();
  const { phones, accounts } = useCatalog();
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

  const [query, setQuery] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const fullName =
    profile?.full_name ?? (user?.user_metadata?.["full_name"] as string | undefined) ?? "";
  const firstName = fullName.trim().split(/\s+/)[0] ?? "";
  const trimmedQuery = query.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!trimmedQuery) return null;

    const matchedGames = games.filter(
      (game) => game.id !== "tudo" && game.name.toLowerCase().includes(trimmedQuery),
    );
    const matchedPackages = packages
      .filter((pkg) => {
        const gameName = games.find((g) => g.id === pkg.game)?.name ?? "";
        return (
          pkg.name.toLowerCase().includes(trimmedQuery) ||
          pkg.group.toLowerCase().includes(trimmedQuery) ||
          gameName.toLowerCase().includes(trimmedQuery)
        );
      })
      .slice(0, 4);
    const matchedAccounts = accounts
      .filter(
        (acc) =>
          acc.name.toLowerCase().includes(trimmedQuery) ||
          acc.gameLabel.toLowerCase().includes(trimmedQuery) ||
          acc.summary.toLowerCase().includes(trimmedQuery),
      )
      .slice(0, 3);
    const matchedPhones = phones
      .filter(
        (phone) =>
          phone.name.toLowerCase().includes(trimmedQuery) ||
          phone.brand.toLowerCase().includes(trimmedQuery) ||
          phone.detail.toLowerCase().includes(trimmedQuery),
      )
      .slice(0, 3);

    const total =
      matchedGames.length + matchedPackages.length + matchedAccounts.length + matchedPhones.length;

    return {
      total,
      matchedGames,
      matchedPackages,
      matchedAccounts,
      matchedPhones,
    };
  }, [trimmedQuery, accounts, phones]);

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!query.trim()) {
      inputRef.current?.focus();
      return;
    }
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  return (
    <div
      style={{ fontFamily: "var(--font-welcome), var(--font-body), sans-serif" }}
      className="bg-[#F6F7FC] text-slate-900"
    >
      <WelcomeHeaderShell activeNav="/" cartCount={cartCount} onOpenCart={() => setCartOpen(true)}>
        <div className="flex items-center justify-between gap-4 pt-0.5">
          <div className="min-w-0">
            <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-[34px]">
              {firstName
                ? `${firstName}, recarregue em segundos`
                : "Recargas e produtos digitais em Moçambique"}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm font-medium text-white/85">
              Diamantes, UC, Robux, Gift Cards e subscrições com pagamento seguro via M-Pesa, e-Mola
              e mKesh.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="mt-5 flex items-center gap-2 rounded-2xl bg-white p-1.5 pl-4 shadow-[0_14px_30px_rgba(22,32,102,0.22)]"
        >
          <Search size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar jogos, recargas, loja..."
            aria-label="Pesquisar jogos, recargas ou loja"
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
          <button
            type="submit"
            aria-label="Pesquisar"
            className="grid size-10 min-h-[40px] min-w-[40px] shrink-0 place-items-center rounded-xl bg-[#5A67F5] text-white shadow-sm transition-colors hover:bg-[#4956E4]"
          >
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      </WelcomeHeaderShell>

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] pb-12 pt-6 md:rounded-t-[32px] md:pb-16 md:pt-8">
        <div className="mx-auto w-full max-w-[1440px] space-y-7 px-4 sm:px-6 md:space-y-9 lg:px-10 xl:px-12">
          {/* Four Category Shortcut Options: Jogos, Loja, Ganhar, Suporte */}
          <nav aria-label="Atalhos principais">
            <div className="grid grid-cols-4 gap-2 sm:gap-4 md:grid-cols-4">
              <Link
                to="/jogos"
                className="group flex min-h-[44px] flex-col items-center gap-2 text-center md:flex-row md:items-center md:gap-3.5 md:rounded-2xl md:border md:border-slate-100 md:bg-white md:p-4 md:text-left md:shadow-[0_6px_22px_rgba(24,35,89,0.05)] md:transition-all md:hover:-translate-y-0.5 md:hover:border-[#5A67F5]/30"
              >
                <span className="grid size-14 shrink-0 place-items-center rounded-[20px] bg-gradient-to-b from-[#6C75FA] to-[#5662EE] text-white shadow-[0_10px_22px_rgba(92,102,243,0.28)] ring-1 ring-inset ring-white/25 transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95 md:size-12 md:rounded-2xl md:group-hover:translate-y-0">
                  <GamesIcon size={24} />
                </span>
                <span className="min-w-0">
                  <span className="block max-w-full truncate text-xs font-semibold text-slate-700 sm:text-sm md:font-bold md:text-slate-900">
                    Jogos
                  </span>
                  <span className="mt-0.5 hidden truncate text-xs text-slate-500 md:block">
                    Recargas oficiais por jogo
                  </span>
                </span>
              </Link>

              <Link
                to="/loja"
                className="group flex min-h-[44px] flex-col items-center gap-2 text-center md:flex-row md:items-center md:gap-3.5 md:rounded-2xl md:border md:border-slate-100 md:bg-white md:p-4 md:text-left md:shadow-[0_6px_22px_rgba(24,35,89,0.05)] md:transition-all md:hover:-translate-y-0.5 md:hover:border-[#5A67F5]/30"
              >
                <span className="grid size-14 shrink-0 place-items-center rounded-[20px] bg-gradient-to-b from-[#FB6B93] to-[#EE4B78] text-white shadow-[0_10px_22px_rgba(244,88,132,0.28)] ring-1 ring-inset ring-white/25 transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95 md:size-12 md:rounded-2xl md:group-hover:translate-y-0">
                  <StoreIcon size={24} />
                </span>
                <span className="min-w-0">
                  <span className="block max-w-full truncate text-xs font-semibold text-slate-700 sm:text-sm md:font-bold md:text-slate-900">
                    Loja
                  </span>
                  <span className="mt-0.5 hidden truncate text-xs text-slate-500 md:block">
                    Gift cards, Spotify e Netflix
                  </span>
                </span>
              </Link>

              <Link
                to="/ganhar"
                className="group flex min-h-[44px] flex-col items-center gap-2 text-center md:flex-row md:items-center md:gap-3.5 md:rounded-2xl md:border md:border-slate-100 md:bg-white md:p-4 md:text-left md:shadow-[0_6px_22px_rgba(24,35,89,0.05)] md:transition-all md:hover:-translate-y-0.5 md:hover:border-[#5A67F5]/30"
              >
                <span className="grid size-14 shrink-0 place-items-center rounded-[20px] bg-gradient-to-b from-[#53BDFF] to-[#34A4F3] text-white shadow-[0_10px_22px_rgba(61,171,247,0.28)] ring-1 ring-inset ring-white/25 transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95 md:size-12 md:rounded-2xl md:group-hover:translate-y-0">
                  <EarnIcon size={24} />
                </span>
                <span className="min-w-0">
                  <span className="block max-w-full truncate text-xs font-semibold text-slate-700 sm:text-sm md:font-bold md:text-slate-900">
                    Ganhar
                  </span>
                  <span className="mt-0.5 hidden truncate text-xs text-slate-500 md:block">
                    Receba 100 Diamantes grátis
                  </span>
                </span>
              </Link>

              <button
                type="button"
                onClick={() => openChat()}
                className="group flex min-h-[44px] flex-col items-center gap-2 text-center md:flex-row md:items-center md:gap-3.5 md:rounded-2xl md:border md:border-slate-100 md:bg-white md:p-4 md:text-left md:shadow-[0_6px_22px_rgba(24,35,89,0.05)] md:transition-all md:hover:-translate-y-0.5 md:hover:border-[#5A67F5]/30"
              >
                <span className="grid size-14 shrink-0 place-items-center rounded-[20px] bg-gradient-to-b from-[#7B83FA] to-[#636CF1] text-white shadow-[0_10px_22px_rgba(104,112,245,0.28)] ring-1 ring-inset ring-white/25 transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95 md:size-12 md:rounded-2xl md:group-hover:translate-y-0">
                  <SupportIcon size={24} />
                </span>
                <span className="min-w-0">
                  <span className="block max-w-full truncate text-xs font-semibold text-slate-700 sm:text-sm md:font-bold md:text-slate-900">
                    Suporte
                  </span>
                  <span className="mt-0.5 hidden truncate text-xs text-slate-500 md:block">
                    Atendimento rápido por chat
                  </span>
                </span>
              </button>
            </div>
          </nav>

          {/* Live Search Results */}
          {searchResults && (
            <section
              ref={resultsRef}
              aria-label="Resultados da pesquisa"
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(24,35,89,0.06)] sm:p-5"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Resultados para “{query.trim()}”
                </h2>
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-xs font-semibold text-[#5A67F5] hover:underline"
                >
                  Limpar
                </button>
              </div>

              {searchResults.total === 0 ? (
                <p className="py-4 text-sm text-slate-500">
                  Nenhum jogo, pacote ou produto encontrado. Tenta “Free Fire”, “PUBG”, “Roblox”,
                  “Call of Duty”, “Fortnite” ou “Oppo”.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {searchResults.matchedGames.map((game) => (
                    <Link
                      key={game.id}
                      to="/recargas"
                      search={{ game: game.id }}
                      className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 transition-colors hover:border-[#5A67F5]/40"
                    >
                      <GameThumb gameId={game.id} sizeClass="size-12" roundedClass="rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{game.name}</p>
                        <p className="truncate text-xs text-slate-500">Recargas e pacotes</p>
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-[#5A67F5] px-3 py-1.5 text-xs font-semibold text-white">
                        Abrir
                      </span>
                    </Link>
                  ))}

                  {searchResults.matchedPackages.map((pkg) => {
                    const gameName = games.find((g) => g.id === pkg.game)?.name ?? pkg.detail;
                    const iconAsset = currencyIconForGame(pkg.game);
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
                      <div
                        key={pkg.id}
                        className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5"
                      >
                        <GameThumb
                          gameId={pkg.game}
                          sizeClass="size-12"
                          roundedClass="rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {pkg.name}
                          </p>
                          <p className="truncate text-xs text-slate-500 tabular-nums">
                            {gameName} · {pkg.price}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openCheckout(checkoutItem)}
                          className="shrink-0 whitespace-nowrap rounded-full bg-[#5A67F5] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4956E4]"
                        >
                          Comprar
                        </button>
                      </div>
                    );
                  })}

                  {searchResults.matchedAccounts.map((acc) => (
                    <Link
                      key={acc.id}
                      to="/acc/$accountId"
                      params={{ accountId: acc.id }}
                      className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 transition-colors hover:border-[#5A67F5]/40"
                    >
                      <img
                        src={accountCardImage(acc)}
                        alt={acc.name}
                        referrerPolicy="no-referrer"
                        className="size-12 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{acc.name}</p>
                        <p className="truncate text-xs text-slate-500 tabular-nums">
                          {acc.gameLabel} · {acc.price}
                        </p>
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-[#5A67F5] px-3.5 py-1.5 text-xs font-semibold text-white">
                        Ver
                      </span>
                    </Link>
                  ))}

                  {searchResults.matchedPhones.map((phone) => (
                    <Link
                      key={phone.id}
                      to="/loja/$productId"
                      params={{ productId: phone.id }}
                      className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 transition-colors hover:border-[#5A67F5]/40"
                    >
                      <img
                        src={phoneCardImage(phone)}
                        alt={phone.name}
                        referrerPolicy="no-referrer"
                        className="size-12 shrink-0 rounded-lg bg-slate-100 object-contain p-1"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {phone.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 tabular-nums">
                          Loja · {phone.price}
                        </p>
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-[#5A67F5] px-3.5 py-1.5 text-xs font-semibold text-white">
                        Ver
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Novidades e ofertas */}
          <section aria-labelledby="newest-items-heading">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="newest-items-heading" className="text-lg font-bold text-slate-900">
                Novidades e ofertas
              </h2>
              <Link
                to="/recargas"
                className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#5A67F5] hover:underline"
              >
                Ver tudo
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {FEATURED_PACKAGES.map((pkg) => {
                const gameInfo = games.find((g) => g.id === pkg.game);
                const gameName = gameInfo?.name ?? pkg.detail;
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
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_6px_22px_rgba(24,35,89,0.05)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#5A67F5]/25"
                  >
                    <div className="flex items-start gap-3.5">
                      <GameThumb gameId={pkg.game} />
                      <div className="min-w-0 flex-1 pt-0.5">
                        <h3 className="text-[15px] font-bold leading-snug text-slate-900">
                          {pkg.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">{gameName}</p>
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span
                            aria-label="Avaliação 5 de 5"
                            className="inline-flex items-center gap-0.5 text-amber-400"
                          >
                            {[0, 1, 2, 3, 4].map((star) => (
                              <Star key={star} size={11} fill="currentColor" aria-hidden="true" />
                            ))}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                      <span className="text-base font-extrabold text-slate-900 tabular-nums">
                        {pkg.price}
                      </span>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => addToCart(checkoutItem)}
                          aria-label={`Adicionar ${pkg.name} ao carrinho`}
                          className={`grid size-10 shrink-0 place-items-center rounded-full border transition-colors ${
                            added
                              ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#5A67F5]/40 hover:text-[#5A67F5]"
                          }`}
                        >
                          {added ? (
                            <Check size={16} aria-hidden="true" />
                          ) : (
                            <ShoppingCart size={16} aria-hidden="true" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openCheckout(checkoutItem)}
                          className="min-h-[40px] shrink-0 whitespace-nowrap rounded-full bg-[#5A67F5] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#4956E4]"
                        >
                          Comprar
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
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
