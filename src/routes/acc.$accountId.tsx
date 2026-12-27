import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Calendar, Check, Hash, Info, MapPin, Shield, Star, User } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { BuyBar } from "@/components/buy-bar";
import { Gallery } from "@/components/gallery";
import { LikeButton } from "@/components/like-button";
import { useChrome } from "@/components/chrome-context";
import { useCatalog } from "@/components/catalog-provider";
import { createNegotiation } from "@/lib/db";
import { SITE_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/acc/$accountId")({
  head: ({ params }) => ({
    meta: [
      { title: "Detalhes da conta — AlphaGamer" },
      { name: "description", content: "Consulta o nível, a data de criação e as fotos da conta." },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/acc/${params.accountId}` }],
  }),
  component: AccountDetailsPage,
});

function AccountDetailsPage() {
  return <AccountDetails />;
}

function AccountDetails() {
  const { accountId } = Route.useParams();
  const { openChat, openCheckout, setBuyBar } = useChrome();
  const { accounts } = useCatalog();
  const { user } = useAuth();
  const account = accounts.find((entry) => entry.id === accountId);
  const [negOpen, setNegOpen] = useState(false);
  const [negValue, setNegValue] = useState("");
  const [negWhats, setNegWhats] = useState("");
  const [negBusy, setNegBusy] = useState(false);
  const [negSent, setNegSent] = useState(false);
  const [negError, setNegError] = useState<string | null>(null);

  useEffect(() => {
    setBuyBar(true);
    return () => setBuyBar(false);
  }, [setBuyBar]);

  if (!account) {
    return (
      <>
        <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
          <p className="font-display text-3xl font-bold">Conta não encontrada</p>
          <p className="mt-3 text-muted-foreground">
            Esta conta já não está disponível no catálogo.
          </p>
          <Link
            to="/acc"
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <ArrowLeft size={16} /> Ver todas as contas
          </Link>
        </div>
      </>
    );
  }

  const sold = account.status.trim().toLowerCase() === "vendida";
  const negotiable = account.negotiable !== false;

  const specs = [
    { icon: Star, label: "Nível", value: String(account.level) },
    { icon: Calendar, label: "Criada em", value: String(account.created) },
    { icon: MapPin, label: "Região", value: account.region },
    { icon: Shield, label: "Prime", value: account.prime },
    { icon: User, label: "Jogo", value: account.gameLabel },
    { icon: Check, label: "Estado", value: account.status },
    ...(account.accountId.trim()
      ? [{ icon: Hash, label: "ID da conta", value: account.accountId.trim() }]
      : []),
  ];

  const openNegotiation = () => {
    setNegSent(false);
    setNegError(null);
    setNegOpen(true);
  };

  const submitNegotiation = async () => {
    const amount = Number(negValue.replace(",", "."));
    const digits = negWhats.replace(/\D/g, "");
    if (!(amount > 0)) {
      setNegError("Coloca o valor que queres oferecer.");
      return;
    }
    if (digits.length < 9) {
      setNegError("Coloca um número de WhatsApp válido.");
      return;
    }
    const whatsapp = digits.startsWith("258") ? digits : `258${digits}`;
    setNegBusy(true);
    setNegError(null);
    const result = await createNegotiation({
      accountId: account.id,
      accountName: account.name,
      offerAmount: amount,
      whatsapp,
      userId: user?.id ?? null,
    });
    setNegBusy(false);
    if (!result.ok) {
      setNegError(result.error ?? "Não foi possível enviar a proposta.");
      return;
    }
    setNegSent(true);
  };

  return (
    <>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 pb-32 sm:px-6 sm:py-10 sm:pb-28 lg:px-10 xl:px-12">
        <Link
          to="/acc"
          className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft size={14} /> Voltar às contas
        </Link>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <section aria-label="Fotos da conta">
            <Gallery
              images={[account.image, ...account.gallery]}
              alt={`${account.name}, fotos da conta ${account.gameLabel}`}
              title={account.name}
              badge={account.gameLabel}
              frameClassName="aspect-[16/10]"
            />
          </section>

          <section className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-primary/15 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-accent">
                {account.gameLabel}
              </span>
              <span
                className={
                  sold
                    ? "rounded-md bg-destructive/15 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-destructive"
                    : "rounded-md border border-border px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
                }
              >
                {sold ? "vendida" : account.status}
              </span>
              <LikeButton
                targetType="acc"
                targetId={account.id}
                className="ml-auto rounded-md border border-border px-2.5 py-1"
              />
            </div>

            <h1 className="mt-3 break-words font-display text-3xl font-bold leading-snug line-clamp-2 sm:text-4xl">
              {account.name}
            </h1>
            <p className="mt-2 text-muted-foreground">{account.description}</p>

            <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {specs.map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-lg border border-border bg-surface p-3.5">
                  <dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    <Icon size={12} aria-hidden="true" /> {label}
                  </dt>
                  <dd className="mt-1.5 font-display text-base font-semibold">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 rounded-lg border border-border bg-surface p-4">
              <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                O que vem incluído
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {account.highlights.map((highlight) => (
                  <li key={highlight} className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                    <span>{highlight}</span>
                  </li>
                ))}
                <li className="flex items-start gap-2">
                  <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                  <span>Apoio AlphaGamer até a conta estar na tua mão</span>
                </li>
              </ul>
            </div>

            {!negotiable && !sold && (
              <p className="mt-6 flex items-start gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 p-3.5 text-sm leading-relaxed text-amber-600 dark:text-amber-400">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                Esta conta não está disponível para negociação. Só pode ser comprada directamente.
              </p>
            )}

            <div className="mt-6 flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  Preço da conta
                </p>
                <p className="font-display text-3xl font-bold">{account.price}</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                {sold ? (
                  <span className="inline-flex items-center justify-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-5 py-3 text-sm font-semibold text-destructive">
                    Conta vendida
                  </span>
                ) : (
                  <button
                    onClick={() =>
                      openCheckout({
                        kind: "account",
                        id: account.id,
                        name: account.name,
                        price: account.price,
                        image: account.image,
                        subtitle: account.gameLabel,
                        detail: account.summary,
                      })
                    }
                    className="rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    Comprar conta
                  </button>
                )}
                {sold ? (
                  <button
                    onClick={() => openChat()}
                    className="rounded-md border border-border bg-background px-5 py-3 text-sm font-medium transition-colors hover:border-primary/60"
                  >
                    Perguntar por semelhantes
                  </button>
                ) : (
                  <button
                    onClick={openNegotiation}
                    className="rounded-md border border-border bg-background px-5 py-3 text-sm font-medium transition-colors hover:border-primary/60"
                  >
                    Negociar
                  </button>
                )}
              </div>
            </div>

            <p className="mt-3 font-mono text-[11px] text-muted-foreground">
              Entrega acompanhada · compra protegida · suporte no chat
            </p>
          </section>
        </div>
      </div>

      <BuyBar eyebrow={`${account.name} · ${account.gameLabel}`} price={account.price}>
        <button
          onClick={() => (sold ? openChat() : openNegotiation())}
          className="rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium transition-colors hover:border-primary/60 sm:px-5 sm:py-3"
        >
          <span className="hidden sm:inline">{sold ? "Falar no chat" : "Negociar"}</span>
          <span className="sm:hidden">{sold ? "Chat" : "Negociar"}</span>
        </button>
        <button
          disabled={sold}
          onClick={() =>
            openCheckout({
              kind: "account",
              id: account.id,
              name: account.name,
              price: account.price,
              image: account.image,
              subtitle: account.gameLabel,
              detail: account.summary,
            })
          }
          className="rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted-foreground/40 sm:px-5 sm:py-3"
        >
          {sold ? "Conta vendida" : "Comprar conta"}
        </button>
      </BuyBar>

      <DialogPrimitive.Root open={negOpen} onOpenChange={setNegOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />

          <DialogPrimitive.Content
            aria-describedby={undefined}
            className={cn(
              "fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-white text-slate-900 outline-none",
              "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[min(calc(100%-2rem),27rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:overflow-y-auto sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-[0_24px_60px_rgba(15,23,42,0.18)]",
              "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none",
            )}
          >
            <div className="flex-1 overflow-y-auto p-6">
              <DialogPrimitive.Title className="text-lg font-bold text-slate-900">
                {negSent
                  ? "Proposta enviada"
                  : !negotiable
                    ? "Negociação não disponível"
                    : `Negociar ${account.name}`}
              </DialogPrimitive.Title>

              {negSent ? (
                <>
                  <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-800">
                    A tua proposta chegou à equipa. Vamos contactar-te pelo teu WhatsApp assim que
                    possível.
                  </div>
                  <DialogPrimitive.Close asChild>
                    <button
                      type="button"
                      className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-2xl bg-[#5A67F5] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4956E4]"
                    >
                      Fechar
                    </button>
                  </DialogPrimitive.Close>
                </>
              ) : !negotiable ? (
                <>
                  <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-800">
                    <Info size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
                    <span>
                      Esta conta não está permitida para negociação. Só é possível fazer compra
                      direta.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNegOpen(false);
                      openCheckout({
                        kind: "account",
                        id: account.id,
                        name: account.name,
                        price: account.price,
                        image: account.image,
                        subtitle: account.gameLabel,
                        detail: account.summary,
                      });
                    }}
                    className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-2xl bg-[#5A67F5] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4956E4]"
                  >
                    Comprar conta
                  </button>
                  <DialogPrimitive.Close asChild>
                    <button
                      type="button"
                      className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                    >
                      Fechar
                    </button>
                  </DialogPrimitive.Close>
                </>
              ) : (
                <>
                  <p className="mt-1 text-sm text-slate-500">
                    Indica o valor que queres oferecer e o teu WhatsApp — a equipa responde-te
                    direto.
                  </p>

                  <div className="mt-4 space-y-3">
                    <div>
                      <label
                        htmlFor="neg-value"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Valor que queres oferecer (MT)
                      </label>
                      <input
                        id="neg-value"
                        inputMode="decimal"
                        value={negValue}
                        onChange={(event) => setNegValue(event.target.value)}
                        placeholder="Ex.: 450"
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] px-3.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#5A67F5] focus:bg-white focus:ring-2 focus:ring-[#5A67F5]/15"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="neg-phone"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        O teu WhatsApp
                      </label>
                      <input
                        id="neg-phone"
                        inputMode="tel"
                        value={negWhats}
                        onChange={(event) => setNegWhats(event.target.value)}
                        placeholder="84 123 4567"
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F7FC] px-3.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#5A67F5] focus:bg-white focus:ring-2 focus:ring-[#5A67F5]/15"
                      />
                    </div>
                  </div>

                  {negError && <p className="mt-3 text-xs font-medium text-rose-600">{negError}</p>}

                  <button
                    type="button"
                    onClick={() => void submitNegotiation()}
                    disabled={negBusy}
                    className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-2xl bg-[#5A67F5] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4956E4] disabled:pointer-events-none disabled:opacity-60"
                  >
                    {negBusy ? "A enviar…" : "Enviar proposta"}
                  </button>

                  <DialogPrimitive.Close asChild>
                    <button
                      type="button"
                      className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                    >
                      Cancelar
                    </button>
                  </DialogPrimitive.Close>
                </>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
