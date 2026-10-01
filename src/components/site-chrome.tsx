import { Link, useLocation } from "@tanstack/react-router";
import {
  Compass,
  Gamepad2,
  Home,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShoppingBag,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { AuthScreen } from "@/components/auth-screen";
import { WhatsAppIcon } from "@/components/brand-icons";
import { ChromeContext, type AuthMode } from "@/components/chrome-context";
import { Checkout } from "@/components/checkout";
import { InviteModal } from "@/components/invite-modal";
import { GroupChat } from "@/components/group-chat";
import { ProfileModal } from "@/components/profile-modal";
import { RouteSkeleton } from "@/components/route-skeleton";
import { SupportChat } from "@/components/support-chat";
import { usePageTransition } from "@/hooks/use-page-transition";
import { avatarColorFor } from "@/lib/avatar";
import type { CheckoutItem } from "@/lib/checkout";
import { fetchSiteSettings } from "@/lib/db";
import { supabase } from "@/lib/supabase";

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/explorar", label: "Explorar", icon: Compass },
  { to: "/acc", label: "ACC", icon: Gamepad2 },
  { to: "/loja", label: "Loja", icon: ShoppingBag },
];

const SUPPORT_EMAIL = "suporte@alphagamer.co.mz";

function Brand() {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <img
        src="/alphagamer-logo-light.png"
        alt=""
        aria-hidden="true"
        className="size-10 shrink-0 object-contain"
      />
      <span className="flex flex-col font-display text-[15px] font-bold uppercase leading-[0.9] sm:block sm:text-lg">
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
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [profileOpen, setProfileOpen] = useState(false);
  const [buyBar, setBuyBar] = useState(false);
  // O ecrã de OTP "segura" o diálogo aberto: a sessão pode chegar (link do
  // email ou conta já confirmada) sem que o diálogo se feche sozinho, para o
  // utilizador poder introduzir o código.
  const [authHold, setAuthHold] = useState(false);
  const pendingAction = useRef<(() => void) | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const { bar, skeleton, skeletonPath, runId } = usePageTransition();

  // Expõe a altura real do cabeçalho (muda entre mobile e desktop) para que o
  // esqueleto de arranque e o da troca de ecrã comecem mesmo por baixo dele,
  // sem ficarem escondidos atrás da barra fixa.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const update = () =>
      document.documentElement.style.setProperty("--ag-header-h", `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // No topo da home, em ecrãs estreitos, o botão flutuante de chat caía mesmo
  // por cima do "Comprar" do hero — o CTA principal ficava tapado. Ele some
  // enquanto o visitante está no topo e aparece assim que desce.
  const [fabHidden, setFabHidden] = useState(false);

  useEffect(() => {
    const update = () =>
      setFabHidden(
        location.pathname === "/" &&
          window.matchMedia("(max-width: 767px)").matches &&
          window.scrollY < 400,
      );
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [location.pathname]);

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
    pendingAction.current = null;
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const requireAuth = (action?: () => void) => {
    if (user) {
      action?.();
      return true;
    }
    pendingAction.current = action ?? null;
    setAuthMode("signin");
    setAuthOpen(true);
    return false;
  };

  const openChat = (message?: string) =>
    requireAuth(() => {
      setChatSeed(message ?? "");
      setChatOpen(true);
    });

  // O grupo é aberto a qualquer visitante: é o canal público da comunidade.
  const openGroupChat = () => setGroupOpen(true);

  // Checkout só para utilizadores registados: quem clica em "Comprar" sem
  // sessão recebe o ecrã de login e, depois de entrar (ou criar conta), o
  // checkout abre exactamente onde estava — a acção fica pendente.
  const openCheckout = (item: CheckoutItem) =>
    requireAuth(() => {
      setCheckoutItem(item);
      setCheckoutOpen(true);
    });

  useEffect(() => {
    if (!user || !authOpen || authHold) return;
    setAuthOpen(false);
    const action = pendingAction.current;
    pendingAction.current = null;
    if (action) action();
  }, [user, authOpen, authHold]);

  // O utilizador clicou no link de recuperação do email (template padrão do
  // Supabase traz link, não código): abre directamente o ecrã de nova password.
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "PASSWORD_RECOVERY") return;
      pendingAction.current = null;
      setAuthMode("reset");
      setAuthOpen(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleAuthChange = (open: boolean) => {
    setAuthOpen(open);
    if (!open && !user) pendingAction.current = null;
  };

  const isActive = (to: string) =>
    to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);

  const goHome = () => {
    if (location.pathname === "/") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const name =
    profile?.full_name ?? (user?.user_metadata?.["full_name"] as string | undefined) ?? "";
  const avatarUrl = profile?.avatar_url ?? null;

  // Rodapé: contactos editáveis pelo admin (Painel → Site).
  const footerPhone = site["phone"] || "+258 83 503 0915";
  const footerEmail = site["email"] || SUPPORT_EMAIL;
  const footerAddress = site["address"] || "Maputo, Moçambique";
  const footerHours = site["hours"] || "Seg – Sáb a partir das 8h · suporte sempre disponível";
  const footerWhats = `https://wa.me/${footerPhone.replace(/\D/g, "")}?text=${encodeURIComponent(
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
  // flutuantes da loja para o painel ocupar a largura toda.
  if (location.pathname === "/admin" || location.pathname.startsWith("/admin/")) {
    return (
      <ChromeContext.Provider value={chromeValue}>
        <div className="min-h-screen bg-background font-body text-foreground antialiased">
          <main>{children}</main>
        </div>
      </ChromeContext.Provider>
    );
  }

  return (
    <ChromeContext.Provider value={chromeValue}>
      <div className="min-h-screen bg-background font-body text-foreground antialiased">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 bg-primary/15"
        >
          <div
            key={runId}
            className={`h-full w-full origin-left bg-primary transition-opacity duration-300 ${
              bar ? "opacity-100" : "opacity-0"
            }`}
            style={{ animation: "ag-progress 0.52s ease-out forwards" }}
          />
        </div>

        <header
          ref={headerRef}
          className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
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
                <button
                  type="button"
                  onClick={openGroupChat}
                  aria-label="Abrir o grupo no WhatsApp"
                  title="Grupo AlphaGamer"
                  className="grid size-9 place-items-center rounded-md bg-[#25D366]/12 text-[#128C7E] transition-colors hover:bg-[#25D366]/22 hover:text-[#075E54]"
                >
                  <WhatsAppIcon size={19} />
                </button>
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
        <main className="min-h-[calc(100svh-var(--ag-header-h,4rem))]">{children}</main>
        {skeleton && (
          <div aria-hidden="true" className="ag-route-overlay">
            <RouteSkeleton pathname={skeletonPath} />
          </div>
        )}

        <footer className="border-t border-border bg-surface/40">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              <div className="min-w-0">
                <Brand />
                <p className="mt-3 max-w-xs text-sm text-muted-foreground">
                  Recargas, gift cards, contas e telemóveis com compra protegida e suporte que
                  responde de verdade.
                </p>
                <p className="mt-3 font-mono text-[11px] uppercase tracking-widest text-accent">
                  Entregamos para todas as províncias
                </p>
              </div>

              <nav aria-label="Navegação do rodapé" className="min-w-0">
                <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                  Navegação
                </h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {NAV_ITEMS.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <button
                      type="button"
                      onClick={() => openChat()}
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Falar com a equipa
                    </button>
                  </li>
                </ul>
              </nav>

              <div className="min-w-0">
                <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                  Contacto
                </h2>
                <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                  <li>
                    <a
                      href={footerWhats}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-2 transition-colors hover:text-foreground"
                    >
                      <Phone size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{footerPhone}</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href={`mailto:${footerEmail}`}
                      className="flex items-start gap-2 transition-colors hover:text-foreground"
                    >
                      <Mail size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span className="break-all">{footerEmail}</span>
                    </a>
                  </li>
                  <li className="flex items-start gap-2">
                    <MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{footerAddress}</span>
                  </li>
                  <li className="font-mono text-xs">{footerHours}</li>
                </ul>
              </div>

              <div className="min-w-0">
                <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                  Pagamentos suportados
                </h2>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-11 items-center rounded-md border border-border bg-white px-2 py-1">
                    <img
                      src="/payments/mpesa.jpg"
                      alt="M-Pesa"
                      className="h-full w-auto object-contain"
                    />
                  </span>
                  <span className="inline-flex h-11 items-center rounded-md border border-border bg-white px-2 py-1">
                    <img
                      src="/payments/emola.jpg"
                      alt="e-Mola"
                      className="h-full w-auto object-contain"
                    />
                  </span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  Paga por M-Pesa ou e-Mola e recebe a tua recarga em minutos.
                </p>
              </div>
            </div>

            <div className="mt-9 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-mono text-xs text-muted-foreground">
                © 2026 AlphaGamer · Moçambique. Todos os direitos reservados.
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs text-muted-foreground">
                <Link to="/termos" className="transition-colors hover:text-foreground">
                  Termos de Uso
                </Link>
                <Link to="/privacidade" className="transition-colors hover:text-foreground">
                  Política de Privacidade
                </Link>
                <button
                  type="button"
                  onClick={() => openChat()}
                  className="transition-colors hover:text-foreground"
                >
                  Suporte
                </button>
              </div>
            </div>
          </div>
        </footer>

        {/*
          Sobe com transform (e não com `bottom`) quando a barra de compra
          aparece: mexer `bottom` obriga a repintar o layout do elemento fixo e
          o browser contava aquele movimento como layout shift a cada troca de
          ecrã — mais um "tremor" gratuito.
        */}
        <div
          className={`fixed right-4 z-40 bottom-[max(1.25rem,env(safe-area-inset-bottom))] transition-[transform,opacity] duration-300 ease-out ${
            buyBar ? "translate-y-[-5.75rem] sm:translate-y-[-4.75rem]" : "translate-y-0"
          } ${fabHidden ? "pointer-events-none opacity-0" : "opacity-100"}`}
        >
          <button
            onClick={() => openChat()}
            aria-label="Falar no chat"
            className="inline-flex items-center gap-2.5 rounded-full bg-black px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5"
          >
            <MessageCircle size={17} />
            <span className="hidden sm:inline">Falar no chat</span>
          </button>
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
        <AuthScreen
          mode={authMode}
          open={authOpen}
          onOpenChange={handleAuthChange}
          onHoldChange={setAuthHold}
        />
        <ProfileModal open={profileOpen} onOpenChange={setProfileOpen} />
      </div>
    </ChromeContext.Provider>
  );
}
