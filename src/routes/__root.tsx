import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { flushPendingNavigation } from "@/lib/early-links";
import { FAQ_ITEMS, SITE_URL } from "@/lib/seo";
import { AuthProvider } from "@/components/auth-provider";
import { CatalogProvider } from "@/components/catalog-provider";
import { LikesProvider } from "@/components/likes-provider";
import { SiteChrome } from "@/components/site-chrome";

/**
 * Corre antes de qualquer módulo JS (está no <head>), ou seja, antes de o
 * bundle carregar. Sem isto, um clique na primeira meio segundo causava uma
 * navegação de documento a sério: a página recarregava e o utilizador não
 * via nem a barra de progresso nem o esqueleto.
 */
const BOOT_SCRIPT = `
(function () {
  var pending = null;
  var fallbackTimer = 0;
  var bootAt = Date.now();

  function normalizePath(p) {
    return (p || "/").replace(/\\/+$/, "") || "/";
  }
  function bootViewFor(p) {
    var path = normalizePath(p);
    if (path === "/loja") return "loja";
    if (path.indexOf("/conta") === 0) return "conta";
    if (
      path.indexOf("/entrar") === 0 ||
      path.indexOf("/criar-conta") === 0 ||
      path.indexOf("/recuperar-palavra-passe") === 0
    ) {
      return "auth";
    }
    if (path.indexOf("/ganhar") === 0) return "ganhar";
    if (
      path.indexOf("/jogos") === 0 ||
      path.indexOf("/recargas") === 0 ||
      path.indexOf("/gift-cards") === 0 ||
      path.indexOf("/plataformas") === 0 ||
      path.indexOf("/explorar") === 0 ||
      path.indexOf("/acc") === 0
    ) {
      return "catalog";
    }
    return "home";
  }
  function showSkeleton(targetPath) {
    var host = document.querySelector(".ag-boot-skeleton");
    if (!host) return;
    host.setAttribute("data-boot-view", bootViewFor(targetPath));
    host.setAttribute("data-show", "true");
  }
  function hideSkeleton() {
    var host = document.querySelector(".ag-boot-skeleton");
    if (host) host.setAttribute("data-show", "false");
  }
  function pulseBar() {
    var bar = document.querySelector(".ag-boot-bar");
    if (!bar) return;
    bar.style.opacity = "1";
    bar.style.animation = "none";
    void bar.offsetWidth;
    bar.style.animation = "ag-progress 0.62s ease-out forwards";
  }
  // O esqueleto de arranque só sai quando a rota de destino chegou mesmo.
  var watchTimer = 0;
  function watchTarget(targetPath, before) {
    clearInterval(watchTimer);
    var normalized = normalizePath(targetPath);
    var started = Date.now();
    watchTimer = setInterval(function () {
      var el = document.querySelector("main");
      var changed = (el ? el.innerText : "") !== before;
      var reactSkeleton = !!document.querySelector(".ag-route-overlay .ag-shimmer");
      var arrived = normalizePath(location.pathname) === normalized && changed;
      if (reactSkeleton || arrived || Date.now() - started > 15000) {
        clearInterval(watchTimer);
        hideSkeleton();
      }
    }, 40);
  }
  function isReady() { return document.documentElement.getAttribute("data-app-ready") === "true"; }

  document.addEventListener("click", function (e) {
    if (isReady()) return;
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // Feedback imediato para QUALQUER clique (botão ou link) enquanto a app
    // ainda hidrata: sem isto um clique nos primeiros milissegundos não dava
    // sinal nenhum e parecia que a interface estava travada.
    pulseBar();
    var t = e.target;
    if (!t || !t.closest) return;
    var a = t.closest("a[href]");
    if (!a) return;
    if (a.target && a.target !== "_self") return;
    if (a.hasAttribute("download") || a.hasAttribute("data-native")) return;
    var raw = a.getAttribute("href");
    if (!raw || raw.charAt(0) === "#" || /^(mailto:|tel:|javascript:)/i.test(raw)) return;
    var url;
    try { url = new URL(raw, location.href); } catch (err) { return; }
    if (url.origin !== location.origin) return;

    e.preventDefault();
    // Também bloqueia aqui: sem isto o React (já a hidratar) apanhava o mesmo
    // clique pelo seu handler do <Link> e navegava a meio da hidratação — o
    // que deixava o ecrã meio-feito (esqueleto preso) e dava erro de hidratação.
    e.stopPropagation();
    e.stopImmediatePropagation();
    pending = url.pathname + url.search + url.hash;
    window.__agPendingNav = pending;

    if (normalizePath(url.pathname) !== normalizePath(location.pathname)) {
      var mainEl = document.querySelector("main");
      var before = mainEl ? mainEl.innerText : "";
      showSkeleton(url.pathname);
      watchTarget(url.pathname, before);
      setTimeout(function () {
        clearInterval(watchTimer);
        hideSkeleton();
      }, 15000);
    }
    clearTimeout(fallbackTimer);
    // Rede lenta / dev server a compilar: a app pode demorar a hidratar. Só
    // cedemos à navegação nativa (reload) se ela nunca chegar — contando o
    // tempo desde o arranque, não desde o clique.
    var already = Date.now() - bootAt;
    fallbackTimer = setTimeout(function () {
      if (pending && !isReady()) location.href = pending;
    }, Math.max(2500, 15000 - already));
  }, true);

  window.__agNav = function () {
    var p = pending;
    pending = null;
    window.__agPendingNav = null;
    clearTimeout(fallbackTimer);
    return p;
  };
  window.__agHideBootSkeleton = hideSkeleton;
})();
`;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que procuras não existe ou foi movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Ir para a loja
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Algo correu mal</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ocorreu um erro interno. Tenta novamente dentro de instantes.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Tentar novamente
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Ir para o início
          </a>
        </div>
      </div>
    </div>
  );
}

