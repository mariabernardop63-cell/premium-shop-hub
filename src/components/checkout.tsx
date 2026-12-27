import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Truck,
  User,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { WhatsAppIcon } from "@/components/brand-icons";
import type { CheckoutItem, PayMethod } from "@/lib/checkout";
import {
  PLAYER_ID_MAX,
  PLAYER_ID_MIN,
  SUPPORT_WHATSAPP_DIGITS,
  classifyPaymentFailure,
  detectPayMethod,
  formatMT,
  formatMozInput,
  leadTime,
  makeReference,
  methodLabel,
  methodLogo,
  methodMinAmount,
  methodOperator,
  methodOperatorName,
  normalizeMozInput,
  orderTimestamp,
  validateMethodPhone,
  validatePlayerId,
} from "@/lib/checkout";
import { checkFirstReachPaymentStatus, initiateFirstReachPayment } from "@/lib/firstreach.server";
import { gameIdField, isGiftCard as isGiftCardGroup } from "@/lib/game-ids";
import {
  OTHER_BAIRRO,
  PROVINCES,
  STANDARD_SHIPPING_MT,
  bairrosFor,
  districtsFor,
  isFreeShipping,
  shippingFor,
} from "@/lib/mozambique";
import { parseMT } from "@/lib/format";
import { isPhoneComplete, phoneHint } from "@/lib/phone";
import { cn } from "@/lib/utils";

type Step = "details" | "payment" | "sending_ussd" | "ussd" | "confirming" | "failed" | "done";

const STEP_INDEX: Record<Step, number> = {
  details: 0,
  payment: 1,
  sending_ussd: 1,
  ussd: 2,
  confirming: 2,
  failed: 2,
  done: 3,
};

const PAY_METHODS: PayMethod[] = ["mpesa", "emola", "mkesh"];
const USSD_TIMEOUT_SECONDS = 120; // 2 minutos
const POLL_INTERVAL_MS = 5000; // consulta a cada 5s
const FIRSTREACH_SITE_URL = "https://www.firstreach.site";

const fieldClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-[#F8F9FD] px-3.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#5A67F5] focus:bg-white focus:ring-2 focus:ring-[#5A67F5]/15";

const selectClass = cn(fieldClass, "cursor-pointer appearance-none pr-9");

function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(clamped / 60)).padStart(2, "0");
  const s = String(clamped % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function FirstReachAttribution({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-slate-500", className)}>
      Pagamento processado pela{" "}
      <a
        href={FIRSTREACH_SITE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-[#0045F5] underline decoration-[#0045F5]/40 underline-offset-2 transition-colors hover:text-[#0034BD] hover:decoration-[#0034BD]"
      >
        FirstReach
      </a>
    </p>
  );
}

function Select({
  id,
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={cn(selectClass, disabled && "cursor-not-allowed opacity-60")}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
    </div>
  );
}

function CardSection({
  title,
  icon,
  hint,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  hint?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
      <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#5A67F5]/10 text-[#5A67F5]">
          {icon}
        </span>
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {hint && (
          <span className="ml-auto truncate text-[11px] font-medium text-slate-400">{hint}</span>
        )}
      </div>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

function Labeled({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-slate-700">
        {label}
      </label>
      {children}
    </div>
  );
}

function SummaryRow({
  label,
  value,
  strong,
  highlight,
}: {
  label: string;
  value: string;
  strong?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={cn("text-sm", strong ? "font-bold text-slate-900" : "text-slate-500")}>
        {label}
      </span>
      <span
        className={cn(
          "tabular-nums",
          strong
            ? "text-base font-extrabold text-slate-900"
            : "text-sm font-semibold text-slate-800",
          highlight && "text-emerald-600",
        )}
      >
        {value}
      </span>
    </div>
  );
}

export function Checkout({
  open,
  item,
  onOpenChange,
}: {
  open: boolean;
  item: CheckoutItem | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { user, profile } = useAuth();
  const [step, setStep] = useState<Step>("details");
  const [qty, setQty] = useState(1);
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [bairro, setBairro] = useState("");
  const [otherBairro, setOtherBairro] = useState("");
  const [buyerNameInput, setBuyerNameInput] = useState("");
  const [buyerEmailInput, setBuyerEmailInput] = useState("");
  const [gameId, setGameId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [method, setMethod] = useState<PayMethod | "">("");
  const [autoDetectedMethod, setAutoDetectedMethod] = useState<PayMethod | null>(null);
  const [phone, setPhone] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [failureInfo, setFailureInfo] = useState<{
    title: string;
    detail: string;
    kind: "cancel" | "insufficient" | "pin" | "timeout" | "sandbox" | "generic";
  } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(USSD_TIMEOUT_SECONDS);
  const [notConfigured, setNotConfigured] = useState(false);
  const [isSandbox, setIsSandbox] = useState(false);
  const [paymentId, setPaymentId] = useState("");
  const [gatewayRef, setGatewayRef] = useState("");
  const [reference, setReference] = useState("");
  const [placedAt, setPlacedAt] = useState("");
  const [checkingNow, setCheckingNow] = useState(false);
  const [pollStatusMsg, setPollStatusMsg] = useState("");
  const [detailsAttempted, setDetailsAttempted] = useState(false);
  const [gameIdTouched, setGameIdTouched] = useState(false);
  const [paymentAttempted, setPaymentAttempted] = useState(false);
  const pollTimer = useRef<number | undefined>(undefined);
  const countdownTimer = useRef<number | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);
  const orderRefRef = useRef("");
  const attemptRef = useRef(1);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  }, [step, open]);

  useEffect(() => {
    if (!open) return;
    setStep("details");
    setQty(item?.qty && item.qty > 0 ? Math.min(20, item.qty) : 1);
    setProvince("");
    setDistrict("");
    setBairro("");
    setOtherBairro("");
    setBuyerNameInput("");
    setBuyerEmailInput("");
    setGameId("");
    setZoneId("");
    setMethod("");
    setAutoDetectedMethod(null);
    setPhone("");
    setResendCooldown(0);
    setResendNotice("");
    setPayError(null);
    setFailureInfo(null);
    setSecondsLeft(USSD_TIMEOUT_SECONDS);
    setNotConfigured(false);
    setIsSandbox(false);
    setPaymentId("");
    setGatewayRef("");
    setReference("");
    setPlacedAt("");
    setCheckingNow(false);
    setPollStatusMsg("");
    setDetailsAttempted(false);
    setGameIdTouched(false);
    setPaymentAttempted(false);
    orderRefRef.current = "";
    attemptRef.current = 1;
    return () => {
      window.clearInterval(pollTimer.current);
      window.clearInterval(countdownTimer.current);
    };
  }, [open, item]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setTimeout(() => setResendCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [resendCooldown]);

  const unitPrice = parseMT(item?.price ?? "0");
  const subtotal = unitPrice * qty;
  const needsShipping = item?.kind === "product";
  const shipping = needsShipping ? shippingFor(province, district) : 0;
  const shippingKnown = !needsShipping || (province !== "" && district !== "");
  const total = subtotal + shipping;

  const gameIdFieldSpec =
    item?.kind === "recharge" && item.gameId ? gameIdField(item.gameId) : null;
  const isGiftCard = item?.kind === "recharge" && isGiftCardGroup(item.group ?? "");
  const districts = useMemo(() => districtsFor(province), [province]);
  const bairros = useMemo(() => bairrosFor(province, district), [province, district]);

  const needsBairro = bairro === OTHER_BAIRRO;
  const hasAccount = Boolean(profile ?? user);
  const accountName =
    profile?.full_name ?? (user?.user_metadata?.["full_name"] as string | undefined) ?? "";
  const accountEmail = profile?.email ?? user?.email ?? "";
  const typedName = buyerNameInput.trim();
  const typedEmail = buyerEmailInput.trim();

  const nameOk = hasAccount || typedName.length >= 2;
  const emailOk = hasAccount || typedEmail === "" || /.+@.+\..+/.test(typedEmail);
  const isNumericGameId = Boolean(gameIdFieldSpec && !gameIdFieldSpec.prefix);
  const requiresGameId = item?.kind === "recharge" && !isGiftCard;
  const playerIdValidation = requiresGameId
    ? validatePlayerId(gameId, isNumericGameId)
    : { ok: true, error: null };
  const gameIdOk = playerIdValidation.ok;
  const showGameIdError = requiresGameId && !gameIdOk && (detailsAttempted || gameIdTouched);
  const zoneOk = isGiftCard || !gameIdFieldSpec?.second || zoneId.trim().length > 0;
  const locationOk =
    !needsShipping ||
    (province !== "" &&
      district !== "" &&
      bairro !== "" &&
      (!needsBairro || otherBairro.trim().length > 0));
  const detailsOk = gameIdOk && zoneOk && locationOk && nameOk && emailOk;

  const methodPhoneError = method ? validateMethodPhone(method, phone) : phoneHint(phone);
  const phoneOk = isPhoneComplete(phone) && (method ? methodPhoneError === null : true);
  const phoneError = method ? methodPhoneError : phoneHint(phone);
  const amountBelowMin = method !== "" && total < methodMinAmount(method);
  const minAmountError =
    amountBelowMin && method
      ? `O valor mínimo para ${methodLabel(method)} é ${methodMinAmount(method)} MT.`
      : null;
  const paymentOk = method !== "" && phoneOk && !amountBelowMin;

  const stopPolling = useCallback(() => {
    window.clearInterval(pollTimer.current);
    pollTimer.current = undefined;
    window.clearInterval(countdownTimer.current);
    countdownTimer.current = undefined;
  }, []);

  const showFailure = useCallback(
    (reason?: string | null) => {
      stopPolling();
      setPollStatusMsg("");
      setPayError(null);
      setFailureInfo(classifyPaymentFailure(reason));
      setStep("failed");
    },
    [stopPolling],
  );

  const handlePhoneChange = (raw: string) => {
    const clean = normalizeMozInput(raw);
    setPhone(clean);
    setPayError(null);
    const detected = detectPayMethod(clean);
    setAutoDetectedMethod(detected);
    if (detected) {
      setMethod(detected);
    }
  };

  const checkStatusOnce = useCallback(
    async (opts?: { manual?: boolean }) => {
      if (!paymentId) return;
      if (opts?.manual) {
        setCheckingNow(true);
        setPayError(null);
      }
      const res = await checkFirstReachPaymentStatus({
        data: {
          paymentId,
          orderRef: reference || undefined,
          method: method ? methodLabel(method) : undefined,
        },
      });
      if (opts?.manual) setCheckingNow(false);

      if (res.sandbox) setIsSandbox(true);
      if (res.gatewayRef) setGatewayRef(res.gatewayRef);
      if (res.paymentId) setPaymentId(res.paymentId);

      if (res.status === "succeeded") {
        stopPolling();
        setPlacedAt(orderTimestamp());
        setPayError(null);
        setFailureInfo(null);
        setStep("done");
        return;
      }

      if (res.status === "failed") {
        showFailure(res.failureReason || res.error || "failed");
        return;
      }

      if (opts?.manual) {
        setPollStatusMsg(
          "Ainda a aguardar confirmação do PIN no telemóvel. Assim que aprovar ou cancelar, atualiza automaticamente.",
        );
      }
    },
    [reference, paymentId, method, stopPolling, showFailure],
  );

  // Polling real (a cada 5s) + contador regressivo de 2 minutos (120s).
  useEffect(() => {
    if (step !== "ussd" || !paymentId) return;

    setSecondsLeft(USSD_TIMEOUT_SECONDS);
    countdownTimer.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          showFailure("timeout");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    pollTimer.current = window.setInterval(() => {
      void checkStatusOnce();
    }, POLL_INTERVAL_MS);

    return () => stopPolling();
  }, [step, paymentId, checkStatusOnce, stopPolling, showFailure]);

  const close = (next: boolean) => {
    stopPolling();
    onOpenChange(next);
  };

  const goToPayment = () => {
    if (!detailsOk) {
      setDetailsAttempted(true);
      setGameIdTouched(true);
      return;
    }
    setPaymentAttempted(false);
    setPayError(null);
    setFailureInfo(null);
    setNotConfigured(false);
    setStep("payment");
  };

  const sendUssdPrompt = async (opts?: { isRetry?: boolean }) => {
    if (!paymentOk || !item || !method) {
      setPaymentAttempted(true);
      return;
    }
    setPayError(null);
    setFailureInfo(null);
    setNotConfigured(false);
    setResendNotice("");
    setPollStatusMsg("");
    setStep("sending_ussd");

    if (!orderRefRef.current) {
      orderRefRef.current = makeReference();
      attemptRef.current = 1;
    } else if (opts?.isRetry) {
      attemptRef.current += 1;
    }

    const ref = orderRefRef.current;
    const kind =
      item.kind === "product" ? "produto" : item.kind === "recharge" ? "recarga" : "conta";

    const res = await initiateFirstReachPayment({
      data: {
        method,
        phone: `258${phone}`,
        amount: total,
        qty,
        unitPrice,
        freight: needsShipping ? shipping : 0,
        kind,
        item: {
          id: item.id,
          name: item.name,
          subtitle: item.subtitle,
          image: item.image,
        },
        userId: user?.id ?? null,
        buyerName: accountName || typedName || null,
        buyerEmail: accountEmail || typedEmail || null,
        province: needsShipping ? province : undefined,
        district: needsShipping ? district : undefined,
        neighbourhood: needsShipping ? (needsBairro ? otherBairro : bairro) : undefined,
        gameId: !isGiftCard && gameIdFieldSpec && gameId.trim() ? gameId.trim() : undefined,
        zoneId: !isGiftCard && gameIdFieldSpec?.second && zoneId.trim() ? zoneId.trim() : undefined,
        orderRef: ref,
        attempt: attemptRef.current,
      },
    });

    if (res.sandbox) setIsSandbox(true);
    if (res.orderRef) {
      orderRefRef.current = res.orderRef;
      setReference(res.orderRef);
    }
    if (res.paymentId) setPaymentId(res.paymentId);
    if (res.gatewayRef) setGatewayRef(res.gatewayRef);

    if (!res.configured) {
      setNotConfigured(true);
      setPayError(
        res.error ?? "O pagamento automático FirstReach ainda não está configurado no servidor.",
      );
      setStep("payment");
      return;
    }

    if (!res.ok) {
      if (res.status === "failed") {
        showFailure(res.failureReason || res.error || "failed");
        return;
      }
      setPayError(
        res.error ??
          "Não foi possível enviar a notificação USSD. Verifique o número e tente novamente.",
      );
      setStep("payment");
      return;
    }

    if (res.status === "succeeded") {
      setPlacedAt(orderTimestamp());
      setStep("done");
      return;
    }

    setResendCooldown(30);
    setSecondsLeft(USSD_TIMEOUT_SECONDS);
    setStep("ussd");
  };

  const resendUssd = async () => {
    if (resendCooldown > 0) return;
    stopPolling();
    await sendUssdPrompt({ isRetry: true });
    setResendNotice("Nova notificação USSD enviada.");
  };

  if (!item) return null;

  const deliveryWindow = item.kind === "product" ? leadTime("product") : "5 a 30 minutos";
  const previewImage = item.image;
  const whatsappOrderUrl = `https://wa.me/${SUPPORT_WHATSAPP_DIGITS}?text=${encodeURIComponent(
    `Olá AlphaGamer! Concluí o pagamento do pedido ${reference || "novo"} (${item.name} · ${formatMT(total)}).`,
  )}`;

  const doneRows: [string, string][] = [
    ["Data", placedAt],
    ["Artigo", `${item.name}${qty > 1 ? ` × ${qty}` : ""}`],
    ...(item.kind === "recharge" && !isGiftCard && gameIdFieldSpec && gameId.trim()
      ? ([[gameIdFieldSpec.label, gameId.trim()]] as [string, string][])
      : []),
    ["Método", method ? methodLabel(method) : "—"],
    ["Número", `+258 ${formatMozInput(phone)}`],
    ...(gatewayRef ? ([["Ref. Operadora", gatewayRef]] as [string, string][]) : []),
    ...(needsShipping
      ? ([
          [
            "Entrega",
            `${bairro === OTHER_BAIRRO ? otherBairro : bairro}, ${district}, ${province}`,
          ],
          ["Frete", isFreeShipping(province, district) ? "Grátis" : formatMT(shipping)],
        ] as [string, string][])
      : []),
    ["Prazo estimado", deliveryWindow],
    ["Total pago", formatMT(total)],
  ];

  const stepLabels = ["Dados", "Pagamento", "Confirmar PIN", "Concluído"];

  return (
    <DialogPrimitive.Root open={open} onOpenChange={close}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />

        <DialogPrimitive.Content
          aria-describedby={undefined}
          style={{ fontFamily: "var(--font-welcome), var(--font-body), sans-serif" }}
          className={cn(
            "fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-white text-slate-900 outline-none",
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-[min(820px,calc(100dvh-2.5rem))] sm:w-[min(calc(100%-2rem),42rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-[0_24px_70px_rgba(15,23,42,0.2)]",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none",
          )}
        >
          <DialogPrimitive.Title className="sr-only">Finalizar pagamento</DialogPrimitive.Title>

          {/* Cabeçalho limpo em fundo branco */}
          <header className="flex shrink-0 items-center gap-3 border-b border-slate-100 bg-white px-5 py-4">
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl",
                step === "done"
                  ? "bg-emerald-50 text-emerald-600"
                  : step === "failed"
                    ? "bg-rose-50 text-rose-600"
                    : "bg-[#5A67F5]/10 text-[#5A67F5]",
              )}
            >
              {step === "done" ? (
                <CheckCircle2 size={20} />
              ) : step === "failed" ? (
                <XCircle size={20} />
              ) : step === "payment" || step === "sending_ussd" || step === "ussd" ? (
                <ShieldCheck size={20} />
              ) : (
                <Package size={20} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-bold leading-tight text-slate-900">
                {step === "details"
                  ? "Finalizar pedido"
                  : step === "payment" || step === "sending_ussd"
                    ? "Método de pagamento"
                    : step === "ussd" || step === "confirming"
                      ? "Confirmação USSD"
                      : step === "failed"
                        ? (failureInfo?.title ?? "Pagamento falhou")
                        : "Pagamento concluído"}
              </p>
              <p className="mt-0.5 truncate text-xs text-slate-500">{item.name}</p>
            </div>
            <button
              type="button"
              onClick={() => close(false)}
              aria-label="Fechar janela de pagamento"
              className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={18} />
            </button>
          </header>

          {/* Indicador de progresso */}
          <div className="shrink-0 border-b border-slate-100 bg-[#F9FAFE] px-5 py-2.5">
            <div className="grid grid-cols-4 gap-2" aria-hidden="true">
              {stepLabels.map((label, idx) => {
                const active = idx <= STEP_INDEX[step];
                const current = idx === STEP_INDEX[step];
                return (
                  <div key={label} className="space-y-1.5">
                    <div
                      className={cn(
                        "h-1.5 w-full rounded-full transition-colors",
                        active ? "bg-[#5A67F5]" : "bg-slate-200",
                        step === "done" && "bg-emerald-500",
                        step === "failed" && active && "bg-rose-500",
                      )}
                    />
                    <p
                      className={cn(
                        "truncate text-[10px] font-semibold uppercase tracking-wide",
                        current ? "text-[#5A67F5]" : active ? "text-slate-700" : "text-slate-400",
                        step === "done" && current && "text-emerald-600",
                        step === "failed" && current && "text-rose-600",
                      )}
                    >
                      {label}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Corpo */}
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#F6F7FC]"
          >
            {/* PASSO 1: ID do jogador / Username + Resumo */}
            {step === "details" && (
              <div className="space-y-4 p-4 sm:p-5">
                <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                  <div className="flex flex-wrap items-center gap-3.5 p-4">
                    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-[#F6F7FC] p-1">
                      {previewImage ? (
                        <img
                          src={previewImage}
                          alt=""
                          referrerPolicy="no-referrer"
                          className={
                            item.kind === "recharge"
                              ? "size-full object-contain"
                              : "size-full rounded-lg object-cover"
                          }
                        />
                      ) : item.kind === "recharge" ? (
                        <Smartphone size={22} className="text-[#5A67F5]" />
                      ) : (
                        <User size={22} className="text-[#5A67F5]" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1 basis-36">
                      <p className="text-[15px] font-bold leading-snug text-slate-900">
                        {item.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {item.subtitle ?? item.detail ?? "Produto digital"}
                      </p>
                      <p className="mt-1 text-sm font-extrabold text-[#5A67F5] tabular-nums">
                        {formatMT(unitPrice)}
                        {item.kind !== "account" && (
                          <span className="ml-1 text-xs font-medium text-slate-400">/ unidade</span>
                        )}
                      </p>
                    </div>

                    {item.kind !== "account" && (
                      <div className="ml-auto flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-[#F6F7FC] p-1">
                        <button
                          type="button"
                          onClick={() => setQty((value) => Math.max(1, value - 1))}
                          disabled={qty <= 1}
                          aria-label="Diminuir quantidade"
                          className="grid size-8 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-white disabled:opacity-40"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="w-7 text-center text-sm font-bold text-slate-900 tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty((value) => Math.min(20, value + 1))}
                          disabled={qty >= 20}
                          aria-label="Aumentar quantidade"
                          className="grid size-8 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-white disabled:opacity-40"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 border-t border-slate-100 bg-[#F9FAFE] px-4 py-3">
                    <SummaryRow
                      label={qty > 1 ? `Subtotal (${qty} × ${formatMT(unitPrice)})` : "Subtotal"}
                      value={formatMT(subtotal)}
                    />
                    {needsShipping && (
                      <SummaryRow
                        label="Envio"
                        value={
                          !shippingKnown
                            ? "Selecione a província"
                            : isFreeShipping(province, district)
                              ? "Grátis"
                              : formatMT(shipping)
                        }
                        highlight={shippingKnown && isFreeShipping(province, district)}
                      />
                    )}
                    <div className="border-t border-slate-200/70 pt-2">
                      <SummaryRow label="Total a pagar" value={formatMT(total)} strong />
                    </div>
                  </div>
                </section>

                {/* Identificação da conta de jogo (ID / Username) */}
                {item.kind === "recharge" && (
                  <CardSection
                    title={
                      item.group === "Plataformas"
                        ? "Entrega da subscrição"
                        : isGiftCard
                          ? "Entrega do Gift Card"
                          : gameIdFieldSpec?.label.toLowerCase().includes("username")
                            ? "Nome de utilizador (Username)"
                            : "ID do jogador"
                    }
                    icon={<User size={15} />}
                    hint={isGiftCard ? "Digital" : item.subtitle}
                  >
                    {isGiftCard ? (
                      <p className="text-sm leading-relaxed text-slate-600">
                        {item.group === "Plataformas"
                          ? "Os dados de ativação ou acesso da plataforma serão enviados para a sua conta e WhatsApp entre 5 a 30 minutos após confirmação do pagamento."
                          : "O código oficial do Gift Card será enviado de forma segura para a sua conta e WhatsApp entre 5 a 30 minutos após confirmação."}
                      </p>
                    ) : gameIdFieldSpec ? (
                      <>
                        <Labeled label={gameIdFieldSpec.label} htmlFor="co-game-id">
                          <input
                            id="co-game-id"
                            value={gameId}
                            onChange={(event) => {
                              const raw = event.target.value;
                              const next = isNumericGameId
                                ? raw.replace(/\D/g, "").slice(0, PLAYER_ID_MAX)
                                : raw.slice(0, PLAYER_ID_MAX);
                              setGameId(next);
                            }}
                            onBlur={() => setGameIdTouched(true)}
                            placeholder={gameIdFieldSpec.placeholder}
                            inputMode={isNumericGameId ? "numeric" : "text"}
                            minLength={PLAYER_ID_MIN}
                            maxLength={PLAYER_ID_MAX}
                            aria-invalid={showGameIdError}
                            className={cn(
                              fieldClass,
                              isNumericGameId && "font-mono tracking-wide",
                              showGameIdError &&
                                "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15",
                            )}
                          />
                        </Labeled>
                        <div className="-mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                          {showGameIdError ? (
                            <p role="alert" className="font-semibold text-rose-600">
                              {playerIdValidation.error ?? "Dados incorretos."}
                            </p>
                          ) : (
                            <span className="text-slate-400">
                              Entre {PLAYER_ID_MIN} e {PLAYER_ID_MAX}{" "}
                              {isNumericGameId ? "dígitos" : "caracteres"}
                            </span>
                          )}
                          <span
                            className={cn(
                              "shrink-0 font-mono tabular-nums",
                              gameIdOk ? "text-emerald-600" : "text-slate-400",
                            )}
                          >
                            {gameId.trim().length}/{PLAYER_ID_MAX}
                          </span>
                        </div>
                        <p className="-mt-0.5 flex items-start gap-2 rounded-xl bg-[#F6F7FC] px-3 py-2 text-xs leading-relaxed text-slate-500">
                          <ShieldCheck
                            size={14}
                            className="mt-0.5 shrink-0 text-[#5A67F5]"
                            aria-hidden="true"
                          />
                          <span>{gameIdFieldSpec.hint}</span>
                        </p>

                        {gameIdFieldSpec.second && (
                          <>
                            <Labeled label={gameIdFieldSpec.second.label} htmlFor="co-zone-id">
                              <input
                                id="co-zone-id"
                                value={zoneId}
                                onChange={(event) =>
                                  setZoneId(event.target.value.replace(/\D/g, "").slice(0, 6))
                                }
                                placeholder={gameIdFieldSpec.second.placeholder}
                                inputMode="numeric"
                                maxLength={6}
                                className={fieldClass}
                              />
                            </Labeled>
                            <p className="-mt-1 text-xs text-slate-500">
                              {gameIdFieldSpec.second.hint}
                            </p>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <Labeled label="ID do jogador ou Username" htmlFor="co-game-id">
                          <input
                            id="co-game-id"
                            value={gameId}
                            onChange={(event) =>
                              setGameId(event.target.value.slice(0, PLAYER_ID_MAX))
                            }
                            onBlur={() => setGameIdTouched(true)}
                            placeholder="Ex.: 1234567890"
                            minLength={PLAYER_ID_MIN}
                            maxLength={PLAYER_ID_MAX}
                            aria-invalid={showGameIdError}
                            className={cn(
                              fieldClass,
                              showGameIdError &&
                                "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15",
                            )}
                          />
                        </Labeled>
                        {showGameIdError && (
                          <p
                            role="alert"
                            className="-mt-1.5 text-[11px] font-semibold text-rose-600"
                          >
                            {playerIdValidation.error ?? "Dados incorretos."}
                          </p>
                        )}
                      </>
                    )}
                  </CardSection>
                )}

                {/* Entrega física para produtos */}
                {needsShipping && (
                  <CardSection
                    title="Endereço de entrega"
                    icon={<MapPin size={15} />}
                    hint="Moçambique"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Labeled label="Província" htmlFor="co-province">
                        <Select
                          id="co-province"
                          value={province}
                          onChange={(value) => {
                            setProvince(value);
                            setDistrict("");
                            setBairro("");
                            setOtherBairro("");
                          }}
                          options={PROVINCES}
                          placeholder="Escolha a província"
                        />
                      </Labeled>
                      <Labeled label="Distrito" htmlFor="co-district">
                        <Select
                          id="co-district"
                          value={district}
                          disabled={!province}
                          onChange={(value) => {
                            setDistrict(value);
                            setBairro("");
                            setOtherBairro("");
                          }}
                          options={districts}
                          placeholder={province ? "Escolha o distrito" : "Escolha a província"}
                        />
                      </Labeled>
                    </div>
                    <Labeled label="Bairro" htmlFor="co-bairro">
                      <Select
                        id="co-bairro"
                        value={bairro}
                        disabled={!district}
                        onChange={(value) => {
                          setBairro(value);
                          setOtherBairro("");
                        }}
                        options={bairros}
                        placeholder={district ? "Escolha o bairro" : "Escolha o distrito"}
                      />
                    </Labeled>
                    {needsBairro && (
                      <Labeled label="Nome do bairro" htmlFor="co-other-bairro">
                        <input
                          id="co-other-bairro"
                          value={otherBairro}
                          onChange={(event) => setOtherBairro(event.target.value.slice(0, 40))}
                          maxLength={40}
                          placeholder="Indique o nome do bairro"
                          className={fieldClass}
                        />
                      </Labeled>
                    )}
                    <div className="flex items-start gap-2.5 rounded-xl bg-[#F6F7FC] px-3 py-2.5 text-xs text-slate-600">
                      <Truck size={15} className="mt-0.5 shrink-0 text-[#5A67F5]" />
                      <span>
                        Nampula: frete grátis. Outras províncias: {formatMT(STANDARD_SHIPPING_MT)}.
                        Prazo estimado: {leadTime("product")}.
                      </span>
                    </div>
                  </CardSection>
                )}

                {!hasAccount && (
                  <CardSection title="Os seus dados" icon={<User size={15} />}>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Labeled label="Nome completo" htmlFor="co-name">
                        <input
                          id="co-name"
                          value={buyerNameInput}
                          onChange={(event) => setBuyerNameInput(event.target.value)}
                          autoComplete="name"
                          maxLength={80}
                          placeholder="Ex.: Carlos M."
                          className={fieldClass}
                        />
                      </Labeled>
                      <Labeled label="E-mail (opcional)" htmlFor="co-email">
                        <input
                          id="co-email"
                          value={buyerEmailInput}
                          onChange={(event) => setBuyerEmailInput(event.target.value)}
                          type="email"
                          autoComplete="email"
                          maxLength={120}
                          placeholder="Para receber o recibo"
                          className={fieldClass}
                        />
                      </Labeled>
                    </div>
                  </CardSection>
                )}

                {hasAccount && (
                  <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                      <Check size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">
                        {accountName || "Conta AlphaGamer"}
                      </p>
                      <p className="truncate text-slate-500">{accountEmail}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                      Verificada
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* PASSO 2: Escolha de e-Mola, mKesh ou M-Pesa + Número */}
            {step === "payment" && (
              <div className="space-y-4 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#5A67F5]/20 bg-[#5A67F5]/[0.05] px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A67F5]">
                      Valor a autorizar via FirstReach
                    </p>
                    <p className="truncate text-sm font-semibold text-slate-700">
                      {item.name}
                      {qty > 1 ? ` × ${qty}` : ""}
                      {gameId.trim() ? ` · ${gameId.trim()}` : ""}
                    </p>
                  </div>
                  <p className="shrink-0 text-xl font-extrabold text-slate-900 tabular-nums">
                    {formatMT(total)}
                  </p>
                </div>

                {payError && (
                  <div
                    role="alert"
                    className={cn(
                      "rounded-2xl border px-4 py-3 text-xs leading-relaxed",
                      notConfigured
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-rose-200 bg-rose-50 text-rose-800",
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle size={16} className="mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="font-semibold">{payError}</p>
                        {notConfigured && (
                          <a
                            href={whatsappOrderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#1FB858]"
                          >
                            <WhatsAppIcon size={14} />
                            <span>Concluir pelo WhatsApp (86 678 9512)</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <CardSection
                  title="Número para pagamento"
                  icon={<Smartphone size={15} />}
                  hint={
                    method
                      ? `${methodLabel(method)} · ${methodOperatorName(method)}`
                      : "Deteção automática"
                  }
                >
                  <Labeled
                    label="Número de telemóvel (identifica a operadora automaticamente)"
                    htmlFor="co-pay-phone"
                  >
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-3.5 text-sm font-bold text-slate-500">
                        +258
                      </span>
                      <input
                        id="co-pay-phone"
                        value={formatMozInput(phone)}
                        onChange={(event) => handlePhoneChange(event.target.value)}
                        inputMode="numeric"
                        autoComplete="tel-national"
                        placeholder="Ex.: 84 123 4567"
                        aria-invalid={(paymentAttempted || phone.length > 0) && !phoneOk}
                        className={cn(
                          fieldClass,
                          "pl-14 pr-24 font-mono text-[15px] font-semibold tracking-wider placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal",
                          (paymentAttempted || phone.length > 0) &&
                            !phoneOk &&
                            "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15",
                          autoDetectedMethod &&
                            phoneOk &&
                            "border-emerald-400 focus:border-emerald-500 focus:ring-emerald-500/15",
                        )}
                      />
                      {autoDetectedMethod && (
                        <span className="pointer-events-none absolute right-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-800 shadow-2xs">
                          <img
                            src={methodLogo(autoDetectedMethod)}
                            alt={methodLabel(autoDetectedMethod)}
                            className="h-3.5 w-auto object-contain"
                          />
                          <span>{methodLabel(autoDetectedMethod)}</span>
                        </span>
                      )}
                    </div>
                  </Labeled>

                  {autoDetectedMethod && phoneOk ? (
                    <p
                      role="status"
                      className="-mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700"
                    >
                      <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                      <span>
                        {methodLabel(autoDetectedMethod)} ({methodOperatorName(autoDetectedMethod)})
                        selecionado automaticamente.
                      </span>
                    </p>
                  ) : (paymentAttempted || phone.length > 0) && !phoneOk && phoneError ? (
                    <p role="alert" className="-mt-1 text-xs font-medium text-rose-600">
                      {phoneError}
                    </p>
                  ) : (
                    <p className="-mt-1 text-[11px] text-slate-400">
                      84/85 → M-Pesa · 86/87/88 → e-Mola · 82/83 → mKesh
                    </p>
                  )}
                </CardSection>

                <CardSection
                  title="Carteira móvel"
                  icon={<CreditCard size={15} />}
                  hint="M-Pesa · e-Mola · mKesh"
                >
                  <div className="grid gap-3 sm:grid-cols-3">
                    {PAY_METHODS.map((option) => {
                      const active = method === option;
                      const minMt = methodMinAmount(option);
                      const belowMin = total < minMt;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            setMethod(option);
                            setAutoDetectedMethod(
                              detectPayMethod(phone) === option ? option : null,
                            );
                            setPayError(null);
                          }}
                          aria-pressed={active}
                          className={cn(
                            "flex flex-col items-start gap-2.5 rounded-2xl border p-3.5 text-left transition-all",
                            active
                              ? belowMin
                                ? "border-amber-400 bg-amber-50/60 ring-2 ring-amber-400/20"
                                : "border-[#5A67F5] bg-[#5A67F5]/[0.05] ring-2 ring-[#5A67F5]/20"
                              : "border-slate-200 bg-white hover:border-slate-300",
                            belowMin && !active && "opacity-75",
                          )}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="grid h-9 w-14 place-items-center overflow-hidden rounded-lg border border-slate-100 bg-white p-1">
                              <img
                                src={methodLogo(option)}
                                alt={methodLabel(option)}
                                className="h-full w-auto object-contain"
                              />
                            </span>
                            <span
                              className={cn(
                                "grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors",
                                active
                                  ? belowMin
                                    ? "border-amber-500 bg-amber-500"
                                    : "border-[#5A67F5] bg-[#5A67F5]"
                                  : "border-slate-300",
                              )}
                            >
                              {active && <Check size={12} strokeWidth={3} className="text-white" />}
                            </span>
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {methodLabel(option)}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                              {methodOperator(option)}
                            </p>
                            <p
                              className={cn(
                                "mt-1 text-[10px] font-semibold uppercase tracking-wide",
                                belowMin ? "text-amber-700" : "text-slate-400",
                              )}
                            >
                              Mín. {minMt} MT
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {paymentAttempted && !method && (
                    <p role="alert" className="text-xs font-medium text-rose-600">
                      Introduza o seu número ou escolha M-Pesa, e-Mola ou mKesh.
                    </p>
                  )}
                  {minAmountError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800"
                    >
                      {minAmountError} Escolha outro método ou aumente a quantidade.
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F7FC] px-3.5 py-2.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Lock size={13} className="shrink-0 text-[#5A67F5]" />
                      <span>Confirme com o seu PIN no ecrã USSD da operadora.</span>
                    </span>
                  </div>
                </CardSection>

                <FirstReachAttribution className="pt-0.5 text-center" />
              </div>
            )}

            {/* Estado de transição */}
            {step === "sending_ussd" && (
              <div className="grid min-h-full place-items-center px-6 py-16">
                <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                  <div className="mx-auto grid size-16 place-items-center rounded-2xl border border-[#0045F5]/15 bg-[#0045F5]/[0.05] p-3 ring-8 ring-[#0045F5]/[0.04]">
                    <img
                      src="/assets/aistudio/Minimalist_Blue_Angular_F_Logo_56e59eb1.png"
                      alt="FirstReach"
                      className="size-full animate-pulse object-contain mix-blend-multiply"
                    />
                  </div>
                  <h2 className="mt-5 text-lg font-bold text-slate-900">
                    A enviar notificação USSD…
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                    {method ? methodLabel(method) : ""} · +258 {formatMozInput(phone)}
                  </p>
                  <FirstReachAttribution className="mt-5" />
                </div>
              </div>
            )}

            {/* PASSO 3: Aguardar confirmação USSD (limpo, com logo FirstReach) */}
            {step === "ussd" && method && (
              <div className="grid min-h-full place-items-center p-4 sm:p-6">
                <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white px-6 py-8 text-center shadow-[0_6px_24px_rgba(15,23,42,0.05)] sm:px-8">
                  <a
                    href={FIRSTREACH_SITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Visitar site da FirstReach"
                    className="relative mx-auto flex size-[76px] items-center justify-center rounded-2xl border border-[#0045F5]/15 bg-[#0045F5]/[0.04] p-4 shadow-xs transition-transform hover:scale-105"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 animate-ping rounded-2xl bg-[#0045F5]/10"
                      style={{ animationDuration: "2.2s" }}
                    />
                    <img
                      src="/assets/aistudio/Minimalist_Blue_Angular_F_Logo_56e59eb1.png"
                      alt="FirstReach"
                      className="relative z-10 size-full object-contain mix-blend-multiply"
                    />
                  </a>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#F9FAFE] px-3 py-1">
                      <img
                        src={methodLogo(method)}
                        alt={methodLabel(method)}
                        className="h-4 w-auto object-contain"
                      />
                      <span className="text-xs font-bold text-slate-800">
                        {methodLabel(method)}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#5A67F5]/20 bg-[#5A67F5]/[0.06] px-3 py-1 font-mono text-xs font-bold text-[#4654EB] tabular-nums">
                      <Clock size={12} aria-hidden="true" />
                      <span>{formatCountdown(secondsLeft)}</span>
                    </span>
                    {isSandbox && (
                      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                        Sandbox
                      </span>
                    )}
                  </div>

                  <h2 className="mt-5 text-xl font-extrabold tracking-tight text-slate-900">
                    Confirme no seu telemóvel
                  </h2>
                  <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">
                    Introduza o seu <strong>PIN</strong> na janela USSD enviada para{" "}
                    <strong className="font-mono text-slate-900">
                      +258 {formatMozInput(phone)}
                    </strong>
                    .
                  </p>

                  {/* Barra de progresso do tempo limite (2 min) */}
                  <div className="mx-auto mt-5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#0045F5] transition-all duration-1000 ease-linear"
                      style={{
                        width: `${Math.max(0, Math.min(100, (secondsLeft / USSD_TIMEOUT_SECONDS) * 100))}%`,
                      }}
                    />
                  </div>

                  {reference && (
                    <p className="mt-3 font-mono text-[11px] text-slate-400">
                      Ref.: {reference} · {formatMT(total)}
                    </p>
                  )}

                  {pollStatusMsg && (
                    <p
                      role="status"
                      className="mx-auto mt-4 max-w-xs rounded-xl border border-[#5A67F5]/20 bg-[#5A67F5]/[0.05] px-3 py-2 text-xs font-medium text-[#4654EB]"
                    >
                      {pollStatusMsg}
                    </p>
                  )}

                  {resendNotice && (
                    <p
                      role="status"
                      className="mx-auto mt-3 max-w-xs rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"
                    >
                      {resendNotice}
                    </p>
                  )}

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => void resendUssd()}
                      disabled={resendCooldown > 0}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#5A67F5] hover:underline disabled:text-slate-400 disabled:no-underline"
                    >
                      <RefreshCw size={13} />
                      <span>
                        {resendCooldown > 0 ? `Reenviar (${resendCooldown}s)` : "Reenviar USSD"}
                      </span>
                    </button>
                    <span className="text-slate-300" aria-hidden="true">
                      •
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        stopPolling();
                        setPayError(null);
                        setStep("payment");
                      }}
                      className="font-semibold text-slate-500 hover:text-slate-900"
                    >
                      Alterar número
                    </button>
                    <span className="text-slate-300" aria-hidden="true">
                      •
                    </span>
                    <button
                      type="button"
                      onClick={() => showFailure("Transação cancelada")}
                      className="font-semibold text-rose-500 hover:text-rose-700"
                    >
                      Cancelar
                    </button>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <FirstReachAttribution />
                  </div>
                </section>
              </div>
            )}

            {/* Estado dedicado de FALHA (cancelado, PIN incorreto, saldo insuficiente, tempo esgotado 2 min) */}
            {step === "failed" && (
              <div className="grid min-h-full place-items-center p-4 sm:p-6">
                <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white px-6 py-8 text-center shadow-[0_6px_24px_rgba(15,23,42,0.05)] sm:px-8">
                  <span
                    className={cn(
                      "mx-auto grid size-16 place-items-center rounded-full ring-8",
                      failureInfo?.kind === "timeout"
                        ? "bg-amber-50 text-amber-600 ring-amber-50/70"
                        : "bg-rose-50 text-rose-600 ring-rose-50/70",
                    )}
                  >
                    {failureInfo?.kind === "timeout" ? <Clock size={34} /> : <XCircle size={34} />}
                  </span>

                  <h2 className="mt-5 text-xl font-extrabold tracking-tight text-slate-900">
                    {failureInfo?.title ?? "Pagamento falhou"}
                  </h2>
                  <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-600">
                    {failureInfo?.detail ??
                      "Não foi possível concluir o pagamento. Tente novamente."}
                  </p>

                  {reference && (
                    <p className="mt-4 inline-flex items-center rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-medium text-slate-500">
                      Ref.: {reference} · {formatMT(total)}
                    </p>
                  )}

                  <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setFailureInfo(null);
                        setPayError(null);
                        setStep("payment");
                      }}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#5A67F5] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#4956E4]"
                    >
                      <RefreshCw size={15} />
                      <span>Tentar novamente</span>
                    </button>
                    <a
                      href={whatsappOrderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#25D366]/35 bg-[#25D366]/10 px-4 text-sm font-semibold text-[#128C7E] transition-colors hover:bg-[#25D366]/15"
                    >
                      <WhatsAppIcon size={16} />
                      <span>Ajuda WhatsApp</span>
                    </a>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <FirstReachAttribution />
                  </div>
                </section>
              </div>
            )}

            {/* PASSO 4: Pagamento efetuado com sucesso + 5 a 30 minutos */}
            {step === "done" && reference && (
              <div className="space-y-4 p-4 sm:p-5">
                <section className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-[0_4px_18px_rgba(15,23,42,0.04)]">
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/70">
                    <CheckCircle2 size={36} />
                  </span>
                  <h2 className="mt-4 text-xl font-extrabold tracking-tight text-slate-900">
                    Pagamento efetuado com sucesso!
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                    O seu pagamento de{" "}
                    <strong className="text-slate-900 tabular-nums">{formatMT(total)}</strong> via{" "}
                    <strong className="text-slate-900">{method ? methodLabel(method) : "—"}</strong>{" "}
                    foi confirmado. O seu pedido será enviado{" "}
                    <strong className="text-emerald-700">entre 5 minutos a 30 minutos</strong>.
                  </p>

                  <div className="mx-auto mt-4 flex flex-wrap items-center justify-center gap-2">
                    <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-700">
                      <Clock size={14} aria-hidden="true" />
                      <span>Prazo de envio: {deliveryWindow}</span>
                    </div>
                    {isSandbox && (
                      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                        Pagamento simulado (Sandbox)
                      </span>
                    )}
                  </div>
                </section>

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <div className="border-b border-slate-100 bg-[#F9FAFE] px-4 py-3.5 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                      Referência do pedido
                    </p>
                    <p className="mt-1 font-mono text-xl font-extrabold tracking-wide text-slate-900">
                      {reference}
                    </p>
                  </div>
                  <dl className="divide-y divide-slate-100">
                    {doneRows.map(([label, value]) => (
                      <div
                        key={label}
                        className="flex items-start justify-between gap-4 px-4 py-2.5"
                      >
                        <dt className="shrink-0 text-xs font-medium text-slate-500">{label}</dt>
                        <dd className="min-w-0 break-words text-right text-sm font-semibold text-slate-900">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>

                <a
                  href={whatsappOrderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[#25D366]/35 bg-[#25D366]/10 px-4 py-2.5 text-sm font-bold text-[#128C7E] transition-colors hover:bg-[#25D366]/18"
                >
                  <WhatsAppIcon size={18} />
                  <span>Acompanhar pedido no WhatsApp</span>
                </a>

                <FirstReachAttribution className="pt-1 text-center" />
              </div>
            )}
          </div>

          {/* Rodapé fixo em fundo branco */}
          <footer
            className="shrink-0 border-t border-slate-200/90 bg-white px-5 pt-3.5"
            style={{ paddingBottom: "max(0.875rem, env(safe-area-inset-bottom))" }}
          >
            <div className="flex items-center gap-3">
              {step === "payment" && (
                <button
                  type="button"
                  onClick={() => setStep("details")}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <ArrowLeft size={16} />
                  <span className="hidden sm:inline">Voltar</span>
                </button>
              )}

              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {step === "done" ? "Total pago" : "Total"}
                </p>
                <p className="text-lg font-extrabold leading-tight text-slate-900 tabular-nums">
                  {formatMT(total)}
                </p>
              </div>

              {step === "details" && (
                <button
                  type="button"
                  onClick={goToPayment}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#5A67F5] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#4956E4]"
                >
                  <span>Pagar</span>
                  <ArrowRight size={16} />
                </button>
              )}

              {step === "payment" && (
                <button
                  type="button"
                  onClick={() => void sendUssdPrompt({ isRetry: Boolean(orderRefRef.current) })}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#5A67F5] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#4956E4]"
                >
                  <span>Pagar agora</span>
                  <ArrowRight size={16} />
                </button>
              )}

              {step === "ussd" && (
                <button
                  type="button"
                  onClick={() => void checkStatusOnce({ manual: true })}
                  disabled={checkingNow}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-70"
                >
                  {checkingNow ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Check size={16} />
                  )}
                  <span>{checkingNow ? "A verificar…" : "Verificar estado"}</span>
                </button>
              )}

              {step === "failed" && (
                <button
                  type="button"
                  onClick={() => close(false)}
                  className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Fechar
                </button>
              )}

              {step === "done" && (
                <button
                  type="button"
                  onClick={() => close(false)}
                  className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-[#5A67F5] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#4956E4]"
                >
                  Concluir
                </button>
              )}

              {step === "sending_ussd" && (
                <span className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#5A67F5]/75 px-5 text-sm font-bold text-white">
                  <Loader2 size={16} className="animate-spin" />
                  <span>A processar…</span>
                </span>
              )}
            </div>
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
