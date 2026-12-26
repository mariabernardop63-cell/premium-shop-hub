import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Check, Star, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { BuyBar } from "@/components/buy-bar";
import { Gallery } from "@/components/gallery";
import { LikeButton } from "@/components/like-button";
import { ProductPhoto } from "@/components/product-photo";
import { ProtectedAvatar } from "@/components/protected-avatar";
import { useChrome } from "@/components/chrome-context";
import { useCatalog } from "@/components/catalog-provider";
import {
  fetchProductReviews,
  fetchProfilesByIds,
  fetchUserOrders,
  saveProductReview,
  type ProductReviewRow,
} from "@/lib/db";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/loja/$productId")({
  head: ({ params }) => ({
    meta: [
      { title: "Detalhes do produto — AlphaGamer" },
      { name: "description", content: "Consulta a descrição, recursos e especificações." },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/loja/${params.productId}` }],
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
  const { user, profile } = useAuth();
  const phone = phones.find((entry) => entry.id === productId);
  const [reviews, setReviews] = useState<ProductReviewRow[]>([]);
  const [reviewerProfiles, setReviewerProfiles] = useState<
    Record<string, { avatar_url: string | null }>
  >({});
  const [eligible, setEligible] = useState(false);
  const [myRating, setMyRating] = useState(3);
  const [myComment, setMyComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setBuyBar(true);
    return () => setBuyBar(false);
  }, [setBuyBar]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const rows = await fetchProductReviews(productId);
      if (!alive) return;
      if (rows) setReviews(rows);
      const briefs = await fetchProfilesByIds((rows ?? []).map((row) => row.user_id));
      if (!alive) return;
      setReviewerProfiles(
        Object.fromEntries(briefs.map((brief) => [brief.id, { avatar_url: brief.avatar_url }])),
      );
      const mine = rows?.find((row) => row.user_id === user?.id);
      setMyRating(mine?.rating ?? 3);
      setMyComment(mine?.comment ?? "");
      setNotice(null);
      if (user) {
        const orders = await fetchUserOrders(user.id);
        if (!alive) return;
        setEligible(
          Boolean(orders?.some((order) => order.kind === "produto" && order.item_id === productId)),
        );
      } else {
        setEligible(false);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [productId, user]);

  const submitReview = async () => {
    if (!user || busy) return;
    setBusy(true);
    setNotice(null);
    const result = await saveProductReview({
      productId,
      userId: user.id,
      userName: profile?.full_name?.trim() || profile?.email || "Cliente AlphaGamer",
      rating: myRating,
      comment: myComment,
    });
    setBusy(false);
    if (!result.ok) {
      setNotice(result.error ?? "Não foi possível guardar a avaliação.");
      return;
    }
    setNotice("Avaliação enviada. Obrigado!");
    const rows = await fetchProductReviews(productId);
    if (rows) setReviews(rows);
  };

  const average = reviews.length
    ? Math.round(reviews.reduce((sum, row) => sum + row.rating, 0) / reviews.length)
    : 3;

  const stars = (value: number, size = 15) =>
    [1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        size={size}
        className={star <= value ? "fill-accent text-accent" : "text-muted-foreground/40"}
      />
    ));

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

  return (
    <>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 pb-32 sm:px-6 sm:py-10 sm:pb-28 lg:px-10 xl:px-12">
        <Link
          to="/loja"
          className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft size={14} /> Voltar à loja
        </Link>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <section aria-label="Fotos do produto">
            <Gallery
              images={[phone.image, ...(phone.gallery ?? [])]}
              alt={`${phone.name}, telemóvel à venda`}
              title={phone.name}
              frameClassName="aspect-square"
              renderImage={(src, imageAlt) => <ProductPhoto src={src} alt={imageAlt} />}
            />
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

            <div className="mt-6 rounded-lg border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  Avaliações
                </p>
                <div className="flex items-center gap-1.5">
                  {stars(average)}
                  <span className="ml-1 text-xs text-muted-foreground">
                    {average} de 5 · {reviews.length}{" "}
                    {reviews.length === 1 ? "avaliação" : "avaliações"}
                  </span>
                </div>
              </div>

              {reviews.length > 0 ? (
                <ul className="mt-3 space-y-3">
                  {reviews.map((row) => (
                    <li
                      key={row.id}
                      className="border-t border-border pt-3 first:border-t-0 first:pt-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                          <ProtectedAvatar
                            name={row.user_name || "Cliente"}
                            src={reviewerProfiles[row.user_id]?.avatar_url ?? null}
                            size={26}
                          />
                          <span className="truncate">{row.user_name || "Cliente"}</span>
                        </span>
                        <span className="flex items-center gap-1">{stars(row.rating, 13)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {new Date(row.created_at).toLocaleDateString("pt-PT", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </p>
                      {row.comment && <p className="mt-1 text-sm">{row.comment}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  Ainda não há avaliações deste produto.
                </p>
              )}

              {eligible && user ? (
                <div className="mt-4 border-t border-border pt-4">
                  <p className="text-sm font-medium">Avaliar este produto</p>
                  <div className="mt-2 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setMyRating(star)}
                        aria-label={`Dar ${star} estrela${star > 1 ? "s" : ""}`}
                        className="p-0.5"
                      >
                        <Star
                          size={22}
                          className={
                            star <= myRating
                              ? "fill-accent text-accent"
                              : "text-muted-foreground/40 transition-colors hover:text-accent"
                          }
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={myComment}
                    onChange={(event) => setMyComment(event.target.value)}
                    rows={2}
                    placeholder="Comentário (opcional)"
                    className="mt-3 w-full rounded-md border border-input bg-surface px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                  <button
                    type="button"
                    onClick={() => void submitReview()}
                    disabled={busy}
                    className="mt-3 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-60"
                  >
                    {busy ? "A enviar…" : "Enviar avaliação"}
                  </button>
                  {notice && <p className="mt-2 text-xs text-accent">{notice}</p>}
                </div>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">
                  {user
                    ? "Só quem comprou este produto pode avaliar."
                    : "Entra na tua conta com uma compra deste produto para avaliares."}
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                    Preço
                  </p>
                  <LikeButton targetType="produto" targetId={phone.id} />
                </div>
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
