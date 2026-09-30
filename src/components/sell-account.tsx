import { Loader2, MessageCircle, RefreshCw, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { useChrome } from "@/components/chrome-context";
import { makeReference, orderTimestamp } from "@/lib/checkout";
import { createOrder, fetchUserOrders, type AdminOrder } from "@/lib/db";

/**
 * Fluxo "Vender conta":
 *   1. termos (só aparecem uma vez, depois de "Concordo" nunca mais);
 *   2. exigência de uma recarga já confirmada pelo admin (pago/concluída);
 *   3. formulário da conta;
 *   4. confirmação — o pedido fica "pendente" até o admin verificar.
 */

const TERMS_KEY = "alphagamer.sell.terms.v1";

type Step = "terms" | "recharge" | "form" | "sending" | "done";

type Gate = "checking" | "none" | "pending" | "rejected" | "approved" | "error";

const CONFIRMED_STATUSES = ["pago", "concluido", "verificado"];

const statusOf = (order: AdminOrder): string => (order.status ?? "pendente").toLowerCase();

const rechargeGate = (orders: AdminOrder[] | null): Gate => {
  if (!orders) return "error";
  const recharges = orders.filter((order) => order.kind === "recarga");
  if (recharges.length === 0) return "none";
  if (recharges.some((order) => CONFIRMED_STATUSES.includes(statusOf(order)))) return "approved";
  if (recharges.some((order) => statusOf(order) !== "recusado")) return "pending";
  return "rejected";
};

const GATE_TITLE: Record<Gate, string> = {
  checking: "A verificar a recarga…",
  none: "Precisas de uma recarga",
  pending: "Recarga por confirmar",
  rejected: "Recarga recusada",
  approved: "Recarga confirmada",
  error: "Não foi possível verificar",
};

const GAMES = [
  { id: "free-fire", label: "Free Fire" },
  { id: "pubg", label: "PUBG Mobile" },
  { id: "outro", label: "Outro jogo" },
];

const inputClass =
  "h-11 w-full rounded-md border border-input bg-background px-3.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25";

const normalizePhone = (value: string) => {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("258") ? digits : `258${digits}`;
};

const readTermsAccepted = () => {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(TERMS_KEY) === "accepted";
  } catch {
    return false;
  }
};

const writeTermsAccepted = () => {
  try {
    window.localStorage.setItem(TERMS_KEY, "accepted");
  } catch {
    /* modo privado */
  }
};

