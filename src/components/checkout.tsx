import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  ImagePlus,
  Loader2,
  MapPin,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  Smartphone,
  Truck,
  User,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { useCatalog } from "@/components/catalog-provider";
import { WhatsAppIcon } from "@/components/brand-icons";
import type { CheckoutItem, PayMethod } from "@/lib/checkout";
import {
  formatMT,
  leadTime,
  makeReference,
  methodLabel,
  methodLogo,
  orderTimestamp,
} from "@/lib/checkout";
import { gameIdField, isGiftCard as isGiftCardGroup } from "@/lib/game-ids";
import { paymentMethodFields } from "@/lib/settings";
import {
  OTHER_BAIRRO,
  PROVINCES,
  STANDARD_SHIPPING_MT,
  bairrosFor,
  districtsFor,
  isFreeShipping,
  shippingFor,
} from "@/lib/mozambique";
import { createOrder, uploadProof } from "@/lib/db";
import { parseMT } from "@/lib/format";
import { PHONE_DIGITS, isPhoneComplete, normalizePhone, phoneHint } from "@/lib/phone";
import { cn } from "@/lib/utils";

type Step = "form" | "preparing" | "payment" | "sending" | "done";

const STEP_INDEX: Record<Step, number> = { form: 0, preparing: 1, payment: 1, sending: 2, done: 2 };

const fieldClass =
  "h-11 w-full rounded-md border border-input bg-surface px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25";

const selectClass = cn(fieldClass, "cursor-pointer appearance-none pr-9");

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
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}

