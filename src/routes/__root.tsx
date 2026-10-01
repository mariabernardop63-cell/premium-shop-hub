import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { flushPendingNavigation } from "@/lib/early-links";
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

  function showSkeleton() {
    var host = document.querySelector(".ag-boot-skeleton");
    if (host) host.setAttribute("data-show", "true");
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
  // O esqueleto de arranque sai quando a rota de destino chegou mesmo: ou já há
// o esqueleto React dentro do <main>, ou a barra de endereço mudou para o
// destino E o conteúdo antigo desapareceu. Um temporizador só como último
// recurso — nunca revela a tela antiga por baixo.
  var watchTimer = 0;
  function watchTarget(targetPath, before) {
    clearInterval(watchTimer);
    var started = Date.now();
    watchTimer = setInterval(function () {
      var el = document.querySelector("main");
      var changed = (el ? el.innerText : "") !== before;
      var reactSkeleton = !!document.querySelector(".ag-route-overlay .ag-shimmer");
      var arrived = location.pathname === targetPath && changed;
      if (reactSkeleton || arrived || Date.now() - started > 12000) {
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

    if (url.pathname !== location.pathname) {
      var mainEl = document.querySelector("main");
      var before = mainEl ? mainEl.innerText : "";
      showSkeleton();
      watchTarget(url.pathname, before);
      // Rede de segurança: se o React não mudar nada (rota falhou), não
      // deixamos o esqueleto preso por cima para sempre.
      setTimeout(function () {
        clearInterval(watchTimer);
        hideSkeleton();
      }, 12000);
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

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

const SITE_URL = "https://alphagamer.online";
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
      alternateName: "Alpha Gamer",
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
      mainEntity: [
        {
          "@type": "Question",
          name: "A AlphaGamer é segura para comprar contas de jogos?",
          acceptedAnswer: {
            "@type": "Answer",
            text: 'Sim. A AlphaGamer nasceu precisamente para resolver os riscos de compra directa entre desconhecidos: cada compra passa pela plataforma com confirmação de pagamento, entrega acompanhada pela equipa e suporte em chat. Nenhuma transacção é feita "à cegas" entre jogadores.',
          },
        },
        {
          "@type": "Question",
          name: "Que métodos de pagamento a AlphaGamer aceita?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "M-Pesa, e-Mola e transferência bancária, em meticais. O pedido só é dado como pago depois de a equipa confirmar o comprovativo, e as recargas digitais são enviadas directamente para o teu número.",
          },
        },
        {
          "@type": "Question",
          name: "A AlphaGamer entrega em todas as províncias de Moçambique?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Sim. Os telemóveis e artigos físicos são entregues em todas as províncias e distritos, com acompanhamento do pedido pelo chat até à entrega.",
          },
        },
        {
          "@type": "Question",
          name: "Como vendo a minha conta de jogo na AlphaGamer?",
          acceptedAnswer: {
            "@type": "Answer",
            text: 'Cria sessão, usa o botão "Vender conta" (na loja ou no suporte), define o preço e envia. A equipa valida a conta, publica o anúncio e acompanha a venda com o comprador — o pagamento só é libertado quando a transferência estiver concluída.',
          },
        },
      ],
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
      { name: "theme-color", content: "#0b0f14" },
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
      { rel: "canonical", href: `${SITE_URL}/` },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/alphagamer-logo.png", type: "image/png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600;700&display=swap",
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
        <div aria-hidden="true" className="ag-boot-skeleton" suppressHydrationWarning>
          <div className="ag-boot-skeleton-inner">
            <div className="ag-shimmer h-3 w-28" />
            <div className="ag-shimmer mt-4 h-9 w-72 max-w-full" />
            <div className="ag-shimmer mt-6 h-11 w-full" />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="ag-shimmer h-40" />
              <div className="ag-shimmer h-40" />
              <div className="ag-shimmer h-40" />
              <div className="ag-shimmer h-40" />
              <div className="ag-shimmer h-40" />
              <div className="ag-shimmer h-40" />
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
    const queue = ["/explorar", "/acc", "/loja"];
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
