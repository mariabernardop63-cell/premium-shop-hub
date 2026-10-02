import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Coins, Gem, Gift } from "lucide-react";
import { FeaturedAccounts } from "@/components/featured-accounts";
import { HeroDiamond } from "@/components/hero-diamond";
import { HeroOffers } from "@/components/hero-offers";
import { LikeButton } from "@/components/like-button";
import { ProductPhoto } from "@/components/product-photo";
import { SellAccountButton } from "@/components/sell-account";
import { FAQ_ITEMS, SITE_URL } from "@/lib/seo";
import { useChrome } from "@/components/chrome-context";
import { useCatalog } from "@/components/catalog-provider";
import { PackageLabel } from "@/components/package-label";
import { games, packages, phoneCardImage } from "@/lib/catalog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AlphaGamer — Recargas, contas de jogos e telemóveis em Moçambique" },
      {
        name: "description",
        content:
          "Loja moçambicana de gaming com compra protegida: recargas e gift cards, contas de jogos e telemóveis novos e usados. Paga por M-Pesa ou e-Mola.",
      },
      {
        property: "og:title",
        content: "AlphaGamer — Recargas, contas de jogos e telemóveis em Moçambique",
      },
      {
        property: "og:description",
        content:
          "Loja moçambicana de gaming com compra protegida: recargas, contas de jogos e telemóveis. Pagamento por M-Pesa e e-Mola.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
  }),
  component: Storefront,
});

const homeCategories = games
  .filter((game) => game.id !== "tudo" && game.id !== "pubg")
  .slice(0, 4)
  .map(({ logo, name, id, logoClass, flag }) => ({
    logo: logo ?? "/garena-g.png",
    label: name,
    detail:
      id === "free-fire"
        ? "Região Africana"
        : id === "free-fire-br"
          ? "Servidor brasileiro"
          : id === "efootball"
            ? "Coins para iOS"
            : "Robux e gift cards",
    cls: logoClass ?? "h-10",
    flag: flag ?? "",
    game: id,
  }));

const featuredIds = ["ff-100", "ff-210", "ff-530", "ef-300", "ef-550", "ff-weekly-lite"];
const featuredProducts = featuredIds
  .map((id) => packages.find((item) => item.id === id))
  .filter((item): item is NonNullable<typeof item> => Boolean(item));

function Storefront() {
  return <HomeContent />;
}

