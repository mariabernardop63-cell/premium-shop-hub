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
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { WhatsAppIcon } from "@/components/brand-icons";
import type { CheckoutItem, PayMethod } from "@/lib/checkout";
import {
  SUPPORT_WHATSAPP_DIGITS,
  formatMT,
  leadTime,
  makeReference,
  methodLabel,
  methodLogo,
  methodMinAmount,
  methodOperator,
  orderTimestamp,
  validateMethodPhone,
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
import { PHONE_DIGITS, isPhoneComplete, normalizePhone, phoneHint } from "@/lib/phone";
import { cn } from "@/lib/utils";

type Step = "details" | "payment" | "sending_ussd" | "ussd" | "confirming" | "done";

const STEP_INDEX: Record<Step, number> = {
  details: 0,
  payment: 1,
  sending_ussd: 1,
  ussd: 2,
  confirming: 2,
  done: 3,
};

const PAY_METHODS: PayMethod[] = ["mpesa", "emola", "mkesh"];
const MAX_POLL_ATTEMPTS = 18; // ~90s a cada 5s (conforme docs FirstReach)

const fieldClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-[#F8F9FD] px-3.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#5A67F5] focus:bg-white focus:ring-2 focus:ring-[#5A67F5]/15";

const selectClass = cn(fieldClass, "cursor-pointer appearance-none pr-9");

function formatMozNumber(digits: string): string {
  const clean = digits.replace(/\D/g, "").slice(0, 9);
  if (clean.length <= 2) return clean;
  if (clean.length <= 5) return `${clean.slice(0, 2)} ${clean.slice(2)}`;
  return `${clean.slice(0, 2)} ${clean.slice(2, 5)} ${clean.slice(5)}`;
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
  const [phone, setPhone] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);
  const [isSandbox, setIsSandbox] = useState(false);
  const [paymentId, setPaymentId] = useState("");
  const [gatewayRef, setGatewayRef] = useState("");
  const [reference, setReference] = useState("");
  const [placedAt, setPlacedAt] = useState("");
  const [checkingNow, setCheckingNow] = useState(false);
  const [pollStatusMsg, setPollStatusMsg] = useState("");
  const [detailsAttempted, setDetailsAttempted] = useState(false);
  const [paymentAttempted, setPaymentAttempted] = useState(false);
  const pollTimer = useRef<number | undefined>(undefined);
  const pollCount = useRef(0);
  const orderRefRef = useRef("");
  const attemptRef = useRef(1);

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
    setPhone("");
    setResendCooldown(0);
    setResendNotice("");
    setPayError(null);
    setNotConfigured(false);
    setIsSandbox(false);
    setPaymentId("");
    setGatewayRef("");
    setReference("");
    setPlacedAt("");
    setCheckingNow(false);
    setPollStatusMsg("");
    setDetailsAttempted(false);
    setPaymentAttempted(false);
    pollCount.current = 0;
    orderRefRef.current = "";
    attemptRef.current = 1;
    return () => window.clearInterval(pollTimer.current);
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
  const gameIdOk = isGiftCard || !gameIdFieldSpec || gameId.trim().length >= 2;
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
  }, []);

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
        setStep("done");
        return;
      }

      if (res.status === "failed") {
        stopPolling();
        setPayError(
          res.failureReason
            ? `Pagamento não concluído (${res.failureReason}). Verifique o número e o saldo e tente novamente.`
            : "O pagamento não foi confirmado ou foi cancelado na operadora. Verifique o saldo e tente novamente.",
        );
        setPollStatusMsg("");
        return;
      }

      if (opts?.manual) {
        setPollStatusMsg(
          "Ainda a aguardar confirmação do PIN na operadora. Assim que aprovar no telemóvel, esta janela atualiza automaticamente.",
        );
      }
    },
    [reference, paymentId, method, stopPolling],
  );

  // Polling automático a cada 5s (até ~90s) enquanto o utilizador aprova o USSD Push.
  useEffect(() => {
    if (step !== "ussd" || !paymentId) return;
    pollCount.current = 0;
    pollTimer.current = window.setInterval(() => {
      pollCount.current += 1;
      if (pollCount.current > MAX_POLL_ATTEMPTS) {
        stopPolling();
        setPollStatusMsg(
          "Se já confirmou o PIN no telemóvel, clique em «Verificar confirmação» abaixo.",
        );
        return;
      }
      void checkStatusOnce();
    }, 5000);
    return () => stopPolling();
  }, [step, paymentId, checkStatusOnce, stopPolling]);

  const close = (next: boolean) => {
    stopPolling();
    onOpenChange(next);
  };

  const goToPayment = () => {
    if (!detailsOk) {
      setDetailsAttempted(true);
      return;
    }
    setPaymentAttempted(false);
    setPayError(null);
    setNotConfigured(false);
    setStep("payment");
  };

  const sendUssdPrompt = async (opts?: { isRetry?: boolean }) => {
    if (!paymentOk || !item || !method) {
      setPaymentAttempted(true);
      return;
    }
    setPayError(null);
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
    setStep("ussd");
  };

  const resendUssd = async () => {
    if (resendCooldown > 0) return;
    stopPolling();
    await sendUssdPrompt({ isRetry: true });
    setResendNotice("Nova notificação USSD enviada para o seu telemóvel.");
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
    ["Número", `+258 ${formatMozNumber(phone)}`],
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
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#5A67F5]/10 text-[#5A67F5]">
              {step === "done" ? (
                <CheckCircle2 size={20} className="text-emerald-600" />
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
                      )}
                    />
                    <p
                      className={cn(
                        "truncate text-[10px] font-semibold uppercase tracking-wide",
                        current ? "text-[#5A67F5]" : active ? "text-slate-700" : "text-slate-400",
                        step === "done" && current && "text-emerald-600",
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
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#F6F7FC]">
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
                            onChange={(event) => setGameId(event.target.value.slice(0, 32))}
                            placeholder={gameIdFieldSpec.placeholder}
                            inputMode={gameIdFieldSpec.prefix ? "text" : "numeric"}
                            maxLength={32}
                            aria-invalid={detailsAttempted && !gameIdOk}
                            className={cn(
                              fieldClass,
                              detailsAttempted &&
                                !gameIdOk &&
                                "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15",
                            )}
                          />
                        </Labeled>
                        {detailsAttempted && !gameIdOk && (
                          <p role="alert" className="-mt-1.5 text-xs font-medium text-rose-600">
                            Por favor, indique o seu {gameIdFieldSpec.label.toLowerCase()}.
                          </p>
                        )}
                        <p className="-mt-1 flex items-start gap-2 rounded-xl bg-[#F6F7FC] px-3 py-2 text-xs leading-relaxed text-slate-500">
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
                      <Labeled label="ID do jogador ou Username" htmlFor="co-game-id">
                        <input
                          id="co-game-id"
                          value={gameId}
                          onChange={(event) => setGameId(event.target.value.slice(0, 32))}
                          placeholder="Indique o ID ou nome de utilizador"
                          maxLength={32}
                          className={fieldClass}
                        />
                      </Labeled>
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
                  title="Escolha a carteira móvel"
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
                            setPayError(null);
                          }}
                          aria-pressed={active}
                          className={cn(
                            "flex flex-col items-start gap-3 rounded-2xl border p-3.5 text-left transition-all",
                            active
                              ? belowMin
                                ? "border-amber-400 bg-amber-50/60 ring-2 ring-amber-400/20"
                                : "border-[#5A67F5] bg-[#5A67F5]/[0.05] ring-2 ring-[#5A67F5]/20"
                              : "border-slate-200 bg-white hover:border-slate-300",
                            belowMin && !active && "opacity-75",
                          )}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="grid h-10 w-16 place-items-center overflow-hidden rounded-lg border border-slate-100 bg-white p-1">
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
                      Escolha um método de pagamento (M-Pesa, e-Mola ou mKesh).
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
                </CardSection>

                <CardSection
                  title="Número para pagamento"
                  icon={<Smartphone size={15} />}
                  hint={method ? methodLabel(method) : "Moçambique"}
                >
                  <Labeled
                    label={
                      method
                        ? `Número ${methodLabel(method)} que vai confirmar o pagamento`
                        : "Número de telemóvel"
                    }
                    htmlFor="co-pay-phone"
                  >
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-3.5 text-sm font-bold text-slate-500">
                        +258
                      </span>
                      <input
                        id="co-pay-phone"
                        value={phone}
                        onChange={(event) => setPhone(normalizePhone(event.target.value))}
                        inputMode="numeric"
                        autoComplete="tel"
                        maxLength={PHONE_DIGITS}
                        placeholder={
                          method === "mpesa"
                            ? "84 000 0000"
                            : method === "emola"
                              ? "86 000 0000"
                              : method === "mkesh"
                                ? "82 000 0000"
                                : "84 / 86 / 82 ..."
                        }
                        aria-invalid={(paymentAttempted || phone.length > 0) && !phoneOk}
                        className={cn(
                          fieldClass,
                          "pl-14 font-mono text-[15px] font-semibold tracking-wider",
                          (paymentAttempted || phone.length > 0) &&
                            !phoneOk &&
                            "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15",
                        )}
                      />
                    </div>
                  </Labeled>

                  {(paymentAttempted || phone.length > 0) && !phoneOk && phoneError && (
                    <p role="alert" className="-mt-1.5 text-xs font-medium text-rose-600">
                      {phoneError}
                    </p>
                  )}

                  <div className="flex items-start gap-2.5 rounded-xl bg-[#F6F7FC] px-3.5 py-3 text-xs leading-relaxed text-slate-600">
                    <Lock size={14} className="mt-0.5 shrink-0 text-[#5A67F5]" />
                    <span>
                      Ao clicar em <strong>Pagar agora</strong>, enviaremos uma notificação{" "}
                      <strong>USSD</strong> pela FirstReach para o número indicado. Introduza o seu{" "}
                      <strong>PIN</strong> diretamente no ecrã oficial da operadora.
                    </span>
                  </div>
                </CardSection>
              </div>
            )}

            {/* Estado de transição */}
            {step === "sending_ussd" && (
              <div className="grid min-h-full place-items-center px-6 py-16">
                <div className="max-w-sm rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                  <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-[#5A67F5]/10 text-[#5A67F5]">
                    <Loader2 size={30} className="animate-spin" />
                  </span>
                  <h2 className="mt-5 text-lg font-bold text-slate-900">
                    A enviar notificação USSD…
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Estamos a ligar à carteira {method ? methodLabel(method) : ""} via FirstReach
                    para o número +258 {formatMozNumber(phone)}.
                  </p>
                </div>
              </div>
            )}

            {/* PASSO 3: Notificação USSD enviada — Aguardando confirmação real */}
            {step === "ussd" && method && (
              <div className="space-y-4 p-4 sm:p-5">
                <section className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-[0_4px_18px_rgba(15,23,42,0.04)] sm:p-7">
                  <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-[#5A67F5]/10 text-[#5A67F5] ring-8 ring-[#5A67F5]/[0.05]">
                    <Smartphone size={30} />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#F9FAFE] px-3 py-1.5">
                      <img
                        src={methodLogo(method)}
                        alt={methodLabel(method)}
                        className="h-5 w-auto object-contain"
                      />
                      <span className="text-xs font-bold text-slate-800">
                        {methodLabel(method)}
                      </span>
                    </div>
                    {isSandbox && (
                      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                        Modo teste (Sandbox)
                      </span>
                    )}
                  </div>

                  <h2 className="mt-4 text-xl font-extrabold tracking-tight text-slate-900">
                    Notificação USSD enviada
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                    Enviámos uma notificação USSD para o número{" "}
                    <strong className="font-mono text-slate-900">
                      +258 {formatMozNumber(phone)}
                    </strong>
                    . Por favor, confirme o pagamento introduzindo o seu <strong>PIN</strong> no
                    telemóvel.
                  </p>

                  {reference && (
                    <p className="mt-2 font-mono text-xs text-slate-400">Referência: {reference}</p>
                  )}

                  {payError && (
                    <p
                      role="alert"
                      className="mx-auto mt-4 max-w-sm rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                    >
                      {payError}
                    </p>
                  )}

                  {pollStatusMsg && !payError && (
                    <p
                      role="status"
                      className="mx-auto mt-4 max-w-sm rounded-xl border border-[#5A67F5]/20 bg-[#5A67F5]/[0.05] px-3.5 py-2.5 text-xs font-medium text-[#4654EB]"
                    >
                      {pollStatusMsg}
                    </p>
                  )}

                  <div className="mx-auto mt-5 max-w-sm rounded-2xl border border-slate-200 bg-[#F6F7FC] p-4 text-left">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Passos no seu telemóvel
                    </p>
                    <ol className="mt-2.5 space-y-2 text-xs text-slate-600">
                      <li className="flex items-start gap-2.5">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#5A67F5] text-[10px] font-bold text-white">
                          1
                        </span>
                        <span>
                          Desbloqueie o ecrã e aguarde a janela USSD do {methodLabel(method)}.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#5A67F5] text-[10px] font-bold text-white">
                          2
                        </span>
                        <span>
                          Confirme o valor exato de{" "}
                          <strong className="text-slate-900 tabular-nums">{formatMT(total)}</strong>{" "}
                          com o seu <strong>PIN</strong>.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#5A67F5] text-[10px] font-bold text-white">
                          3
                        </span>
                        <span>
                          A confirmação atualiza automaticamente em segundos assim que aprovar.
                        </span>
                      </li>
                    </ol>
                  </div>

                  {resendNotice && (
                    <p
                      role="status"
                      className="mx-auto mt-4 max-w-sm rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"
                    >
                      {resendNotice}
                    </p>
                  )}

                  <div className="mx-auto mt-5 flex max-w-sm flex-wrap items-center justify-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => void resendUssd()}
                      disabled={resendCooldown > 0}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#5A67F5] hover:underline disabled:text-slate-400 disabled:no-underline"
                    >
                      <RefreshCw size={13} />
                      <span>
                        {resendCooldown > 0
                          ? `Reenviar notificação (${resendCooldown}s)`
                          : "Reenviar notificação USSD"}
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
                  <span>{checkingNow ? "A verificar…" : "Verificar confirmação"}</span>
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
