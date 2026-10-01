import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import type { AuthMode } from "@/components/chrome-context";
import { cn } from "@/lib/utils";

type View = "signin" | "signup" | "otp" | "forgot" | "reset";
type Purpose = "signup" | "recovery";
type Errors = Partial<Record<"name" | "email" | "password" | "confirm" | "terms" | "code", string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Reenviar código: 30s de espera entre envios, máximo de 3 emails e depois
// 30 minutos de pausa. Guardado em localStorage para sobreviver a reloads.
const RESEND_COOLDOWN_MS = 30_000;
const RESEND_MAX = 3;
const RESEND_BLOCK_MS = 30 * 60_000;

type ResendState = { count: number; cooldownUntil: number; blockedUntil: number };

const readResendState = (key: string): ResendState => {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { count: 0, cooldownUntil: 0, blockedUntil: 0 };
    const saved = JSON.parse(raw) as Partial<ResendState>;
    return {
      count: Number(saved.count) || 0,
      cooldownUntil: Number(saved.cooldownUntil) || 0,
      blockedUntil: Number(saved.blockedUntil) || 0,
    };
  } catch {
    return { count: 0, cooldownUntil: 0, blockedUntil: 0 };
  }
};

const writeResendState = (key: string, state: ResendState) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // localStorage indisponível: o limite continua a valer nesta sessão.
  }
};

