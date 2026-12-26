import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, ChevronRight, Gift } from "lucide-react";
import { useState } from "react";
import { CartDialog, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/loja/")({
  head: () => ({
    meta: [
      { title: "Loja — AlphaGamer" },
      {
        name: "description",
        content:
          "Escolha a categoria desejada na Loja AlphaGamer: Recargas, Gift Cards, Plataformas digitais e Programa de Indicações.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/loja` }],
  }),
  component: StoreHubPage,
});

function StoreHubPage() {
  const { cart, cartCount, cartTotal, updateCartQty, removeFromCart, clearCart } = useCart();
  const [cartOpen, setCartOpen] = useState(false);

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
        <div className="pt-0.5">
          <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl">
            Loja AlphaGamer
          </h1>
          <p className="mt-1 text-sm font-medium text-white/80">
            Escolha a categoria que pretende explorar.
          </p>
        </div>
      </WelcomeHeaderShell>

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] px-4 pb-12 pt-6 sm:px-6 md:rounded-t-[32px] md:pb-16 md:pt-8 lg:px-10 xl:px-12">
        <div className="mx-auto w-full max-w-[1440px]">
          <section aria-label="Categorias da loja">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
              {/* 1. Recargas */}
              <Link
                to="/recargas"
                className="group flex min-h-[210px] flex-col justify-between rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_8px_24px_rgba(24,35,89,0.06)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#5A67F5]/35"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-indigo-50 p-2.5">
                    <img
                      src="/icons/ff-diamond.png"
                      alt=""
                      aria-hidden="true"
                      className="size-full object-contain"
                    />
                  </div>
                  <ChevronRight
                    size={20}
                    className="mt-1 text-slate-300 transition-colors group-hover:text-[#5A67F5]"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-6">
                  <h2 className="text-lg font-bold text-slate-900">Recargas</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">
                    Free Fire, PUBG Mobile, Roblox, Call of Duty, Fortnite e eFootball.
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A67F5]">
                    <span>Abrir recargas</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </Link>

              {/* 2. Gift Cards */}
              <Link
                to="/gift-cards"
                className="group flex min-h-[210px] flex-col justify-between rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_8px_24px_rgba(24,35,89,0.06)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#5A67F5]/35"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-600">
                    <Gift size={26} aria-hidden="true" />
                  </div>
                  <ChevronRight
                    size={20}
                    className="mt-1 text-slate-300 transition-colors group-hover:text-[#5A67F5]"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-6">
                  <h2 className="text-lg font-bold text-slate-900">Gift Cards</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">
                    Códigos digitais Apple, Google Play, PlayStation PSN, Steam e Roblox.
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A67F5]">
                    <span>Ver gift cards</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </Link>

              {/* 3. Plataformas */}
              <Link
                to="/plataformas"
                className="group flex min-h-[210px] flex-col justify-between rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_8px_24px_rgba(24,35,89,0.06)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#5A67F5]/35"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-emerald-50 p-3 text-emerald-600">
                    <img
                      src="/logos/spotify.svg"
                      alt=""
                      aria-hidden="true"
                      className="size-full object-contain"
                    />
                  </div>
                  <ChevronRight
                    size={20}
                    className="mt-1 text-slate-300 transition-colors group-hover:text-[#5A67F5]"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-6">
                  <h2 className="text-lg font-bold text-slate-900">Plataformas</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">
                    Planos digitais de Spotify Premium, Netflix HD e Netflix 4K.
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A67F5]">
                    <span>Ver plataformas</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </Link>

              {/* 4. Ganhar */}
              <Link
                to="/ganhar"
                className="group flex min-h-[210px] flex-col justify-between rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_8px_24px_rgba(24,35,89,0.06)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#5A67F5]/35"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#53BDFF] to-[#34A4F3] text-white shadow-[0_8px_18px_rgba(61,171,247,0.28)]">
                    <Gift size={26} aria-hidden="true" />
                  </div>
                  <ChevronRight
                    size={20}
                    className="mt-1 text-slate-300 transition-colors group-hover:text-[#5A67F5]"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-6">
                  <h2 className="text-lg font-bold text-slate-900">Ganhar</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">
                    Programa de Indicações: convide amigos e receba 100 Diamantes grátis.
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A67F5]">
                    <span>Ver recompensas</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </Link>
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
