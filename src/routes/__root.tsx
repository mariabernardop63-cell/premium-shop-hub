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
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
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

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Lovable App" },
      { name: "description", content: "Lovable Generated Project" },
      { name: "author", content: "Lovable" },
      { property: "og:title", content: "Lovable App" },
      { property: "og:description", content: "Lovable Generated Project" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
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
    <html lang="en">
      <head>
        <HeadContent />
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
          <SiteChrome>
            <Outlet />
          </SiteChrome>
        </AuthProvider>
      </CatalogProvider>
    </QueryClientProvider>
  );
}