function Section({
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
    <section className="rounded-xl border border-border bg-surface">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="grid size-7 place-items-center rounded-md bg-primary/12 text-primary">
          {icon}
        </span>
        <h3 className="text-sm font-semibold">{title}</h3>
        {hint && <span className="ml-auto text-[11px] text-muted-foreground">{hint}</span>}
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
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-muted-foreground">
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
  free,
}: {
  label: string;
  value: string;
  strong?: boolean;
  free?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span
        className={cn(
          "text-sm",
          strong ? "font-semibold text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "font-mono",
          strong ? "text-base font-bold text-foreground" : "text-sm text-foreground",
          free && "text-[#0f9d58]",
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
  const { payment } = useCatalog();
  const [step, setStep] = useState<Step>("form");
  const [qty, setQty] = useState(1);
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [bairro, setBairro] = useState("");
  const [otherBairro, setOtherBairro] = useState("");
  const [phone, setPhone] = useState("");
  const [buyerNameInput, setBuyerNameInput] = useState("");
  const [buyerEmailInput, setBuyerEmailInput] = useState("");
  const [method, setMethod] = useState<PayMethod | "">("");
  const pay = paymentMethodFields(payment, method === "emola" ? "emola" : "mpesa");
  const [gameId, setGameId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [proofText, setProofText] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  // Mostra os avisos de prova obrigatória só depois da 1ª tentativa de concluir.
  const [proofAttempted, setProofAttempted] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [placedAt, setPlacedAt] = useState("");
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  // Reset a cada abertura/novo item.
  useEffect(() => {
    if (!open) return;
    setStep("form");
    setQty(1);
    setProvince("");
    setDistrict("");
    setBairro("");
    setOtherBairro("");
    setPhone("");
    setBuyerNameInput("");
    setBuyerEmailInput("");
    setMethod("");
    setGameId("");
    setZoneId("");
    setProofText("");
    setProofFile(null);
    setProofAttempted(false);
    setSaveError(null);
    setReference("");
    setPlacedAt("");
    setCopied(false);
    return () => window.clearTimeout(timer.current);
  }, [open, item]);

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
  const phoneOk = isPhoneComplete(phone);
  const phoneError = phoneHint(phone);
  const hasAccount = Boolean(profile ?? user);
  const typedName = buyerNameInput.trim();
  const typedEmail = buyerEmailInput.trim();
  const nameOk = hasAccount || typedName.length >= 2;
  const emailOk = hasAccount || typedEmail === "" || /.+@.+\..+/.test(typedEmail);
  const gameIdOk = !gameIdFieldSpec || gameId.trim().length > 0;
  const zoneOk = !gameIdFieldSpec?.second || zoneId.trim().length > 0;
  const locationOk =
    !needsShipping ||
    (province !== "" &&
      district !== "" &&
      bairro !== "" &&
      (!needsBairro || otherBairro.trim().length > 0));
  const formOk = phoneOk && gameIdOk && zoneOk && locationOk && method !== "" && nameOk && emailOk;

  // Confirmação do pagamento: a mensagem E o print são obrigatórios para concluir.
  const proofTextOk = proofText.trim().length >= 4;
  const proofFileOk = proofFile !== null;
  const proofOk = proofTextOk && proofFileOk;

  const close = (next: boolean) => {
    window.clearTimeout(timer.current);
    onOpenChange(next);
  };

  const startPreparing = () => {
    if (!formOk) return;
    setStep("preparing");
    timer.current = window.setTimeout(() => setStep("payment"), 1800);
  };

  const finish = () => {
    if (!proofOk) {
      setProofAttempted(true);
      return;
    }
    setStep("sending");
    timer.current = window.setTimeout(() => {
      void placeOrder();
    }, 1600);
  };

  const placeOrder = async () => {
    const ref = makeReference();
    if (!item) return;
    const proofImageUrl = proofFile ? await uploadProof(proofFile, ref) : null;
    const kind =
      item.kind === "product" ? "produto" : item.kind === "recharge" ? "recarga" : "conta";
    const result = await createOrder({
      userId: user?.id ?? null,
      ref,
      kind,
      item: {
        id: item.id,
        name: item.name,
        subtitle: item.subtitle,
        image: item.image,
      },
      qty,
      unitPrice,
      freight: needsShipping ? shipping : 0,
      amount: total,
      buyerName:
        profile?.full_name ??
        (user?.user_metadata?.["full_name"] as string | undefined) ??
        (typedName || null),
      buyerEmail: profile?.email ?? user?.email ?? (typedEmail || null),
      buyerPhone: `258${phone}`,
      province: needsShipping ? province : undefined,
      district: needsShipping ? district : undefined,
      neighbourhood: needsShipping ? (needsBairro ? otherBairro : bairro) : undefined,
      gameId: gameIdFieldSpec && gameId ? gameId : undefined,
      zoneId: gameIdFieldSpec?.second && zoneId ? zoneId : undefined,
      paymentMethod: methodLabel(method as PayMethod),
      proofMessage: proofText.trim() ? proofText.trim() : undefined,
      proofFileName: proofFile?.name,
      proofImageUrl: proofImageUrl ?? undefined,
    });
    if (!result.ok) {
      console.error("alpha: não foi possível criar o pedido", result.error);
      setSaveError("não foi possível guardar o pedido");
    }
    setReference(ref);
    setPlacedAt(orderTimestamp());
    setStep("done");
  };

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(pay.number.replace(/\s/g, ""));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  if (!item) return null;

  const itemName = item.name;
  const doneRows: [string, string][] = [
    ["Data", placedAt],
    ["Artigo", `${itemName}${qty > 1 ? ` × ${qty}` : ""}`],
    ["Método", methodLabel(method as PayMethod)],
    ...(needsShipping
      ? ([
          [
            "Entrega",
            `${bairro === OTHER_BAIRRO ? otherBairro : bairro}, ${district}, ${province}`,
          ],
          ["Frete", isFreeShipping(province, district) ? "Grátis" : formatMT(shipping)],
        ] as [string, string][])
      : []),
    ...(item.kind === "recharge" && gameIdFieldSpec && gameId
      ? ([["Conta de jogo", gameId]] as [string, string][])
      : []),
    ["Previsão", `em ${leadTime(item.kind)}`],
    ["Total", formatMT(total)],
  ];
  const previewImage = item.kind === "recharge" ? null : item.image;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={close}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />

        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-background outline-none",
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-[min(880px,calc(100dvh-2rem))] sm:w-[min(calc(100%-2rem),46rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none",
          )}
        >
          <DialogPrimitive.Title className="sr-only">Finalizar compra</DialogPrimitive.Title>

          {/* Cabeçalho */}
          <header className="flex shrink-0 items-center gap-3 border-b border-border bg-background px-4 py-3 sm:rounded-t-2xl">
            {step === "payment" || step === "sending" || step === "done" ? (
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/12 text-primary">
                <ShieldCheck size={18} />
              </span>
            ) : (
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/12 text-primary">
                <Package size={18} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[15px] font-semibold">
                {step === "done"
                  ? "Pedido enviado"
                  : step === "payment"
                    ? "Pagamento"
                    : "Finalizar compra"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">{itemName}</p>
            </div>

            {/* Indicador de passos */}
            <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              {["Detalhes", "Pagamento", "Confirmação"].map((label, index) => (
                <span key={label} className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "size-2 rounded-full transition-colors",
                      index <= STEP_INDEX[step] ? "bg-primary" : "bg-border",
                    )}
                  />
                  <span
                    className={cn(
                      "text-[10px] font-medium uppercase tracking-wide",
                      index === STEP_INDEX[step] ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {label}
                  </span>
                  {index < 2 && <span className="mx-1 h-px w-5 bg-border" />}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={() => close(false)}
              aria-label="Fechar checkout"
              className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <X size={18} />
            </button>
          </header>

          {/* Barra de passos (mobile) */}
          <div className="flex shrink-0 items-center gap-1.5 border-b border-border px-4 py-2 sm:hidden">
            {["Detalhes", "Pagamento", "Confirmação"].map((label, index) => (
              <span key={label} className="flex flex-1 items-center gap-1.5">
                <span
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    index <= STEP_INDEX[step] ? "bg-primary" : "bg-border",
                  )}
                />
                {index === STEP_INDEX[step] && (
                  <span className="text-[10px] font-medium uppercase tracking-wide text-foreground">
                    {label}
                  </span>
                )}
              </span>
            ))}
          </div>

          {/* Corpo */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background">
            {step === "form" && (
              <div className="space-y-4 p-4 sm:p-5">
                {/* Resumo do pedido */}
                <section className="overflow-hidden rounded-xl border border-border bg-surface">
                  <div className="flex flex-wrap items-start gap-3 p-4">
                    <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-background">
                      {previewImage ? (
                        <img src={previewImage} alt="" className="size-full object-cover" />
                      ) : item.kind === "recharge" ? (
                        <Smartphone size={22} className="text-primary" />
                      ) : (
                        <User size={22} className="text-primary" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1 basis-36">
                      <p className="truncate font-display text-sm font-semibold">{itemName}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {item.subtitle ?? item.detail ?? item.kind}
                      </p>
                      <p className="mt-1 font-mono text-sm font-semibold text-primary">
                        {formatMT(unitPrice)}
                        {item.kind !== "account" && (
                          <>
                            {" "}
                            <span className="whitespace-nowrap font-normal text-muted-foreground">
                              / unidade
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    {item.kind !== "account" && (
                      <div className="ml-auto flex shrink-0 items-center gap-1 rounded-lg border border-border bg-background p-1">
                        <button
                          type="button"
                          onClick={() => setQty((value) => Math.max(1, value - 1))}
                          disabled={qty <= 1}
                          aria-label="Diminuir quantidade"
                          className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 disabled:opacity-40"
                        >
                          <Minus size={15} />
                        </button>
                        <span className="w-7 text-center font-mono text-sm font-semibold">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty((value) => Math.min(20, value + 1))}
                          disabled={qty >= 20}
                          aria-label="Aumentar quantidade"
                          className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 disabled:opacity-40"
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 border-t border-border bg-background/60 px-4 py-3">
                    <SummaryRow
                      label={qty > 1 ? `Subtotal · ${qty} × ${formatMT(unitPrice)}` : "Subtotal"}
                      value={formatMT(subtotal)}
                    />
                    {needsShipping && (
                      <SummaryRow
                        label={`Frete · ${province || district ? `${province} / ${district}` : "escolhe a localização"}`}
                        value={
                          !shippingKnown
                            ? "—"
                            : isFreeShipping(province, district)
                              ? "Grátis"
                              : formatMT(shipping)
                        }
                        free={shippingKnown && isFreeShipping(province, district)}
                      />
                    )}
                    <div className="border-t border-border pt-2">
                      <SummaryRow label="Total a pagar" value={formatMT(total)} strong />
                    </div>
                  </div>
                </section>

                {/* Recarga: identificação da conta de jogo */}
                {item.kind === "recharge" && (
                  <Section
                    title={isGiftCard ? "Entrega do gift card" : "Conta de destino"}
                    icon={<User size={15} />}
                    hint={isGiftCard ? "digital" : item.subtitle}
                  >
                    {isGiftCard ? (
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        Não é preciso nenhum ID: o código do gift card é entregue na tua conta
                        depois da confirmação do pagamento.
                      </p>
                    ) : (
                      <>
                        {gameIdFieldSpec && (
                          <>
                            <Labeled label={gameIdFieldSpec.label} htmlFor="co-game-id">
                              <input
                                id="co-game-id"
                                value={gameId}
                                onChange={(event) => setGameId(event.target.value.slice(0, 24))}
                                placeholder={gameIdFieldSpec.placeholder}
                                inputMode={gameIdFieldSpec.prefix ? "text" : "numeric"}
                                maxLength={24}
                                className={fieldClass}
                              />
                            </Labeled>
                            <p className="-mt-1 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                              <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-primary/12 text-[9px] font-bold text-primary">
                                i
                              </span>
                              {gameIdFieldSpec.hint}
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
                                <p className="-mt-1 text-[11px] leading-relaxed text-muted-foreground">
                                  {gameIdFieldSpec.second.hint}
                                </p>
                              </>
                            )}
                          </>
                        )}
                        {!gameIdFieldSpec && (
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            Indica o identificador da conta de jogo no campo abaixo — a entrega é
                            feita directamente na tua conta.
                          </p>
                        )}
                      </>
                    )}
                  </Section>
                )}

                {/* Produto: localização + frete */}
                {needsShipping && (
                  <Section
                    title="Localização de entrega"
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
                          placeholder="Escolhe a província"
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
                          placeholder={
                            province ? "Escolhe o distrito" : "Escolhe primeiro a província"
                          }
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
                        placeholder={district ? "Escolhe o bairro" : "Escolhe primeiro o distrito"}
                      />
                    </Labeled>

                    {needsBairro && (
                      <Labeled label="Nome do bairro" htmlFor="co-other-bairro">
                        <input
                          id="co-other-bairro"
                          value={otherBairro}
                          onChange={(event) => setOtherBairro(event.target.value.slice(0, 40))}
                          maxLength={40}
                          placeholder="Escreve o bairro"
                          className={fieldClass}
                        />
                      </Labeled>
                    )}

                    <div className="flex items-start gap-2.5 rounded-lg border border-border bg-background px-3 py-2.5">
                      <Truck
                        size={16}
                        className="mt-0.5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 text-xs leading-relaxed text-muted-foreground">
                        <p className="font-medium text-foreground">
                          {isFreeShipping(province, district)
                            ? "Frete grátis para Nampula"
                            : "Entrega em todo o país"}
                        </p>
                        <p className="mt-0.5">
                          {province && district
                            ? isFreeShipping(province, district)
                              ? "Cidade e distrito de Nampula não pagam frete."
                              : `Frete de ${formatMT(STANDARD_SHIPPING_MT)} para ${district}, ${province}. Entrega em ${leadTime("product")}.`
                            : `Nampula cidade/distrito: frete grátis. Resto do país: ${formatMT(STANDARD_SHIPPING_MT)}. Entrega em ${leadTime("product")}.`}
                        </p>
                      </div>
                    </div>
                  </Section>
                )}

                {/* Contacto */}
                <Section
                  title={needsShipping ? "Contacto e WhatsApp" : "O teu WhatsApp"}
                  icon={<Smartphone size={15} />}
                >
                  {!hasAccount && (
                    <>
                      <Labeled label="Nome completo" htmlFor="co-name">
                        <input
                          id="co-name"
                          value={buyerNameInput}
                          onChange={(event) => setBuyerNameInput(event.target.value)}
                          autoComplete="name"
                          maxLength={80}
                          placeholder="Ex.: Nélia Cossa"
                          aria-invalid={buyerNameInput.length > 0 && !nameOk}
                          className={fieldClass}
                        />
                      </Labeled>
                      <Labeled label="Email" htmlFor="co-email">
                        <input
                          id="co-email"
                          value={buyerEmailInput}
                          onChange={(event) => setBuyerEmailInput(event.target.value)}
                          type="email"
                          autoComplete="email"
                          maxLength={120}
                          placeholder="Para ficares com o recibo da compra"
                          aria-invalid={buyerEmailInput.length > 0 && !emailOk}
                          className={fieldClass}
                        />
                      </Labeled>
                    </>
                  )}
                  <Labeled label="Número do WhatsApp" htmlFor="co-phone">
                    <input
                      id="co-phone"
                      value={phone}
                      onChange={(event) => setPhone(normalizePhone(event.target.value))}
                      inputMode="numeric"
                      autoComplete="tel"
                      maxLength={PHONE_DIGITS}
                      placeholder="84 123 4567"
                      aria-invalid={!phoneOk && phone.length > 0}
                      aria-describedby="co-phone-error"
                      className={cn(
                        fieldClass,
                        !phoneOk &&
                          phone.length > 0 &&
                          "border-destructive focus:border-destructive focus:ring-destructive/25",
                      )}
                    />
                    {!phoneOk && phone.length > 0 && (
                      <p
                        id="co-phone-error"
                        role="alert"
                        className="mt-1.5 text-xs font-medium leading-snug text-destructive"
                      >
                        {phoneError}
                      </p>
                    )}
                  </Labeled>
                  <p className="-mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    Usa o número do WhatsApp com que vais enviar o dinheiro — é com ele que
                    conferimos a transferência.
                  </p>
                </Section>

                {/* Método de pagamento */}
                <Section title="Método de pagamento" icon={<CreditCard size={15} />}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(["mpesa", "emola"] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setMethod(option)}
                        aria-pressed={method === option}
                        className={cn(
                          "flex min-w-0 items-center gap-3 rounded-lg border p-3 text-left transition-all",
                          method === option
                            ? "border-primary bg-primary/6 ring-2 ring-primary/30"
                            : "border-border bg-background hover:border-primary/50",
                        )}
                      >
                        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-white p-1">
                          <img
                            src={methodLogo(option)}
                            alt=""
                            className="size-full object-contain"
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {methodLabel(option)}
                          </span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {option === "mpesa"
                              ? "Vodacom · transferência imediata"
                              : "e-Mola · transferência imediata"}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors",
                            method === option ? "border-primary bg-primary" : "border-border",
                          )}
                        >
                          {method === option && (
                            <Check size={12} strokeWidth={3} className="text-primary-foreground" />
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                </Section>
              </div>
            )}

            {(step === "preparing" || step === "sending") && (
              <div className="grid min-h-full place-items-center px-6 py-16">
                <div className="text-center">
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary/10">
                    <Loader2 size={30} className="animate-spin text-primary" />
                  </span>
                  <p className="mt-5 font-display text-lg font-semibold">
                    {step === "preparing" ? "A preparar o pagamento…" : "A registar o teu pedido…"}
                  </p>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                    {step === "preparing"
                      ? "Estamos a gerar o número de destino e a travar o valor do pedido."
                      : "Só falta um instante — a confirmar a transferência e a emitir o código de referência."}
                  </p>
                </div>
              </div>
            )}

            {step === "payment" && (
              <div className="space-y-4 p-4 sm:p-5">
                <section className="overflow-hidden rounded-xl border border-primary/30 bg-primary/5">
                  <div className="flex items-center gap-3 border-b border-primary/20 px-4 py-3">
                    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-white p-1">
                      <img
                        src={methodLogo(method as PayMethod)}
                        alt=""
                        className="size-full object-contain"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        Envia por {methodLabel(method as PayMethod)}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {method === "mpesa"
                          ? "Menu *150# → Enviar dinheiro"
                          : "Menu *150# → Transferências"}
                      </p>
                    </div>
                    <span className="rounded-full bg-primary px-2.5 py-1 font-mono text-xs font-bold text-primary-foreground">
                      {formatMT(total)}
                    </span>
                  </div>

                  <div className="space-y-3 p-4">
                    <div className="rounded-lg border border-border bg-background p-3">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        Número que recebe o pagamento
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="min-w-0 flex-1 break-all font-mono text-lg font-bold sm:text-xl">
                          {pay.number}
                        </span>
                        <button
                          type="button"
                          onClick={copyNumber}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-primary/60"
                        >
                          {copied ? (
                            <Check size={13} className="text-[#0f9d58]" />
                          ) : (
                            <Copy size={13} />
                          )}
                          {copied ? "Copiado" : "Copiar"}
                        </button>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Titular: <span className="font-semibold text-foreground">{pay.holder}</span>
                      </p>
                    </div>

                    <div className="grid gap-2.5">
                      {[
                        `Abre o ${methodLabel(method as PayMethod)} no teu telemóvel.`,
                        `Transfere exactamente ${formatMT(total)} para ${pay.number}.`,
                        `Cola a mensagem de confirmação e envia o print da transferência — os dois são obrigatórios.`,
                      ].map((text, index) => (
                        <div key={text} className="flex items-start gap-2.5">
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/12 font-mono text-[11px] font-bold text-primary">
                            {index + 1}
                          </span>
                          <p className="text-sm leading-snug text-muted-foreground">{text}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-start gap-2.5 rounded-lg border border-border bg-background px-3 py-2.5">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-accent/15 text-accent">
                        <ShieldCheck size={13} />
                      </span>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {item.kind === "product"
                          ? `Depois de confirmarmos, a encomenda é preparada e chega em ${leadTime("product")}.`
                          : `Depois de confirmarmos, a recarga é activada em ${leadTime("recharge")} e aparece na tua conta.`}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="rounded-xl border border-border bg-surface">
                  <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                    <span className="grid size-7 place-items-center rounded-md bg-primary/12 text-primary">
                      <ImagePlus size={15} />
                    </span>
                    <h3 className="text-sm font-semibold">Confirmação da transferência</h3>
                    <span className="ml-auto text-[11px] text-muted-foreground">obrigatório</span>
                  </div>
                  <div className="space-y-3 p-4">
                    <Labeled label="Mensagem de confirmação (SMS/SSD do banco)" htmlFor="co-proof">
                      <textarea
                        id="co-proof"
                        value={proofText}
                        onChange={(event) => setProofText(event.target.value.slice(0, 300))}
                        rows={3}
                        maxLength={300}
                        placeholder={"Ex.: Enviaste 1.470 MT para YINA JOAO. Ref: 8849201."}
                        className={cn(
                          "w-full resize-none rounded-md border border-input bg-surface px-3 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25",
                          proofAttempted &&
                            !proofTextOk &&
                            "border-destructive/70 focus:border-destructive focus:ring-destructive/25",
                        )}
                      />
                      {proofAttempted && !proofTextOk && (
                        <p
                          role="alert"
                          className="text-xs font-medium leading-snug text-destructive"
                        >
                          Escreve a mensagem de confirmação do pagamento.
                        </p>
                      )}
                    </Labeled>

                    <label
                      htmlFor="co-shot"
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-border bg-background px-3 py-3 transition-colors hover:border-primary/60",
                        proofFile && "border-solid border-primary/50 bg-primary/5",
                        proofAttempted && !proofFileOk && "border-destructive/60",
                      )}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-2 text-muted-foreground">
                        <ImagePlus size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {proofFile?.name || "Enviar screenshot"}
                        </span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {proofFile
                            ? "Anexo pronto a enviar"
                            : "PNG ou JPG da transferência feita"}
                        </span>
                      </span>
                      <input
                        id="co-shot"
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) => setProofFile(event.target.files?.[0] ?? null)}
                      />
                    </label>
                    {proofAttempted && !proofFileOk && (
                      <p role="alert" className="text-xs font-medium leading-snug text-destructive">
                        Envia o screenshot do comprovativo.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            )}

            {step === "done" && reference && (
              <div className="p-4 sm:p-5">
                <div className="text-center">
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#0f9d58]/12">
                    <Check size={34} strokeWidth={3} className="text-[#0f9d58]" />
                  </span>
                  <h2 className="mt-4 font-display text-xl font-bold">Pedido enviado</h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                    {item.kind === "account"
                      ? "Recebemos o teu pedido. Se o pagamento for feito de forma correcta, os dados da conta — passe, email e email de recuperação — serão enviados para o teu WhatsApp."
                      : "Recebemos o teu pedido. A equipa confirma a transferência e recebe uma notificação assim que o pagamento entrar."}
                  </p>
                  {item.kind === "account" && (
                    <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                      A equipa AlphaGamer está disponível para te atender a qualquer momento.
                    </p>
                  )}
                </div>

                <div className="mt-5 overflow-hidden rounded-xl border border-border bg-surface">
                  <div className="border-b border-border bg-primary/5 px-4 py-3.5 text-center">
                    <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
                      Código de referência
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold tracking-wide">{reference}</p>
                  </div>
                  <dl className="divide-y divide-border">
                    {doneRows.map(([label, value]) => (
                      <div
                        key={label}
                        className="flex items-start justify-between gap-4 px-4 py-2.5"
                      >
                        <dt className="shrink-0 text-xs text-muted-foreground">{label}</dt>
                        <dd className="min-w-0 break-words text-right text-sm font-medium">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {saveError && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2.5">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-amber-400/20 text-[11px] font-bold text-amber-500">
                      !
                    </span>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      O pedido não foi registado automaticamente. Guarda o código de referência e
                      fala connosco no WhatsApp para não perderes o pedido.
                    </p>
                  </div>
                )}

                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-border bg-background px-3 py-2.5">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
                    <WhatsAppIcon size={12} />
                  </span>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Guarda o código{" "}
                    <span className="font-mono font-semibold text-foreground">{reference}</span>.
                    Com ele consegues perguntar o estado do pedido no suporte.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Rodapé */}
          <footer
            className="shrink-0 border-t border-border bg-background/95 backdrop-blur sm:rounded-b-2xl"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          >
            <div className="flex items-center gap-3 px-4 pt-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {step === "form" ? "Total com frete" : step === "done" ? "Pago com" : "Total"}
                </p>
                <p className="font-display text-xl font-bold leading-none">{formatMT(total)}</p>
              </div>

              {step === "form" && (
                <button
                  type="button"
                  onClick={startPreparing}
                  disabled={!formOk}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-45"
                >
                  Prosseguir
                  <ArrowRight />
                </button>
              )}

              {step === "payment" && (
                <button
                  type="button"
                  onClick={finish}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Continuar
                  <ArrowRight />
                </button>
              )}

              {step === "done" && (
                <button
                  type="button"
                  onClick={() => close(false)}
                  className="inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Concluir
                </button>
              )}

              {(step === "preparing" || step === "sending") && (
                <span className="inline-flex h-11 shrink-0 items-center gap-2 rounded-md bg-primary/60 px-5 text-sm font-semibold text-primary-foreground">
                  <Loader2 size={16} className="animate-spin" /> A processar…
                </span>
              )}
            </div>

            {step === "form" && (
              <p
                className={cn(
                  "px-4 pt-2 text-[11px] leading-snug sm:px-5",
                  !formOk && !phoneOk ? "font-medium text-destructive" : "text-muted-foreground",
                )}
              >
                {formOk
                  ? method
                    ? `Vais pagar com ${methodLabel(method)}.`
                    : "Escolhe o método de pagamento para continuares."
                  : !phoneOk
                    ? phoneError
                    : !gameIdOk || !zoneOk
                      ? "Falta o identificador da conta de jogo."
                      : !locationOk
                        ? "Completa a localização de entrega."
                        : !nameOk
                          ? "Escreve o teu nome completo."
                          : !emailOk
                            ? "O email não parece válido."
                            : "Completa os campos obrigatórios."}
              </p>
            )}
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ArrowRight() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
