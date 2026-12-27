import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  KeyRound,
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
import { formatMozInput, normalizeMozInput } from "@/lib/checkout";
import { sendSignupOtpEmail, verifySignupOtpAndCreate } from "@/lib/email-auth.server";
import { isPhoneComplete, phoneHint } from "@/lib/phone";
import { SITE_URL } from "@/lib/seo";
import { WhatsAppIcon } from "@/components/brand-icons";

export const Route = createFileRoute("/criar-conta")({
  head: () => ({
    meta: [
      { title: "Criar conta — AlphaGamer" },
      {
        name: "description",
        content:
          "Crie a sua conta AlphaGamer com Google ou e-mail e verificação OTP para gerir pedidos e recompensas.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/criar-conta` }],
  }),
  component: CriarContaPage,
});

type Step = "method" | "identity" | "password" | "otp" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function CriarContaPage() {
  const navigate = useNavigate();
  const { user, signUp, signIn, signInWithGoogle, verifySignupOtp, resendSignupOtp } = useAuth();
  const { cart, cartCount, cartTotal, updateCartQty, removeFromCart, clearCart } = useCart();

  const [cartOpen, setCartOpen] = useState(false);
  const [step, setStep] = useState<Step>("method");
  const [email, setEmail] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [otpCode, setOtpCode] = useState("");
  const [otpChallenge, setOtpChallenge] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [inIframe, setInIframe] = useState(false);

  useEffect(() => {
    try {
      setInIframe(window.self !== window.top);
    } catch {
      setInIframe(true);
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setTimeout(() => setResendCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [resendCooldown]);

  const handleGoogle = async () => {
    setError("");
    setInfo("");
    setGoogleBusy(true);
    const result = await signInWithGoogle("/conta");
    if (!result.ok) {
      setGoogleBusy(false);
      setError(result.error ?? "Não foi possível iniciar a autenticação com o Google.");
    }
  };

  const submitIdentity = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setInfo("");
    if (!EMAIL_RE.test(email.trim())) {
      setError("Introduza um endereço de e-mail válido.");
      return;
    }
    if (playerName.trim().length < 2) {
      setError("Introduza o seu nome de jogador (mínimo de 2 caracteres).");
      return;
    }
    if (!isPhoneComplete(whatsapp)) {
      setError(
        phoneHint(whatsapp) ??
          "Introduza um número de WhatsApp válido de Moçambique (9 dígitos, 82 a 88).",
      );
      return;
    }
    setStep("password");
  };

  const submitPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setInfo("");
    if (password.length < 6) {
      setError("A palavra-passe deve conter pelo menos 6 caracteres.");
      return;
    }
    if (confirmPassword !== password) {
      setError("As palavras-passe introduzidas não coincidem.");
      return;
    }
    if (!termsAccepted) {
      setError("É necessário aceitar os Termos de Uso e a Política de Privacidade.");
      return;
    }

    const formattedWhatsApp = `+258${whatsapp}`;
    setBusy(true);
    // Tenta primeiro envio direto via Resend (alphagamer.online)
    const resendResult = await sendSignupOtpEmail({
      data: { email: email.trim(), name: playerName.trim(), whatsapp: formattedWhatsApp },
    });

    if (resendResult.configured) {
      setBusy(false);
      if (!resendResult.ok || !resendResult.challengeToken) {
        setError(resendResult.error ?? "Não foi possível enviar o código OTP. Tente novamente.");
        return;
      }
      setOtpChallenge(resendResult.challengeToken);
      setResendCooldown(30);
      setInfo("Enviámos um código de 6 dígitos para o seu e-mail via AlphaGamer.");
      setStep("otp");
      return;
    }

    // Fallback automático para Supabase Auth caso RESEND_API_KEY ainda não esteja definida
    setOtpChallenge(null);
    const result = await signUp({
      name: playerName.trim(),
      email: email.trim(),
      password,
      phone: formattedWhatsApp,
    });
    setBusy(false);

    if (!result.ok) {
      setError(result.error ?? "Não foi possível concluir o registo. Tente novamente.");
      return;
    }

    if (result.needsCode === false) {
      setStep("done");
      window.setTimeout(() => {
        void navigate({ to: "/conta" });
      }, 900);
      return;
    }

    setResendCooldown(30);
    setStep("otp");
  };

  const submitOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setInfo("");
    const clean = otpCode.replace(/\D/g, "");
    if (clean.length < 6) {
      setError("Introduza o código OTP de 6 dígitos enviado para o seu e-mail.");
      return;
    }

    setBusy(true);
    if (otpChallenge) {
      const created = await verifySignupOtpAndCreate({
        data: {
          email: email.trim(),
          name: playerName.trim(),
          whatsapp: `+258${whatsapp}`,
          password,
          code: clean,
          challengeToken: otpChallenge,
        },
      });
      if (!created.ok) {
        setBusy(false);
        setError(created.error ?? "Código OTP inválido ou expirado.");
        return;
      }
      const login = await signIn({ email: email.trim(), password });
      setBusy(false);
      if (!login.ok) {
        setError(login.error ?? "Conta criada! Inicie sessão com o seu e-mail e palavra-passe.");
        return;
      }
      setStep("done");
      window.setTimeout(() => {
        void navigate({ to: "/conta" });
      }, 900);
      return;
    }

    const result = await verifySignupOtp({ email, token: clean });
    setBusy(false);

    if (!result.ok) {
      setError(result.error ?? "Código OTP inválido ou expirado.");
      return;
    }

    setStep("done");
    window.setTimeout(() => {
      void navigate({ to: "/conta" });
    }, 900);
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || busy) return;
    setError("");
    setInfo("");
    setBusy(true);
    if (otpChallenge) {
      const resendResult = await sendSignupOtpEmail({
        data: { email: email.trim(), name: playerName.trim(), whatsapp: `+258${whatsapp}` },
      });
      setBusy(false);
      if (!resendResult.ok || !resendResult.challengeToken) {
        setError(resendResult.error ?? "Não foi possível reenviar o código OTP.");
        return;
      }
      setOtpChallenge(resendResult.challengeToken);
      setResendCooldown(30);
      setInfo("Enviámos um novo código de 6 dígitos para o seu e-mail.");
      return;
    }
    const result = await resendSignupOtp(email);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível reenviar o código OTP.");
      return;
    }
    setResendCooldown(30);
    setInfo("Enviámos um novo código de verificação para o seu e-mail.");
  };

  const emailStepNumber = step === "identity" ? 1 : step === "password" ? 2 : 3;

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
              Crie a sua conta
            </h1>
            <p className="mt-1 text-sm font-medium text-white/80">
              Registe-se de forma rápida e segura com Google ou por e-mail.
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

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] pb-12 pt-6 md:rounded-t-[32px] md:pt-8">
        <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 sm:px-6 lg:grid-cols-[1fr_500px] lg:items-start lg:px-10 xl:gap-8 xl:px-12">
          <aside className="hidden rounded-3xl border border-slate-100 bg-white p-7 shadow-[0_10px_28px_rgba(24,35,89,0.05)] lg:flex lg:flex-col lg:gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5A67F5]/10 px-3 py-1 text-xs font-semibold text-[#5A67F5]">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>AlphaGamer</span>
              </span>
              <h2 className="mt-3 text-2xl font-bold leading-snug tracking-tight text-slate-900">
                Vantagens de ter a sua conta registada
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Centralize todas as suas recargas, gift cards e plataformas num só lugar com acesso
                rápido e seguro.
              </p>
            </div>

            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Zap size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">Entregas rápidas em minutos</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Pague comodamente via M-Pesa ou e-Mola e acompanhe a confirmação em tempo real.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#5A67F5]/10 text-[#5A67F5]">
                  <Receipt size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">Histórico centralizado</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Consulte facilmente todas as suas recargas, gift cards e pedidos anteriores.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600">
                  <Gift size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Programa de Indicações · 100 Diamantes
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Obtenha o seu link exclusivo e receba 100 Diamantes ao convidar 10 amigos.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
                  <ShieldCheck size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">Acesso protegido</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Autenticação segura via Google OAuth ou verificação por código OTP no e-mail.
                  </p>
                </div>
              </li>
            </ul>
          </aside>

          <div className="mx-auto w-full max-w-lg lg:max-w-none">
            {user || step === "done" ? (
              <section className="rounded-3xl border border-slate-100 bg-white p-6 text-center shadow-[0_10px_28px_rgba(24,35,89,0.06)] sm:p-8">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 size={28} aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-xl font-bold text-slate-900">Conta criada com sucesso</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                  A sua conta AlphaGamer está ativa e pronta para realizar recargas e acompanhar as
                  suas recompensas.
                </p>
                <Link
                  to="/conta"
                  className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#5A67F5] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4956E4]"
                >
                  <span>Aceder à minha conta</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </section>
            ) : (
              <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_10px_28px_rgba(24,35,89,0.06)] sm:p-7">
                {step === "method" && (
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                      Escolha o método de registo
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-slate-500">
                      Pode criar a sua conta instantaneamente através do Google ou configurar o seu
                      acesso com endereço de e-mail.
                    </p>

                    <div className="mt-6 space-y-3">
                      <button
                        type="button"
                        onClick={() => void handleGoogle()}
                        disabled={googleBusy}
                        className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
                      >
                        {googleBusy ? (
                          <Loader2 size={18} className="animate-spin text-[#5A67F5]" />
                        ) : (
                          <GoogleG className="size-5 shrink-0" />
                        )}
                        <span>
                          {googleBusy ? "A ligar ao Google…" : "Criar conta com o Google"}
                        </span>
                      </button>

                      {inIframe && (
                        <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
                          Nota: em pré-visualizações incorporadas, caso o Google bloqueie a janela,
                          utilize o botão <strong>Abrir site noutra aba</strong> no rodapé.
                        </p>
                      )}

                      <div className="flex items-center gap-3 py-1">
                        <span className="h-px flex-1 bg-slate-200" />
                        <span className="text-xs font-medium text-slate-400">ou</span>
                        <span className="h-px flex-1 bg-slate-200" />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setInfo("");
                          setStep("identity");
                        }}
                        className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#5A67F5] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4956E4]"
                      >
                        <Mail size={17} aria-hidden="true" />
                        <span>Criar conta com E-mail</span>
                      </button>
                    </div>

                    {error && (
                      <p
                        role="alert"
                        className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                      >
                        {error}
                      </p>
                    )}

                    <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-500">
                      Ao criar conta, concorda com os{" "}
                      <Link to="/termos" className="font-semibold text-[#5A67F5] hover:underline">
                        Termos de Uso
                      </Link>{" "}
                      e a{" "}
                      <Link
                        to="/privacidade"
                        className="font-semibold text-[#5A67F5] hover:underline"
                      >
                        Política de Privacidade
                      </Link>{" "}
                      da AlphaGamer.
                    </p>

                    <div className="mt-5 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
                      Já tem uma conta registada?{" "}
                      <Link to="/entrar" className="font-semibold text-[#5A67F5] hover:underline">
                        Iniciar sessão
                      </Link>
                    </div>
                  </div>
                )}

                {step !== "method" && (
                  <div>
                    {/* Indicador de progresso em 3 passos */}
                    <div className="mb-5">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>Passo {emailStepNumber} de 3</span>
                        <span className="text-[#5A67F5]">
                          {step === "identity"
                            ? "Identificação"
                            : step === "password"
                              ? "Palavra-passe"
                              : "Código OTP"}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden="true">
                        {[1, 2, 3].map((n) => (
                          <div
                            key={n}
                            className={`h-1.5 rounded-full transition-colors ${
                              n <= emailStepNumber ? "bg-[#5A67F5]" : "bg-slate-200"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {step === "identity" && (
                      <form onSubmit={submitIdentity} noValidate className="space-y-4">
                        <div>
                          <h2 className="text-lg font-bold text-slate-900">
                            Os seus dados de jogador
                          </h2>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            Indique o seu endereço de e-mail e o nome pelo qual deseja ser
                            identificado na AlphaGamer.
                          </p>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-email"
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
                              id="reg-email"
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
                          <label
                            htmlFor="reg-player-name"
                            className="mb-1.5 block text-xs font-semibold text-slate-700"
                          >
                            Nome de jogador
                          </label>
                          <div className="relative">
                            <Gamepad2
                              size={16}
                              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                              aria-hidden="true"
                            />
                            <input
                              id="reg-player-name"
                              type="text"
                              value={playerName}
                              onChange={(e) => setPlayerName(e.target.value.slice(0, 50))}
                              autoComplete="username"
                              placeholder="Ex.: AlphaProMZ"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] pl-10 pr-3.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#5A67F5] focus:bg-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-whatsapp"
                            className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"
                          >
                            <span>Número de WhatsApp</span>
                            <span className="text-[11px] font-medium text-rose-500">
                              Obrigatório
                            </span>
                          </label>
                          <div className="relative flex items-center">
                            <span className="pointer-events-none absolute left-3.5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500">
                              <WhatsAppIcon size={15} className="text-[#25D366]" />
                              <span>+258</span>
                            </span>
                            <input
                              id="reg-whatsapp"
                              type="tel"
                              inputMode="numeric"
                              autoComplete="tel-national"
                              required
                              value={formatMozInput(whatsapp)}
                              onChange={(e) => setWhatsapp(normalizeMozInput(e.target.value))}
                              placeholder="Ex.: 84 123 4567"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] pl-[4.9rem] pr-3.5 font-mono text-[15px] font-semibold tracking-wide text-slate-900 outline-none transition-colors placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#5A67F5] focus:bg-white"
                            />
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Usado para envio rápido dos códigos e acompanhamento dos pedidos.
                          </p>
                        </div>

                        {error && (
                          <p
                            role="alert"
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                          >
                            {error}
                          </p>
                        )}

                        <div className="flex items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setError("");
                              setStep("method");
                            }}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Voltar
                          </button>
                          <button
                            type="submit"
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#5A67F5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#4956E4]"
                          >
                            <span>Continuar</span>
                            <ArrowRight size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </form>
                    )}

                    {step === "password" && (
                      <form onSubmit={submitPassword} noValidate className="space-y-4">
                        <div>
                          <h2 className="text-lg font-bold text-slate-900">
                            Defina a sua palavra-passe
                          </h2>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            Crie uma palavra-passe segura. A seguir enviaremos um código OTP para
                            confirmar o seu endereço de e-mail.
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F7FC] px-3.5 py-2.5 text-xs">
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-800">{playerName}</p>
                            <p className="truncate text-slate-500">
                              {email} · +258 {formatMozInput(whatsapp)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setError("");
                              setStep("identity");
                            }}
                            className="shrink-0 font-semibold text-[#5A67F5] hover:underline"
                          >
                            Alterar
                          </button>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-password"
                            className="mb-1.5 block text-xs font-semibold text-slate-700"
                          >
                            Palavra-passe
                          </label>
                          <div className="relative">
                            <Lock
                              size={16}
                              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                              aria-hidden="true"
                            />
                            <input
                              id="reg-password"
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
                            htmlFor="reg-password-confirm"
                            className="mb-1.5 block text-xs font-semibold text-slate-700"
                          >
                            Confirmar palavra-passe
                          </label>
                          <div className="relative">
                            <Lock
                              size={16}
                              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                              aria-hidden="true"
                            />
                            <input
                              id="reg-password-confirm"
                              type={showPassword ? "text" : "password"}
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value.slice(0, 64))}
                              autoComplete="new-password"
                              placeholder="Repita a palavra-passe"
                              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] pl-10 pr-3.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#5A67F5] focus:bg-white"
                            />
                          </div>
                        </div>

                        <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-slate-500">
                          <input
                            type="checkbox"
                            checked={termsAccepted}
                            onChange={(e) => setTermsAccepted(e.target.checked)}
                            className="mt-0.5 size-4 rounded border-slate-300 accent-[#5A67F5]"
                          />
                          <span>
                            Aceito os{" "}
                            <Link
                              to="/termos"
                              className="font-semibold text-slate-800 underline underline-offset-2"
                            >
                              Termos de Uso
                            </Link>{" "}
                            e a{" "}
                            <Link
                              to="/privacidade"
                              className="font-semibold text-slate-800 underline underline-offset-2"
                            >
                              Política de Privacidade
                            </Link>
                            .
                          </span>
                        </label>

                        {error && (
                          <p
                            role="alert"
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                          >
                            {error}
                          </p>
                        )}

                        <div className="flex items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setError("");
                              setStep("identity");
                            }}
                            disabled={busy}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                          >
                            Voltar
                          </button>
                          <button
                            type="submit"
                            disabled={busy}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#5A67F5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#4956E4] disabled:opacity-60"
                          >
                            {busy ? (
                              <>
                                <Loader2 size={16} className="animate-spin" />
                                <span>A enviar código…</span>
                              </>
                            ) : (
                              <>
                                <span>Continuar</span>
                                <ArrowRight size={16} aria-hidden="true" />
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    )}

                    {step === "otp" && (
                      <form onSubmit={submitOtp} noValidate className="space-y-4">
                        <div className="flex items-start gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#5A67F5]/12 text-[#5A67F5]">
                            <ShieldCheck size={20} aria-hidden="true" />
                          </span>
                          <div>
                            <h2 className="text-lg font-bold text-slate-900">
                              Confirme o código OTP
                            </h2>
                            <p className="mt-1 text-xs leading-relaxed text-slate-500">
                              Enviámos um código de verificação de 6 dígitos para{" "}
                              <strong className="text-slate-800">{email}</strong>.
                            </p>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="reg-otp"
                            className="mb-1.5 block text-xs font-semibold text-slate-700"
                          >
                            Código OTP de verificação
                          </label>
                          <div className="relative">
                            <KeyRound
                              size={16}
                              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                              aria-hidden="true"
                            />
                            <input
                              id="reg-otp"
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
                          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#5A67F5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#4956E4] disabled:opacity-60"
                        >
                          {busy ? (
                            <>
                              <Loader2 size={16} className="animate-spin" />
                              <span>A verificar…</span>
                            </>
                          ) : (
                            <span>Confirmar código e ativar conta</span>
                          )}
                        </button>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                          <button
                            type="button"
                            onClick={() => void handleResendOtp()}
                            disabled={resendCooldown > 0 || busy}
                            className="font-semibold text-[#5A67F5] hover:underline disabled:text-slate-400 disabled:no-underline"
                          >
                            {resendCooldown > 0
                              ? `Reenviar código (${resendCooldown}s)`
                              : "Reenviar código OTP"}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setError("");
                              setInfo("");
                              setStep("identity");
                            }}
                            className="font-medium text-slate-500 hover:text-slate-800"
                          >
                            Alterar e-mail
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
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
