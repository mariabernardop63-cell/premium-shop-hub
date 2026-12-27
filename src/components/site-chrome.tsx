import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  Compass,
  ExternalLink,
  Gamepad2,
  Headphones,
  Home,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { WhatsAppIcon } from "@/components/brand-icons";
import { ChromeContext, type AuthMode } from "@/components/chrome-context";
import { Checkout } from "@/components/checkout";
import { InviteModal } from "@/components/invite-modal";
import { GroupChat } from "@/components/group-chat";
import { ProfileModal } from "@/components/profile-modal";
import { RouteSkeleton } from "@/components/route-skeleton";
import { SupportChat } from "@/components/support-chat";
import { WhatsappRequiredModal } from "@/components/whatsapp-required-modal";
import { GamesIcon, HomeMinimalIcon, StoreIcon, UserAccountIcon } from "@/components/welcome-icons";
import { usePageTransition } from "@/hooks/use-page-transition";
import { avatarColorFor } from "@/lib/avatar";
import type { CheckoutItem } from "@/lib/checkout";
import { fetchSiteSettings } from "@/lib/db";

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/jogos", label: "Jogos", icon: Gamepad2 },
  { to: "/loja", label: "Loja", icon: ShoppingBag },
  { to: "/conta", label: "Minha Conta", icon: Compass },
];

const SUPPORT_EMAIL = "suporte@alphagamer.co.mz";

function Brand({ darkText = false }: { darkText?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <img
        src={darkText ? "/alphagamer-logo.png" : "/alphagamer-logo-light.png"}
        alt=""
        aria-hidden="true"
        className="size-8 shrink-0 object-contain"
      />
      <span
        className={`flex flex-col font-display text-[15px] font-bold uppercase leading-[0.9] sm:block sm:text-lg ${
          darkText ? "text-slate-900" : ""
        }`}
      >
        <span>Alpha</span>
        <span className="text-primary">Gamer</span>
      </span>
    </span>
  );
}

function AvatarButton({
  name,
  avatarUrl,
  onClick,
}: {
  name: string;
  avatarUrl: string | null;
  onClick: () => void;
}) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase() || "AG";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Abrir perfil"
      className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 font-semibold text-foreground ring-1 ring-inset ring-border transition-colors hover:ring-primary/60"
      style={avatarUrl ? undefined : { background: avatarColorFor(name || "AG"), color: "#fff" }}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="size-full object-cover" />
      ) : (
        <span className="text-xs">{initials}</span>
      )}
    </button>
  );
}

const itemBase = "items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors";
const itemActive =
  "bg-surface-2 font-semibold text-foreground shadow-sm ring-1 ring-inset ring-border";
const itemInactive =
  "text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:bg-surface focus-visible:text-foreground";

