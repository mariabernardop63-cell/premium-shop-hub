import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Gift,
  Loader2,
  Lock,
  Mail,
  Receipt,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { GoogleG } from "@/components/google-g";
import { CartDialog, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/entrar")({
  head: () => ({
    meta: [
      { title: "Iniciar sessão — AlphaGamer" },
      {
        name: "description",
        content:
          "Inicie sessão na sua conta AlphaGamer com Google ou e-mail para aceder ao perfil, pedidos e recargas.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/entrar` }],
  }),
  validateSearch: (search: Record<string, unknown>): { next?: string } => {
    const out: { next?: string } = {};
    if (
      typeof search["next"] === "string" &&
      search["next"].startsWith("/") &&
      !search["next"].startsWith("//")
    ) {
      out.next = search["next"];
    }
    return out;
  },
  component: EntrarPage,
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EntrarPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const { user, signIn, signInWithGoogle } = useAuth();
  const { cart, cartCount, cartTotal, updateCartQty, removeFromCart, clearCart } = useCart();

  const [cartOpen, setCartOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [inIframe, setInIframe] = useState(false);

  const destination = next && next.startsWith("/") ? next : "/conta";

  useEffect(() => {
    try {
      setInIframe(window.self !== window.top);
    } catch {
      setInIframe(true);
    }
    try {
      const search = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const oauthErr =
        search.get("error_description") ??
        hash.get("error_description") ??
        search.get("error") ??
        hash.get("error");
      if (oauthErr) {
        setError(
          `Não foi possível concluir o login com o Google: ${decodeURIComponent(oauthErr).replace(/\+/g, " ")}`,
        );
      }
    } catch {
      // ignora URL inválida
    }
  }, []);

  const handleGoogle = async () => {
    setError("");
    setGoogleBusy(true);
    const result = await signInWithGoogle(destination);
    if (!result.ok) {
      setGoogleBusy(false);
      setError(result.error ?? "Não foi possível iniciar sessão com o Google.");
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!EMAIL_RE.test(email.trim())) {
      setError("Introduza um endereço de e-mail válido.");
      return;
    }
    if (password.length < 6) {
      setError("A palavra-passe deve conter pelo menos 6 caracteres.");
      return;
    }

    setBusy(true);
    const result = await signIn({ email: email.trim(), password });
    setBusy(false);

    if (!result.ok) {
      setError(result.error ?? "E-mail ou palavra-passe incorretos.");
      return;
    }

    setDone(true);
    window.setTimeout(() => {
      void navigate({ to: destination });
    }, 650);
  };

  return (
    <div
      style={{ fontFamily: "var(--font-welcome), var(--font-body), sans-serif" }}
      className="bg-[#F6F7FC] text-slate-900"
    >
      <WelcomeHeaderShell
        activeNav="/conta"
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div>
            <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl">
              Iniciar sessão
            </h1>
            <p className="mt-1 text-sm font-medium text-white/80">
              Aceda à sua conta AlphaGamer com segurança.
            </p>
          </div>
          <Link
            to="/conta"
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border border-white/35 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Voltar</span>
          </Link>
        </div>
      </WelcomeHeaderShell>

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] px-4 pb-12 pt-6 sm:px-6 md:rounded-t-[32px] md:pt-8 lg:px-10 xl:px-12">
        <div className="mx-auto grid w-full max-w-[1440px] gap-6 lg:grid-cols-[1fr_500px] lg:items-start xl:gap-8">
          <aside className="hidden rounded-3xl border border-slate-100 bg-white p-8 shadow-[0_10px_28px_rgba(24,35,89,0.05)] lg:flex lg:flex-col lg:gap-7">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5A67F5]/10 px-3 py-1 text-xs font-semibold text-[#5A67F5]">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>AlphaGamer</span>
              </span>
              <h2 className="mt-3 text-2xl font-bold leading-snug tracking-tight text-slate-900 xl:text-3xl">
                Bem-vindo de volta à sua área de jogador
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500">
                Consulte o estado das suas recargas, gira o seu perfil e acompanhe o seu progresso
                no programa de indicações em tempo real.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#F6F7FC] p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Zap size={18} aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold text-slate-900">Entregas rápidas</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Recargas, gift cards e plataformas entregues em minutos via M-Pesa e e-Mola.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7FC] p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-[#5A67F5]/10 text-[#5A67F5]">
                  <Receipt size={18} aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold text-slate-900">Histórico completo</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Aceda facilmente a todos os seus pedidos e comprovativos numa só conta.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7FC] p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
                  <Gift size={18} aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold text-slate-900">Recompensas exclusivas</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Partilhe o seu link e receba 100 Diamantes no Programa de Indicações.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7FC] p-4">
                <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-600">
                  <ShieldCheck size={18} aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold text-slate-900">Acesso protegido</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Sessão segura com Google OAuth ou validação direta da sua palavra-passe.
                </p>
              </div>
            </div>
          </aside>

          <div className="mx-auto w-full max-w-lg lg:max-w-none">
            {user || done ? (
              <section className="rounded-3xl border border-slate-100 bg-white p-6 text-center shadow-[0_10px_28px_rgba(24,35,89,0.06)] sm:p-8">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 size={28} aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-xl font-bold text-slate-900">Sessão iniciada</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                  A sua conta está autenticada e pronta para continuar na AlphaGamer.
                </p>
                <Link
                  to={destination}
                  className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#5A67F5] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4956E4]"
                >
                  <span>Continuar</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </section>
            ) : (
              <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_10px_28px_rgba(24,35,89,0.06)] sm:p-8">
                <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Entre na sua conta</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">
                  Utilize a sua conta Google ou os seus dados de acesso registados.
                </p>

                <button
                  type="button"
                  onClick={() => void handleGoogle()}
                  disabled={googleBusy || busy}
                  className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
                >
                  {googleBusy ? (
                    <Loader2 size={18} className="animate-spin text-[#5A67F5]" />
                  ) : (
                    <GoogleG className="size-5 shrink-0" />
                  )}
                  <span>{googleBusy ? "A ligar ao Google…" : "Continuar com o Google"}</span>
                </button>

                <p className="mt-2.5 text-center text-[11px] leading-relaxed text-slate-500">
                  Ao continuar, concorda com os{" "}
                  <Link to="/termos" className="font-semibold text-[#5A67F5] hover:underline">
                    Termos de Uso
                  </Link>{" "}
                  e a{" "}
                  <Link to="/privacidade" className="font-semibold text-[#5A67F5] hover:underline">
                    Política de Privacidade
                  </Link>{" "}
                  da AlphaGamer.
                </p>

                {inIframe && (
                  <p className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
                    Nota: em pré-visualizações incorporadas, caso o Google bloqueie a janela,
                    utilize o botão <strong>Abrir site noutra aba</strong> no rodapé.
                  </p>
                )}

                <div className="my-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span className="text-xs font-medium text-slate-400">ou com e-mail</span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-email"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Endereço de e-mail
                    </label>
                    <div className="relative">
                      <Mail
                        size={16}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="login-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value.slice(0, 120))}
                        autoComplete="email"
                        placeholder="nome@exemplo.com"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] pl-10 pr-3.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#5A67F5] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Palavra-passe
                      </label>
                      <Link
                        to="/recuperar-palavra-passe"
                        className="text-xs font-semibold text-[#5A67F5] hover:underline"
                      >
                        Esqueci a palavra-passe
                      </Link>
                    </div>
                    <div className="relative">
                      <Lock
                        size={16}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value.slice(0, 64))}
                        autoComplete="current-password"
                        placeholder="Introduza a sua palavra-passe"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] pl-10 pr-10 text-sm text-slate-900 outline-none transition-colors focus:border-[#5A67F5] focus:bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={
                          showPassword ? "Ocultar palavra-passe" : "Mostrar palavra-passe"
                        }
                        className="absolute right-2.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={busy || googleBusy}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#5A67F5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4956E4] disabled:opacity-60"
                  >
                    {busy ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>A iniciar sessão…</span>
                      </>
                    ) : (
                      <>
                        <span>Iniciar sessão</span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
                  Ainda não tem uma conta?{" "}
                  <Link to="/criar-conta" className="font-semibold text-[#5A67F5] hover:underline">
                    Criar conta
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
