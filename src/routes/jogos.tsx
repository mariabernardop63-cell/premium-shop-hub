import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { CartDialog, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/jogos")({
  head: () => ({
    meta: [
      { title: "Jogos — AlphaGamer" },
      {
        name: "description",
        content:
          "Escolhe entre Free Fire África, PUBG Mobile, Roblox, Call of Duty Mobile, Fortnite e eFootball iOS na AlphaGamer.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/jogos` }],
  }),
  component: JogosPage,
});

type OfficialGameCard = {
  id: string;
  name: string;
  subtitle: string;
  startingPrice: string;
  logo: string;
  logoInvert?: boolean;
  stageClass: string;
  logoSizeClass: string;
  flag?: string;
};

const OFFICIAL_GAMES: OfficialGameCard[] = [
  {
    id: "free-fire",
    name: "Free Fire África",
    subtitle: "Diamantes e passes oficiais",
    startingPrice: "Desde 78 MT",
    logo: "/garena-g.png",
    stageClass: "bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFE4E6] border border-rose-100",
    logoSizeClass: "h-14 w-auto",
  },
  {
    id: "pubg",
    name: "PUBG Mobile",
    subtitle: "Pacotes oficiais de UC",
    startingPrice: "Desde 75 MT",
    logo: "/logos/pubg.svg",
    logoInvert: true,
    stageClass: "bg-gradient-to-br from-[#181C28] via-[#22283A] to-[#11141E]",
    logoSizeClass: "h-10 w-auto",
  },
  {
    id: "roblox",
    name: "Roblox",
    subtitle: "Robux e Gift Cards digitais",
    startingPrice: "Desde 695 MT",
    logo: "/logos/roblox.svg",
    logoInvert: true,
    stageClass: "bg-gradient-to-br from-[#111827] via-[#1E293B] to-[#0F172A]",
    logoSizeClass: "h-8 w-auto",
  },
  {
    id: "codm",
    name: "Call of Duty Mobile",
    subtitle: "COD Points (CP) instantâneos",
    startingPrice: "Desde 110 MT",
    logo: "/logos/cod.svg",
    logoInvert: true,
    stageClass: "bg-gradient-to-br from-[#1C1917] via-[#292524] to-[#0C0A09]",
    logoSizeClass: "h-9 w-auto",
  },
  {
    id: "fortnite",
    name: "Fortnite",
    subtitle: "V-Bucks para todas as plataformas",
    startingPrice: "Desde 580 MT",
    logo: "/logos/fortnite.svg",
    logoInvert: true,
    stageClass: "bg-gradient-to-br from-[#4F46E5] via-[#4338CA] to-[#312E81]",
    logoSizeClass: "h-9 w-auto",
  },
  {
    id: "efootball",
    name: "eFootball iOS",
    subtitle: "Moedas oficiais eFootball",
    startingPrice: "Desde 115 MT",
    logo: "/logos/efootball.svg",
    logoInvert: true,
    stageClass: "bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#1E3A8A]",
    logoSizeClass: "h-10 w-auto",
  },
  {
    id: "free-fire-br",
    name: "Free Fire Brasil",
    subtitle: "Diamantes servidor brasileiro",
    startingPrice: "Desde 70 MT",
    logo: "/garena-g.png",
    stageClass: "bg-gradient-to-br from-[#ECFDF5] via-white to-[#D1FAE5] border border-emerald-100",
    logoSizeClass: "h-14 w-auto",
    flag: "🇧🇷",
  },
];

function JogosPage() {
  const [query, setQuery] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const { cart, cartCount, cartTotal, updateCartQty, removeFromCart, clearCart } = useCart();

  const filteredGames = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return OFFICIAL_GAMES;
    return OFFICIAL_GAMES.filter(
      (game) =>
        game.name.toLowerCase().includes(term) || game.subtitle.toLowerCase().includes(term),
    );
  }, [query]);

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
              Jogos suportados
            </h1>
            <p className="mt-1 text-sm font-medium text-white/80">
              Escolhe o teu jogo para abrir as recargas oficiais.
            </p>
          </div>
          <Link
            to="/recargas"
            className="shrink-0 whitespace-nowrap rounded-full border border-white/35 bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25"
          >
            Todas as recargas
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
            placeholder="Procurar Free Fire, PUBG, Roblox, Call of Duty, Fortnite..."
            aria-label="Procurar jogos"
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
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">Catálogo de jogos</h2>
            <Link
              to="/recargas"
              className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#5A67F5] hover:underline"
            >
              Ir para recargas
            </Link>
          </div>

          {filteredGames.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-bold text-slate-900">Nenhum jogo encontrado</p>
              <p className="mt-1 text-xs text-slate-500">
                Tenta pesquisar por “Free Fire”, “PUBG”, “Roblox”, “Call of Duty” ou “Fortnite”.
              </p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-[#5A67F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4956E4]"
              >
                Mostrar todos os jogos
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredGames.map((game) => (
                <Link
                  key={game.id}
                  to="/recargas"
                  search={{ game: game.id }}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-white p-3.5 shadow-[0_6px_22px_rgba(24,35,89,0.06)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#5A67F5]/25"
                >
                  <div>
                    <div
                      className={`relative flex h-28 w-full items-center justify-center overflow-hidden rounded-xl px-6 ${game.stageClass}`}
                    >
                      <img
                        src={game.logo}
                        alt={`Logo oficial ${game.name}`}
                        referrerPolicy="no-referrer"
                        className={`${game.logoSizeClass} max-w-full object-contain transition-transform duration-200 group-hover:scale-105 ${
                          game.logoInvert ? "brightness-0 invert" : ""
                        }`}
                      />
                      {game.flag && (
                        <span
                          aria-hidden="true"
                          className="absolute right-3 top-2.5 text-lg leading-none"
                        >
                          {game.flag}
                        </span>
                      )}
                    </div>

                    <div className="mt-3.5">
                      <h3 className="text-base font-bold leading-snug text-slate-900">
                        {game.name}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {game.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                      {game.startingPrice}
                    </span>
                    <span className="inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#5A67F5] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors group-hover:bg-[#4956E4]">
                      <span>Recargas</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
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