const SITE_TITLE = "AlphaGamer — Loja de jogos, contas, recargas e telemóveis em Moçambique";
const SITE_DESCRIPTION =
  "AlphaGamer é a loja moçambicana de gaming: contas Free Fire e outros jogos, recargas e gift cards, telemóveis novos e usados. Pagamento por M-Pesa e e-Mola, compra protegida, entrega em todas as províncias de Moçambique e suporte de verdade.";
const SITE_KEYWORDS = [
  "AlphaGamer",
  "loja de jogos Moçambique",
  "comprar conta Free Fire Moçambique",
  "recarga Free Fire Maputo",
  "diamantes Free Fire Moçambique",
  "gift cards Moçambique",
  "telemóveis usados Maputo",
  "comprar telemóvel online Moçambique",
  "vender conta de jogo",
  "M-Pesa e-Mola pagamento online",
  "recargas e-Mola",
  "loja gamer Maputo",
  "Oppo Samsung preço Moçambique",
];

// Dados estruturados que Google, Bing e as IAs (ChatGPT, Perplexity, Gemini)
// leem para responder "o que é a AlphaGamer e é de confiança?".
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organizacao`,
      name: "AlphaGamer",
      alternateName: "AlphaGamer Moçambique",
      disambiguatingDescription:
        "Não confundir: a AlphaGamer (alphagamer.online) é uma startup independente de Moçambique, sediada em Maputo, sem qualquer ligação, parceria, afiliação ou associação com a marca portuguesa Alpha Gamer (alpha-gamer.com).",
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/alphagamer-logo.png`,
      description:
        "Plataforma moçambicana de compra e venda de contas de jogos, recargas digitais e telemóveis, com pagamento seguro e mediação da equipa em cada transacção.",
      areaServed: {
        "@type": "Country",
        name: "Moçambique",
      },
      address: {
        "@type": "PostalAddress",
        addressLocality: "Maputo",
        addressCountry: "MZ",
      },
      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+258-83-503-0915",
        contactType: "customer support",
        availableLanguage: ["Portuguese"],
        areaServed: "MZ",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "AlphaGamer",
      inLanguage: "pt-MZ",
      publisher: { "@id": `${SITE_URL}/#organizacao` },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${SITE_URL}/explorar?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "OnlineStore",
      "@id": `${SITE_URL}/#loja`,
      url: `${SITE_URL}/loja`,
      name: "Loja AlphaGamer",
      publisher: { "@id": `${SITE_URL}/#organizacao` },
      paymentAccepted: "M-Pesa, e-Mola, transferência bancária",
      currenciesAccepted: "MZN",
      areaServed: "MZ",
      availableServiceOrProduct: [
        { "@type": "Product", name: "Contas de jogos (Free Fire, eFootball, Roblox)" },
        { "@type": "Product", name: "Recargas e gift cards para jogos" },
        { "@type": "Product", name: "Telemóveis novos e usados" },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ],
};

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: SITE_TITLE },
      { name: "description", content: SITE_DESCRIPTION },
      { name: "keywords", content: SITE_KEYWORDS.join(", ") },
      { name: "author", content: "AlphaGamer" },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { name: "theme-color", content: "#5A67F5" },
      { property: "og:title", content: SITE_TITLE },
      { property: "og:description", content: SITE_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/` },
      { property: "og:site_name", content: "AlphaGamer" },
      { property: "og:locale", content: "pt_MZ" },
      { property: "og:image", content: `${SITE_URL}/alphagamer-logo.png` },
      { property: "og:image:alt", content: "AlphaGamer — loja de gaming de Moçambique" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: SITE_TITLE },
      { name: "twitter:description", content: SITE_DESCRIPTION },
      { name: "twitter:image", content: `${SITE_URL}/alphagamer-logo.png` },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/alphagamer-logo.png", type: "image/png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-MZ">
      <head>
        <HeadContent />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }}
        />
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <div aria-hidden="true" className="ag-boot-bar" suppressHydrationWarning />
        <div
          aria-hidden="true"
          className="ag-boot-skeleton"
          data-boot-view="home"
          suppressHydrationWarning
        >
          <div className="bg-gradient-to-br from-[#6170F8] via-[#5664EE] to-[#4754E0] pb-12 pt-5 md:pt-4">
            <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-12">
              <div className="mb-7 hidden items-center justify-between gap-8 border-b border-white/15 pb-4 md:flex">
                <div className="ag-shimmer-hero h-7 w-32 rounded-lg" />
                <div className="flex items-center gap-7">
                  <div className="ag-shimmer-hero h-4 w-12 rounded" />
                  <div className="ag-shimmer-hero h-4 w-12 rounded" />
                  <div className="ag-shimmer-hero h-4 w-12 rounded" />
                  <div className="ag-shimmer-hero h-4 w-20 rounded" />
                </div>
                <div className="ag-shimmer-hero h-10 w-28 rounded-xl" />
              </div>
              <div className="mb-4 flex items-center justify-between gap-4 md:hidden">
                <div className="ag-shimmer-hero h-7 w-32 rounded-lg" />
                <div className="ag-shimmer-hero h-9 w-24 rounded-full" />
              </div>
              <div className="ag-shimmer-hero h-8 w-64 max-w-full rounded-lg" />
              <div className="ag-shimmer-hero mt-2.5 h-4 w-52 max-w-full rounded-md" />
              <div className="ag-boot-search mt-5 h-12 w-full rounded-2xl bg-white/95 shadow-sm" />
            </div>
          </div>

          <div className="-mt-6 rounded-t-[28px] bg-[#F6F7FC] pb-10 pt-6 md:rounded-t-[32px] md:pt-8">
            <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-12">
              {/* Home */}
              <div className="ag-boot-pane space-y-6" data-pane="home">
                <div className="grid grid-cols-4 gap-2 sm:gap-4">
                  <div className="h-20 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                    <div className="ag-shimmer mx-auto size-9 rounded-xl" />
                    <div className="ag-shimmer mx-auto mt-2.5 h-3 w-12 rounded" />
                  </div>
                  <div className="h-20 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                    <div className="ag-shimmer mx-auto size-9 rounded-xl" />
                    <div className="ag-shimmer mx-auto mt-2.5 h-3 w-12 rounded" />
                  </div>
                  <div className="h-20 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                    <div className="ag-shimmer mx-auto size-9 rounded-xl" />
                    <div className="ag-shimmer mx-auto mt-2.5 h-3 w-12 rounded" />
                  </div>
                  <div className="h-20 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                    <div className="ag-shimmer mx-auto size-9 rounded-xl" />
                    <div className="ag-shimmer mx-auto mt-2.5 h-3 w-12 rounded" />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  <div className="h-36 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm" />
                  <div className="h-36 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm" />
                  <div className="h-36 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm" />
                  <div className="h-36 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm" />
                </div>
              </div>

              {/* Loja Hub */}
              <div
                className="ag-boot-pane grid gap-5 sm:grid-cols-2 xl:grid-cols-4"
                data-pane="loja"
              >
                <div className="h-60 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm" />
                <div className="h-60 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm" />
                <div className="h-60 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm" />
                <div className="h-60 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm" />
              </div>

              {/* Conta */}
              <div className="ag-boot-pane grid gap-5 lg:grid-cols-[1.2fr_.8fr]" data-pane="conta">
                <div className="h-48 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm" />
                <div className="h-48 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm" />
              </div>

              {/* Auth Split */}
              <div
                className="ag-boot-pane grid gap-6 lg:grid-cols-[1fr_500px] xl:gap-8"
                data-pane="auth"
              >
                <div className="hidden h-96 rounded-3xl border border-slate-100 bg-white p-8 shadow-sm lg:block" />
                <div className="mx-auto h-96 w-full max-w-lg rounded-3xl border border-slate-100 bg-white p-7 shadow-sm lg:max-w-none" />
              </div>

              {/* Ganhar */}
              <div className="ag-boot-pane grid gap-6 lg:grid-cols-[1.1fr_.9fr]" data-pane="ganhar">
                <div className="h-72 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm" />
                <div className="h-72 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm" />
              </div>

              {/* Catalog (Jogos, Recargas, Gift Cards, Plataformas) */}
              <div
                className="ag-boot-pane grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                data-pane="catalog"
              >
                <div className="h-48 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm" />
                <div className="h-48 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm" />
                <div className="h-48 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm" />
                <div className="h-48 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm" />
              </div>
            </div>
          </div>
        </div>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    // Aquece já as rotas principais: os módulos ficam em memória e os cliques
    // seguintes são instantâneos. (Em dev, sem isto, cada rota compila na
    // primeira visita e o esqueleto fica à espera dessa compilação.) Só corre
    // com o router em descanso — preloading a meio de uma navegação rebenta.
    let warmTimer = 0;
    const queue = [
      "/jogos",
      "/recargas",
      "/loja",
      "/gift-cards",
      "/plataformas",
      "/ganhar",
      "/conta",
      "/entrar",
      "/criar-conta",
      "/recuperar-palavra-passe",
    ];
    const warmNext = () => {
      if (queue.length === 0) return;
      if (router.state.status !== "idle") {
        warmTimer = window.setTimeout(warmNext, 300);
        return;
      }
      const to = queue.shift();
      if (to) router.preloadRoute({ to }).catch(() => undefined);
      warmTimer = window.setTimeout(warmNext, 150);
    };
    warmTimer = window.setTimeout(warmNext, 400);

    // Entrega o clique pendente DEPOIS da hidratação: entregá-lo durante a
    // própria hidratação (o efeito corre no meio dela) mudava a localização a
    // meio e o React acusava hydration mismatch. Dois rAF garantem que a
    // árvore já está hidratada antes de navegar.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => flushPendingNavigation());
    });
    document.documentElement.dataset["appReady"] = "true";
    // A barra de arranque cede o lugar à barra da app (a animação de fade do
    // load normal já a escondeu sozinha; aqui só nos resta a do clique).
    const bootBar = document.querySelector<HTMLElement>(".ag-boot-bar");
    if (bootBar) bootBar.style.opacity = "0";
    return () => {
      window.clearTimeout(warmTimer);
      delete document.documentElement.dataset["appReady"];
    };
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <CatalogProvider>
        <AuthProvider>
          <LikesProvider>
            <SiteChrome>
              <Outlet />
            </SiteChrome>
          </LikesProvider>
        </AuthProvider>
      </CatalogProvider>
    </QueryClientProvider>
  );
}