export function SiteChrome({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [chatOpen, setChatOpen] = useState(false);
  const [chatSeed, setChatSeed] = useState("");
  const [groupOpen, setGroupOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutItem, setCheckoutItem] = useState<CheckoutItem | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [buyBar, setBuyBar] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === "/";
  const isLightPage =
    isHome ||
    location.pathname === "/loja" ||
    location.pathname === "/loja/" ||
    location.pathname.startsWith("/jogos") ||
    location.pathname.startsWith("/recargas") ||
    location.pathname.startsWith("/gift-cards") ||
    location.pathname.startsWith("/plataformas") ||
    location.pathname.startsWith("/ganhar") ||
    location.pathname.startsWith("/explorar") ||
    location.pathname.startsWith("/conta") ||
    location.pathname.startsWith("/criar-conta") ||
    location.pathname.startsWith("/entrar") ||
    location.pathname.startsWith("/recuperar-palavra-passe") ||
    location.pathname.startsWith("/privacidade") ||
    location.pathname.startsWith("/termos");
  const { bar, skeleton, skeletonPath, runId } = usePageTransition();

  // Expõe a altura real do cabeçalho (muda entre mobile e desktop) para que o
  // esqueleto de arranque e o da troca de ecrã comecem mesmo por baixo dele,
  // sem ficarem escondidos atrás da barra fixa.
  useEffect(() => {
    if (isLightPage) {
      document.documentElement.style.setProperty("--ag-header-h", "0px");
      return;
    }
    const el = headerRef.current;
    if (!el) return;
    const update = () =>
      document.documentElement.style.setProperty("--ag-header-h", `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isLightPage]);

  const [navScrolled, setNavScrolled] = useState(false);
  // Contactos e horário do rodapé — o admin edita em Painel → Site.
  const [site, setSite] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    fetchSiteSettings()
      .then((values) => {
        if (alive) setSite(values);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const detailParts = location.pathname.split("/").filter(Boolean);
  const navDetail =
    (detailParts[0] === "acc" || detailParts[0] === "loja") && detailParts.length >= 2;
  const navHidden = navDetail || navScrolled;

  useEffect(() => {
    setNavScrolled(false);
    let lastY = window.scrollY;
    let acc = 0;
    let ignoreUntil = 0;
    const onScroll = () => {
      const y = window.scrollY;
      // Logo após esconder/mostrar, o browser compensa o scroll pelo colapso
      // do próprio menu (vários eventos seguidos) — ignoramos essa janela para
      // não entrar em oscilação; o delta acumulado faz o resto.
      if (performance.now() < ignoreUntil) {
        lastY = y;
        acc = 0;
        return;
      }
      acc += y - lastY;
      lastY = y;
      if (acc > 24) {
        setNavScrolled(true);
        acc = 0;
        ignoreUntil = performance.now() + 400;
      } else if (acc < -24) {
        setNavScrolled(false);
        acc = 0;
        ignoreUntil = performance.now() + 400;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [location.pathname]);

  const startAuth = (mode: AuthMode = "signin") => {
    void navigate({ to: mode === "signup" ? "/criar-conta" : "/entrar" });
  };

  const requireAuth = (action?: () => void) => {
    if (user) {
      action?.();
      return true;
    }
    const next = location.pathname && location.pathname.startsWith("/") ? location.pathname : "/";
    void navigate({ to: "/entrar", search: { next } });
    return false;
  };

  const openChat = (message?: string) =>
    requireAuth(() => {
      setChatSeed(message ?? "");
      setChatOpen(true);
    });

  // O grupo é aberto a qualquer visitante: é o canal público da comunidade.
  const openGroupChat = () => setGroupOpen(true);

  const openCheckout = (item: CheckoutItem) =>
    requireAuth(() => {
      setCheckoutItem(item);
      setCheckoutOpen(true);
    });

  const isActive = (to: string) => {
    if (to === "/") return location.pathname === "/";
    if (to === "/jogos") {
      return (
        location.pathname.startsWith("/jogos") ||
        location.pathname.startsWith("/recargas") ||
        location.pathname.startsWith("/explorar")
      );
    }
    if (to === "/loja") {
      return (
        location.pathname.startsWith("/loja") ||
        location.pathname.startsWith("/gift-cards") ||
        location.pathname.startsWith("/plataformas") ||
        location.pathname.startsWith("/ganhar") ||
        location.pathname.startsWith("/acc")
      );
    }
    if (to === "/conta") {
      return (
        location.pathname.startsWith("/conta") ||
        location.pathname.startsWith("/criar-conta") ||
        location.pathname.startsWith("/entrar") ||
        location.pathname.startsWith("/recuperar-palavra-passe")
      );
    }
    return location.pathname.startsWith(to);
  };

  const goHome = () => {
    if (location.pathname === "/") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const name =
    profile?.full_name ?? (user?.user_metadata?.["full_name"] as string | undefined) ?? "";
  const avatarUrl = profile?.avatar_url ?? null;

  // Rodapé: contactos editáveis pelo admin (Painel → Site).
  const footerPhone = site["phone"] || "+258 86 678 9512";
  const footerEmail = site["email"] || SUPPORT_EMAIL;
  const footerAddress = site["address"] || "Maputo, Moçambique";
  const footerHours = site["hours"] || "Seg – Sáb · 8h às 22h · suporte ativo";
  const footerWhats = `https://wa.me/${footerPhone.replace(/\D/g, "")}?text=${encodeURIComponent(
    "Olá AlphaGamer! Preciso de ajuda com um pedido.",
  )}`;
  const directWhatsApp = `https://wa.me/258866789512?text=${encodeURIComponent(
    "Olá AlphaGamer! Preciso de ajuda com um pedido.",
  )}`;

  const chromeValue = {
    openChat,
    openGroupChat,
    openCheckout,
    openProfile: () => setProfileOpen(true),
    startAuth,
    requireAuth,
    setBuyBar,
  };

  // A administração é uma aplicação própria: dispensa o cabeçalho, o rodapé e os
  // flutuantes da loja para o painel ocupar a largura toda com tema executivo claro.
  if (location.pathname === "/admin" || location.pathname.startsWith("/admin/")) {
    return (
      <ChromeContext.Provider value={chromeValue}>
        <div className="ag-admin-light min-h-screen bg-background font-body text-foreground antialiased">
          <main>{children}</main>
        </div>
      </ChromeContext.Provider>
    );
  }

  return (
    <ChromeContext.Provider value={chromeValue}>
      <div
        className={`min-h-screen font-body antialiased ${
          isLightPage ? "bg-[#F6F7FC] text-slate-900" : "bg-background text-foreground"
        }`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 ${
            isLightPage ? "bg-white/20" : "bg-primary/15"
          }`}
        >
          <div
            key={runId}
            className={`h-full w-full origin-left transition-opacity duration-300 ${
              isLightPage ? "bg-[#8C96FF]" : "bg-primary"
            } ${bar ? "opacity-100" : "opacity-0"}`}
            style={{ animation: "ag-progress 0.52s ease-out forwards" }}
          />
        </div>

        {!isLightPage && (
          <header
            ref={headerRef}
            className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur"
          >
            <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-12">
              <div className="flex h-16 items-center gap-3">
                <Link to="/" aria-label="Voltar ao início" onClick={goHome}>
                  <Brand />
                </Link>
                <nav
                  className="ml-5 hidden items-center gap-1.5 md:flex"
                  aria-label="Navegação principal"
                >
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        aria-current={isActive(item.to) ? "page" : undefined}
                        className={`inline-flex ${itemBase} ${
                          isActive(item.to) ? itemActive : itemInactive
                        }`}
                      >
                        <Icon size={15} aria-hidden="true" />
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>
                <div className="ml-auto flex items-center gap-2">
                  {/* WhatsApp directo do suporte (83 503 0915) — igual ao do rodapé. */}
                  <a
                    href={footerWhats}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Falar no WhatsApp"
                    title="WhatsApp AlphaGamer"
                    className="grid size-9 place-items-center rounded-md bg-[#25D366]/12 text-[#128C7E] transition-colors hover:bg-[#25D366]/22 hover:text-[#075E54]"
                  >
                    <WhatsAppIcon size={19} />
                  </a>
                  {user ? (
                    <>
                      <AvatarButton
                        name={name}
                        avatarUrl={avatarUrl}
                        onClick={() => setProfileOpen(true)}
                      />
                    </>
                  ) : (
                    <button
                      onClick={() => startAuth("signup")}
                      className="inline-flex min-w-[7.5rem] items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      Começar
                    </button>
                  )}
                </div>
              </div>

              <nav
                className={`grid grid-cols-4 gap-1.5 overflow-hidden transition-[max-height,opacity,transform] duration-300 ease-out md:hidden ${
                  navHidden
                    ? "invisible pointer-events-none max-h-0 -translate-y-2 pb-0 opacity-0"
                    : "max-h-32 pb-2.5 opacity-100"
                }`}
                aria-label="Navegação principal"
                aria-hidden={navHidden}
              >
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      aria-current={isActive(item.to) ? "page" : undefined}
                      className={`flex flex-col items-center gap-0.5 rounded-md px-1 py-2 text-[11px] leading-none transition-colors ${
                        isActive(item.to)
                          ? `${itemActive} px-0.5`
                          : "text-muted-foreground hover:bg-surface hover:text-foreground"
                      }`}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </header>
        )}

        {/*
          O conteúdo nunca é trocado por um esqueleto: o esqueleto é uma camada
          fixa e opaca por cima. Trocar o <main> de baixo fazia o rodapé saltar
          em cada navegação — era o "tremor" no ecrã. <main> mantém-se sempre
          montado, por isso o layout não se mexe.

          O `min-h` garante que, em páginas curtas, o rodapé começa exactamente
          por baixo da dobra. Sem isto o topo dele ficava 48-119 px dentro do
          ecrã e, como cada rota tem uma altura diferente, saltava para cima e
          para baixo a cada troca — o único movimento que o browser ainda
          contava como layout shift.
        */}
        <main
          className={
            isLightPage
              ? "min-h-[calc(100svh-14rem)]"
              : "min-h-[calc(100svh-var(--ag-header-h,4rem))] pb-16 md:pb-0"
          }
        >
          {children}
        </main>
        {skeleton && (
          <div aria-hidden="true" className="ag-route-overlay">
            <RouteSkeleton pathname={skeletonPath} />
          </div>
        )}

        <footer
          className={
            isLightPage
              ? "border-t border-slate-200 bg-white pb-24 text-slate-700 md:pb-0"
              : "border-t border-border bg-surface/40 pb-24 md:pb-0"
          }
        >
          {/* Faixa superior de confiança */}
          <div
            className={
              isLightPage
                ? "border-b border-slate-100 bg-[#F9FAFE]"
                : "border-b border-border bg-surface/60"
            }
          >
            <div className="mx-auto grid max-w-[1440px] gap-4 px-4 py-5 sm:grid-cols-3 sm:px-6 lg:px-10 xl:px-12">
              <div className="flex items-center gap-3">
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                    isLightPage ? "bg-[#5A67F5]/10 text-[#5A67F5]" : "bg-primary/15 text-primary"
                  }`}
                >
                  <Zap size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold ${isLightPage ? "text-slate-900" : "text-foreground"}`}
                  >
                    Entrega entre 5 a 30 min
                  </p>
                  <p
                    className={`text-xs ${isLightPage ? "text-slate-500" : "text-muted-foreground"}`}
                  >
                    Processamento ágil após confirmação USSD
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                    isLightPage
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-emerald-500/15 text-emerald-400"
                  }`}
                >
                  <ShieldCheck size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold ${isLightPage ? "text-slate-900" : "text-foreground"}`}
                  >
                    Pagamento seguro
                  </p>
                  <p
                    className={`text-xs ${isLightPage ? "text-slate-500" : "text-muted-foreground"}`}
                  >
                    M-Pesa, e-Mola e mKesh com referência única
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                    isLightPage
                      ? "bg-[#25D366]/12 text-[#128C7E]"
                      : "bg-[#25D366]/15 text-[#25D366]"
                  }`}
                >
                  <Headphones size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold ${isLightPage ? "text-slate-900" : "text-foreground"}`}
                  >
                    Apoio dedicado
                  </p>
                  <p
                    className={`text-xs ${isLightPage ? "text-slate-500" : "text-muted-foreground"}`}
                  >
                    Atendimento direto por WhatsApp 86 678 9512
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10 xl:px-12">
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_.9fr_1.05fr_1.15fr]">
              {/* Coluna 1: Marca */}
              <div className="min-w-0">
                <Brand darkText={isLightPage} />
                <p
                  className={`mt-4 max-w-sm text-sm leading-relaxed ${
                    isLightPage ? "text-slate-500" : "text-muted-foreground"
                  }`}
                >
                  Plataforma moçambicana de recargas de jogos, gift cards e subscrições digitais com
                  confirmação segura e acompanhamento em todas as províncias.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <a
                    href={directWhatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1FB858]"
                  >
                    <WhatsAppIcon size={15} />
                    WhatsApp
                  </a>
                  <a
                    href={location.pathname || "/"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isLightPage
                        ? "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#5A67F5]/40 hover:bg-[#5A67F5]/5 hover:text-[#5A67F5]"
                        : "border-border bg-surface text-foreground hover:border-primary/60"
                    }`}
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    Abrir site noutra aba
                  </a>
                </div>
              </div>

              {/* Coluna 2: Loja e Categorias */}
              <nav aria-label="Categorias da loja" className="min-w-0">
                <h2
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isLightPage ? "text-slate-900" : "text-foreground"
                  }`}
                >
                  Categorias
                </h2>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {[
                    { to: "/jogos" as const, label: "Jogos suportados" },
                    { to: "/recargas" as const, label: "Recargas de jogos" },
                    { to: "/gift-cards" as const, label: "Gift Cards" },
                    { to: "/plataformas" as const, label: "Plataformas digitais" },
                    { to: "/ganhar" as const, label: "Programa Ganhar" },
                    { to: "/conta" as const, label: "Minha Conta" },
                  ].map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className={`transition-colors ${
                          isLightPage
                            ? "text-slate-600 hover:text-[#5A67F5]"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              {/* Coluna 3: Suporte e Contacto */}
              <div className="min-w-0">
                <h2
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isLightPage ? "text-slate-900" : "text-foreground"
                  }`}
                >
                  Contacto e suporte
                </h2>
                <ul
                  className={`mt-4 space-y-3 text-sm ${
                    isLightPage ? "text-slate-600" : "text-muted-foreground"
                  }`}
                >
                  <li>
                    <a
                      href={directWhatsApp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex items-center gap-2.5 transition-colors ${
                        isLightPage ? "hover:text-[#128C7E]" : "hover:text-foreground"
                      }`}
                    >
                      <Phone size={15} className="shrink-0 text-[#25D366]" aria-hidden="true" />
                      <span className="font-medium">+258 86 678 9512</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href={`mailto:${footerEmail}`}
                      className={`flex items-center gap-2.5 transition-colors ${
                        isLightPage ? "hover:text-[#5A67F5]" : "hover:text-foreground"
                      }`}
                    >
                      <Mail size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
                      <span className="break-all">{footerEmail}</span>
                    </a>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <MapPin size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{footerAddress}</span>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openChat()}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                        isLightPage
                          ? "text-[#5A67F5] hover:underline"
                          : "text-primary hover:underline"
                      }`}
                    >
                      Falar com a equipa por chat →
                    </button>
                  </li>
                  <li
                    className={`text-xs ${isLightPage ? "text-slate-400" : "text-muted-foreground"}`}
                  >
                    {footerHours}
                  </li>
                </ul>
              </div>

              {/* Coluna 4: Pagamentos aceites */}
              <div className="min-w-0">
                <h2
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isLightPage ? "text-slate-900" : "text-foreground"
                  }`}
                >
                  Pagamentos aceites
                </h2>
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex h-11 w-[74px] items-center justify-center rounded-xl border bg-white p-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] ${
                      isLightPage ? "border-slate-200" : "border-border"
                    }`}
                  >
                    <img
                      src="/payments/mpesa.jpg"
                      alt="M-Pesa"
                      className="h-full w-auto object-contain"
                    />
                  </span>
                  <span
                    className={`inline-flex h-11 w-[74px] items-center justify-center rounded-xl border bg-white p-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] ${
                      isLightPage ? "border-slate-200" : "border-border"
                    }`}
                  >
                    <img
                      src="/payments/emola.jpg"
                      alt="e-Mola"
                      className="h-full w-auto object-contain"
                    />
                  </span>
                  <span
                    className={`inline-flex h-11 w-[74px] items-center justify-center rounded-xl border bg-white p-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] ${
                      isLightPage ? "border-slate-200" : "border-border"
                    }`}
                  >
                    <img
                      src="/payments/mkesh.webp"
                      alt="mKesh"
                      className="h-full w-auto object-contain"
                    />
                  </span>
                </div>
                <p
                  className={`mt-4 text-xs leading-relaxed ${
                    isLightPage ? "text-slate-500" : "text-muted-foreground"
                  }`}
                >
                  Confirme o seu pedido por notificação USSD diretamente no telemóvel. As entregas
                  são realizadas entre 5 a 30 minutos.
                </p>
              </div>
            </div>

            <div
              className={`mt-10 flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between md:pr-20 ${
                isLightPage ? "border-slate-200/80" : "border-border"
              }`}
            >
              <p className={`text-xs ${isLightPage ? "text-slate-500" : "text-muted-foreground"}`}>
                © 2026 AlphaGamer · alphagamer.online · Moçambique. Todos os direitos reservados.
              </p>
              <div
                className={`flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium ${
                  isLightPage ? "text-slate-500" : "text-muted-foreground"
                }`}
              >
                <Link
                  to="/termos"
                  className={`transition-colors ${
                    isLightPage ? "hover:text-slate-900" : "hover:text-foreground"
                  }`}
                >
                  Termos de Uso
                </Link>
                <Link
                  to="/privacidade"
                  className={`transition-colors ${
                    isLightPage ? "hover:text-slate-900" : "hover:text-foreground"
                  }`}
                >
                  Política de Privacidade
                </Link>
                <a
                  href={footerWhats}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`transition-colors ${
                    isLightPage ? "hover:text-slate-900" : "hover:text-foreground"
                  }`}
                >
                  Suporte WhatsApp
                </a>
              </div>
            </div>
          </div>
        </footer>

        {!navDetail && (
          <nav
            aria-label="Navegação inferior"
            className={`fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden ${
              isLightPage ? "border-slate-200/90 bg-white/95" : "border-border bg-background/95"
            }`}
          >
            <div className="grid h-16 grid-cols-4 items-center px-2">
              {NAV_ITEMS.map((item) => {
                const Icon =
                  item.to === "/"
                    ? HomeMinimalIcon
                    : item.to === "/jogos"
                      ? GamesIcon
                      : item.to === "/loja"
                        ? StoreIcon
                        : UserAccountIcon;
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={item.to === "/" ? goHome : undefined}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "text-[#5A67F5]"
                        : isLightPage
                          ? "text-slate-400 hover:text-slate-700"
                          : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span
                      className={`grid size-8 place-items-center rounded-xl transition-colors ${
                        active ? "bg-[#5A67F5]/12 text-[#5A67F5]" : ""
                      }`}
                    >
                      <Icon size={19} aria-hidden="true" />
                    </span>
                    <span className="truncate leading-none">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        {/* Botão flutuante do WhatsApp visível no mobile e desktop */}
        <div
          className={`fixed right-4 z-40 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] transition-transform duration-300 ease-out md:bottom-6 md:right-6 ${
            buyBar ? "translate-y-[-5.25rem] md:translate-y-[-4.75rem]" : "translate-y-0"
          }`}
        >
          <a
            href={directWhatsApp}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Abrir WhatsApp AlphaGamer (86 678 9512)"
            title="WhatsApp AlphaGamer · 86 678 9512"
            className="grid size-12 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_10px_28px_rgba(37,211,102,0.42)] ring-4 ring-white/85 transition-all hover:-translate-y-0.5 hover:bg-[#1FB858] active:scale-95 md:size-14"
          >
            <WhatsAppIcon size={26} />
          </a>
        </div>

        <SupportChat seed={chatSeed} open={chatOpen} onOpenChange={setChatOpen} />
        <GroupChat open={groupOpen} onOpenChange={setGroupOpen} />
        <InviteModal onContinue={() => setProfileOpen(true)} />
        <Checkout
          open={checkoutOpen}
          item={checkoutItem}
          onOpenChange={(next) => {
            setCheckoutOpen(next);
            if (!next) setCheckoutItem(null);
          }}
        />
        <ProfileModal open={profileOpen} onOpenChange={setProfileOpen} />
        <WhatsappRequiredModal />
      </div>
    </ChromeContext.Provider>
  );
}
