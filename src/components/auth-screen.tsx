import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  User,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import type { AuthMode } from "@/components/chrome-context";
import { GoogleG } from "@/components/google-g";
import { cn } from "@/lib/utils";

type View = "signin" | "signup" | "forgot";
type Errors = Partial<Record<"name" | "email" | "password" | "confirm" | "terms", string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthScreen({
  open,
  onOpenChange,
  mode = "signin",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: AuthMode;
}) {
  const auth = useAuth();
  const navigate = useNavigate();
  const [view, setView] = useState<View>(mode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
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

  useEffect(() => {
    if (!open) return;
    if (mode === "signup") {
      onOpenChange(false);
      void navigate({ to: "/criar-conta" });
      return;
    }
    setErrors({});
    setNotice("");
    setDone("");
    setView(mode);
    window.clearTimeout(animTimer.current);
    setAnim({ dir: 1, phase: "idle" });
  }, [open, mode, navigate, onOpenChange]);

  useEffect(() => () => window.clearTimeout(animTimer.current), []);

  // O aviso/erro fica no fim do conteúdo: traz-lo à vista para não passar despercebido.
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ block: "nearest" });
  }, [notice]);

  const close = () => onOpenChange(false);

  const switchView = (next: View) => {
    if (next === "signup") {
      close();
      void navigate({ to: "/criar-conta" });
      return;
    }
    if (next === view) return;
    const dir: 1 | -1 = next === "forgot" ? 1 : -1;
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
    const result = await auth.signUp({ name, email, password });
    setLoading(false);
    if (!result.ok) {
      showNotice(result.error ?? "Não foi possível criar a conta.");
      return;
    }
    if (result.needsCode === true) {
      // Sem sessão: o Supabase ainda tem "Confirm email" ligado. O ecrã de
      // código foi removido — o detalhe fica na consola, nunca no ecrã.
      console.info(
        "[registo] sem sessão devolvida: 'Confirm email' continua ligado nas definições do Supabase.",
      );
    }
    setNotice("");
    finish("Conta criada");
  };

  const handleSendRecovery = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    setNotice("");
    if (!validateEmail()) return;
    // A recuperação automática está desactivada: não se envia código nem link.
    showNotice(
      "Não é possível recuperar a conta por email. Se perdeste o acesso à tua conta, fala com o suporte pelo chat da plataforma.",
      "info",
    );
  };

  const inputClass = (hasError?: string) =>
    cn(
      "h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] pl-10 pr-10 text-sm text-slate-900 outline-none transition-colors",
      "placeholder:text-slate-400 focus:border-[#5A67F5] focus:bg-white focus:ring-2 focus:ring-[#5A67F5]/15",
      hasError && "border-rose-300 focus:border-rose-500 focus:ring-rose-500/15",
    );

  const title =
    view === "signin"
      ? "Bem-vindo de volta"
      : view === "signup"
        ? "Cria a tua conta"
        : "Recuperar password";

  const subtitle =
    view === "signin"
      ? "Entra para continuares as tuas compras."
      : view === "signup"
        ? "Regista-te em menos de um minuto."
        : "Escreve o email da tua conta.";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-[#F6F7FC] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-[#F6F7FC] text-slate-900 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none"
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>

          <div className="flex h-full w-full flex-col lg:flex-row">
            <aside className="relative hidden flex-1 flex-col justify-between overflow-hidden border-r border-slate-200/80 bg-white p-10 lg:flex">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(90,103,245,0.12),transparent_48%),radial-gradient(circle_at_82%_88%,rgba(37,211,102,0.08),transparent_50%)]"
              />
              <div className="relative flex items-center gap-2.5">
                <img
                  src="/alphagamer-logo.png"
                  alt=""
                  aria-hidden="true"
                  className="size-11 object-contain"
                />
                <span className="flex flex-col font-display text-xl font-bold uppercase leading-[0.9] text-slate-900">
                  <span>Alpha</span>
                  <span className="text-[#5A67F5]">Gamer</span>
                </span>
              </div>

              <div className="relative max-w-md">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5A67F5]">
                  A tua conta AlphaGamer
                </p>
                <h2 className="mt-4 text-4xl font-bold leading-[1.08] tracking-tight text-slate-900">
                  Compra, vende e guarda tudo num só lugar.
                </h2>
                <ul className="mt-8 space-y-3.5 text-sm text-slate-600">
                  {[
                    "Recargas e gift cards com entrega imediata",
                    "Compra e venda de contas com proteção",
                    "Histórico de pedidos e suporte prioritário",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#5A67F5]/12 text-[#5A67F5]">
                        <Check size={13} strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <p className="relative text-xs text-slate-500">© 2026 AlphaGamer · Moçambique</p>
            </aside>

            <div className="relative flex min-h-0 flex-1 flex-col bg-[#F6F7FC]">
              <div className="flex shrink-0 items-center justify-between px-4 pt-4 sm:px-6">
                <span className="flex items-center gap-2 lg:hidden">
                  <img
                    src="/alphagamer-logo.png"
                    alt=""
                    aria-hidden="true"
                    className="size-9 object-contain"
                  />
                  <span className="flex flex-col font-display text-sm font-bold uppercase leading-[0.9] text-slate-900">
                    <span>Alpha</span>
                    <span className="text-[#5A67F5]">Gamer</span>
                  </span>
                </span>
                <span className="hidden lg:block" />
                <button
                  type="button"
                  onClick={close}
                  aria-label="Fechar"
                  className="grid size-10 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-white hover:text-slate-900"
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
                  <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_12px_36px_rgba(24,35,89,0.06)] sm:p-7">
                    <div className="text-center">
                      <h1 className="text-2xl font-bold text-slate-900 sm:text-[26px]">{title}</h1>
                      <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
                    </div>

                    {(view === "signin" || view === "signup") && (
                      <div className="relative mt-6 grid grid-cols-2 gap-1 rounded-xl bg-[#F6F7FC] p-1">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-1 grid grid-cols-2 gap-1"
                        >
                          <span
                            className={cn(
                              "rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out",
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
                              "relative z-10 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                              view === option
                                ? "text-slate-900"
                                : "text-slate-500 hover:text-slate-900",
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
                            className="mb-1.5 block text-xs font-semibold text-slate-700"
                          >
                            Email
                          </label>
                          <div className="relative">
                            <Mail
                              size={16}
                              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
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
                            <p className="mt-1.5 text-xs font-medium text-rose-600">
                              {errors.email}
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <label
                              htmlFor="auth-password"
                              className="block text-xs font-semibold text-slate-700"
                            >
                              Password
                            </label>
                            <button
                              type="button"
                              onClick={() => switchView("forgot")}
                              className="text-xs font-semibold text-[#5A67F5] transition-colors hover:underline"
                            >
                              Esqueceste a password?
                            </button>
                          </div>
                          <div className="relative">
                            <Lock
                              size={16}
                              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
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
                              className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition-colors hover:text-slate-700"
                            >
                              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                          {errors.password && (
                            <p className="mt-1.5 text-xs font-medium text-rose-600">
                              {errors.password}
                            </p>
                          )}
                        </div>

                        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600">
                          <input
                            type="checkbox"
                            className="size-4 rounded border-slate-300 accent-[#5A67F5]"
                          />
                          Manter sessão iniciada
                        </label>

                        <button
                          type="submit"
                          disabled={loading}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#5A67F5] text-sm font-semibold text-white transition-colors hover:bg-[#4956E4] disabled:pointer-events-none disabled:opacity-60"
                        >
                          {loading ? (
                            <>
                              <Loader2 size={16} className="animate-spin" /> A iniciar sessão…
                            </>
                          ) : (
                            "Iniciar sessão"
                          )}
                        </button>

                        <div className="flex items-center gap-3 py-1">
                          <span className="h-px flex-1 bg-slate-200" />
                          <span className="text-xs text-slate-400">ou</span>
                          <span className="h-px flex-1 bg-slate-200" />
                        </div>

                        <button
                          type="button"
                          disabled={loading}
                          onClick={async () => {
                            setNotice("");
                            setLoading(true);
                            const res = await auth.signInWithGoogle("/conta");
                            if (!res.ok) {
                              setLoading(false);
                              showNotice(res.error ?? "Não foi possível entrar com o Google.");
                            }
                          }}
                          className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-60"
                        >
                          <GoogleG className="size-4" />
                          <span>Continuar com Google</span>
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
                              <Loader2 size={16} className="animate-spin" /> A criar conta…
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
                            className="mb-1.5 block text-xs font-semibold text-slate-700"
                          >
                            Email da conta
                          </label>
                          <div className="relative">
                            <Mail
                              size={16}
                              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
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
                            <p className="mt-1.5 text-xs font-medium text-rose-600">
                              {errors.email}
                            </p>
                          )}
                        </div>

                        <button
                          type="submit"
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#5A67F5] text-sm font-semibold text-white transition-colors hover:bg-[#4956E4]"
                        >
                          <KeyRound size={16} /> Recuperar conta
                        </button>

                        <button
                          type="button"
                          onClick={() => switchView("signin")}
                          className="w-full text-center text-sm font-medium text-slate-500 transition-colors hover:text-slate-900"
                        >
                          Voltar a entrar
                        </button>
                      </form>
                    )}

                    {notice && (
                      <p
                        ref={noticeRef}
                        role={noticeKind === "error" ? "alert" : "status"}
                        aria-live="polite"
                        className={cn(
                          "mt-4 rounded-xl border px-3.5 py-2.5 text-center text-xs",
                          noticeKind === "error"
                            ? "border-rose-200 bg-rose-50 font-medium text-rose-700"
                            : "border-slate-200 bg-[#F6F7FC] text-slate-600",
                        )}
                      >
                        {notice}
                      </p>
                    )}

                    <p className="mt-6 text-center text-sm text-slate-500">
                      {view === "signin" ? "Ainda não tens conta?" : "Já tens conta?"}{" "}
                      <button
                        type="button"
                        onClick={() => switchView(view === "signin" ? "signup" : "signin")}
                        className="font-semibold text-[#5A67F5] transition-colors hover:underline"
                      >
                        {view === "signin" ? "Cria uma" : "Entra"}
                      </button>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {done && (
            <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-white/85 backdrop-blur-sm">
              <div className="flex flex-col items-center gap-3 text-center">
                <span className="grid size-14 place-items-center rounded-full bg-[#5A67F5] text-white">
                  <Check size={26} strokeWidth={3} />
                </span>
                <p className="text-lg font-bold text-slate-900">{done}</p>
                <p className="text-sm text-slate-500">A encaminhar-te…</p>
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