export function SellAccountModal({ onClose }: { onClose: () => void }) {
  const { user, profile } = useAuth();
  const { requireAuth } = useChrome();

  const [step, setStep] = useState<Step>(() => (readTermsAccepted() ? "recharge" : "terms"));
  const [gate, setGate] = useState<Gate>("checking");
  const [rechecking, setRechecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [placedAt, setPlacedAt] = useState("");

  const [method, setMethod] = useState<"email" | "facebook">("email");
  const [game, setGame] = useState<string>("free-fire");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Verifica se o utilizador já tem uma recarga aceite pelo admin.
  useEffect(() => {
    let alive = true;
    const userId = user?.id;
    if (!userId) {
      setGate("none");
      return () => {
        alive = false;
      };
    }
    void fetchUserOrders(userId).then((orders) => {
      if (!alive) return;
      setGate(rechargeGate(orders));
    });
    return () => {
      alive = false;
    };
  }, [user?.id]);

  const recheck = async () => {
    if (!user?.id || rechecking) return;
    setRechecking(true);
    const orders = await fetchUserOrders(user.id);
    setGate(rechargeGate(orders));
    setRechecking(false);
  };

  const acceptTerms = () => {
    writeTermsAccepted();
    setStep("recharge");
  };

  const formOk =
    phone.replace(/\D/g, "").length >= 9 &&
    (method === "facebook" ? true : email.includes("@") && password.trim().length >= 4);

  const submit = async () => {
    if (!formOk || step === "sending") return;
    if (!requireAuth(() => void submit())) return;

    setStep("sending");
    setError(null);

    setGate("checking");
    const orders = await fetchUserOrders(user?.id ?? "");
    const next = rechargeGate(orders);
    setGate(next);
    if (next !== "approved") {
      setError(null);
      setStep("recharge");
      return;
    }

    const gameLabel = GAMES.find((entry) => entry.id === game)?.label ?? "Conta de jogo";
    const ref = makeReference();
    const credentials =
      method === "email"
        ? `Email: ${email}\nPassword: ${password}`
        : `Facebook (email de recuperação): ${email || "—"}`;
    const payload = [
      `Jogo: ${gameLabel}`,
      `Login: ${method === "email" ? "email + password" : "Facebook"}`,
      credentials,
      phone ? `WhatsApp: ${phone}` : null,
      notes ? `Anotações: ${notes}` : null,
      `Enviado: ${orderTimestamp()}`,
    ]
      .filter(Boolean)
      .join("\n");

    const result = await createOrder({
      userId: user?.id ?? null,
      ref,
      kind: "venda",
      item: {
        id: `venda-${Date.now()}`,
        name: `Venda de conta — ${gameLabel}`,
        subtitle: method === "email" ? "Email + password" : "Facebook",
      },
      qty: 1,
      unitPrice: 0,
      freight: 0,
      amount: 0,
      buyerName: profile?.full_name ?? user?.email ?? "Vendedor",
      buyerEmail: user?.email ?? (email || null),
      buyerPhone: normalizePhone(phone),
      paymentMethod: "Venda de conta",
      note: payload,
    });

    if (!result.ok) {
      setError(result.error ?? "Não foi possível enviar. Tenta de novo.");
      setStep("form");
      return;
    }

    setReference(ref);
    setPlacedAt(orderTimestamp());
    setStep("done");
  };

  const goto = (hash: string) => {
    const id = hash.replace(/^#/, "");
    onClose();

    const target = document.getElementById(id);
    if (!target) {
      // Numa outra página (ex.: detalhe de conta): manda para a home com o hash e
      // deixa o browser fazer o scroll inicial.
      window.location.assign(`/#${id}`);
      return;
    }

    // O Radix mantém `overflow: hidden` no <body> durante o fecho do diálogo: um
    // scroll lançado a esse instante é anulado e o botão parecia não fazer nada.
    // Espera o body ficar livre (máx. ~0.5 s) antes de rolar.
    let tries = 0;
    const attempt = () => {
      const style = window.getComputedStyle(document.body);
      const locked = style.overflow === "hidden" || style.overflowY === "hidden";
      if (!locked || tries++ >= 30) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      window.requestAnimationFrame(attempt);
    };
    window.requestAnimationFrame(attempt);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Vender conta"
        className="relative z-10 max-h-[88vh] w-full overflow-y-auto rounded-t-2xl border border-border bg-surface p-4 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
              Vender conta
            </p>
            <h2 className="mt-0.5 font-display text-lg font-semibold">
              {step === "terms" && "Termos da venda"}
              {step === "recharge" && GATE_TITLE[gate]}
              {step === "form" && "Dados da conta"}
              {step === "sending" && "A enviar…"}
              {step === "done" && "Pedido enviado"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid size-8 shrink-0 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:text-foreground"
          >
            <X size={15} />
          </button>
        </div>

        {/* ---------------------------------------------------------- termos */}
        {step === "terms" && (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-border bg-background p-3.5">
              <ul className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
                <li className="flex gap-2">
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
                  <span>
                    Ao vender, o <strong className="text-foreground">login principal</strong> é
                    entregue à equipa técnica da AlphaGamer.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
                  <span>
                    Tu ficas apenas com o{" "}
                    <strong className="text-foreground">login secundário</strong> (email de
                    recuperação) para efeitos de suporte.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
                  <span>
                    Podes pedir devolução até <strong className="text-foreground">7 dias</strong>{" "}
                    depois da venda, caso a conta tenha problema comprovado.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
                  <span>
                    A AlphaGamer fica com <strong className="text-foreground">25%</strong> do valor
                    combinado; os restantes 75% são pagos a ti.
                  </span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={acceptTerms}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Concordo com os termos
            </button>
            <p className="text-center text-[11px] text-muted-foreground">
              Esta mensagem deixa de aparecer depois de aceitares.
            </p>
          </div>
        )}

        {/* -------------------------------------------------------- recarga */}
        {step === "recharge" && (
          <div className="mt-4 space-y-3">
            {gate === "checking" && (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-6 text-sm text-muted-foreground">
                <Loader2 size={15} className="animate-spin" /> A verificar o teu histórico de
                recargas…
              </div>
            )}

            {gate === "approved" && (
              <>
                <div className="rounded-xl border border-[#0f9d58]/45 bg-[#0f9d58]/15 p-4 text-sm font-medium leading-relaxed text-[#4ade80]">
                  <span className="font-display block text-[15px] font-semibold">
                    Recarga confirmada
                  </span>
                  <span className="mt-1 block">
                    A equipa marcou a tua recarga como paga/concluída — já podes vender contas.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Continuar para o formulário
                </button>
              </>
            )}

            {gate === "none" && (
              <>
                <div className="rounded-xl border border-amber-400/55 bg-amber-400/15 p-4 text-sm font-medium leading-relaxed text-amber-200">
                  <span className="font-display block text-[15px] font-semibold text-amber-100">
                    Ainda não tens nenhuma recarga
                  </span>
                  <span className="mt-1.5 block">
                    Para vender, a tua conta precisa de ter feito{" "}
                    <strong className="font-semibold text-amber-100">pelo menos uma recarga</strong>{" "}
                    e de ela estar{" "}
                    <strong className="font-semibold text-amber-100">confirmada</strong> pela
                    equipa. É a nossa forma de garantir vendedores reais na plataforma.
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Vai a <strong className="text-foreground">Mais vendidos</strong>, escolhe um
                  pacote de recarga e volta aqui — guardamos o teu progresso.
                </p>
                <button
                  type="button"
                  onClick={() => goto("#produtos")}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Ir para Mais vendidos
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 w-full rounded-md border border-border text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Agora não
                </button>
              </>
            )}

            {gate === "pending" && (
              <>
                <div className="rounded-xl border border-amber-400/55 bg-amber-400/15 p-4 text-sm font-medium leading-relaxed text-amber-200">
                  <span className="font-display block text-[15px] font-semibold text-amber-100">
                    A tua recarga ainda não foi confirmada
                  </span>
                  <span className="mt-1.5 block">
                    Já tens uma recarga pedida, mas a equipa ainda não a marcou como{" "}
                    <strong className="font-semibold text-amber-100">paga</strong> ou{" "}
                    <strong className="font-semibold text-amber-100">concluída</strong>. Até lá não
                    é possível enviar contas para venda.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void recheck()}
                  disabled={rechecking}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-55"
                >
                  {rechecking ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> A verificar…
                    </>
                  ) : (
                    <>
                      <RefreshCw size={15} /> Já foi confirmada — verificar
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => goto("#produtos")}
                  className="h-10 w-full rounded-md border border-border text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                >
                  Fazer nova recarga
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 w-full rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Agora não
                </button>
              </>
            )}

            {gate === "rejected" && (
              <>
                <div className="rounded-xl border border-red-400/55 bg-red-400/15 p-4 text-sm font-medium leading-relaxed text-red-200">
                  <span className="font-display block text-[15px] font-semibold text-red-100">
                    A tua recarga foi recusada
                  </span>
                  <span className="mt-1.5 block">
                    A equipa não aprovou a recarga anterior, por isso a tua conta continua bloqueada
                    para vendas. Faz uma nova recarga e, quando ela for confirmada, podes vender.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => goto("#produtos")}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Ativar nova recarga
                </button>
                <button
                  type="button"
                  onClick={() => void recheck()}
                  disabled={rechecking}
                  className="h-10 w-full rounded-md border border-border text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-55"
                >
                  {rechecking ? "A verificar…" : "Verificar novamente"}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 w-full rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Agora não
                </button>
              </>
            )}

            {gate === "error" && (
              <>
                <div className="rounded-xl border border-red-400/55 bg-red-400/15 p-4 text-sm font-medium leading-relaxed text-red-200">
                  <span className="font-display block text-[15px] font-semibold text-red-100">
                    Não foi possível confirmar a recarga
                  </span>
                  <span className="mt-1.5 block">
                    Sem confirmar o estado da tua recarga não é possível avançar. Tenta novamente.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void recheck()}
                  disabled={rechecking}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-55"
                >
                  {rechecking ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> A verificar…
                    </>
                  ) : (
                    <>
                      <RefreshCw size={15} /> Tentar novamente
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 w-full rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Agora não
                </button>
              </>
            )}
          </div>
        )}

        {/* --------------------------------------------------------- form */}
        {step === "form" && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {GAMES.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setGame(entry.id)}
                  className={
                    game === entry.id
                      ? "rounded-md border border-primary bg-primary/10 px-3 py-2.5 text-sm font-medium text-primary"
                      : "rounded-md border border-border bg-background px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50"
                  }
                >
                  {entry.label}
                </button>
              ))}
            </div>

            <div className="flex rounded-md border border-border bg-background p-1">
              {(["email", "facebook"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setMethod(option)}
                  className={
                    method === option
                      ? "flex-1 rounded bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
                      : "flex-1 rounded px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                  }
                >
                  {option === "email" ? "Email + password" : "Facebook"}
                </button>
              ))}
            </div>

            {method === "facebook" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Email de recuperação (opcional)
                </label>
                <input
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="teu.email@gmail.com"
                  autoComplete="off"
                  className={inputClass}
                />
              </div>
            )}

            {method === "email" && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Email da conta
                  </label>
                  <input
                    type="email"
                    inputMode="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="conta@gmail.com"
                    autoComplete="off"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Password da conta
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="password"
                    autoComplete="new-password"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Telemóvel / WhatsApp
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="84 000 0000"
                autoComplete="tel"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Observações (opcional)
              </label>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                maxLength={400}
                placeholder="Nível, skins, PIN do email…"
                className="w-full resize-none rounded-md border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
              />
            </div>

            {error && <p className="text-xs font-medium text-destructive">{error}</p>}

            <button
              type="button"
              onClick={() => void submit()}
              disabled={!formOk}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              Enviar conta para avaliação
            </button>
            <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
              O pedido fica pendente até a equipa verificar os dados. Vais acompanhar tudo no teu
              perfil.
            </p>
          </div>
        )}

        {/* ------------------------------------------------------- sending */}
        {step === "sending" && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-8 text-sm text-muted-foreground">
            <Loader2 size={16} className="animate-spin" /> A enviar a tua conta…
          </div>
        )}

        {/* ---------------------------------------------------------- done */}
        {step === "done" && (
          <div className="mt-4 space-y-3 text-center">
            <div className="rounded-xl border border-[#0f9d58]/35 bg-[#0f9d58]/10 p-4">
              <p className="font-display text-base font-semibold text-[#0f9d58]">
                Recebemos a tua conta
              </p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                A equipa verifica os dados e confirma no painel. Aparece no teu perfil como{" "}
                <strong className="text-foreground">pendente</strong> até ser verificado.
              </p>
            </div>
            <dl className="rounded-xl border border-border bg-background p-3.5 text-left">
              <div className="flex justify-between gap-3 py-1 text-sm">
                <dt className="text-muted-foreground">Referência</dt>
                <dd className="font-mono font-semibold">{reference}</dd>
              </div>
              <div className="flex justify-between gap-3 py-1 text-sm">
                <dt className="text-muted-foreground">Enviado</dt>
                <dd className="font-medium">{placedAt}</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Concluir
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Botão de abertura — exige sessão iniciada antes de mostrar os termos. */
export function SellAccountButton({ className }: { className?: string }) {
  const { requireAuth } = useChrome();
  const [open, setOpen] = useState(false);

  const start = () => {
    requireAuth(() => setOpen(true));
  };

  return (
    <>
      <button
        type="button"
        onClick={start}
        className={
          className ??
          "inline-flex items-center gap-2 rounded-md bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        }
      >
        <MessageCircle size={15} aria-hidden="true" /> Vender conta
      </button>
      {open && <SellAccountModal onClose={() => setOpen(false)} />}
    </>
  );
}
