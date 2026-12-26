import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Gift, Share2, Trophy, UserPlus } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { InviteCampaignCard } from "@/components/invite-campaign";
import { CartDialog, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/ganhar")({
  head: () => ({
    meta: [
      { title: "Ganhar — Programa de Indicações AlphaGamer" },
      {
        name: "description",
        content:
          "Convide 10 amigos para a AlphaGamer e receba 100 Diamantes gratuitos na sua conta Free Fire.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/ganhar` }],
  }),
  component: GanharPage,
});

function GanharPage() {
  const { user } = useAuth();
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
        <div className="flex flex-wrap items-end justify-between gap-3 pt-0.5">
          <div className="min-w-0">
            <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl">
              Programa de Indicações
            </h1>
            <p className="mt-1 text-sm font-medium text-white/80">
              Convide amigos para a AlphaGamer e receba 100 Diamantes gratuitos.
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
      </WelcomeHeaderShell>

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] px-4 pb-12 pt-6 sm:px-6 md:rounded-t-[32px] md:pt-8 lg:px-10 xl:px-12">
        <div className="mx-auto grid w-full max-w-[1440px] gap-6 lg:grid-cols-[1.15fr_.85fr] lg:items-start">
          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_8px_24px_rgba(24,35,89,0.06)] sm:p-8">
              <div className="flex items-start gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#53BDFF] to-[#34A4F3] text-white shadow-[0_8px_18px_rgba(61,171,247,0.28)]">
                  <Gift size={26} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                    Receba 100 Diamantes ao convidar 10 amigos
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Por cada amigo convidado que criar conta através do seu link exclusivo e
                    concluir a primeira recarga verificada, o seu progresso aumenta automaticamente.
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#F6F7FC] p-4">
                  <span className="grid size-10 place-items-center rounded-xl bg-[#5A67F5]/12 text-[#5A67F5]">
                    <UserPlus size={18} aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">1. Obtenha o seu link</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Crie ou aceda à sua conta AlphaGamer para gerar o seu link único de indicação.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6F7FC] p-4">
                  <span className="grid size-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
                    <Share2 size={18} aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">2. Partilhe com amigos</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Envie para jogadores de Free Fire, PUBG, Roblox, Call of Duty ou Fortnite.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6F7FC] p-4">
                  <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Trophy size={18} aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">
                    3. Resgate 100 Diamantes
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Ao atingir 10 indicações verificadas, solicite o envio dos diamantes no seu ID.
                  </p>
                </div>
              </div>
            </section>
          </div>

          <div>
            {user ? (
              <div className="[--accent:#4F46E5] [--background:#FFFFFF] [--border:#E2E8F0] [--foreground:#0F172A] [--muted-foreground:#64748B] [--primary-foreground:#FFFFFF] [--primary:#5A67F5] [--surface:#F6F7FC]">
                <InviteCampaignCard open={true} />
              </div>
            ) : (
              <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_8px_24px_rgba(24,35,89,0.06)] sm:p-8">
                <h2 className="text-lg font-bold text-slate-900">Comece a acumular recompensas</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  Para gerar o seu link de indicação e acompanhar cada amigo convidado, crie uma
                  conta ou inicie sessão na AlphaGamer.
                </p>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Link
                    to="/criar-conta"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#5A67F5] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4956E4]"
                  >
                    <span>Criar conta e obter link</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/entrar"
                    className="inline-flex min-h-[44px] items-center rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Iniciar sessão
                  </Link>
                </div>
              </section>
            )}
          </div>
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
