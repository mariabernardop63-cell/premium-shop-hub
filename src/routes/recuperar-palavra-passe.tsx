import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { CartDialog, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { resetPasswordWithOtp, sendPasswordResetOtpEmail } from "@/lib/email-auth.server";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/recuperar-palavra-passe")({
  head: () => ({
    meta: [
      { title: "Recuperar palavra-passe — AlphaGamer" },
      {
        name: "description",
        content:
          "Recupere o acesso à sua conta AlphaGamer através de código de verificação enviado para o seu e-mail.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/recuperar-palavra-passe` }],
  }),
  component: RecuperarPalavraPassePage,
});

type Step = "email" | "otp" | "new-password" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RecuperarPalavraPassePage() {
  const { sendPasswordReset, verifyRecoveryOtp, updatePassword } = useAuth();
  const { cart, cartCount, cartTotal, updateCartQty, removeFromCart, clearCart } = useCart();

  const [cartOpen, setCartOpen] = useState(false);
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [recoveryChallenge, setRecoveryChallenge] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Se o utilizador chegou a partir do link de recuperação do Supabase
  // (hash/query com recovery), avançamos diretamente para definir nova palavra-passe.
  useEffect(() => {
    try {
      const search = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      if (search.get("type") === "recovery" || hash.get("type") === "recovery") {
        setStep("new-password");
      }
    } catch {
      // ignora URL inválida
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setTimeout(() => setResendCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [resendCooldown]);

  const submitEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setInfo("");
    if (!EMAIL_RE.test(email.trim())) {
      setError("Introduza um endereço de e-mail válido.");
      return;
    }

    setBusy(true);
    const resendResult = await sendPasswordResetOtpEmail({ data: { email: email.trim() } });
    if (resendResult.configured) {
      setBusy(false);
      if (!resendResult.ok || !resendResult.challengeToken) {
        setError(resendResult.error ?? "Não foi possível enviar o código de recuperação.");
        return;
      }
      setRecoveryChallenge(resendResult.challengeToken);
      setResendCooldown(30);
      setInfo("Se existir uma conta associada a este e-mail, enviámos um código de 6 dígitos.");
      setStep("otp");
      return;
    }

    setRecoveryChallenge(null);
    const result = await sendPasswordReset(email.trim());
    setBusy(false);

    if (!result.ok) {
      setError(result.error ?? "Não foi possível enviar o código de recuperação. Tente novamente.");
      return;
    }

    setResendCooldown(30);
    setInfo("Se existir uma conta associada a este e-mail, enviámos um código de verificação.");
    setStep("otp");
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || busy) return;
    setError("");
    setInfo("");
    setBusy(true);
    if (recoveryChallenge) {
      const resendResult = await sendPasswordResetOtpEmail({ data: { email: email.trim() } });
      setBusy(false);
      if (!resendResult.ok || !resendResult.challengeToken) {
        setError(resendResult.error ?? "Não foi possível reenviar o código.");
        return;
      }
      setRecoveryChallenge(resendResult.challengeToken);
      setResendCooldown(30);
      setInfo("Enviámos um novo código de recuperação para o seu e-mail.");
      return;
    }
    const result = await sendPasswordReset(email.trim());
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível reenviar o código.");
      return;
    }
    setResendCooldown(30);
    setInfo("Enviámos um novo código de recuperação para o seu e-mail.");
  };

  const submitOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setInfo("");
    const clean = otpCode.replace(/\D/g, "");
    if (clean.length < 6) {
      setError("Introduza o código de verificação enviado para o seu e-mail.");
      return;
    }

    if (recoveryChallenge) {
      setStep("new-password");
      return;
    }

    setBusy(true);
    const result = await verifyRecoveryOtp({ email: email.trim(), token: clean });
    setBusy(false);

    if (!result.ok) {
      setError(result.error ?? "Código inválido ou expirado.");
      return;
    }

    setStep("new-password");
  };

  const submitNewPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setInfo("");
    if (password.length < 6) {
      setError("A nova palavra-passe deve conter pelo menos 6 caracteres.");
      return;
    }
    if (confirmPassword !== password) {
      setError("As palavras-passe introduzidas não coincidem.");
      return;
    }

    setBusy(true);
    if (recoveryChallenge) {
      const resetRes = await resetPasswordWithOtp({
        data: {
          email: email.trim(),
          code: otpCode.replace(/\D/g, ""),
          challengeToken: recoveryChallenge,
          newPassword: password,
        },
      });
      setBusy(false);
      if (!resetRes.ok) {
        setError(resetRes.error ?? "Não foi possível atualizar a palavra-passe.");
        if (resetRes.error?.toLowerCase().includes("código")) setStep("otp");
        return;
      }
      setStep("done");
      return;
    }

    const result = await updatePassword(password);
    setBusy(false);

    if (!result.ok) {
      setError(result.error ?? "Não foi possível atualizar a palavra-passe.");
      return;
    }

    setStep("done");
  };

  const stepNumber = step === "email" ? 1 : step === "otp" ? 2 : 3;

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
              Recuperar palavra-passe
            </h1>
            <p className="mt-1 text-sm font-medium text-white/80">
              Reponha o acesso à sua conta AlphaGamer em três passos simples.
            </p>
          </div>
          <Link
            to="/entrar"
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border border-white/35 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Voltar ao login</span>
          </Link>
        </div>
      </WelcomeHeaderShell>

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] px-4 pb-12 pt-6 sm:px-6 md:rounded-t-[32px] md:pt-8 lg:px-10 xl:px-12">
        <div className="mx-auto grid w-full max-w-[1440px] gap-6 lg:grid-cols-[1fr_500px] lg:items-start xl:gap-8">
          <aside className="hidden rounded-3xl border border-slate-100 bg-white p-8 shadow-[0_10px_28px_rgba(24,35,89,0.05)] lg:flex lg:flex-col lg:gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5A67F5]/10 px-3 py-1 text-xs font-semibold text-[#5A67F5]">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>Recuperação segura</span>
              </span>
              <h2 className="mt-3 text-2xl font-bold leading-snug tracking-tight text-slate-900">
                Como funciona a reposição da palavra-passe
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-500">
                Por segurança, confirmamos sempre a titularidade do endereço de e-mail antes de
                permitir definir uma nova palavra-passe.
              </p>
            </div>

            <ol className="space-y-4">
              <li
                className={`flex items-start gap-3 rounded-2xl p-4 transition-colors ${
                  step === "email" ? "bg-[#5A67F5]/8 ring-1 ring-[#5A67F5]/20" : "bg-[#F6F7FC]"
                }`}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#5A67F5] text-xs font-bold text-white">
                  1
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">Indique o seu e-mail</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Enviaremos um código de recuperação e um link direto para a sua caixa de
                    entrada.
                  </p>
                </div>
              </li>
              <li
                className={`flex items-start gap-3 rounded-2xl p-4 transition-colors ${
                  step === "otp" ? "bg-[#5A67F5]/8 ring-1 ring-[#5A67F5]/20" : "bg-[#F6F7FC]"
                }`}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#5A67F5] text-xs font-bold text-white">
                  2
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">Valide o código recebido</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Introduza o código numérico enviado por e-mail para confirmar a sua identidade.
                  </p>
                </div>
              </li>
              <li
                className={`flex items-start gap-3 rounded-2xl p-4 transition-colors ${
                  step === "new-password" || step === "done"
                    ? "bg-[#5A67F5]/8 ring-1 ring-[#5A67F5]/20"
                    : "bg-[#F6F7FC]"
                }`}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#5A67F5] text-xs font-bold text-white">
                  3
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">Defina a nova palavra-passe</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Escolha uma palavra-passe forte e volte imediatamente a aceder à sua conta.
                  </p>
                </div>
              </li>
            </ol>
          </aside>

          <div className="mx-auto w-full max-w-lg lg:max-w-none">
            {step === "done" ? (
              <section className="rounded-3xl border border-slate-100 bg-white p-6 text-center shadow-[0_10px_28px_rgba(24,35,89,0.06)] sm:p-8">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 size={28} aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-xl font-bold text-slate-900">Palavra-passe atualizada</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                  A sua palavra-passe foi alterada com sucesso. Já pode aceder normalmente à sua
                  conta AlphaGamer.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                  <Link
                    to="/conta"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#5A67F5] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4956E4]"
                  >
                    <span>Aceder à minha conta</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/entrar"
                    className="inline-flex min-h-[44px] items-center rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Ir para login
                  </Link>
                </div>
              </section>
            ) : (
              <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_10px_28px_rgba(24,35,89,0.06)] sm:p-8">
                <div className="mb-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Passo {stepNumber} de 3</span>
                    <span className="text-[#5A67F5]">
                      {step === "email"
                        ? "E-mail"
                        : step === "otp"
                          ? "Verificação"
                          : "Nova palavra-passe"}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden="true">
                    {[1, 2, 3].map((n) => (
                      <div
                        key={n}
                        className={`h-1.5 rounded-full transition-colors ${
                          n <= stepNumber ? "bg-[#5A67F5]" : "bg-slate-200"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {step === "email" && (
                  <form onSubmit={submitEmail} noValidate className="space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Qual é o e-mail da sua conta?
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        Introduza o endereço associado à conta AlphaGamer para enviarmos o código de
                        recuperação.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="rec-email"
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
                          id="rec-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value.slice(0, 120))}
                          autoComplete="email"
                          placeholder="nome@exemplo.com"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] pl-10 pr-3.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#5A67F5] focus:bg-white"
                        />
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
                      disabled={busy}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#5A67F5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#4956E4] disabled:opacity-60"
                    >
                      {busy ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>A enviar código…</span>
                        </>
                      ) : (
                        <>
                          <span>Enviar código de recuperação</span>
                          <ArrowRight size={16} aria-hidden="true" />
                        </>
                      )}
                    </button>

                    <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
                      Recorda-se da palavra-passe?{" "}
                      <Link to="/entrar" className="font-semibold text-[#5A67F5] hover:underline">
                        Iniciar sessão
                      </Link>
                    </div>
                  </form>
                )}

                {step === "otp" && (
                  <form onSubmit={submitOtp} noValidate className="space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Confirme o código enviado
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        Introduza o código de verificação enviado para{" "}
                        <strong className="text-slate-800">{email}</strong>.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="rec-otp"
                        className="mb-1.5 block text-xs font-semibold text-slate-700"
                      >
                        Código de recuperação
                      </label>
                      <div className="relative">
                        <KeyRound
                          size={16}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="rec-otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={8}
                          value={otpCode}
                          onChange={(e) =>
                            setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 8))
                          }
                          placeholder="000000"
                          className="h-12 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] pl-10 pr-4 text-center font-mono text-lg font-bold tracking-[0.35em] text-slate-900 outline-none transition-colors focus:border-[#5A67F5] focus:bg-white"
                        />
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
                    {info && (
                      <p
                        role="status"
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700"
                      >
                        {info}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#5A67F5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#4956E4] disabled:opacity-60"
                    >
                      {busy ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>A validar código…</span>
                        </>
                      ) : (
                        <>
                          <span>Validar código</span>
                          <ArrowRight size={16} aria-hidden="true" />
                        </>
                      )}
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => void handleResend()}
                        disabled={resendCooldown > 0 || busy}
                        className="font-semibold text-[#5A67F5] hover:underline disabled:text-slate-400 disabled:no-underline"
                      >
                        {resendCooldown > 0
                          ? `Reenviar código (${resendCooldown}s)`
                          : "Reenviar código"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setInfo("");
                          setStep("email");
                        }}
                        className="font-medium text-slate-500 hover:text-slate-800"
                      >
                        Alterar e-mail
                      </button>
                    </div>
                  </form>
                )}

                {step === "new-password" && (
                  <form onSubmit={submitNewPassword} noValidate className="space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Defina a nova palavra-passe
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        Escolha uma nova palavra-passe segura com pelo menos 6 caracteres.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="rec-pass"
                        className="mb-1.5 block text-xs font-semibold text-slate-700"
                      >
                        Nova palavra-passe
                      </label>
                      <div className="relative">
                        <Lock
                          size={16}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="rec-pass"
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value.slice(0, 64))}
                          autoComplete="new-password"
                          placeholder="Mínimo 6 caracteres"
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

                    <div>
                      <label
                        htmlFor="rec-pass-confirm"
                        className="mb-1.5 block text-xs font-semibold text-slate-700"
                      >
                        Confirmar nova palavra-passe
                      </label>
                      <div className="relative">
                        <Lock
                          size={16}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="rec-pass-confirm"
                          type={showPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value.slice(0, 64))}
                          autoComplete="new-password"
                          placeholder="Repita a nova palavra-passe"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] pl-10 pr-3.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#5A67F5] focus:bg-white"
                        />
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
                      disabled={busy}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#5A67F5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#4956E4] disabled:opacity-60"
                    >
                      {busy ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>A guardar palavra-passe…</span>
                        </>
                      ) : (
                        <>
                          <span>Guardar nova palavra-passe</span>
                          <ArrowRight size={16} aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </form>
                )}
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