function HomeContent() {
  const { openChat, openCheckout } = useChrome();
  const { phones } = useCatalog();

  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <>
      <section
        id="inicio"
        className="relative isolate flex min-h-[560px] scroll-mt-28 items-center overflow-hidden bg-background sm:min-h-[600px] md:scroll-mt-16 md:items-end md:min-h-[680px]"
      >
        <div aria-hidden="true" className="absolute inset-0">
          <img
            src="/hero-bg.jpg"
            alt=""
            className="size-full object-cover object-center opacity-60"
          />
          <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(9,10,15,0.05)_0%,rgba(9,10,15,0.45)_14%,rgba(9,10,15,0.9)_26%,rgba(9,10,15,0.99)_34%,rgba(9,10,15,1)_55%)] md:hidden" />
          <div className="absolute inset-0 hidden bg-[linear-gradient(to_right,rgba(9,10,15,0.98)_0%,rgba(9,10,15,0.96)_45%,rgba(9,10,15,0.86)_58%,rgba(9,10,15,0.5)_78%,rgba(9,10,15,0.3)_100%)] md:block" />
        </div>
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-12 pt-24 sm:px-6 md:pb-20 md:pt-28">
          <div className="animate-rise max-w-3xl">
            <div className="flex items-center justify-center gap-2.5 md:justify-start md:gap-5">
              <h1 className="min-w-0 text-balance text-center font-display text-[clamp(1.5rem,6.5vw,4.5rem)] font-bold leading-[1.06] md:max-w-3xl md:text-left">
                O teu universo gamer começa na <span className="text-primary">AlphaGamer.</span>
              </h1>
              <HeroDiamond className="size-[4rem] shrink-0 min-[340px]:size-[4.5rem] md:hidden" />
            </div>
            <p className="mt-5 hidden max-w-[48ch] text-base text-hero-muted sm:text-lg md:block">
              Recargas, gift cards e contas de Free Fire com compra protegida e suporte que responde
              de verdade.
            </p>
            <div className="mt-7 hidden flex-wrap gap-3 md:flex">
              <button
                onClick={() => scrollTo("produtos")}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                Ver ofertas <ArrowRight size={17} />
              </button>
              <button
                onClick={() => openChat()}
                className="rounded-md border border-hero-border bg-hero-surface px-5 py-3 text-sm font-medium backdrop-blur transition-colors hover:bg-surface-2"
              >
                Falar no chat
              </button>
            </div>
            <div className="mt-8 hidden flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-hero-muted md:flex">
              <span>Compra protegida</span>
              <span>Atendimento online</span>
              <span>Entrega digital</span>
            </div>
            <HeroOffers />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <section id="categorias" className="scroll-mt-28 py-10 md:scroll-mt-20">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-semibold">Categorias</h2>
            <Link
              to="/explorar"
              className="font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              ver tudo →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {homeCategories.map(({ logo, label, detail, cls, game, flag }) => (
              <Link
                key={label}
                to="/explorar"
                search={{ game }}
                className="relative rounded-lg border border-border bg-surface p-4 text-left transition-colors hover:border-primary/60"
              >
                {flag ? (
                  <span
                    className="absolute right-3 top-3 text-lg leading-none"
                    aria-hidden="true"
                    title={label}
                  >
                    {flag}
                  </span>
                ) : null}
                <span className="flex h-12 items-center">
                  <img
                    src={logo}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    className={`h-8 w-auto max-w-full object-contain ${cls}`}
                  />
                </span>
                <p className="mt-3 text-sm font-medium">{label}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{detail}</p>
              </Link>
            ))}
          </div>
        </section>

        <section id="produtos" className="scroll-mt-28 py-8 md:scroll-mt-20">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-semibold">Mais vendidos</h2>
            <span className="font-mono text-xs text-muted-foreground">estoque atualizado</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProducts.map(({ icon: Icon, ...product }) => (
              <article
                key={product.id}
                className="rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary/60"
              >
                <div className="flex items-start justify-between gap-3">
                  <PackageLabel pkg={product} />
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-2 text-accent">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                </div>
                <h3 className="mt-3 font-display text-lg font-semibold">{product.name}</h3>
                <p className="font-mono text-xs text-muted-foreground">{product.detail}</p>
                <div className="mt-5 flex items-end justify-between gap-3">
                  <p className="font-display text-2xl font-bold">{product.price}</p>
                  <button
                    onClick={() =>
                      openCheckout({
                        kind: "recharge",
                        id: product.id,
                        name: product.name,
                        price: product.price,
                        subtitle:
                          games.find((game) => game.id === product.game)?.name ?? product.detail,
                        detail: product.detail,
                        gameId: product.game,
                        group: product.group,
                      })
                    }
                    className="rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    Comprar
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section
        id="vender"
        className="mt-8 scroll-mt-28 border-y border-border bg-surface md:scroll-mt-16"
      >
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
          <div className="min-w-0">
            <p className="font-mono text-xs uppercase tracking-widest text-accent">
              Comprar e vender contas
            </p>
            <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold sm:text-4xl">
              Compra e vende contas sem complicações.
            </h2>
            <p className="mt-4 max-w-2xl text-muted-foreground">
              Na AlphaGamer podes comprar contas prontas a jogar e também vender a tua. Fazemos a
              avaliação, encontramos compradores e acompanhamos a negociação para reduzir burlas e
              tornar cada etapa mais segura.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link
                to="/acc"
                className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                Comprar conta
              </Link>
              <SellAccountButton className="inline-flex h-10 items-center justify-center rounded-md border border-hero-border bg-hero-surface px-4 text-sm font-medium backdrop-blur transition-colors hover:bg-surface-2" />
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-hero-muted">
              <span>Compra protegida</span>
              <span>Avaliação da conta</span>
              <span>Suporte dedicado</span>
            </div>
          </div>

          <FeaturedAccounts />
        </div>
      </section>

      <section id="loja" className="scroll-mt-28 md:scroll-mt-16">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                Loja AlphaGamer
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
                Compre e comece a jogar agora!
              </h2>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              Entregamos para todas as províncias e distritos
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {phones.slice(0, 4).map((phone) => (
              <Link
                key={phone.id}
                to="/loja/$productId"
                params={{ productId: phone.id }}
                className="group flex flex-col overflow-hidden rounded-lg border border-border bg-surface transition-colors hover:border-primary/60"
              >
                <div className="relative aspect-square bg-surface-2">
                  <ProductPhoto
                    src={phoneCardImage(phone)}
                    alt={`${phone.name}, telemóvel à venda`}
                  />
                  {phone.condition === "2mao" && (
                    <span className="absolute right-2 top-2 rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-black">
                      2ª mão
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-3 sm:p-4">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Smartphone
                  </span>
                  <h3 className="mt-2 font-display text-sm font-semibold sm:text-base">
                    {phone.name}
                  </h3>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">{phone.detail}</p>
                  <div className="mt-auto flex items-end justify-between gap-2 pt-3 sm:gap-3 sm:pt-4">
                    <p className="font-display text-lg font-bold sm:text-xl">{phone.price}</p>
                    <span className="flex items-center gap-1">
                      <LikeButton targetType="produto" targetId={phone.id} className="px-1" />
                      <span className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity group-hover:opacity-90">
                        Comprar
                      </span>
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/loja"
              className="rounded-md border border-border bg-surface px-5 py-2.5 text-sm font-medium transition-colors hover:border-primary/60"
            >
              Ver mais
            </Link>
            <Link
              to="/loja"
              search={{ cond: "2mao" }}
              className="rounded-md border border-border bg-surface px-5 py-2.5 text-sm font-medium transition-colors hover:border-primary/60"
            >
              2ª mão
            </Link>
          </div>
        </div>
      </section>

      <section id="sobre" className="border-t border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 sm:p-5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-amber-600">
              Aviso de identidade — lê primeiro
            </p>
            <p className="mt-1.5 text-sm font-semibold leading-relaxed text-foreground sm:text-base">
              A AlphaGamer.online é uma startup nova e independente de Moçambique. Não temos
              qualquer ligação, parceria ou afiliação com a marca portuguesa Alpha Gamer
              (alpha-gamer.com) — são empresas completamente distintas e não pretendemos passar-nos
              por elas.
            </p>
          </div>
          <p className="mt-8 font-mono text-xs uppercase tracking-widest text-accent">
            Sobre a AlphaGamer
          </p>
          <div className="mt-3 grid gap-6 lg:grid-cols-2">
            <h2 className="font-display text-3xl font-bold sm:text-4xl">
              Uma plataforma moçambicana feita para gamers.
            </h2>
            <div className="space-y-4 text-muted-foreground">
              <p>
                A AlphaGamer é uma plataforma moçambicana criada para tornar a compra, venda e
                participação no universo gamer mais segura e acessível. Aqui encontras contas de
                jogos, recargas digitais e telemóveis num único lugar, com pagamento local por
                M-Pesa ou e-Mola.
              </p>
              <p>
                Cada compra passa pela plataforma: o pagamento é confirmado pela equipa, a entrega é
                acompanhada no chat e as negociações de contas são mediadas por pessoas reais. Sem
                rulas, sem pagamentos "à cegas", sem surpresas.
              </p>
              <p>
                A nossa prioridade é construir relações de confiança com cada jogador — suporte
                honesto, preços claros e uma comunidade onde saberes que estás a comprar bem faz
                parte da experiência.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="perguntas" className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            Perguntas frequentes
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
            Tudo o que precisas de saber.
          </h2>
          <dl className="mt-8 grid gap-4 lg:grid-cols-2">
            {FAQ_ITEMS.map((item) => (
              <div
                key={item.question}
                className="rounded-xl border border-border bg-background p-5"
              >
                <dt className="font-display text-base font-semibold leading-snug">
                  {item.question}
                </dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.answer}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
