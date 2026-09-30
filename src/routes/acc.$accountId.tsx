import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Calendar, Check, MapPin, Shield, Star, User } from "lucide-react";
import { useEffect } from "react";
import { BuyBar } from "@/components/buy-bar";
import { useChrome } from "@/components/chrome-context";
import { useCatalog } from "@/components/catalog-provider";

export const Route = createFileRoute("/acc/$accountId")({
  head: () => ({
    meta: [
      { title: "Detalhes da conta — AlphaGamer" },
      { name: "description", content: "Consulta o nível, a data de criação e as fotos da conta." },
    ],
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
  const account = accounts.find((entry) => entry.id === accountId);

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

  const specs = [
    { icon: Star, label: "Nível", value: String(account.level) },
    { icon: Calendar, label: "Criada em", value: String(account.created) },
    { icon: MapPin, label: "Região", value: account.region },
    { icon: Shield, label: "Prime", value: account.prime },
    { icon: User, label: "Jogo", value: account.gameLabel },
    { icon: Check, label: "Estado", value: account.status },
  ];

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 pb-32 sm:px-6 sm:py-10 sm:pb-28">
        <Link
          to="/acc"
          className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft size={14} /> Voltar às contas
        </Link>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <section aria-label="Fotos da conta">
            <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-border bg-surface-2">
              <img
                src={account.image}
                alt={`${account.name}, print principal da conta ${account.gameLabel}`}
                className="absolute inset-0 size-full object-cover"
              />
              <span className="absolute left-3 top-3 rounded-md bg-black/70 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-white backdrop-blur">
                {account.gameLabel}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-3">
              {account.gallery.map((photo, index) => (
                <div
                  key={`${photo}-${index}`}
                  className="relative aspect-[4/3] overflow-hidden rounded-lg border border-border bg-surface"
                >
                  <img
                    src={photo}
                    alt={`${account.name}, foto ${index + 1}`}
                    className="absolute inset-0 size-full object-cover"
                  />
                </div>
              ))}
            </div>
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
            </div>

            <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">{account.name}</h1>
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
                <button
                  onClick={() => openChat()}
                  className="rounded-md border border-border bg-background px-5 py-3 text-sm font-medium transition-colors hover:border-primary/60"
                >
                  {sold ? "Perguntar por semelhantes" : "Falar no chat"}
                </button>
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
          onClick={() => openChat()}
          className="rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium transition-colors hover:border-primary/60 sm:px-5 sm:py-3"
        >
          <span className="hidden sm:inline">Falar no chat</span>
          <span className="sm:hidden">Chat</span>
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
    </>
  );
}