export function AuthScreen({
  open,
  onOpenChange,
  mode = "signin",
  onHoldChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: AuthMode;
  onHoldChange?: (hold: boolean) => void;
}) {
  const auth = useAuth();
  const [view, setView] = useState<View>(mode);
  const [purpose, setPurpose] = useState<Purpose>("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [terms, setTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState("");
  const [noticeKind, setNoticeKind] = useState<"error" | "info">("error");
  const noticeRef = useRef<HTMLParagraphElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState("");
  // Transição entre "Entrar" e "Criar conta": sai para um lado, entra pelo outro.
  const [anim, setAnim] = useState<{ dir: 1 | -1; phase: "idle" | "out" | "in" }>({
    dir: 1,
    phase: "idle",
  });
  const animTimer = useRef<number | undefined>(undefined);
  // Relógio para a contagem decrescente do reenvio (actualiza 1x/seg no ecrã do código).
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setNotice("");
    setDone("");
    setCode("");
    setPurpose(mode === "reset" ? "recovery" : "signup");
    setView(mode);
    window.clearTimeout(animTimer.current);
    setAnim({ dir: 1, phase: "idle" });
  }, [open, mode]);

  useEffect(() => () => window.clearTimeout(animTimer.current), []);

  useEffect(() => {
    if (view !== "otp") return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [view]);

  // Enquanto o ecrã do código está aberto, o diálogo não pode fechar sozinho
  // quando a sessão chegar (link do email / conta já confirmada): o utilizador
  // ainda tem de confirmar com o código.
  useEffect(() => {
    onHoldChange?.(open && view === "otp");
    return () => onHoldChange?.(false);
  }, [open, view, onHoldChange]);

  // O aviso/erro fica no fim do conteúdo: traz-lo à vista para não passar despercebido.
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ block: "nearest" });
  }, [notice]);

  const close = () => onOpenChange(false);

  const resendKey = `ag_resend:${purpose}:${email.trim().toLowerCase()}`;
  const resendState = readResendState(resendKey);
  const resendCooldownLeft = Math.max(0, resendState.cooldownUntil - now);
  const resendBlockedLeft = Math.max(0, resendState.blockedUntil - now);

  // O email inicial também conta para a espera de 30s entre envios do servidor.
  const seedResendCooldown = (type: Purpose) => {
    const key = `ag_resend:${type}:${email.trim().toLowerCase()}`;
    writeResendState(key, {
      ...readResendState(key),
      cooldownUntil: Date.now() + RESEND_COOLDOWN_MS,
    });
    setNow(Date.now());
  };

  const switchView = (next: View) => {
    if (next === view) return;
    const dir: 1 | -1 =
      view === "signin" && next === "signup" ? 1 : view === "signup" && next === "signin" ? -1 : 1;
    setErrors({});
    setNotice("");
    window.clearTimeout(animTimer.current);
    setAnim({ dir, phase: "out" });
    animTimer.current = window.setTimeout(() => {
      setView(next);
      // Dois rAF: o browser pinta o estado "in" (offset + sem transição) antes de
      // voltarmos a "idle" — é isso que faz o conteúdo entrar pelo lado certo.
      setAnim({ dir, phase: "in" });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setAnim((current) => ({ ...current, phase: "idle" })));
      });
    }, 160);
  };

  const finish = (message: string) => {
    setDone(message);
    window.setTimeout(() => {
      setDone("");
      setPassword("");
      setConfirm("");
      setCode("");
      close();
    }, 1100);
  };

  // Erro (vermelho) e aviso (neutro) partilham o mesmo espaço: por defeito é erro,
  // para que uma falha nunca passe despercebida.
  const showNotice = (message: string, kind: "error" | "info" = "error") => {
    setNotice(message);
    setNoticeKind(kind);
  };

  const validateEmail = () => {
    if (!EMAIL_RE.test(email.trim())) {
      setErrors({ email: "Introduz um email válido." });
      return false;
    }
    return true;
  };

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    setNotice("");
    if (!validateEmail()) return;
    if (password.length < 6) {
      setErrors({ password: "Mínimo de 6 caracteres." });
      return;
    }
    setLoading(true);
    const result = await auth.signIn({ email, password });
    setLoading(false);
    if (!result.ok) {
      showNotice(result.error ?? "Não foi possível entrar.");
      return;
    }
    finish("Sessão iniciada");
  };

  const handleSignUp = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    setNotice("");
    const next: Errors = {};
    if (name.trim().length < 2) next.name = "Indica o teu nome.";
    if (!EMAIL_RE.test(email.trim())) next.email = "Introduz um email válido.";
    if (password.length < 6) next.password = "Mínimo de 6 caracteres.";
    if (confirm !== password) next.confirm = "As passwords não coincidem.";
    if (!terms) next.terms = "Precisas aceitar os termos.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    // Segura o diálogo: a sessão pode chegar antes do ecrã do código existir.
    onHoldChange?.(true);
    const result = await auth.signUp({ name, email, password });
    setLoading(false);
    if (!result.ok) {
      showNotice(result.error ?? "Não foi possível criar a conta.");
      onHoldChange?.(false);
      return;
    }
    setPurpose("signup");
    setCode("");
    setNotice("");
    if (result.needsCode === false) {
      // O Supabase já devolveu sessão no registo (confirmação de email
      // desligada): não há código a pedir, entra directamente.
      finish("Conta criada");
      return;
    }
    seedResendCooldown("signup");
    switchView("otp");
    showNotice(`Enviamos um código de 6 dígitos para ${email.trim()}.`, "info");
  };

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    setNotice("");
    if (code.trim().length < 6) {
      setErrors({ code: "O código tem 6 dígitos." });
      return;
    }
    setLoading(true);
    const result = await auth.verifyOtp({ email, token: code, type: purpose });
    setLoading(false);
    if (!result.ok) {
      showNotice(result.error ?? "Código inválido.");
      return;
    }
    if (purpose === "signup") finish("Conta criada");
    else {
      setCode("");
      setNotice("");
      switchView("reset");
      showNotice("Confirma a tua nova password.", "info");
    }
  };

  const handleSendRecovery = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    setNotice("");
    if (!validateEmail()) return;
    setLoading(true);
    const result = await auth.sendRecovery(email);
    setLoading(false);
    if (!result.ok) {
      showNotice(result.error ?? "Não foi possível enviar o código.");
      return;
    }
    setPurpose("recovery");
    setCode("");
    seedResendCooldown("recovery");
    switchView("otp");
    showNotice(`Enviamos um código de recuperação para ${email.trim()}.`, "info");
  };

  const handleResend = async () => {
    const current = Date.now();
    const state = readResendState(resendKey);
    if (loading || current < state.blockedUntil || current < state.cooldownUntil) return;
    setNotice("");
    setLoading(true);
    const result = await auth.resendOtp({ email, type: purpose });
    setLoading(false);
    const sentAt = Date.now();
    if (!result.ok) {
      // Mesmo em erro, segura 30s para não martelar o servidor.
      writeResendState(resendKey, { ...state, cooldownUntil: sentAt + RESEND_COOLDOWN_MS });
      setNow(sentAt);
      showNotice(result.error ?? "Não foi possível reenviar o código.");
      return;
    }
    const count = state.count + 1;
    const next: ResendState = {
      count,
      cooldownUntil: sentAt + RESEND_COOLDOWN_MS,
      blockedUntil: count >= RESEND_MAX ? sentAt + RESEND_BLOCK_MS : 0,
    };
    writeResendState(resendKey, next);
    setNow(sentAt);
    showNotice(
      count >= RESEND_MAX
        ? `Já enviamos ${RESEND_MAX} códigos. Por segurança, volta a tentar dentro de 30 minutos.`
        : `Novo código enviado para ${email.trim()}.`,
      "info",
    );
  };

  const handleResetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    setNotice("");
    if (password.length < 6) {
      setErrors({ password: "Mínimo de 6 caracteres." });
      return;
    }
    if (confirm !== password) {
      setErrors({ confirm: "As passwords não coincidem." });
      return;
    }
    setLoading(true);
    const result = await auth.setPassword(password);
    setLoading(false);
    if (!result.ok) {
      showNotice(result.error ?? "Não foi possível alterar a password.");
      return;
    }
    finish("Password alterada");
  };

  const inputClass = (hasError?: string) =>
    cn(
      "h-11 w-full rounded-md border border-input bg-surface pl-10 pr-10 text-sm text-foreground outline-none transition-colors",
      "placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25",
      hasError && "border-destructive/70 focus:border-destructive focus:ring-destructive/25",
    );

  const title =
    view === "signin"
      ? "Bem-vindo de volta"
      : view === "signup"
        ? "Cria a tua conta"
        : view === "forgot"
          ? "Recuperar password"
          : view === "reset"
            ? "Nova password"
            : "Confirma o teu email";

  const subtitle =
    view === "signin"
      ? "Entra para continuares as tuas compras."
      : view === "signup"
        ? "Regista-te em menos de um minuto."
        : view === "forgot"
          ? "Escreve o email da conta e enviamos-te um código."
          : view === "reset"
            ? "Escolhe uma password forte e guarda-a num sítio seguro."
            : "Introduz o código de 6 dígitos que enviamos para o teu email.";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-background data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-background outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none"
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>

          <div className="flex h-full w-full flex-col lg:flex-row">
            <aside className="relative hidden flex-1 flex-col justify-between overflow-hidden border-r border-border bg-surface p-10 lg:flex">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(249,115,22,0.18),transparent_45%),radial-gradient(circle_at_82%_88%,rgba(249,115,22,0.12),transparent_50%)]"
              />
              <div className="relative flex items-center gap-2.5">
                <img
                  src="/alphagamer-logo-light.png"
                  alt=""
                  aria-hidden="true"
                  className="size-11 object-contain"
                />
                <span className="flex flex-col font-display text-xl font-bold uppercase leading-[0.9]">
                  <span>Alpha</span>
                  <span className="text-primary">Gamer</span>
                </span>
              </div>

              <div className="relative max-w-md">
                <p className="font-mono text-xs uppercase tracking-widest text-accent">
                  A tua conta AlphaGamer
                </p>
                <h2 className="mt-4 font-display text-4xl font-bold leading-[1.05]">
                  Compra, vende e guarda tudo num só lugar.
                </h2>
                <ul className="mt-8 space-y-3.5 text-sm text-muted-foreground">
                  {[
                    "Recargas e gift cards com entrega imediata",
                    "Compra e venda de contas com proteção",
                    "Histórico de pedidos e suporte prioritário",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                        <Check size={13} strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <p className="relative font-mono text-xs text-muted-foreground">
                © 2026 AlphaGamer · Moçambique
              </p>
            </aside>

            <div className="relative flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-center justify-between px-4 pt-4 sm:px-6">
                <span className="flex items-center gap-2 lg:hidden">
                  <img
                    src="/alphagamer-logo-light.png"
                    alt=""
                    aria-hidden="true"
                    className="size-9 object-contain"
                  />
                  <span className="flex flex-col font-display text-sm font-bold uppercase leading-[0.9]">
                    <span>Alpha</span>
                    <span className="text-primary">Gamer</span>
                  </span>
                </span>
                <span className="hidden lg:block" />
                <button
                  type="button"
                  onClick={close}
                  aria-label="Fechar"
                  className="grid size-10 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                >
                  <ArrowLeft size={19} className="lg:hidden" />
                  <X size={18} className="hidden lg:block" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <div
                  className={cn(
                    "mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-5 py-8 sm:px-8 lg:py-10",
                    anim.phase === "idle" && "translate-x-0 opacity-100",
                    anim.phase === "out" &&
                      (anim.dir === 1 ? "-translate-x-5 opacity-0" : "translate-x-5 opacity-0"),
                    anim.phase === "in" &&
                      (anim.dir === 1 ? "translate-x-5 opacity-0" : "-translate-x-5 opacity-0"),
                    anim.phase === "idle"
                      ? "transition-all duration-300 ease-out"
                      : anim.phase === "out"
                        ? "transition-all duration-150 ease-in"
                        : "transition-none",
                  )}
                >
                  <div className="text-center">
                    <h1 className="font-display text-2xl font-bold sm:text-3xl">{title}</h1>
                    <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
                  </div>

                  {(view === "signin" || view === "signup") && (
                    <div className="relative mt-6 grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-1 grid grid-cols-2 gap-1"
                      >
                        <span
                          className={cn(
                            "rounded-md bg-background shadow-sm transition-transform duration-300 ease-out",
                            view === "signup" && "translate-x-[calc(100%+0.25rem)]",
                          )}
                        />
                      </span>
                      {(["signin", "signup"] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => switchView(option)}
                          aria-pressed={view === option}
                          className={cn(
                            "relative z-10 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                            view === option
                              ? "text-foreground"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {option === "signin" ? "Entrar" : "Criar conta"}
                        </button>
                      ))}
                    </div>
                  )}

                  {view === "signin" && (
                    <form onSubmit={handleSignIn} noValidate className="mt-6 space-y-4">
                      <div>
                        <label
                          htmlFor="auth-email"
                          className="mb-1.5 block text-xs font-medium text-muted-foreground"
                        >
                          Email
                        </label>
                        <div className="relative">
                          <Mail
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-email"
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value.slice(0, 120))}
                            placeholder="nome@email.com"
                            autoComplete="email"
                            className={inputClass(errors.email)}
                          />
                        </div>
                        {errors.email && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.email}</p>
                        )}
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label
                            htmlFor="auth-password"
                            className="block text-xs font-medium text-muted-foreground"
                          >
                            Password
                          </label>
                          <button
                            type="button"
                            onClick={() => switchView("forgot")}
                            className="text-xs text-primary transition-colors hover:opacity-80"
                          >
                            Esqueceste a password?
                          </button>
                        </div>
                        <div className="relative">
                          <Lock
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(event) => setPassword(event.target.value.slice(0, 64))}
                            placeholder="••••••••"
                            autoComplete="current-password"
                            className={inputClass(errors.password)}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((value) => !value)}
                            aria-label={showPassword ? "Ocultar password" : "Mostrar password"}
                            className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        {errors.password && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.password}</p>
                        )}
                      </div>

                      <label className="flex cursor-pointer items-center gap-2.5 text-sm text-muted-foreground">
                        <input
                          type="checkbox"
                          className="size-4 rounded border-input accent-primary"
                        />
                        Manter sessão iniciada
                      </label>

                      <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-60"
                      >
                        {loading ? (
                          <>
                            <Loader2 size={16} className="animate-spin" /> A entrar…
                          </>
                        ) : (
                          "Entrar"
                        )}
                      </button>
                    </form>
                  )}

                  {view === "signup" && (
                    <form onSubmit={handleSignUp} noValidate className="mt-6 space-y-4">
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="mb-1.5 block text-xs font-medium text-muted-foreground"
                        >
                          Nome completo ou nome de jogador
                        </label>
                        <div className="relative">
                          <User
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-name"
                            value={name}
                            onChange={(event) => setName(event.target.value.slice(0, 60))}
                            maxLength={60}
                            placeholder="O teu nome ou gamer tag"
                            autoComplete="name"
                            className={inputClass(errors.name)}
                          />
                        </div>
                        {errors.name && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.name}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="auth-email"
                          className="mb-1.5 block text-xs font-medium text-muted-foreground"
                        >
                          Email
                        </label>
                        <div className="relative">
                          <Mail
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-email"
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value.slice(0, 120))}
                            placeholder="nome@email.com"
                            autoComplete="email"
                            className={inputClass(errors.email)}
                          />
                        </div>
                        {errors.email && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.email}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="auth-password"
                          className="mb-1.5 block text-xs font-medium text-muted-foreground"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <Lock
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(event) => setPassword(event.target.value.slice(0, 64))}
                            placeholder="••••••••"
                            autoComplete="new-password"
                            className={inputClass(errors.password)}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((value) => !value)}
                            aria-label={showPassword ? "Ocultar password" : "Mostrar password"}
                            className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        {errors.password && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.password}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="auth-confirm"
                          className="mb-1.5 block text-xs font-medium text-muted-foreground"
                        >
                          Confirmar password
                        </label>
                        <div className="relative">
                          <Lock
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-confirm"
                            type={showPassword ? "text" : "password"}
                            value={confirm}
                            onChange={(event) => setConfirm(event.target.value.slice(0, 64))}
                            placeholder="••••••••"
                            autoComplete="new-password"
                            className={inputClass(errors.confirm)}
                          />
                        </div>
                        {errors.confirm && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.confirm}</p>
                        )}
                      </div>

                      <div>
                        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-muted-foreground">
                          <input
                            type="checkbox"
                            checked={terms}
                            onChange={(event) => setTerms(event.target.checked)}
                            className="mt-0.5 size-4 rounded border-input accent-primary"
                          />
                          <span>
                            Aceito os{" "}
                            <Link
                              to="/termos"
                              onClick={close}
                              className="text-foreground underline underline-offset-2"
                            >
                              Termos de Uso
                            </Link>{" "}
                            e a{" "}
                            <Link
                              to="/privacidade"
                              onClick={close}
                              className="text-foreground underline underline-offset-2"
                            >
                              Política de Privacidade
                            </Link>
                            .
                          </span>
                        </label>
                        {errors.terms && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.terms}</p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-60"
                      >
                        {loading ? (
                          <>
                            <Loader2 size={16} className="animate-spin" /> A enviar código…
                          </>
                        ) : (
                          "Criar conta"
                        )}
                      </button>
                    </form>
                  )}

                  {view === "forgot" && (
                    <form onSubmit={handleSendRecovery} noValidate className="mt-6 space-y-4">
                      <div>
                        <label
                          htmlFor="auth-email"
                          className="mb-1.5 block text-xs font-medium text-muted-foreground"
                        >
                          Email da conta
                        </label>
                        <div className="relative">
                          <Mail
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-email"
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value.slice(0, 120))}
                            placeholder="nome@email.com"
                            autoComplete="email"
                            className={inputClass(errors.email)}
                          />
                        </div>
                        {errors.email && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.email}</p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-60"
                      >
                        {loading ? (
                          <>
                            <Loader2 size={16} className="animate-spin" /> A enviar…
                          </>
                        ) : (
                          <>
                            <KeyRound size={16} /> Enviar código
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => switchView("signin")}
                        className="w-full text-center text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        Voltar a entrar
                      </button>
                    </form>
                  )}

                  {view === "otp" && (
                    <form onSubmit={handleVerify} noValidate className="mt-6 space-y-4">
                      <div>
                        <label
                          htmlFor="auth-code"
                          className="mb-1.5 block text-xs font-medium text-muted-foreground"
                        >
                          Código de verificação
                        </label>
                        <div className="relative">
                          <ShieldCheck
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-code"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={code}
                            onChange={(event) =>
                              setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                            }
                            placeholder="000000"
                            className={cn(
                              "h-12 w-full rounded-md border border-input bg-surface pl-10 pr-4 text-center font-mono text-xl tracking-[0.5em] text-foreground outline-none transition-colors placeholder:tracking-[0.35em] placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25",
                              errors.code &&
                                "border-destructive/70 focus:border-destructive focus:ring-destructive/25",
                            )}
                          />
                        </div>
                        {errors.code && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.code}</p>
                        )}
                      </div>

                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {purpose === "signup" ? (
                          <>
                            Não viste o código? O email traz também um{" "}
                            <span className="font-medium text-foreground">link de confirmação</span>{" "}
                            — clica nele e a tua conta é confirmada automaticamente.
                          </>
                        ) : (
                          <>
                            Não viste o código? O email traz também um{" "}
                            <span className="font-medium text-foreground">link de recuperação</span>{" "}
                            — clica nele para definires a nova password.
                          </>
                        )}
                      </p>

                      <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-60"
                      >
                        {loading ? (
                          <>
                            <Loader2 size={16} className="animate-spin" /> A verificar…
                          </>
                        ) : purpose === "signup" ? (
                          "Confirmar e criar conta"
                        ) : (
                          "Confirmar código"
                        )}
                      </button>

                      <div className="flex items-center justify-between text-sm">
                        <button
                          type="button"
                          onClick={() => switchView(purpose === "signup" ? "signup" : "signin")}
                          className="text-muted-foreground transition-colors hover:text-foreground"
                        >
                          Voltar
                        </button>
                        <button
                          type="button"
                          onClick={handleResend}
                          disabled={loading || resendCooldownLeft > 0 || resendBlockedLeft > 0}
                          className="inline-flex items-center gap-1.5 text-primary transition-colors hover:opacity-80 disabled:opacity-60"
                        >
                          <RefreshCw size={13} />
                          {resendBlockedLeft > 0
                            ? `Tenta mais tarde (${
                                resendBlockedLeft > 60_000
                                  ? `${Math.ceil(resendBlockedLeft / 60_000)} min`
                                  : `${Math.ceil(resendBlockedLeft / 1000)}s`
                              })`
                            : resendCooldownLeft > 0
                              ? `Reenviar em ${Math.ceil(resendCooldownLeft / 1000)}s`
                              : "Reenviar código"}
                        </button>
                      </div>
                    </form>
                  )}

                  {view === "reset" && (
                    <form onSubmit={handleResetPassword} noValidate className="mt-6 space-y-4">
                      <div>
                        <label
                          htmlFor="auth-password"
                          className="mb-1.5 block text-xs font-medium text-muted-foreground"
                        >
                          Nova password
                        </label>
                        <div className="relative">
                          <Lock
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(event) => setPassword(event.target.value.slice(0, 64))}
                            placeholder="••••••••"
                            autoComplete="new-password"
                            className={inputClass(errors.password)}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((value) => !value)}
                            aria-label={showPassword ? "Ocultar password" : "Mostrar password"}
                            className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        {errors.password && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.password}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="auth-confirm"
                          className="mb-1.5 block text-xs font-medium text-muted-foreground"
                        >
                          Confirmar nova password
                        </label>
                        <div className="relative">
                          <Lock
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                          />
                          <input
                            id="auth-confirm"
                            type={showPassword ? "text" : "password"}
                            value={confirm}
                            onChange={(event) => setConfirm(event.target.value.slice(0, 64))}
                            placeholder="••••••••"
                            autoComplete="new-password"
                            className={inputClass(errors.confirm)}
                          />
                        </div>
                        {errors.confirm && (
                          <p className="mt-1.5 text-xs text-destructive">{errors.confirm}</p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-60"
                      >
                        {loading ? (
                          <>
                            <Loader2 size={16} className="animate-spin" /> A guardar…
                          </>
                        ) : (
                          "Guardar nova password"
                        )}
                      </button>
                    </form>
                  )}

                  {notice && (
                    <p
                      ref={noticeRef}
                      role={noticeKind === "error" ? "alert" : "status"}
                      aria-live="polite"
                      className={cn(
                        "mt-4 rounded-md border px-3 py-2.5 text-center text-sm",
                        noticeKind === "error"
                          ? "border-destructive/60 bg-destructive/10 font-medium text-destructive"
                          : "border-border bg-surface text-muted-foreground",
                      )}
                    >
                      {notice}
                    </p>
                  )}

                  {view !== "otp" && view !== "reset" && (
                    <p className="mt-6 text-center text-sm text-muted-foreground">
                      {view === "signin" ? "Ainda não tens conta?" : "Já tens conta?"}{" "}
                      <button
                        type="button"
                        onClick={() => switchView(view === "signin" ? "signup" : "signin")}
                        className="font-semibold text-primary transition-colors hover:opacity-80"
                      >
                        {view === "signin" ? "Cria uma" : "Entra"}
                      </button>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {done && (
            <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-background/85 backdrop-blur-sm">
              <div className="flex flex-col items-center gap-3 text-center">
                <span className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check size={26} strokeWidth={3} />
                </span>
                <p className="font-display text-lg font-semibold">{done}</p>
                <p className="text-sm text-muted-foreground">A encaminhar-te…</p>
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
