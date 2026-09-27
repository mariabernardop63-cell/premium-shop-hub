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
import { ChromeContext, type AuthMode } from "@/components/chrome-context";
import { ProfileModal } from "@/components/profile-modal";
import { RouteSkeleton } from "@/components/route-skeleton";
import { SupportChat } from "@/components/support-chat";
import { usePageTransition } from "@/hooks/use-page-transition";
import { whatsappLink } from "@/lib/catalog";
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
        src="/alphagamer-logo.png"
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
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [profileOpen, setProfileOpen] = useState(false);
  const [buyBar, setBuyBar] = useState(false);
  // O ecrã de OTP "segura" o diálogo aberto: a sessão pode chegar (link do
  // email ou conta já confirmada) sem que o diálogo se feche sozinho, para o
  // utilizador poder introduzir o código.
  const [authHold, setAuthHold] = useState(false);
  const pendingAction = useRef<(() => void) | null>(null);
  const location = useLocation();
  const { bar, skeleton, runId } = usePageTransition();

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

  return (
    <ChromeContext.Provider value={{ openChat, startAuth, requireAuth, setBuyBar }}>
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

        <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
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
                {user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openChat()}
                      aria-label="Abrir chat"
                      className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                    >
                      <MessageCircle size={18} aria-hidden="true" />
                    </button>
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
              className="grid grid-cols-4 gap-1.5 pb-2.5 md:hidden"
              aria-label="Navegação principal"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={isActive(item.to) ? "page" : undefined}
                    className={`flex flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] leading-none transition-colors ${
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

        <main>{skeleton ? <RouteSkeleton pathname={location.pathname} /> : children}</main>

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
                      href={whatsappLink("Olá AlphaGamer! Preciso de ajuda com um pedido.")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-2 transition-colors hover:text-foreground"
                    >
                      <Phone size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>+258 83 503 0915</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="flex items-start gap-2 transition-colors hover:text-foreground"
                    >
                      <Mail size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span className="break-all">{SUPPORT_EMAIL}</span>
                    </a>
                  </li>
                  <li className="flex items-start gap-2">
                    <MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>Maputo, Moçambique</span>
                  </li>
                  <li className="font-mono text-xs">Seg – Sáb · 08h00 às 20h00</li>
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

        <button
          onClick={() => openChat()}
          className={`fixed right-4 z-40 inline-flex items-center gap-2.5 rounded-full bg-black px-4 py-3 text-sm font-semibold text-white shadow-lg transition-[transform,bottom] hover:-translate-y-0.5 ${
            buyBar ? "bottom-28 sm:bottom-24" : "bottom-5"
          }`}
        >
          <MessageCircle size={17} />
          <span className="hidden sm:inline">Falar no chat</span>
        </button>

        <SupportChat seed={chatSeed} open={chatOpen} onOpenChange={setChatOpen} />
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
