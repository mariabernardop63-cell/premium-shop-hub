import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Check, Truck } from "lucide-react";
import { useEffect } from "react";
import { BuyBar } from "@/components/buy-bar";
import { ProductPhoto } from "@/components/product-photo";
import { useChrome } from "@/components/chrome-context";
import { useCatalog } from "@/components/catalog-provider";

export const Route = createFileRoute("/loja/$productId")({
  head: () => ({
    meta: [
      { title: "Detalhes do produto — AlphaGamer" },
      { name: "description", content: "Consulta a descrição, recursos e especificações." },
    ],
  }),
  component: ProductDetailsPage,
});

function ProductDetailsPage() {
  return <ProductDetails />;
}

function ProductDetails() {
  const { productId } = Route.useParams();
  const { openChat, openCheckout, setBuyBar } = useChrome();
  const { phones } = useCatalog();
  const phone = phones.find((entry) => entry.id === productId);

  useEffect(() => {
    setBuyBar(true);
    return () => setBuyBar(false);
  }, [setBuyBar]);

  if (!phone) {
    return (
      <>
        <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
          <p className="font-display text-3xl font-bold">Produto não encontrado</p>
          <p className="mt-3 text-muted-foreground">Este telemóvel já não está em stock.</p>
          <Link
            to="/loja"
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <ArrowLeft size={16} /> Ver a loja
          </Link>
        </div>
      </>
    );
  }

  const photos = phone.gallery ?? [];

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 pb-32 sm:px-6 sm:py-10 sm:pb-28">
        <Link
          to="/loja"
          className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft size={14} /> Voltar à loja
        </Link>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <section aria-label="Fotos do produto">
            <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-surface-2">
              <ProductPhoto src={phone.image} alt={`${phone.name}, telemóvel à venda`} />
            </div>
            {photos.length > 0 && (
              <div className="mt-3 grid grid-cols-4 gap-3">
                {photos.map((photo, index) => (
                  <div
                    key={`${photo}-${index}`}
                    className="relative aspect-[4/3] overflow-hidden rounded-lg border border-border bg-surface"
                  >
                    <ProductPhoto src={photo} alt={`${phone.name}, vista ${index + 2}`} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="min-w-0">
            <span className="rounded-md bg-primary/15 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-accent">
              {phone.brand} · {phone.detail}
            </span>

            <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">{phone.name}</h1>
            <p className="mt-3 text-muted-foreground">{phone.description}</p>

            <div className="mt-6 rounded-lg border border-border bg-surface">
              <p className="border-b border-border px-4 py-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                Especificações
              </p>
              <dl className="divide-y divide-border">
                {phone.specs.map((spec) => (
                  <div
                    key={spec.label}
                    className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
                  >
                    <dt className="text-muted-foreground">{spec.label}</dt>
                    <dd className="text-right font-medium">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-6 rounded-lg border border-border bg-surface p-4">
              <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                Recursos
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {phone.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  Preço
                </p>
                <p className="font-display text-3xl font-bold">{phone.price}</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  onClick={() =>
                    openCheckout({
                      kind: "product",
                      id: phone.id,
                      name: phone.name,
                      price: phone.price,
                      image: phone.image,
                      subtitle: `${phone.brand} · ${phone.detail}`,
                      detail: phone.detail,
                    })
                  }
                  className="rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Comprar
                </button>
                <button
                  onClick={() => openChat()}
                  className="rounded-md border border-border bg-background px-5 py-3 text-sm font-medium transition-colors hover:border-primary/60"
                >
                  Falar no chat
                </button>
              </div>
            </div>

            <p className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              <Truck size={13} aria-hidden="true" /> Entrega para todas as províncias e distritos
            </p>
          </section>
        </div>
      </div>

      <BuyBar
        eyebrow={`${phone.name} · ${phone.condition === "2mao" ? "2ª mão" : "novo"}`}
        price={phone.price}
      >
        <button
          onClick={() => openChat()}
          className="rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium transition-colors hover:border-primary/60 sm:px-5 sm:py-3"
        >
          <span className="hidden sm:inline">Falar no chat</span>
          <span className="sm:hidden">Chat</span>
        </button>
        <button
          onClick={() =>
            openCheckout({
              kind: "product",
              id: phone.id,
              name: phone.name,
              price: phone.price,
              image: phone.image,
              subtitle: `${phone.brand} · ${phone.detail}`,
              detail: phone.detail,
            })
          }
          className="rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:px-5 sm:py-3"
        >
          Comprar
        </button>
      </BuyBar>
    </>
  );
}
