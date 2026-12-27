import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  BarChart3,
  Bot,
  Boxes,
  Check,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Handshake,
  ImagePlus,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  StickyNote,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { WhatsAppIcon } from "@/components/brand-icons";
import { methodLogo } from "@/lib/checkout";
import { useCatalog } from "@/components/catalog-provider";
import { FakeGroupPanel } from "@/components/admin-fake-group";
import { GroupModerationPanel } from "@/components/admin-group-messages";
import { SiteSettingsPanel } from "@/components/admin-site-settings";
import {
  fetchAccounts,
  fetchNegotiations,
  fetchNotes,
  fetchOrders,
  fetchProducts,
  fetchProfiles,
  isOnline,
  removeAccount,
  removeNote,
  removeProduct,
  saveAccount,
  saveNote,
  saveProduct,
  updateNegotiation,
  updateOrder,
  type AccountRow,
  type AdminOrder,
  type NegotiationRow,
  type NoteRow,
  type ProductRow,
  type ProfileAccount,
} from "@/lib/db";
import {
  createSupportSession,
  fetchSupportMessages,
  fetchSupportSessions,
  sendSupportMessage,
  setSupportAi,
  subscribeLive,
  type SupportMessageRow,
  type SupportSessionRow,
} from "@/lib/chat";
import {
  decryptSecret,
  endAdminSession,
  encryptSecret,
  fetchAdminConfig,
  isEncryptedValue,
  restoreAdminSession,
  verifyAdminIdentity,
  verifyAdminSecondFactor,
} from "@/lib/admin-auth";
import { formatMT, parseMT } from "@/lib/format";
import { avatarColorFor } from "@/lib/avatar";
import {
  DEFAULT_PAYMENT_SETTINGS,
  fetchPaymentSettings,
  savePaymentSettings,
  type PaymentSettings,
} from "@/lib/settings";
import { uploadCatalogImage } from "@/lib/media";
import { useSteadyFlag } from "@/lib/use-steady-flag";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Administração — AlphaGamer" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPage,
});

/* ------------------------------------------------------------------ dados */

type OrderKind = "produto" | "recarga" | "acc" | "venda" | "premio";
type OrderStatus = "pago" | "pendente" | "enviado" | "concluido" | "verificado" | "recusado";

type OrderView = {
  id: string;
  ref: string;
  item: string;
  kind: OrderKind;
  buyer: string;
  amount: number;
  method: string;
  status: OrderStatus;
  date: string;
  raw: AdminOrder;
};

type AdminData = {
  profiles: ProfileAccount[] | null;
  orders: AdminOrder[] | null;
  negotiations: NegotiationRow[] | null;
  notes: NoteRow[] | null;
  products: ProductRow[] | null;
  accounts: AccountRow[] | null;
  sessions: SupportSessionRow[] | null;
  loading: boolean;
  missing: string[];
  refresh: () => void;
};

const AdminDataContext = createContext<AdminData | null>(null);

function useAdminData(): AdminData {
  const context = useContext(AdminDataContext);
  if (!context) throw new Error("useAdminData precisa estar dentro do painel admin");
  return context;
}

const kindOf = (raw: string | null | undefined): OrderKind =>
  raw === "produto"
    ? "produto"
    : raw === "recarga"
      ? "recarga"
      : raw === "venda"
        ? "venda"
        : raw === "premio"
          ? "premio"
          : "acc";

const statusOf = (raw: string | null | undefined): OrderStatus =>
  raw === "pago" ||
  raw === "enviado" ||
  raw === "concluido" ||
  raw === "verificado" ||
  raw === "recusado"
    ? raw
    : "pendente";

const formatDate = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDay = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
};

const relativeTime = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return "—";
  const seconds = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (seconds < 60) return "agora";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h`;
  return `${Math.floor(seconds / 86400)} d`;
};

const orderView = (raw: AdminOrder): OrderView => ({
  id: raw.id,
  ref: raw.ref || raw.id.slice(0, 8),
  item: raw.item_name || raw.title || "—",
  kind: kindOf(raw.kind),
  buyer: raw.buyer_name || raw.buyer_email || "Sem nome",
  amount: Number(raw.amount) || 0,
  method: raw.payment_method || "—",
  status: statusOf(raw.status),
  date: formatDate(raw.created_at),
  raw,
});

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** Avatar do utilizador — mostra a foto de perfil quando existe, senão iniciais. */
function UserAvatar({
  name,
  src,
  className = "size-9",
  onlineDot = false,
}: {
  name: string;
  src?: string | null;
  className?: string;
  onlineDot?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center rounded-full font-semibold text-white",
        className,
      )}
      style={{ background: avatarColorFor(name || "AG") }}
    >
      {initials(name || "AG")}
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={(event) => {
            // foto removida/inválida: fica só as iniciais por baixo.
            event.currentTarget.style.display = "none";
          }}
          className="absolute inset-0 size-full rounded-full object-cover"
        />
      )}
      {onlineDot && (
        <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-surface bg-[#0f9d58]" />
      )}
    </span>
  );
}

const formatPhone = (value: string | null | undefined) => {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  const local = digits.startsWith("258") ? digits.slice(3) : digits;
  return `+258 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
};

/** Só abre comprovativos em http(s): recusa javascript:, data: e afins. */
const safeHttpUrl = (value: string | null | undefined): string | null => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
};

const TABLE_LABEL: Record<string, string> = {
  profiles: "perfis (utilizadores)",
  orders: "compras",
  products: "produtos",
  accounts: "contas ACC",
  notes: "notas",
  support: "mensagens de suporte",
};

const SCHEMA_HINT_DELAY = 11000;

function MissingTables({ missing }: { missing: string[] }) {
  if (missing.length === 0) return null;
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3.5">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-amber-400/20 text-sm font-bold text-amber-600">
        !
      </span>
      <div className="min-w-0">
        <p className="font-display text-sm font-semibold">
          Base de dados por configurar — {missing.map((key) => TABLE_LABEL[key] ?? key).join(", ")}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Abre o Supabase → SQL Editor, cola o conteúdo de{" "}
          <span className="font-mono text-foreground">schema.sql</span> (está na raiz do projecto) e
          clica em <span className="font-medium text-foreground">Run</span>. Depois carrega em
          Actualizar.
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- utilidades */

const fieldClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25";

/* ------------------------------------------------------------------ porta */

function AdminPage() {
  const [unlocked, setUnlocked] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let alive = true;
    void restoreAdminSession().then((ok) => {
      if (!alive) return;
      if (ok) setUnlocked(true);
      setChecking(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  const lock = useCallback(() => {
    endAdminSession();
    setUnlocked(false);
  }, []);

  if (checking) {
    return (
      <div className="ag-admin-light grid min-h-dvh place-items-center bg-background">
        <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
          <Loader2 size={16} className="animate-spin text-primary" /> A verificar sessão…
        </span>
      </div>
    );
  }

  return unlocked ? <AdminApp onLock={lock} /> : <AdminGate onUnlock={() => setUnlocked(true)} />;
}

function AdminGate({ onUnlock }: { onUnlock: () => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [config, setConfig] = useState<Awaited<ReturnType<typeof fetchAdminConfig>>>(null);

  useEffect(() => {
    let alive = true;
    void fetchAdminConfig().then((value) => {
      if (alive) setConfig(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  const fail = (message: string) => {
    setError(message);
    setShake((n) => n + 1);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (step === 1) {
        const result = await verifyAdminIdentity(email, password);
        if (!result.ok) {
          fail(result.error ?? "Credenciais incorrectas.");
          return;
        }
        setStep(2);
        setCode("");
        return;
      }
      const result = await verifyAdminSecondFactor(code);
      if (!result.ok) {
        fail(result.error ?? "Código incorrecto.");
        return;
      }
      onUnlock();
    } finally {
      setBusy(false);
    }
  };

  const busyLabel = busy ? (step === 1 ? "A verificar…" : "A validar…") : null;

  const faltaVariavel = config ? !config.emailSet || !config.passwordSet || !config.codeSet : false;

  return (
    <div className="ag-admin-light relative grid min-h-dvh place-items-center overflow-hidden bg-background px-4 py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(90,103,245,0.09),transparent_42%),radial-gradient(circle_at_82%_84%,rgba(90,103,245,0.06),transparent_46%)]"
      />
      <div
        key={shake}
        className="relative w-full max-w-sm ag-shake"
        style={shake ? { animation: "ag-shake 0.4s ease-in-out" } : undefined}
      >
        <div className="rounded-2xl border border-slate-200/90 bg-surface p-7 shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
          <div className="flex items-center gap-2.5">
            <img src="/alphagamer-logo.png" alt="" className="size-10 object-contain" />
            <span className="flex flex-col font-display text-lg font-bold uppercase leading-[0.9] text-slate-900">
              <span>Alpha</span>
              <span className="text-primary">Gamer</span>
            </span>
          </div>

          <div className="mt-5 flex items-center gap-2">
            {([1, 2] as const).map((item) => (
              <span key={item} className="flex items-center gap-2">
                <span
                  className={cn(
                    "grid size-6 place-items-center rounded-full font-mono text-[11px] font-bold transition-colors",
                    step >= item
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-2 text-muted-foreground",
                  )}
                >
                  {item}
                </span>
                {item === 1 && <span className="h-px w-6 bg-border" aria-hidden="true" />}
              </span>
            ))}
            <span className="ml-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              {step === 1 ? "identificação" : "código de segurança"}
            </span>
          </div>

          <p className="mt-5 font-mono text-[11px] uppercase tracking-widest text-accent">
            Área reservada
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold">
            {step === 1 ? "Administração" : "Segundo factor"}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {step === 1
              ? "Etapa 1 de 2 — email e palavra passe do administrador."
              : "Etapa 2 de 2 — introduz o código de segurança para concluir o acesso."}
          </p>

          <form onSubmit={submit} className="mt-6 space-y-3">
            {step === 1 ? (
              <>
                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoFocus
                    autoComplete="username"
                    aria-label="Email do administrador"
                    placeholder="Email"
                    className="h-11 w-full rounded-md border border-input bg-background pl-10 pr-3.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                </div>

                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type={show ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    aria-label="Palavra passe de administração"
                    placeholder="Palavra passe"
                    className="h-11 w-full rounded-md border border-input bg-background pl-10 pr-11 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    aria-label={show ? "Ocultar palavra passe" : "Mostrar palavra passe"}
                    className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </>
            ) : (
              <div className="relative">
                <ShieldCheck
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) =>
                    setCode(event.target.value.replace(/[^\d]/g, "").slice(0, 8))
                  }
                  autoFocus
                  aria-label="Código de segurança"
                  placeholder="Código de 6 dígitos"
                  className="h-11 w-full rounded-md border border-input bg-background pl-10 pr-3.5 font-mono text-sm tracking-[0.4em] outline-none transition-colors placeholder:font-sans placeholder:tracking-normal placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
                />
              </div>
            )}

            {error && <p className="text-xs font-medium text-destructive">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  {busyLabel}
                </>
              ) : step === 1 ? (
                <>
                  Continuar
                  <ChevronRight size={16} />
                </>
              ) : (
                <>
                  Entrar no painel
                  <ChevronRight size={16} />
                </>
              )}
            </button>

            {step === 2 && (
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setCode("");
                  setError("");
                }}
                disabled={busy}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Voltar atrás
              </button>
            )}
          </form>

          <div className="mt-5 flex items-start gap-2 rounded-lg border border-border bg-background px-3 py-2.5">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Acesso em duas etapas. As credenciais ficam guardadas apenas como resumo criográfico —
              nunca em texto claro no código.
            </p>
          </div>

          {config && (
            <div className="mt-3 rounded-lg border border-border bg-background px-3 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Variáveis do servidor
              </p>
              <p className="mt-1 font-mono text-[10px] leading-relaxed text-muted-foreground">
                ADMIN_EMAIL {config.emailSet ? "✓" : "✗"} · ADMIN_PASSWORD{" "}
                {config.passwordSet ? "✓" : "✗"} · ADMIN_2FA_CODE {config.codeSet ? "✓" : "✗"}
                {faltaVariavel ? (
                  <span className="text-destructive">
                    {" "}
                    — em falta: cria estas variáveis na Vercel (ambientes Production E Preview) e
                    faz redeploy.
                  </span>
                ) : !config.codeDigitsOk ? (
                  <span className="text-destructive">
                    {" "}
                    — o código de segurança deve conter só dígitos.
                  </span>
                ) : (
                  <span>
                    {" "}
                    — todas definidas ✓; se continuares a falhar, confirma os valores na Vercel.
                  </span>
                )}
              </p>
            </div>
          )}
        </div>

        <p className="mt-4 text-center font-mono text-[11px] text-muted-foreground">
          © 2026 AlphaGamer · Painel interno
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ shell */

type Tab =
  | "dashboard"
  | "users"
  | "orders"
  | "negocios"
  | "sales"
  | "products"
  | "accounts"
  | "payments"
  | "notes"
  | "messages"
  | "grupo"
  | "moderar"
  | "site";

const TABS: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "users", label: "Utilizadores", icon: Users },
  { id: "orders", label: "Compras", icon: ShoppingBag },
  { id: "negocios", label: "Negociações", icon: Handshake },
  { id: "sales", label: "Vendas", icon: TrendingUp },
  { id: "products", label: "Produtos", icon: Package },
  { id: "accounts", label: "ACC · Contas", icon: Boxes },
  { id: "payments", label: "Pagamentos", icon: Wallet },
  { id: "messages", label: "Mensagens", icon: MessageSquare },
  { id: "grupo", label: "Fake grupo", icon: Megaphone },
  { id: "moderar", label: "Grupo · Moderação", icon: ShieldCheck },
  { id: "site", label: "Site · Rodapé", icon: Globe },
  { id: "notes", label: "Notas", icon: StickyNote },
];

const LIVE_TABLES = [
  "profiles",
  "orders",
  "negotiations",
  "products",
  "accounts",
  "notes",
  "support_sessions",
  "support_messages",
  "chat_messages",
] as const;

function AdminApp({ onLock }: { onLock: () => void }) {
  const catalog = useCatalog();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const requestRef = useRef(0);
  const [state, setState] = useState<{
    profiles: ProfileAccount[] | null;
    orders: AdminOrder[] | null;
    negotiations: NegotiationRow[] | null;
    notes: NoteRow[] | null;
    products: ProductRow[] | null;
    accounts: AccountRow[] | null;
    sessions: SupportSessionRow[] | null;
  }>({
    profiles: null,
    orders: null,
    negotiations: null,
    notes: null,
    products: null,
    accounts: null,
    sessions: null,
  });

  useEffect(() => {
    const request = ++requestRef.current;
    let alive = true;
    Promise.all([
      fetchProfiles(),
      fetchOrders(),
      fetchNegotiations(),
      fetchNotes(),
      fetchProducts(),
      fetchAccounts(),
      fetchSupportSessions(),
    ]).then(([profiles, orders, negotiations, notes, products, accounts, sessions]) => {
      // Respostas velhas ficam de fora: um fetch lento não pode repor contas que
      // já foram apagadas enquanto este pedido ainda andava a caminho.
      if (!alive || requestRef.current !== request) return;
      setState({ profiles, orders, negotiations, notes, products, accounts, sessions });
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [tick]);

  useEffect(() => {
    const stop = subscribeLive([...LIVE_TABLES], () => setTick((value) => value + 1));
    const poll = window.setInterval(() => {
      if (!document.hidden) setTick((value) => value + 1);
    }, 10000);
    return () => {
      stop();
      window.clearInterval(poll);
    };
  }, []);

  const refresh = useCallback(() => setTick((value) => value + 1), []);

  const value = useMemo<AdminData>(
    () => ({
      ...state,
      loading: loading || !catalog.ready,
      missing: loading
        ? []
        : [
            ...(["profiles", "orders", "negotiations", "notes"] as const).filter(
              (key) => state[key] === null,
            ),
            ...(state.products === null ? ["products"] : []),
            ...(state.accounts === null ? ["accounts"] : []),
            ...(state.sessions === null ? ["support"] : []),
          ],
      refresh: () => {
        refresh();
        catalog.refetch();
      },
    }),
    [state, loading, catalog, refresh],
  );

  const showMissing = useSteadyFlag(value.missing.length > 0, SCHEMA_HINT_DELAY);

  const go = (next: Tab) => {
    setTab(next);
    setMenuOpen(false);
  };

  const active = TABS.find((item) => item.id === tab)!;

  const sidebar = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <img src="/alphagamer-logo.png" alt="" className="size-9 object-contain" />
        <span className="flex flex-col font-display text-sm font-bold uppercase leading-[0.9] text-slate-900">
          <span>Alpha</span>
          <span className="text-primary">Gamer</span>
        </span>
        <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-primary">
          admin
        </span>
      </div>

      <div className="px-3 pb-2">
        <p className="px-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Gestão
        </p>
      </div>

      <ul className="flex-1 space-y-0.5 px-3">
        {TABS.map((item) => {
          const Icon = item.icon;
          const on = item.id === tab;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => go(item.id)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  on
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                    : "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
                )}
              >
                <Icon size={17} aria-hidden="true" />
                {item.label}
                {on && <ChevronRight size={15} className="ml-auto" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <User size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">Admin AlphaGamer</span>
            <span className="block truncate text-[11px] text-muted-foreground">sessão local</span>
          </span>
        </div>
        <a
          href="/"
          className="mt-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          <LogOut size={14} /> Ver a loja
        </a>
        <button
          type="button"
          onClick={onLock}
          className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          <Lock size={14} /> Bloquear painel
        </button>
      </div>
    </nav>
  );

  return (
    <AdminDataContext.Provider value={value}>
      <div className="ag-admin-light min-h-dvh bg-background lg:flex">
        {/* Sidebar desktop */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-border bg-surface shadow-[1px_0_0_rgba(15,23,42,0.03)] lg:block">
          {sidebar}
        </aside>

        {/* Sidebar mobile */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-slate-900/35 backdrop-blur-sm"
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-border bg-surface shadow-2xl">
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Fechar menu"
                className="absolute right-3 top-4 grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-surface-2"
              >
                <X size={18} />
              </button>
              {sidebar}
            </div>
          </div>
        )}

        <div className="min-w-0 flex-1">
          {/* Topbar */}
          <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Abrir menu"
                className="grid size-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:text-foreground lg:hidden"
              >
                <Menu size={18} />
              </button>

              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-lg font-bold">{active.label}</p>
                <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
                  Painel de controlo AlphaGamer · Supabase em tempo real
                </p>
              </div>

              <WhatsAppBadge />

              <span className="hidden items-center gap-1.5 rounded-full border border-[#0f9d58]/35 bg-[#0f9d58]/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-[#0f9d58] sm:inline-flex">
                <span className="size-1.5 animate-pulse rounded-full bg-[#0f9d58]" /> tempo real
              </span>

              <button
                type="button"
                onClick={refresh}
                className="hidden shrink-0 items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-accent transition-colors hover:bg-accent/20 sm:inline-flex"
              >
                <Activity size={12} /> {loading ? "a sincronizar…" : "actualizar"}
              </button>
            </div>
          </header>

          <main className="px-4 py-6 sm:px-6 sm:py-8">
            <MissingTables missing={showMissing ? value.missing : []} />
            {tab === "dashboard" && <Dashboard />}
            {tab === "users" && <UsersPanel />}
            {tab === "orders" && <OrdersPanel />}
            {tab === "negocios" && <NegotiationsPanel />}
            {tab === "products" && <ProductsPanel />}
            {tab === "accounts" && <AccountsPanel />}
            {tab === "sales" && <SalesPanel />}
            {tab === "payments" && <PaymentsPanel />}
            {tab === "messages" && <MessagesPanel />}
            {tab === "grupo" && <FakeGroupPanel />}
            {tab === "moderar" && <GroupModerationPanel />}
            {tab === "site" && <SiteSettingsPanel />}
            {tab === "notes" && <NotesPanel />}
          </main>
        </div>
      </div>
    </AdminDataContext.Provider>
  );
}

/* --------------------------------------------------------------- dashboard */

function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
  tone?: "primary" | "accent" | "success";
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_6px_20px_rgba(15,23,42,0.03)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-lg",
            tone === "accent"
              ? "bg-accent/12 text-accent"
              : tone === "success"
                ? "bg-[#0f9d58]/12 text-[#0f9d58]"
                : "bg-primary/12 text-primary",
          )}
        >
          {icon}
        </span>
      </div>
      <p className="mt-3 font-display text-2xl font-bold sm:text-3xl">{value}</p>
      <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
        <TrendingUp size={12} className="text-[#0f9d58]" aria-hidden="true" />
        {hint}
      </p>
    </div>
  );
}

function Dashboard() {
  const { profiles, orders, loading } = useAdminData();
  const list = useMemo(() => orders ?? [], [orders]);
  const people = useMemo(() => profiles ?? [], [profiles]);
  const views = useMemo(() => list.map(orderView), [list]);
  const paidViews = useMemo(
    () =>
      views.filter((order) =>
        ["pago", "enviado", "concluido", "verificado"].includes(order.status),
      ),
    [views],
  );
  const total = paidViews.reduce((sum, order) => sum + order.amount, 0);
  const online = people.filter((person) => isOnline(person.last_seen)).length;
  const pending = views.filter((order) => order.status === "pendente").length;

  const byKind = useMemo(() => {
    const counts: Record<OrderKind, number> = {
      produto: 0,
      recarga: 0,
      acc: 0,
      venda: 0,
      premio: 0,
    };
    for (const order of views) counts[order.kind] += 1;
    return counts;
  }, [views]);

  const weekBars = useMemo(() => {
    const bars: { day: string; value: number }[] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - offset);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      const value = list.filter((order) => {
        const time = Date.parse(order.created_at);
        return !Number.isNaN(time) && time >= start.getTime() && time < end.getTime();
      }).length;
      bars.push({
        day: start.toLocaleDateString("pt-PT", { weekday: "short" }).replace(".", ""),
        value,
      });
    }
    return bars;
  }, [list]);

  const weekCount = weekBars.reduce((sum, bar) => sum + bar.value, 0);
  const maxBar = Math.max(1, ...weekBars.map((bar) => bar.value));
  const kindMeta: { key: OrderKind; label: string; color: string }[] = [
    { key: "recarga", label: "Recargas", color: "bg-primary" },
    { key: "produto", label: "Produtos", color: "bg-accent" },
    { key: "acc", label: "ACC · Contas", color: "bg-[#0f9d58]" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Utilizadores online"
          value={String(online)}
          hint="actividade nos últimos 90 segundos"
          icon={<Activity size={16} />}
          tone="success"
        />
        <StatCard
          label="Utilizadores registados"
          value={String(people.length)}
          hint={loading ? "a sincronizar…" : "contas criadas na loja"}
          icon={<Users size={16} />}
        />
        <StatCard
          label="Compras realizadas"
          value={String(views.length)}
          hint={pending > 0 ? `${pending} por confirmar` : "todas confirmadas"}
          icon={<ShoppingBag size={16} />}
          tone="accent"
        />
        <StatCard
          label="Receita acumulada"
          value={formatMT(total)}
          hint={`${formatMT(paidViews.length ? total / paidViews.length : 0)} ticket médio`}
          icon={<Wallet size={16} />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-border bg-surface p-4 sm:p-5 lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <div>
              <h2 className="font-display text-base font-semibold">Compras desta semana</h2>
              <p className="text-[11px] text-muted-foreground">Pedidos registados por dia</p>
            </div>
            <span className="font-mono text-xs text-muted-foreground">{weekCount} pedidos</span>
          </div>

          <div className="mt-6 flex h-48 items-end gap-2 sm:gap-3">
            {weekBars.map((bar, index) => (
              <div
                key={`${bar.day}-${index}`}
                className="flex min-w-0 flex-1 flex-col items-center gap-2"
              >
                <span className="font-mono text-[10px] text-muted-foreground">{bar.value}</span>
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-primary to-primary/60 transition-all"
                  style={{
                    height: `${Math.max(2, Math.round((bar.value / maxBar) * 100))}%`,
                    opacity: bar.value === 0 ? 0.25 : 1,
                  }}
                />
                <span className="text-[10px] text-muted-foreground">{bar.day}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
          <h2 className="font-display text-base font-semibold">Compras por tipo</h2>
          <p className="text-[11px] text-muted-foreground">Distribuição de todos os pedidos</p>
          <div className="mt-5 space-y-4">
            {kindMeta.map((meta) => {
              const value = byKind[meta.key];
              const pct = views.length ? Math.round((value / views.length) * 100) : 0;
              return (
                <div key={meta.key}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium">{meta.label}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {pct}% · {value}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className={cn("h-full rounded-full", meta.color)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 rounded-lg border border-border bg-background p-3">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Ticket médio
            </p>
            <p className="mt-1 font-display text-xl font-bold">
              {formatMT(paidViews.length ? total / paidViews.length : 0)}
            </p>
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-base font-semibold">Compras recentes</h2>
            <p className="text-[11px] text-muted-foreground">Últimos pedidos registados</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-primary">
            <BarChart3 size={12} /> {views.length}
          </span>
        </div>
        {views.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground sm:px-5">
            {orders === null
              ? loading
                ? "A carregar pedidos…"
                : "Sem ligação à tabela de compras — corre o schema.sql para começar."
              : "Ainda não há pedidos registados."}
          </p>
        ) : (
          <OrdersTable rows={views.slice(0, 6)} compact />
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------- utilizadores */

function UsersPanel() {
  const { profiles, orders, loading } = useAdminData();
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const list = profiles ?? [];
    const byUser = new Map<string, { count: number; spent: number }>();
    for (const order of orders ?? []) {
      if (!order.user_id) continue;
      const current = byUser.get(order.user_id) ?? { count: 0, spent: 0 };
      current.count += 1;
      current.spent += Number(order.amount) || 0;
      byUser.set(order.user_id, current);
    }
    return list.map((person) => ({
      id: person.id,
      name: person.full_name?.trim() || person.email?.split("@")[0] || "Sem nome",
      email: person.email ?? "—",
      avatar: person.avatar_url ?? null,
      since: formatDay(person.created_at),
      orders: byUser.get(person.id)?.count ?? 0,
      spent: byUser.get(person.id)?.spent ?? 0,
      online: isOnline(person.last_seen),
      lastSeen: person.last_seen,
    }));
  }, [profiles, orders]);

  const onlineNow = rows.filter((row) => row.online);
  const filtered = rows.filter(
    (row) =>
      row.name.toLowerCase().includes(query.toLowerCase()) ||
      row.email.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-xl border border-border bg-surface p-4 sm:p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Online agora</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0f9d58]/12 px-2.5 py-1 text-[11px] font-semibold text-[#0f9d58]">
              <span className="size-1.5 rounded-full bg-[#0f9d58]" /> {onlineNow.length}
            </span>
          </div>
          <ul className="mt-4 space-y-1">
            {onlineNow.map((person) => (
              <li
                key={person.id}
                className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-background"
              >
                <UserAvatar name={person.name} src={person.avatar} onlineDot />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{person.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {person.email}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                  {relativeTime(person.lastSeen)}
                </span>
              </li>
            ))}
            {onlineNow.length === 0 && (
              <li className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                {loading
                  ? "A verificar sessões…"
                  : "Ninguém online de momento. Quem abrir a loja com sessão iniciada aparece aqui."}
              </li>
            )}
          </ul>
        </section>

        <section className="rounded-xl border border-border bg-surface lg:col-span-3">
          <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="font-display text-base font-semibold">Utilizadores registados</h2>
              <p className="text-[11px] text-muted-foreground">
                {rows.length} {rows.length === 1 ? "conta" : "contas"}
                {query.trim()
                  ? ` · ${filtered.length} ${filtered.length === 1 ? "encontrada" : "encontradas"}`
                  : ""}
              </p>
            </div>
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Procurar nome ou email"
                aria-label="Procurar utilizador"
                className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25 sm:w-64"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border text-left font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium sm:px-5">Utilizador</th>
                  <th className="px-4 py-2.5 font-medium">Desde</th>
                  <th className="px-4 py-2.5 text-right font-medium">Pedidos</th>
                  <th className="px-4 py-2.5 text-right font-medium">Gasto</th>
                  <th className="px-4 py-2.5 font-medium sm:px-5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((person) => (
                  <tr key={person.id} className="transition-colors hover:bg-background/70">
                    <td className="px-4 py-3 sm:px-5">
                      <span className="flex items-center gap-3">
                        <UserAvatar
                          name={person.name}
                          src={person.avatar}
                          className="size-9 text-xs"
                        />
                        <span className="min-w-0">
                          <p className="truncate font-medium">{person.name}</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {person.email}
                          </p>
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {person.since}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{person.orders}</td>
                    <td className="px-4 py-3 text-right font-mono">{formatMT(person.spent)}</td>
                    <td className="px-4 py-3 sm:px-5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                          person.online
                            ? "bg-[#0f9d58]/12 text-[#0f9d58]"
                            : "bg-surface-2 text-muted-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            person.online ? "bg-[#0f9d58]" : "bg-muted-foreground",
                          )}
                        />
                        {person.online ? "Online" : `visto ${relativeTime(person.lastSeen)}`}
                      </span>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-sm text-muted-foreground sm:px-5"
                    >
                      {profiles === null
                        ? loading
                          ? "A carregar utilizadores…"
                          : "Sem ligação à tabela de perfis — corre o schema.sql para começar."
                        : rows.length === 0
                          ? "Ainda não há utilizadores registados."
                          : `Sem resultados para “${query}”.`}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ compras */

const KIND_LABEL: Record<OrderKind, string> = {
  produto: "Produto",
  recarga: "Recarga",
  acc: "ACC",
  venda: "Venda",
  premio: "🏆 Prémio",
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  pago: "pago",
  pendente: "pendente",
  enviado: "enviado",
  concluido: "concluído",
  verificado: "verificado",
  recusado: "recusado",
};

const STATUS_STYLE: Record<OrderStatus, string> = {
  pago: "bg-[#0f9d58]/12 text-[#0f9d58]",
  pendente: "bg-amber-500/12 text-amber-600",
  enviado: "bg-primary/12 text-primary",
  concluido: "bg-[#0f9d58]/12 text-[#0f9d58]",
  verificado: "bg-sky-500/12 text-sky-600",
  recusado: "bg-destructive/12 text-destructive",
};

function OrdersTable({
  rows,
  compact,
  onSelect,
}: {
  rows: OrderView[];
  compact?: boolean;
  onSelect?: (order: OrderView) => void;
}) {
  const { profiles } = useAdminData();
  const avatarByUser = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const person of profiles ?? []) map.set(person.id, person.avatar_url ?? null);
    return map;
  }, [profiles]);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-border text-left font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            <th className="px-4 py-2.5 font-medium sm:px-5">Referência</th>
            <th className="px-4 py-2.5 font-medium">Artigo</th>
            {!compact && <th className="px-4 py-2.5 font-medium">Comprador</th>}
            <th className="px-4 py-2.5 text-right font-medium">Valor</th>
            {!compact && <th className="px-4 py-2.5 font-medium">Método</th>}
            <th className="px-4 py-2.5 font-medium">Estado</th>
            <th className="px-4 py-2.5 font-medium sm:px-5">Data</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((order) => (
            <tr
              key={order.id}
              onClick={() => onSelect?.(order)}
              className={cn(
                "transition-colors hover:bg-background/70",
                onSelect && "cursor-pointer",
              )}
            >
              <td className="px-4 py-3 font-mono text-xs sm:px-5">{order.ref}</td>
              <td className="px-4 py-3">
                <p className="font-medium">{order.item}</p>
                <span className="mt-0.5 inline-block rounded-sm bg-surface-2 px-1.5 py-px font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                  {KIND_LABEL[order.kind]}
                </span>
                {order.kind === "premio" && order.raw.payment_method === "campanha" && (
                  <span className="mt-1 block w-fit rounded-sm bg-amber-400/15 px-1.5 py-px font-mono text-[10px] uppercase tracking-wide text-amber-600">
                    🏆 Campanha de convites
                  </span>
                )}
              </td>
              {!compact && (
                <td className="px-4 py-3">
                  <span className="flex items-center gap-2.5 text-muted-foreground">
                    <UserAvatar
                      name={order.buyer}
                      src={order.raw.user_id ? (avatarByUser.get(order.raw.user_id) ?? null) : null}
                      className="size-7 text-[10px]"
                    />
                    <span className="min-w-0 truncate">{order.buyer}</span>
                  </span>
                </td>
              )}
              <td className="px-4 py-3 text-right font-mono">{formatMT(order.amount)}</td>
              {!compact && (
                <td className="px-4 py-3 text-muted-foreground">
                  <span className="block">{order.method}</span>
                  {(() => {
                    const proof = (order.raw.proof_message ?? "").toLowerCase();
                    if (!proof.includes("firstreach") && !proof.includes("frp_")) return null;
                    return (
                      <span className="mt-0.5 inline-block rounded-sm bg-primary/10 px-1.5 py-px font-mono text-[9px] font-semibold uppercase tracking-wide text-primary">
                        FirstReach
                      </span>
                    );
                  })()}
                </td>
              )}
              <td className="px-4 py-3">
                <span
                  className={cn(
                    "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium capitalize",
                    STATUS_STYLE[order.status],
                  )}
                >
                  {STATUS_LABEL[order.status]}
                </span>
              </td>
              <td className="px-4 py-3 font-mono text-xs text-muted-foreground sm:px-5">
                {order.date}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <dt className="shrink-0 text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-right text-sm font-medium">{value}</dd>
    </div>
  );
}

function OrderDetail({ order, onClose }: { order: OrderView; onClose: () => void }) {
  const { refresh } = useAdminData();
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const raw = order.raw;

  const change = async (next: OrderStatus) => {
    setStatus(next);
    setBusy(true);
    setError(null);
    const result = await updateOrder(order.id, { status: next });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível actualizar o estado.");
      setStatus(order.status);
      return;
    }
    refresh();
  };

  const phone = formatPhone(raw.buyer_phone);
  const proofUrl = safeHttpUrl(raw.proof_image_url);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-900/35 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative flex h-full w-full max-w-md flex-col border-l border-border bg-background shadow-2xl">
        <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3.5">
          <span className="min-w-0 flex-1">
            <p className="truncate font-mono text-sm font-bold">{order.ref}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {formatDate(raw.created_at)} · {KIND_LABEL[order.kind]}
            </p>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhe"
            className="grid size-9 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:text-foreground"
          >
            <X size={16} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <section className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center gap-3">
              {raw.item_image ? (
                <img
                  src={raw.item_image}
                  alt=""
                  className="size-14 shrink-0 rounded-lg border border-border object-cover"
                />
              ) : (
                <span className="grid size-14 shrink-0 place-items-center rounded-lg border border-border bg-surface-2 text-muted-foreground">
                  <Package size={18} />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-semibold">
                  {raw.item_name || order.item}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {[raw.item_subtitle, raw.qty && raw.qty > 1 ? `${raw.qty} un.` : null]
                    .filter(Boolean)
                    .join(" · ") || KIND_LABEL[order.kind]}
                </p>
              </div>
            </div>
            <dl className="mt-3 divide-y divide-border border-t border-border">
              <DetailRow
                label="Unitário"
                value={raw.unit_price ? formatMT(Number(raw.unit_price)) : undefined}
              />
              <DetailRow label="Frete" value={raw.freight ? formatMT(Number(raw.freight)) : "—"} />
              <DetailRow
                label="Total"
                value={<span className="font-mono">{formatMT(order.amount)}</span>}
              />
            </dl>
          </section>

          <section className="rounded-xl border border-border bg-surface p-4">
            <h3 className="font-display text-sm font-semibold">Comprador</h3>
            <dl className="mt-2 divide-y divide-border border-t border-border">
              <DetailRow label="Nome" value={raw.buyer_name ?? "—"} />
              <DetailRow label="Email" value={raw.buyer_email} />
              <DetailRow
                label="WhatsApp"
                value={
                  phone ? (
                    <a
                      href={`https://wa.me/${(raw.buyer_phone ?? "").replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline-offset-2 hover:underline"
                    >
                      {phone}
                    </a>
                  ) : undefined
                }
              />
              <DetailRow
                label="Conta"
                value={
                  raw.user_id ? (
                    <span className="font-mono text-[11px]">{raw.user_id.slice(0, 8)}</span>
                  ) : (
                    "visitante"
                  )
                }
              />
            </dl>
          </section>

          {(raw.province || raw.game_id) && (
            <section className="rounded-xl border border-border bg-surface p-4">
              <h3 className="font-display text-sm font-semibold">
                {raw.province ? "Entrega" : "Conta de jogo"}
              </h3>
              <dl className="mt-2 divide-y divide-border border-t border-border">
                <DetailRow label="Província" value={raw.province} />
                <DetailRow label="Distrito" value={raw.district} />
                <DetailRow label="Bairro" value={raw.neighbourhood} />
                <DetailRow label="País" value={raw.country} />
                <DetailRow label="ID do jogo" value={raw.game_id} />
                <DetailRow label="Zona" value={raw.zone_id} />
              </dl>
            </section>
          )}

          <section className="rounded-xl border border-border bg-surface p-4">
            <h3 className="font-display text-sm font-semibold">Pagamento</h3>
            <dl className="mt-2 divide-y divide-border border-t border-border">
              <DetailRow label="Método" value={raw.payment_method} />
              <DetailRow
                label="Mensagem"
                value={
                  raw.proof_message ? (
                    <span className="block max-w-[60%] whitespace-pre-wrap text-right text-xs leading-relaxed text-muted-foreground">
                      {raw.proof_message}
                    </span>
                  ) : undefined
                }
              />
              <DetailRow label="Ficheiro" value={raw.proof_file_name} />
            </dl>
            {proofUrl ? (
              <a
                href={proofUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-3 block overflow-hidden rounded-lg border border-border"
              >
                <img
                  src={proofUrl}
                  alt="Comprovativo da transferência"
                  className="max-h-64 w-full object-contain bg-surface-2"
                />
              </a>
            ) : (
              <p className="mt-3 rounded-lg border border-dashed border-border px-3 py-4 text-center text-[11px] text-muted-foreground">
                Sem screenshot anexado.
              </p>
            )}
          </section>

          {raw.kind === "premio" && raw.payment_method === "campanha" && (
            <section className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4">
              <h3 className="font-display text-sm font-semibold text-amber-600">
                🏆 Pedido da campanha de convites
              </h3>
              <dl className="mt-2 divide-y divide-amber-400/25 border-t border-amber-400/25">
                <DetailRow label="ID do jogo" value={raw.game_id || "—"} />
                <DetailRow label="WhatsApp" value={formatPhone(raw.buyer_phone) || "—"} />
              </dl>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Ao marcar como pago, o prémio fica entregue e o progresso do convidador reinicia
                para um novo ciclo de convites.
              </p>
              {["pago", "enviado", "concluido", "verificado"].includes(status) ? (
                <p className="mt-3 text-xs font-medium text-[#0f9d58]">
                  Prémio pago — o ciclo do convidador reinicia.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => void change("pago")}
                  disabled={busy}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#0f9d58] px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {busy && status === "pago" && (
                    <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                  )}
                  Marcar como pago
                </button>
              )}
            </section>
          )}

          <section className="rounded-xl border border-border bg-surface p-4">
            <h3 className="font-display text-sm font-semibold">Estado do pedido</h3>
            <p className="mt-1 text-[11px] text-muted-foreground">
              A mudança é guardada de imediato na base de dados.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  "pendente",
                  "pago",
                  "enviado",
                  "concluido",
                  "verificado",
                  "recusado",
                ] as OrderStatus[]
              ).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => void change(option)}
                  disabled={busy}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-xs font-medium transition-colors disabled:opacity-50",
                    status === option
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground hover:border-primary/50",
                  )}
                >
                  {busy && status === option && (
                    <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                  )}
                  {STATUS_LABEL[option]}
                </button>
              ))}
            </div>
            {error && <p className="mt-3 text-xs text-destructive">{error}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

function OrdersPanel() {
  const { orders, loading } = useAdminData();
  const [filter, setFilter] = useState<"tudo" | "pagos" | OrderKind>("tudo");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const views = useMemo(() => (orders ?? []).map(orderView), [orders]);
  const term = query.trim().toLowerCase();
  const rows = views.filter((order) => {
    const isPaid = ["pago", "enviado", "concluido", "verificado"].includes(order.status);
    const matchFilter =
      filter === "tudo" ? true : filter === "pagos" ? isPaid : order.kind === filter;
    return (
      matchFilter &&
      (!term ||
        order.ref.toLowerCase().includes(term) ||
        order.item.toLowerCase().includes(term) ||
        order.buyer.toLowerCase().includes(term) ||
        (order.raw.proof_message ?? "").toLowerCase().includes(term))
    );
  });
  const total = rows.reduce((sum, order) => sum + order.amount, 0);
  const selected = views.find((order) => order.id === selectedId) ?? null;

  const filters: { id: "tudo" | "pagos" | OrderKind; label: string }[] = [
    { id: "tudo", label: "Tudo" },
    { id: "pagos", label: "Pagos" },
    { id: "produto", label: "Produtos" },
    { id: "recarga", label: "Recargas" },
    { id: "acc", label: "ACC" },
    { id: "venda", label: "Vendas" },
    { id: "premio", label: "Prémios" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
              filter === item.id
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-surface text-muted-foreground hover:border-primary/50 hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
        <div className="relative ml-auto">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Referência, artigo ou comprador"
            aria-label="Procurar compra"
            className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25 sm:w-72"
          />
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {rows.length} pedidos · {formatMT(total)}
        </span>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="border-b border-border px-4 py-3 sm:px-5">
          <h2 className="font-display text-base font-semibold">
            {filter === "tudo"
              ? "Todas as compras"
              : filter === "pagos"
                ? "Vendas confirmadas e pagas"
                : `Compras de ${KIND_LABEL[filter as OrderKind]}`}
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Clica num pedido para veres o comprador, o contact e o comprovativo.
          </p>
        </div>
        {rows.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-muted-foreground sm:px-5">
            {orders === null
              ? loading
                ? "A carregar pedidos…"
                : "Sem ligação à tabela de compras — corre o schema.sql para começar."
              : term
                ? `Nenhum pedido corresponde a “${query.trim()}”.`
                : "Ainda não há pedidos registados."}
          </p>
        ) : (
          <OrdersTable rows={rows} onSelect={(order) => setSelectedId(order.id)} />
        )}
      </section>

      {selected && <OrderDetail order={selected} onClose={() => setSelectedId(null)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ produtos */

type EditableProduct = {
  id: string;
  name: string;
  brand: string;
  price: string;
  condition: "novo" | "2mao";
  origin: "nacional" | "internacional";
  description: string;
  bio: string;
  card: string;
  hero: string;
  gallery: string[];
  specs: { label: string; value: string }[];
  features: string;
  featured: boolean;
  active: boolean;
};

const emptyProduct = (): EditableProduct => ({
  id: `novo-${Date.now()}`,
  name: "",
  brand: "",
  price: "",
  condition: "novo",
  origin: "nacional",
  description: "",
  bio: "",
  card: "",
  hero: "",
  gallery: [],
  specs: [],
  features: "",
  featured: false,
  active: true,
});

const productFromRow = (row: ProductRow): EditableProduct => ({
  id: row.id,
  name: row.name,
  brand: row.brand,
  price: row.price,
  condition: row.condition === "2mao" ? "2mao" : "novo",
  origin: row.origin === "internacional" ? "internacional" : "nacional",
  description: row.description,
  bio: row.bio,
  card: row.card_image,
  hero: row.hero_image,
  gallery: Array.isArray(row.gallery) ? row.gallery : [],
  specs: Array.isArray(row.specs) ? row.specs : [],
  features: (Array.isArray(row.features) ? row.features : []).join("\n"),
  featured: row.featured === true,
  active: row.active !== false,
});

const productToRow = (draft: EditableProduct, position: number): ProductRow => ({
  id: draft.id,
  name: draft.name.trim(),
  brand: draft.brand.trim(),
  price: draft.price.trim(),
  condition: draft.condition,
  origin: draft.origin,
  description: draft.description,
  bio: draft.bio,
  card_image: draft.card.trim(),
  hero_image: draft.hero.trim() || draft.card.trim(),
  gallery: draft.gallery,
  specs: draft.specs,
  features: draft.features
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean),
  featured: draft.featured,
  active: draft.active,
  position,
});

function ProductsPanel() {
  const { products, refresh } = useAdminData();
  const productsSource = products === null ? "erro" : "db";
  const [items, setItems] = useState<EditableProduct[]>([]);
  const [origin, setOrigin] = useState<"nacional" | "internacional">("nacional");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditableProduct | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const run = async (id: string, task: () => Promise<unknown>) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await task();
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    if (products) setItems(products.map(productFromRow));
  }, [products]);

  const visible = items.filter((item) => item.origin === origin);
  const selected = items.find((item) => item.id === selectedId) ?? null;

  const open = (item: EditableProduct | null) => {
    setSelectedId(item?.id ?? null);
    setDbError(null);
    setDraft(item ? structuredClone(item) : { ...emptyProduct(), origin });
  };

  const close = () => {
    setSelectedId(null);
    setDraft(null);
    setDbError(null);
  };

  const save = async () => {
    if (!draft || !draft.name.trim()) return;
    const position = Math.max(
      0,
      items.findIndex((item) => item.id === draft.id),
    );
    setDbError(null);
    const result = await saveProduct(productToRow(draft, position));
    if (!result.ok) {
      setDbError(result.error ?? "Não foi possível guardar o artigo.");
      return;
    }
    setItems((prev) => {
      const exists = prev.some((item) => item.id === draft.id);
      return exists ? prev.map((item) => (item.id === draft.id ? draft : item)) : [...prev, draft];
    });
    refresh();
    close();
  };

  const remove = async (id: string) => {
    setDbError(null);
    const result = await removeProduct(id);
    if (!result.ok) {
      setDbError(result.error ?? "Não foi possível remover o artigo.");
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (selectedId === id) close();
    refresh();
  };

  const toggleActive = async (item: EditableProduct) => {
    const next = { ...item, active: !item.active };
    const position = Math.max(
      0,
      items.findIndex((entry) => entry.id === item.id),
    );
    setDbError(null);
    const result = await saveProduct(productToRow(next, position));
    if (!result.ok) {
      setDbError(result.error ?? "Não foi possível actualizar o artigo.");
      return;
    }
    setItems((prev) => prev.map((entry) => (entry.id === item.id ? next : entry)));
    refresh();
  };

  // Alterna entre novo e 2.ª mão: só quando está marcado como usado é que o
  // selo "2ª mão" aparece na loja.
  const toggleCondition = async (item: EditableProduct) => {
    const next: EditableProduct = {
      ...item,
      condition: item.condition === "novo" ? "2mao" : "novo",
    };
    next.specs = next.specs.map((spec) =>
      spec.label === "Estado"
        ? {
            ...spec,
            value: next.condition === "novo" ? "Novo" : "2.ª mão · testado na loja",
          }
        : spec,
    );
    const position = Math.max(
      0,
      items.findIndex((entry) => entry.id === item.id),
    );
    setDbError(null);
    const result = await saveProduct(productToRow(next, position));
    if (!result.ok) {
      setDbError(result.error ?? "Não foi possível actualizar o artigo.");
      return;
    }
    setItems((prev) => prev.map((entry) => (entry.id === item.id ? next : entry)));
    if (selectedId === item.id) setDraft(next);
    refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
          {(["nacional", "internacional"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setOrigin(option)}
              aria-pressed={origin === option}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                origin === option
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option === "internacional" && <Globe size={13} />}
              {option === "internacional" ? "Internacionais master" : "Nacionais"}
            </button>
          ))}
        </div>

        <span className="font-mono text-xs text-muted-foreground">
          {visible.length} artigos ·{" "}
          {productsSource === "erro" ? "sem ligação à base de dados" : "base de dados"}
        </span>

        <button
          type="button"
          onClick={() => open(null)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus size={15} /> Publicar artigo
        </button>
      </div>

      {dbError && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
          {dbError}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="lg:col-span-3">
          {visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center">
              <Package size={26} className="mx-auto text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold">Ainda sem artigos</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
                Publica o primeiro artigo desta categoria para aparecer na loja.
              </p>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {visible.map((item) => (
                <li
                  key={item.id}
                  className="group overflow-hidden rounded-xl border border-border bg-surface"
                >
                  <div className="flex gap-3 p-3">
                    <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-background">
                      {item.card ? (
                        <img src={item.card} alt="" className="size-full object-cover" />
                      ) : (
                        <ImagePlus size={18} className="text-muted-foreground" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-semibold">
                        {item.name || "Sem nome"}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {item.brand} · {item.condition === "novo" ? "novo" : "2ª mão"}
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-primary">
                        {item.price || "—"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-t border-border bg-background/60 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => open(item)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium transition-colors hover:border-primary/60"
                    >
                      <Pencil size={12} /> Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void run(`pub-${item.id}`, () => toggleActive(item))}
                      disabled={busyId !== null}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium transition-colors hover:border-primary/60 disabled:opacity-60"
                    >
                      {busyId === `pub-${item.id}` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : item.active ? (
                        <Eye size={12} />
                      ) : (
                        <EyeOff size={12} />
                      )}
                      {item.active ? "Publicado" : "Oculto"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void run(`cond-${item.id}`, () => toggleCondition(item))}
                      disabled={busyId !== null}
                      title={
                        item.condition === "novo"
                          ? "Marcar como usado (2.ª mão)"
                          : "Marcar como novo"
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium transition-colors hover:border-primary/60 disabled:opacity-60"
                    >
                      {busyId === `cond-${item.id}` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Tag size={12} />
                      )}
                      {item.condition === "novo" ? "Novo" : "2.ª mão"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void run(`rm-${item.id}`, () => remove(item.id))}
                      disabled={busyId !== null}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-destructive disabled:opacity-60"
                    >
                      {busyId === `rm-${item.id}` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Trash2 size={12} />
                      )}
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-2">
          {draft ? (
            <div className="rounded-xl border border-primary/40 bg-surface">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-accent">
                    {draft.origin === "internacional" ? "Internacional master" : "Artigo nacional"}
                  </p>
                  <h2 className="font-display text-sm font-semibold">
                    {selected ? "Editar artigo" : "Novo artigo"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Fechar editor"
                  className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="max-h-[70vh] space-y-3 overflow-y-auto p-4">
                <Field label="Nome do artigo">
                  <input
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    placeholder="Oppo R11s"
                    className={fieldClass}
                  />
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Marca">
                    <input
                      value={draft.brand}
                      onChange={(event) => setDraft({ ...draft, brand: event.target.value })}
                      placeholder="Oppo"
                      className={fieldClass}
                    />
                  </Field>
                  <Field
                    label="Preço"
                    hint={
                      parseMT(draft.price) > 0
                        ? `Normalizado: ${formatMT(parseMT(draft.price))}`
                        : undefined
                    }
                  >
                    <input
                      value={draft.price}
                      onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                      placeholder="5.500 MT"
                      className={fieldClass}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Condição">
                    <select
                      value={draft.condition}
                      onChange={(event) =>
                        setDraft({ ...draft, condition: event.target.value as "novo" | "2mao" })
                      }
                      className={cn(fieldClass, "cursor-pointer")}
                    >
                      <option value="novo">Novo</option>
                      <option value="2mao">2ª mão</option>
                    </select>
                  </Field>
                  <Field label="Categoria">
                    <select
                      value={draft.origin}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          origin: event.target.value as "nacional" | "internacional",
                        })
                      }
                      className={cn(fieldClass, "cursor-pointer")}
                    >
                      <option value="nacional">Nacional</option>
                      <option value="internacional">Internacional master</option>
                    </select>
                  </Field>
                </div>

                <Field label="Rótulo curto (aparece no cartão)">
                  <input
                    value={draft.bio}
                    onChange={(event) => setDraft({ ...draft, bio: event.target.value })}
                    placeholder="novo · testado na loja"
                    className={fieldClass}
                  />
                </Field>

                <Field label="Descrição completa">
                  <textarea
                    value={draft.description}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                    rows={4}
                    className="w-full resize-none rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <ImageSlot
                    label="Imagem principal do card"
                    hint="É esta que os users veem na loja."
                    value={draft.card}
                    onChange={(card) => setDraft({ ...draft, card })}
                    placeholder="/r11s.png"
                    frame="aspect-[4/3]"
                  >
                    <div className="space-y-1 border-t border-border px-2 py-1.5">
                      <p className="truncate text-[11px] font-semibold">
                        {draft.name || "Sem nome"}
                      </p>
                      <p className="truncate font-mono text-[11px] font-bold text-primary">
                        {draft.price || "—"}
                      </p>
                    </div>
                  </ImageSlot>
                  <ImageSlot
                    label="Imagem de visualização"
                    hint="A primeira que aparece ao abrir."
                    value={draft.hero}
                    onChange={(hero) => setDraft({ ...draft, hero })}
                    placeholder="/r11s.png"
                    frame="aspect-square"
                  />
                </div>

                <GalleryField
                  label="Mais fotos"
                  photos={draft.gallery}
                  onChange={(gallery) => setDraft({ ...draft, gallery })}
                  placeholder={"/r11s-2.png\n/r11s-3.png"}
                />

                <Field label="Especificações (label | valor)">
                  <div className="space-y-2">
                    {draft.specs.map((spec, index) => (
                      <div key={`${spec.label}-${index}`} className="flex gap-2">
                        <input
                          value={spec.label}
                          onChange={(event) => {
                            const specs = [...draft.specs];
                            specs[index] = { ...specs[index]!, label: event.target.value };
                            setDraft({ ...draft, specs });
                          }}
                          placeholder="RAM"
                          className={cn(fieldClass, "h-9")}
                        />
                        <input
                          value={spec.value}
                          onChange={(event) => {
                            const specs = [...draft.specs];
                            specs[index] = { ...specs[index]!, value: event.target.value };
                            setDraft({ ...draft, specs });
                          }}
                          placeholder="6 GB"
                          className={cn(fieldClass, "h-9")}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({ ...draft, specs: draft.specs.filter((_, i) => i !== index) })
                          }
                          aria-label="Remover especificação"
                          className="grid size-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:text-destructive"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, specs: [...draft.specs, { label: "", value: "" }] })
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
                    >
                      <Plus size={12} /> Adicionar linha
                    </button>
                  </div>
                </Field>

                <Field label="Destaques (um por linha)">
                  <textarea
                    value={draft.features}
                    onChange={(event) => setDraft({ ...draft, features: event.target.value })}
                    rows={3}
                    placeholder={
                      "Entrega para todas as províncias e distritos\nApoio pós-venda no chat AlphaGamer"
                    }
                    className="w-full resize-none rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                </Field>
              </div>

              <div className="flex gap-2 border-t border-border px-4 py-3">
                <button
                  type="button"
                  onClick={close}
                  className="h-10 flex-1 rounded-md border border-border text-sm font-medium transition-colors hover:border-primary/60"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void run("save-product", save)}
                  disabled={busyId !== null || !draft.name.trim()}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-45"
                >
                  {busyId === "save-product" ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> A guardar…
                    </>
                  ) : (
                    <>
                      <Check size={15} /> Guardar
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center">
              <Pencil size={24} className="mx-auto text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold">Editor</p>
              <p className="mx-auto mt-1 max-w-[24ch] text-sm text-muted-foreground">
                Escolhe um artigo para editar ou publica um novo.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</label>
      {children}
      {hint && <p className="mt-1 font-mono text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function PreviewImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={src}
      alt=""
      onError={() => setFailed(true)}
      className="absolute inset-0 size-full object-cover"
    />
  );
}

function ImageSlot({
  label,
  hint,
  value,
  onChange,
  placeholder,
  frame = "aspect-[4/3]",
  children,
}: {
  label: string;
  hint?: string | undefined;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  frame?: string;
  children?: React.ReactNode;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await uploadCatalogImage(file));
    } catch {
      setError("Não foi possível carregar essa imagem. Tenta outra.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</label>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={cn(fieldClass, "min-w-0 flex-1 font-mono text-xs")}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-2 disabled:opacity-60"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          {busy ? "A carregar…" : "Ficheiro"}
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => void pick(event.target.files)}
      />
      <div className="mt-2 overflow-hidden rounded-lg border border-border bg-background">
        <div className={cn("relative grid place-items-center bg-surface-2", frame)}>
          <ImagePlus size={16} className="text-muted-foreground" aria-hidden="true" />
          {value && <PreviewImage key={value} src={value} />}
        </div>
        {children}
      </div>
      {error && <p className="mt-1 text-[11px] font-medium text-destructive">{error}</p>}
      {hint && <p className="mt-1 font-mono text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function GalleryField({
  label,
  hint,
  photos,
  onChange,
  placeholder,
}: {
  label: string;
  hint?: string | undefined;
  photos: string[];
  onChange: (photos: string[]) => void;
  placeholder: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const added: string[] = [];
      for (const file of Array.from(files)) {
        added.push(await uploadCatalogImage(file));
      }
      onChange([...photos, ...added]);
    } catch {
      setError("Não foi possível carregar as fotos. Tenta outra vez.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</label>
      <textarea
        value={photos.join("\n")}
        onChange={(event) => onChange(event.target.value.split("\n").filter(Boolean))}
        rows={3}
        placeholder={placeholder}
        className="w-full resize-none rounded-md border border-input bg-background px-3 py-2.5 font-mono text-xs outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(event) => void pick(event.target.files)}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-2 disabled:opacity-60"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          {busy ? "A carregar…" : "Escolher fotos"}
        </button>
        <span className="font-mono text-[11px] text-muted-foreground">
          ou escreve um link por linha
        </span>
      </div>
      {error && <p className="mt-1 text-[11px] font-medium text-destructive">{error}</p>}
      {photos.length > 0 ? (
        <div className="mt-2 grid grid-cols-4 gap-2">
          {photos.map((photo, index) => (
            <span
              key={`${photo}-${index}`}
              className="relative aspect-[4/3] overflow-hidden rounded-md border border-border bg-background"
            >
              <PreviewImage src={photo} />
              <button
                type="button"
                aria-label="Remover foto"
                onClick={() => onChange(photos.filter((_, i) => i !== index))}
                className="absolute right-1 top-1 grid size-5 place-items-center rounded bg-black/70 text-white transition-colors hover:bg-black"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-2 font-mono text-[11px] text-muted-foreground">
          Sem fotos extra — fica só com a imagem de visualização.
        </p>
      )}
      {hint && <p className="mt-1 font-mono text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

/* ------------------------------------------------------------- contas ACC */

type EditableAccount = {
  id: string;
  name: string;
  accountId: string;
  game: string;
  level: string;
  created: string;
  prime: string;
  region: string;
  price: string;
  status: string;
  summary: string;
  description: string;
  card: string;
  hero: string;
  gallery: string[];
  highlights: string;
  featured: boolean;
  active: boolean;
  negotiable: boolean;
};

const emptyAccount = (): EditableAccount => ({
  id: `acc-${Date.now()}`,
  name: "",
  accountId: "",
  game: "Free Fire",
  level: "",
  created: "",
  prime: "",
  region: "",
  price: "",
  status: "pronta a jogar",
  summary: "",
  description: "",
  card: "",
  hero: "",
  gallery: [],
  highlights: "",
  featured: false,
  active: true,
  negotiable: true,
});

const GAME_OPTIONS = ["Free Fire", "Free Fire Brasil", "eFootball IOS", "PUBG Mobile", "Roblox"];

const GAME_SLUGS: Record<string, string> = {
  "Free Fire": "free-fire",
  "Free Fire Brasil": "free-fire-br",
  "eFootball IOS": "efootball",
  "PUBG Mobile": "pubg",
  Roblox: "roblox",
};

const gameLabelOf = (slug: string) =>
  Object.keys(GAME_SLUGS).find((label) => GAME_SLUGS[label] === slug) ?? slug;

const splitLines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const accountFromRow = (row: AccountRow): EditableAccount => ({
  id: row.id,
  name: row.name,
  accountId: row.account_id ?? "",
  game: row.game_label || gameLabelOf(row.game),
  level: row.level ? String(row.level) : "",
  created: row.created_year ? String(row.created_year) : "",
  prime: row.prime ?? "",
  region: row.region,
  price: row.price,
  status: row.status,
  summary: row.summary,
  description: row.description,
  card: row.card_image,
  hero: row.hero_image,
  gallery: Array.isArray(row.gallery) ? row.gallery : [],
  highlights: (Array.isArray(row.highlights) ? row.highlights : []).join("\n"),
  featured: row.featured === true,
  active: row.active !== false,
  negotiable: row.negotiable !== false,
});

const accountToRow = (draft: EditableAccount, position: number): AccountRow => ({
  id: draft.id,
  name: draft.name.trim(),
  game: GAME_SLUGS[draft.game] ?? "free-fire",
  game_label: draft.game,
  account_id: draft.accountId.trim(),
  level: Number(draft.level) || 0,
  created_year: Number(draft.created) || 0,
  region: draft.region.trim(),
  prime: draft.prime.trim(),
  price: draft.price.trim(),
  status: draft.status.trim(),
  summary: draft.summary.trim(),
  description: draft.description,
  highlights: splitLines(draft.highlights),
  card_image: draft.card.trim(),
  hero_image: draft.hero.trim() || draft.card.trim(),
  gallery: draft.gallery,
  featured: draft.featured,
  active: draft.active,
  negotiable: draft.negotiable,
  position,
});

function AccountsPanel() {
  const { accounts, refresh } = useAdminData();
  const accountsSource = accounts === null ? "erro" : "db";
  const [items, setItems] = useState<EditableAccount[]>([]);
  const [draft, setDraft] = useState<EditableAccount | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [featureNote, setFeatureNote] = useState<string | null>(null);
  const [pickId, setPickId] = useState("");

  const [busyId, setBusyId] = useState<string | null>(null);
  const run = async (id: string, task: () => Promise<unknown>) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await task();
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    if (accounts) setItems(accounts.map(accountFromRow));
  }, [accounts]);

  const open = (account: EditableAccount | null) => {
    setSelectedId(account?.id ?? null);
    setDbError(null);
    setDraft(account ? structuredClone(account) : emptyAccount());
  };
  const close = () => {
    setSelectedId(null);
    setDraft(null);
    setDbError(null);
  };

  const persist = async (next: EditableAccount, position: number) => {
    setDbError(null);
    const result = await saveAccount(accountToRow(next, position));
    if (!result.ok) {
      setDbError(result.error ?? "Não foi possível guardar a conta.");
      return false;
    }
    setItems((prev) =>
      prev.some((item) => item.id === next.id)
        ? prev.map((item) => (item.id === next.id ? next : item))
        : [...prev, next],
    );
    refresh();
    return true;
  };

  const save = async () => {
    if (!draft || !draft.name.trim()) return;
    const position = Math.max(
      0,
      items.findIndex((item) => item.id === draft.id),
    );
    if (await persist(draft, position)) close();
  };

  const remove = async (id: string) => {
    setDbError(null);
    const result = await removeAccount(id);
    if (!result.ok) {
      setDbError(result.error ?? "Não foi possível remover a conta.");
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (selectedId === id) close();
    refresh();
  };

  const featuredItems = items.filter((item) => item.featured);
  const candidates = items.filter((item) => !item.featured && item.id !== selectedId);

  const setFeatured = async (item: EditableAccount, featured: boolean) => {
    const position = Math.max(
      0,
      items.findIndex((entry) => entry.id === item.id),
    );
    const saved = await persist({ ...item, featured }, position);
    if (saved) setFeatureNote(null);
    return saved;
  };

  const toggleFeatured = async (item: EditableAccount) => {
    if (!item.featured && featuredItems.length >= 3) {
      setFeatureNote(
        "Já estão 3 contas em destaque na home — retira uma antes de destacares outra.",
      );
      return;
    }
    await setFeatured(item, !item.featured);
  };

  const toggleSold = async (item: EditableAccount) => {
    const sold = item.status.trim().toLowerCase() === "vendida";
    const position = Math.max(
      0,
      items.findIndex((entry) => entry.id === item.id),
    );
    await persist({ ...item, status: sold ? "pronta a jogar" : "vendida" }, position);
  };

  const toggleNegotiable = async (item: EditableAccount) => {
    const position = Math.max(
      0,
      items.findIndex((entry) => entry.id === item.id),
    );
    await persist({ ...item, negotiable: !item.negotiable }, position);
  };

  const addFeatured = async () => {
    const item = items.find((entry) => entry.id === pickId);
    if (!item) return;
    if (featuredItems.length >= 3) {
      setFeatureNote(
        "Já estão 3 contas em destaque na home — retira uma antes de acrescentar outra.",
      );
      return;
    }
    if (await setFeatured(item, true)) setPickId("");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-mono text-xs text-muted-foreground">
          {items.length} contas publicadas ·{" "}
          {items.filter((item) => item.status !== "vendida").length} disponíveis ·{" "}
          {accountsSource === "erro" ? "sem ligação à base de dados" : "base de dados"}
        </p>
        <button
          type="button"
          onClick={() => open(null)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus size={15} /> Publicar conta
        </button>
      </div>

      {dbError && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
          {dbError}
        </p>
      )}

      <section className="rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-widest text-accent">Home</p>
            <h2 className="font-display text-sm font-semibold">
              Contas ACC em destaque ({featuredItems.length}/3)
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
              São estas que aparecem no topo da homepage, no bloco “Em destaque”.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={pickId}
              onChange={(event) => setPickId(event.target.value)}
              aria-label="Escolher conta para destacar"
              className="h-10 max-w-[15rem] min-w-0 rounded-md border border-input bg-background px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
            >
              <option value="">
                {candidates.length > 0 ? "Escolhe uma conta…" : "Sem outras contas"}
              </option>
              {candidates.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name || item.id}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void run("add-featured", addFeatured)}
              disabled={busyId !== null || !pickId}
              className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-45"
            >
              {busyId === "add-featured" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Star size={14} />
              )}
              Destacar
            </button>
          </div>
        </div>

        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {featuredItems.slice(0, 3).map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-2 rounded-lg border border-border bg-background p-2"
            >
              <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-md bg-surface-2">
                {item.card ? (
                  <img src={item.card} alt="" className="size-full object-cover" />
                ) : (
                  <ImagePlus size={16} className="text-muted-foreground" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold">
                  {item.name || "Sem nome"}
                </span>
                <span className="block truncate font-mono text-[11px] font-bold text-primary">
                  {item.price || "—"}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void run(`unfeature-${item.id}`, () => setFeatured(item, false))}
                disabled={busyId !== null}
                aria-label="Retirar do destaque"
                className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-destructive disabled:opacity-60"
              >
                {busyId === `unfeature-${item.id}` ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <X size={14} />
                )}
              </button>
            </li>
          ))}
          {featuredItems.length === 0 && (
            <li className="rounded-lg border border-dashed border-border px-3 py-5 text-center text-xs text-muted-foreground sm:col-span-3">
              Nenhuma conta em destaque — escolhe até 3 na lista.
            </li>
          )}
        </ul>

        {featureNote && (
          <p className="mt-2 text-[11px] font-medium text-amber-400">{featureNote}</p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <ul className="grid gap-3 sm:grid-cols-2">
            {items.map((account) => (
              <li
                key={account.id}
                className="overflow-hidden rounded-xl border border-border bg-surface"
              >
                <div className="relative aspect-[16/9] overflow-hidden border-b border-border bg-surface-2">
                  {account.card ? (
                    <img src={account.card} alt="" className="size-full object-cover" />
                  ) : (
                    <span className="grid size-full place-items-center text-muted-foreground">
                      <ImagePlus size={22} />
                    </span>
                  )}
                  <span className="absolute left-2 top-2 rounded-md bg-black/65 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-white backdrop-blur">
                    {account.game}
                  </span>
                  <span
                    className={cn(
                      "absolute right-2 top-2 rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide backdrop-blur",
                      account.active ? "bg-[#0f9d58]/85 text-white" : "bg-black/65 text-white",
                    )}
                  >
                    {account.active ? "publicada" : "oculta"}
                  </span>
                </div>
                <div className="p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-display text-sm font-semibold">
                      {account.name || "Sem nome"}
                    </p>
                    <p className="shrink-0 font-mono text-sm font-bold text-primary">
                      {account.price || "—"}
                    </p>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    Nível {account.level || "—"} · {account.region || "—"} · {account.status}
                  </p>
                  <div className="mt-2 flex items-center gap-2 border-t border-border pt-2">
                    <button
                      type="button"
                      onClick={() => open(account)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium transition-colors hover:border-primary/60"
                    >
                      <Pencil size={12} /> Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void run(`sold-${account.id}`, () => toggleSold(account))}
                      disabled={busyId !== null}
                      title={
                        account.status.trim().toLowerCase() === "vendida"
                          ? "Marcar como disponível"
                          : "Marcar como comprada"
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-60",
                        account.status.trim().toLowerCase() === "vendida"
                          ? "border-destructive/50 bg-destructive/10 text-destructive"
                          : "border-border text-muted-foreground hover:border-[#0f9d58]/50 hover:text-[#0f9d58]",
                      )}
                    >
                      {busyId === `sold-${account.id}` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <ShoppingBag size={12} />
                      )}
                      {account.status.trim().toLowerCase() === "vendida" ? "Vendida" : "Disponível"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void run(`feat-${account.id}`, () => toggleFeatured(account))}
                      disabled={busyId !== null}
                      title={account.featured ? "Remover da home" : "Colocar em destaque na home"}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-60",
                        account.featured
                          ? "border-accent/50 bg-accent/10 text-accent"
                          : "border-border text-muted-foreground hover:border-primary/60",
                      )}
                    >
                      {busyId === `feat-${account.id}` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Star size={12} fill={account.featured ? "currentColor" : "none"} />
                      )}
                      {account.featured ? "Destaque" : "Destacar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void run(`neg-${account.id}`, () => toggleNegotiable(account))}
                      disabled={busyId !== null}
                      title={
                        account.negotiable
                          ? "Desactivar negociação: esta conta passa a ser só compra directa"
                          : "Permitir negociação nesta conta"
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-60",
                        account.negotiable
                          ? "border-border text-muted-foreground hover:border-primary/60"
                          : "border-amber-400/50 bg-amber-400/10 text-amber-500",
                      )}
                    >
                      {busyId === `neg-${account.id}` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Handshake size={12} />
                      )}
                      {account.negotiable ? "Negociável" : "Sem negociação"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void run(`rma-${account.id}`, () => remove(account.id))}
                      disabled={busyId !== null}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-destructive disabled:opacity-60"
                    >
                      {busyId === `rma-${account.id}` ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Trash2 size={12} />
                      )}
                      Remover
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-2">
          {draft ? (
            <div className="rounded-xl border border-primary/40 bg-surface">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-accent">
                    Conta ACC
                  </p>
                  <h2 className="font-display text-sm font-semibold">
                    {selectedId ? "Editar conta" : "Publicar conta"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Fechar editor"
                  className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="max-h-[70vh] space-y-3 overflow-y-auto p-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Nome da conta">
                    <input
                      value={draft.name}
                      onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                      placeholder="ACC 1111"
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="ID da conta" hint="Aparece no detalhe da ACC">
                    <input
                      value={draft.accountId}
                      onChange={(event) => setDraft({ ...draft, accountId: event.target.value })}
                      placeholder="123456789"
                      className={fieldClass}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Jogo">
                    <select
                      value={draft.game}
                      onChange={(event) => setDraft({ ...draft, game: event.target.value })}
                      className={cn(fieldClass, "cursor-pointer")}
                    >
                      {GAME_OPTIONS.map((game) => (
                        <option key={game} value={game}>
                          {game}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label="Preço"
                    hint={
                      parseMT(draft.price) > 0
                        ? `Normalizado: ${formatMT(parseMT(draft.price))}`
                        : undefined
                    }
                  >
                    <input
                      value={draft.price}
                      onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                      placeholder="500 MT"
                      className={fieldClass}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <Field label="Nível">
                    <input
                      value={draft.level}
                      onChange={(event) => setDraft({ ...draft, level: event.target.value })}
                      placeholder="62"
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="Região">
                    <input
                      value={draft.region}
                      onChange={(event) => setDraft({ ...draft, region: event.target.value })}
                      placeholder="África"
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="Estado">
                    <input
                      value={draft.status}
                      onChange={(event) => setDraft({ ...draft, status: event.target.value })}
                      placeholder="pronta a jogar"
                      className={fieldClass}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Ano de criação" hint="Usado nos filtros de /acc">
                    <input
                      value={draft.created}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          created: event.target.value.replace(/\D/g, "").slice(0, 4),
                        })
                      }
                      placeholder="2022"
                      inputMode="numeric"
                      maxLength={4}
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="Prime">
                    <input
                      value={draft.prime}
                      onChange={(event) => setDraft({ ...draft, prime: event.target.value })}
                      placeholder="Nível 3"
                      className={fieldClass}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <ImageSlot
                    label="Imagem principal do card"
                    hint="É esta que os users veem na lista."
                    value={draft.card}
                    onChange={(card) => setDraft({ ...draft, card })}
                    placeholder="/acc-1111.jpg"
                    frame="aspect-[16/9]"
                  >
                    <div className="flex items-center justify-between gap-2 border-t border-border px-2 py-1.5">
                      <p className="truncate text-[11px] font-semibold">
                        {draft.name || "Sem nome"}
                      </p>
                      <p className="shrink-0 font-mono text-[11px] font-bold text-primary">
                        {draft.price || "—"}
                      </p>
                    </div>
                  </ImageSlot>
                  <ImageSlot
                    label="Imagem de visualização"
                    hint="A primeira ao abrir a conta."
                    value={draft.hero}
                    onChange={(hero) => setDraft({ ...draft, hero })}
                    placeholder="/acc-1111.jpg"
                    frame="aspect-[16/10]"
                  />
                </div>

                <GalleryField
                  label="Mais fotos"
                  photos={draft.gallery}
                  onChange={(gallery) => setDraft({ ...draft, gallery })}
                  placeholder={"/acc-1111-2.jpg\n/acc-1111-3.jpg"}
                />

                <Field label="Resumo (aparece no cartão)">
                  <input
                    value={draft.summary}
                    onChange={(event) => setDraft({ ...draft, summary: event.target.value })}
                    placeholder="conta Free Fire · pronta a jogar"
                    className={fieldClass}
                  />
                </Field>

                <Field label="Descrição">
                  <textarea
                    value={draft.description}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                    rows={4}
                    className="w-full resize-none rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                </Field>

                <Field label="Destaques (um por linha)">
                  <textarea
                    value={draft.highlights}
                    onChange={(event) => setDraft({ ...draft, highlights: event.target.value })}
                    rows={3}
                    className="w-full resize-none rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                </Field>
              </div>

              <div className="flex gap-2 border-t border-border px-4 py-3">
                <button
                  type="button"
                  onClick={close}
                  className="h-10 flex-1 rounded-md border border-border text-sm font-medium transition-colors hover:border-primary/60"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void run("save-account", save)}
                  disabled={busyId !== null || !draft.name.trim()}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-45"
                >
                  {busyId === "save-account" ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> A guardar…
                    </>
                  ) : (
                    <>
                      <Check size={15} /> Publicar
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center">
              <Boxes size={24} className="mx-auto text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold">Publicar ACC</p>
              <p className="mx-auto mt-1 max-w-[24ch] text-sm text-muted-foreground">
                Imagem do card, imagem de visualização e galeria numa só ficha.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- mensagens */

const timeOf = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
};

const SENDER_BADGE: Record<string, string> = {
  ai: "Assistente IA",
  admin: "Suporte de admin",
  user: "Cliente",
};

function PaymentsPanel() {
  const [draft, setDraft] = useState<PaymentSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchPaymentSettings().then((value) => {
      if (alive) setDraft(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  const update = (key: keyof PaymentSettings, value: string) => {
    setDraft((current) => ({ ...(current ?? DEFAULT_PAYMENT_SETTINGS), [key]: value }));
    setSavedAt(null);
  };

  const save = async () => {
    if (!draft || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await savePaymentSettings(draft);
      if (!result.ok) {
        setError(result.error ?? "Não foi possível guardar as definições.");
        return;
      }
      setSavedAt(Date.now());
    } finally {
      setBusy(false);
    }
  };

  const methods: { key: "mpesa" | "emola"; label: string; note: string }[] = [
    { key: "mpesa", label: "M-Pesa", note: "Menu *150# → Enviar dinheiro" },
    { key: "emola", label: "e-Mola", note: "Menu *150# → Transferências" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-mono text-xs text-muted-foreground">
          Números que recebem os pagamentos no checkout
        </p>
        <span className="ml-auto rounded-full border border-accent/35 bg-accent/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-accent">
          {savedAt
            ? `guardado ${new Date(savedAt).toLocaleTimeString("pt-PT")}`
            : "alterações locais"}
        </span>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
          {error}
        </p>
      )}

      {draft === null ? (
        <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center text-sm text-muted-foreground">
          A carregar definições de pagamento…
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {methods.map((method) => (
              <section key={method.key} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-white p-1">
                    <img src={methodLogo(method.key)} alt="" className="size-full object-contain" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold">{method.label}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{method.note}</p>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <Field label="Número de telefone">
                    <input
                      value={draft[`${method.key}Number` as keyof PaymentSettings]}
                      onChange={(event) =>
                        update(`${method.key}Number` as keyof PaymentSettings, event.target.value)
                      }
                      inputMode="tel"
                      placeholder="+258 84 000 0000"
                      maxLength={30}
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="Titular da conta">
                    <input
                      value={draft[`${method.key}Holder` as keyof PaymentSettings]}
                      onChange={(event) =>
                        update(`${method.key}Holder` as keyof PaymentSettings, event.target.value)
                      }
                      placeholder="Nome do titular"
                      maxLength={80}
                      className={fieldClass}
                    />
                  </Field>
                </div>
              </section>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Aplicar no checkout</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Guardar actualiza o número mostrado ao cliente em M-Pesa e e-Mola, já com a
                confirmação por WhatsApp.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy}
              className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> A guardar…
                </>
              ) : (
                <>
                  <Check size={15} /> Guardar números
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function SalesPanel() {
  const { orders, loading, refresh } = useAdminData();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openNote, setOpenNote] = useState<string | null>(null);

  const views = useMemo(
    () => (orders ?? []).map(orderView).filter((order) => order.kind === "venda"),
    [orders],
  );

  const setStatus = async (id: string, status: OrderStatus) => {
    if (busyId) return;
    setBusyId(id + status);
    setError(null);
    const result = await updateOrder(id, { status });
    setBusyId(null);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível actualizar o estado.");
      return;
    }
    refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-mono text-xs text-muted-foreground">
          {views.length === 1 ? "1 conta vendida" : `${views.length} contas vendidas`} · aguardam
          verificação da equipa
        </p>
        <span className="ml-auto rounded-full border border-accent/35 bg-accent/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-accent">
          {views.filter((order) => order.status === "pendente").length} pendentes
        </span>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
          {error}
        </p>
      )}

      {views.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center">
          <TrendingUp size={26} className="mx-auto text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-display text-base font-semibold">Ainda sem vendas</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
            Quando um utilizador vender uma conta pelo site, o pedido aparece aqui com os dados de
            login e o estado da negociação.
          </p>
          {loading && <p className="mt-3 text-xs text-muted-foreground">A carregar…</p>}
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {views.map((order) => {
            const id = `sale-${order.id}`;
            const busy = busyId !== null;
            const phone = formatPhone(order.raw.buyer_phone);
            const expanded = openNote === order.id;
            return (
              <li
                key={order.id}
                className="overflow-hidden rounded-xl border border-border bg-surface"
              >
                <div className="flex items-start justify-between gap-3 border-b border-border bg-background/60 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-bold">{order.ref}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {order.item} · {order.buyer}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize",
                      STATUS_STYLE[order.status],
                    )}
                  >
                    {STATUS_LABEL[order.status]}
                  </span>
                </div>

                <dl className="space-y-2 px-4 py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      Vendedor
                    </dt>
                    <dd className="min-w-0 text-right font-medium">{order.buyer}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      WhatsApp
                    </dt>
                    <dd className="min-w-0 text-right font-mono text-xs">
                      {phone ? (
                        <a
                          href={`https://wa.me/${(order.raw.buyer_phone ?? "").replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline-offset-2 hover:underline"
                        >
                          {phone}
                        </a>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      Recebido
                    </dt>
                    <dd className="text-right text-xs text-muted-foreground">
                      {formatDate(order.raw.created_at)}
                    </dd>
                  </div>
                </dl>

                {order.raw.note && (
                  <div className="border-t border-border px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setOpenNote(expanded ? null : order.id)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Lock size={12} />{" "}
                      {expanded ? "Ocultar dados da conta" : "Ver dados da conta"}
                    </button>
                    {expanded && (
                      <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground">
                        {order.raw.note}
                      </pre>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 border-t border-border bg-background/60 px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => void setStatus(order.id, "verificado")}
                    disabled={busy}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-50",
                      order.status === "verificado"
                        ? "border-sky-500/50 bg-sky-500/10 text-sky-600"
                        : "border-border hover:border-primary/50",
                    )}
                  >
                    {busyId === id + "verificado" && <Loader2 size={12} className="animate-spin" />}
                    Verificado
                  </button>
                  <button
                    type="button"
                    onClick={() => void setStatus(order.id, "concluido")}
                    disabled={busy}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-50",
                      order.status === "concluido"
                        ? "border-[#0f9d58]/50 bg-[#0f9d58]/10 text-[#0f9d58]"
                        : "border-border hover:border-primary/50",
                    )}
                  >
                    {busyId === id + "concluido" && <Loader2 size={12} className="animate-spin" />}
                    Conta vendida
                  </button>
                  <button
                    type="button"
                    onClick={() => void setStatus(order.id, "recusado")}
                    disabled={busy}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-50",
                      order.status === "recusado"
                        ? "border-destructive/50 bg-destructive/10 text-destructive"
                        : "border-border text-muted-foreground hover:border-destructive/50 hover:text-destructive",
                    )}
                  >
                    {busyId === id + "recusado" && <Loader2 size={12} className="animate-spin" />}
                    Recusar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function MessagesPanel() {
  const { sessions, profiles, loading, refresh } = useAdminData();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessageRow[] | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  const selected = sessions?.find((session) => session.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedId) {
      setMessages(null);
      return;
    }
    let alive = true;
    const load = () => {
      void fetchSupportMessages(selectedId).then((rows) => {
        if (alive) setMessages(rows);
      });
    };
    load();
    const stop = subscribeLive(["support_messages", "support_sessions"], load);
    const poll = window.setInterval(() => {
      if (!document.hidden) load();
    }, 5000);
    return () => {
      alive = false;
      stop();
      window.clearInterval(poll);
    };
  }, [selectedId]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, selectedId]);

  const send = async () => {
    const value = draft.trim();
    if (!value || !selectedId || busy) return;
    setBusy(true);
    setError(null);
    const result = await sendSupportMessage(selectedId, "admin", value);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível enviar a mensagem.");
    } else {
      setDraft("");
      const rows = await fetchSupportMessages(selectedId);
      if (rows) setMessages(rows);
    }
    setBusy(false);
  };

  const toggleAi = async () => {
    if (!selected) return;
    setError(null);
    const result = await setSupportAi(selected.id, !selected.ai_enabled);
    if (!result.ok) setError(result.error ?? "Não foi possível alterar a assistente.");
    refresh();
  };

  const withSessions = new Set(
    (sessions ?? []).map((session) => session.user_id).filter((id): id is string => !!id),
  );
  const candidates = (profiles ?? []).filter((profile) => !withSessions.has(profile.id));

  const startWith = async (profile: ProfileAccount) => {
    if (opening) return;
    setError(null);
    setOpening(profile.id);
    try {
      const id = `sup-${profile.id}`;
      const result = await createSupportSession({
        id,
        userId: profile.id,
        userName: profile.full_name || profile.email || "Cliente",
        userEmail: profile.email ?? null,
        userAvatar: profile.avatar_url ?? null,
      });
      if (!result.ok) {
        setError(result.error ?? "Não foi possível abrir a conversa.");
        return;
      }
      setPicking(false);
      setSelectedId(id);
      refresh();
    } finally {
      setOpening(null);
    }
  };

  const filtered = (sessions ?? []).filter((session) => {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return `${session.user_name} ${session.user_email ?? ""} ${session.subject}`
      .toLowerCase()
      .includes(needle);
  });

  const conversation = (
    <section className="flex h-full min-h-0 flex-col rounded-xl border border-border bg-surface">
      {!selected ? (
        <div className="grid flex-1 place-items-center px-6 py-12 text-center">
          <div>
            <MessageSquare size={24} className="mx-auto text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 font-display text-base font-semibold">Mensagens de suporte</p>
            <p className="mx-auto mt-1 max-w-[34ch] text-sm text-muted-foreground">
              As conversas do chat de suporte aparecem aqui em tempo real — responde, liga ou
              desliga a assistente para cada cliente.
            </p>
          </div>
        </div>
      ) : (
        <>
          <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
            <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 font-semibold text-foreground">
              {initials(selected.user_name)}
              {selected.user_avatar && (
                <img
                  src={selected.user_avatar}
                  alt=""
                  className="absolute inset-0 size-full rounded-full object-cover"
                />
              )}
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-semibold">
                {selected.user_name}
                <span className="ml-2 font-mono text-[11px] font-normal text-muted-foreground">
                  {selected.user_email ?? "sem email"}
                </span>
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {selected.subject} · aberta {relativeTime(selected.created_at)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void toggleAi()}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wide transition-colors",
                selected.ai_enabled
                  ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
              aria-pressed={selected.ai_enabled}
            >
              <Bot size={13} /> assistente {selected.ai_enabled ? "ligada" : "desligada"}
            </button>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground lg:hidden"
              aria-label="Voltar à lista"
            >
              <X size={16} />
            </button>
          </header>

          <div
            ref={listRef}
            className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 py-4"
          >
            {messages === null && (
              <p className="py-6 text-center text-sm text-muted-foreground">A carregar…</p>
            )}
            {messages?.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Ainda não há mensagens nesta conversa.
              </p>
            )}
            {messages?.map((message) => {
              const mine = message.sender === "admin";
              const badge = SENDER_BADGE[message.sender];
              return (
                <div
                  key={message.id}
                  className={cn("flex", mine ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[80%] rounded-xl px-3 py-2 text-sm leading-snug",
                      mine
                        ? "rounded-br-md bg-primary text-primary-foreground"
                        : message.sender === "ai"
                          ? "rounded-bl-md border border-primary/25 bg-primary/10 text-foreground"
                          : "rounded-bl-md bg-background text-foreground",
                    )}
                  >
                    {!mine && badge && (
                      <span className="mb-1 inline-flex items-center gap-1 rounded-sm bg-background px-1.5 py-px font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
                        <Bot size={10} /> {badge}
                      </span>
                    )}
                    {mine && (
                      <span className="mb-1 inline-flex items-center gap-1 rounded-sm bg-white/15 px-1.5 py-px font-mono text-[9px] uppercase tracking-wide">
                        <ShieldCheck size={10} /> {badge}
                      </span>
                    )}
                    <span className="whitespace-pre-wrap break-words">{message.body}</span>
                    <span
                      className={cn(
                        "mt-1 block text-right text-[10px] leading-none",
                        mine ? "text-primary-foreground/70" : "text-muted-foreground",
                      )}
                    >
                      {timeOf(message.created_at)}
                    </span>
                  </div>
                </div>
              );
            })}
            {error && <p className="text-center text-xs text-destructive">{error}</p>}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
            className="flex shrink-0 items-end gap-2 border-t border-border px-4 py-3"
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={
                selected.ai_enabled ? "Responder como suporte de admin…" : "Responder ao cliente…"
              }
              aria-label="Mensagem"
              className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
            />
            <button
              type="submit"
              disabled={!draft.trim() || busy}
              className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-45"
            >
              <Send size={15} /> Enviar
            </button>
          </form>
        </>
      )}
    </section>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Procurar cliente ou email"
            aria-label="Procurar conversa"
            className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
          />
        </div>
        <button
          type="button"
          onClick={() => setPicking((value) => !value)}
          className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus size={16} /> Nova conversa
        </button>
      </div>

      {picking && (
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            Enviar mensagem a um utilizador
          </p>
          {candidates.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Todos os utilizadores registados já têm conversa aberta.
            </p>
          ) : (
            <ul className="mt-3 grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
              {candidates.map((profile) => (
                <li key={profile.id}>
                  <button
                    type="button"
                    onClick={() => void startWith(profile)}
                    disabled={opening !== null}
                    className="flex w-full items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5 text-left transition-colors hover:border-primary/50 disabled:opacity-60"
                  >
                    <UserAvatar
                      name={profile.full_name || profile.email || "C"}
                      src={profile.avatar_url ?? null}
                      className="size-8 text-xs"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {profile.full_name || "Sem nome"}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {profile.email ?? profile.phone ?? "sem email"}
                      </span>
                    </span>
                    {opening === profile.id ? (
                      <Loader2 size={15} className="shrink-0 animate-spin text-primary" />
                    ) : (
                      <ChevronRight size={15} className="shrink-0 text-muted-foreground" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <section
          className={cn(
            "flex max-h-[70vh] min-h-0 flex-col rounded-xl border border-border bg-surface",
            selected && "hidden lg:flex",
          )}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              Conversas ({filtered.length})
            </p>
            <button
              type="button"
              onClick={refresh}
              className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Actualizar lista"
            >
              <Activity size={14} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {sessions === null && !loading && (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                Corre o schema.sql no Supabase para activar as mensagens.
              </p>
            )}
            {sessions === null && loading && (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                A carregar conversas…
              </p>
            )}
            {sessions?.length === 0 && (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                Ainda não há conversas.
              </p>
            )}
            {filtered.map((session) => (
              <button
                key={session.id}
                type="button"
                onClick={() => setSelectedId(session.id)}
                className={cn(
                  "flex w-full items-center gap-3 border-b border-border/60 px-4 py-3 text-left transition-colors",
                  session.id === selectedId ? "bg-primary/10" : "hover:bg-surface-2",
                )}
              >
                <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold">
                  {initials(session.user_name)}
                  {session.user_avatar && (
                    <img
                      src={session.user_avatar}
                      alt=""
                      className="absolute inset-0 size-full rounded-full object-cover"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium">{session.user_name}</span>
                    {!session.ai_enabled && (
                      <span className="shrink-0 rounded-sm bg-accent/15 px-1 py-px font-mono text-[9px] uppercase text-accent">
                        admin
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {session.subject}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                  {relativeTime(session.updated_at)}
                </span>
              </button>
            ))}
          </div>
        </section>

        <div className={cn("min-h-[420px]", !selected && "hidden lg:block")}>{conversation}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- notas */

type Note = {
  id: string;
  name: string;
  email: string;
  password: string;
  extra: string;
  savedAt: number;
};

const NOTES_KEY = "alphagamer.admin.notes.v1";

const norm = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const emptyNote = (): Note => ({
  id: `nota-${Date.now()}`,
  name: "",
  email: "",
  password: "",
  extra: "",
  savedAt: Date.now(),
});

/** Lê as notas locais; o conteúdo vem cifrado e é aberto com a chave da sessão. */
const readNotes = async (): Promise<Note[]> => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(NOTES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return await Promise.all(
      parsed.map(async (entry: Note) => ({
        ...entry,
        email: await decryptSecret(entry.email ?? ""),
        password: await decryptSecret(entry.password ?? ""),
        extra: await decryptSecret(entry.extra ?? ""),
      })),
    );
  } catch {
    return [];
  }
};

/** Grava as notas locais cifradas — nunca texto em claro no navegador. */
const writeNotes = async (notes: Note[]): Promise<void> => {
  if (typeof window === "undefined") return;
  try {
    const safe = await Promise.all(
      notes.map(async (note) => ({
        ...note,
        email: await encryptSecret(note.email),
        password: await encryptSecret(note.password),
        extra: await encryptSecret(note.extra),
      })),
    );
    window.localStorage.setItem(NOTES_KEY, JSON.stringify(safe));
  } catch {
    /* armazenamento indisponível (modo privado) */
  }
};

const maskSecret = (value: string) => (value ? "•".repeat(Math.min(value.length, 14)) : "—");

const noteFromRow = (row: NoteRow): Note => ({
  id: row.id,
  name: row.name ?? "",
  email: row.email ?? "",
  password: row.password ?? "",
  extra: row.extra ?? "",
  savedAt: Date.parse(row.saved_at ?? row.updated_at ?? "") || Date.now(),
});

const noteToRow = (note: Note): NoteRow => ({
  id: note.id,
  name: note.name,
  email: note.email,
  password: note.password,
  extra: note.extra,
  saved_at: new Date(note.savedAt).toISOString(),
});

const noteToEncryptedRow = async (note: Note): Promise<NoteRow> => ({
  ...noteToRow(note),
  email: await encryptSecret(note.email),
  password: await encryptSecret(note.password),
  extra: await encryptSecret(note.extra),
});

const noteFromDecryptedRow = (
  row: NoteRow,
  plain: { email: string; password: string; extra: string; savedAt: number },
): Note => ({
  id: row.id,
  name: row.name ?? "",
  email: plain.email,
  password: plain.password,
  extra: plain.extra,
  savedAt: plain.savedAt,
});

/** Lê as linhas da base de dados e descifra o conteúdo com a chave da sessão. */
const readRowNotes = async (rows: NoteRow[]): Promise<Note[]> =>
  Promise.all(
    rows.map(async (row) => {
      const [email, password, extra] = await Promise.all([
        decryptSecret(row.email ?? ""),
        decryptSecret(row.password ?? ""),
        decryptSecret(row.extra ?? ""),
      ]);
      return noteFromDecryptedRow(row, {
        email,
        password,
        extra,
        savedAt: Date.parse(row.saved_at ?? row.updated_at ?? "") || Date.now(),
      });
    }),
  );

/** Notas ainda em texto claro — são regravadas cifradas em segundo plano. */
const needsCipher = (rows: NoteRow[]) =>
  rows.filter((row) =>
    [row.email ?? "", row.password ?? "", row.extra ?? ""].some(
      (value) => value && !isEncryptedValue(value),
    ),
  );

const noteWhatsMessage = (note: Note) =>
  [
    "*AlphaGamer — nota de conta*",
    `Conta: ${note.name || "—"}`,
    note.email ? `Email: ${note.email}` : null,
    note.password ? `Password: ${note.password}` : null,
    note.extra ? `Anotações:\n${note.extra}` : null,
    `Guardada em: ${new Date(note.savedAt).toLocaleString("pt-PT")}`,
  ]
    .filter(Boolean)
    .join("\n");

const openWhatsApp = (message: string) =>
  window.open(
    `https://wa.me/?text=${encodeURIComponent(message)}`,
    "_blank",
    "noopener,noreferrer",
  );

function NegotiationsPanel() {
  const { negotiations, loading, refresh } = useAdminData();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const copy = async (row: NegotiationRow) => {
    try {
      await navigator.clipboard.writeText(row.whatsapp);
      setCopiedId(row.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const toggle = async (row: NegotiationRow) => {
    setBusyId(row.id);
    await updateNegotiation(row.id, row.status === "tratado" ? "novo" : "tratado");
    setBusyId(null);
    refresh();
  };

  if (loading) {
    return <p className="font-mono text-xs text-muted-foreground">A carregar negociações…</p>;
  }
  if (!negotiations) {
    return (
      <p className="font-mono text-xs text-muted-foreground">
        Não foi possível carregar as negociações.
      </p>
    );
  }
  if (negotiations.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface px-5 py-12 text-center">
        <p className="font-display text-lg font-semibold">Sem propostas de negociação</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Quando alguém negociar uma conta ACC, a proposta aparece aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="font-mono text-xs text-muted-foreground">
        {negotiations.length} proposta{negotiations.length === 1 ? "" : "s"} · copia o número e fala
        directo no WhatsApp
      </p>

      {negotiations.map((row) => {
        const treated = row.status === "tratado";
        return (
          <article
            key={row.id}
            className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-primary/40"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words font-display text-base font-semibold">
                  {row.account_name}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  {formatDate(row.created_at)}
                </p>
              </div>
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest",
                  treated ? "bg-[#0f9d58]/12 text-[#0f9d58]" : "bg-amber-400/15 text-amber-500",
                )}
              >
                {treated ? "tratado" : "novo"}
              </span>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-background p-3">
                <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Proposta
                </p>
                <p className="mt-1 font-display text-lg font-bold">
                  {formatMT(Number(row.offer_amount))}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-background p-3">
                <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  WhatsApp
                </p>
                <p className="mt-1 break-all font-mono text-sm">{row.whatsapp}</p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copy(row)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                  copiedId === row.id
                    ? "border-[#0f9d58]/50 bg-[#0f9d58]/10 text-[#0f9d58]"
                    : "border-border text-muted-foreground hover:border-primary/60 hover:text-foreground",
                )}
              >
                <Copy size={12} />
                {copiedId === row.id ? "Copiado!" : "Copiar número"}
              </button>
              <a
                href={`https://wa.me/${row.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-[#0f9d58]/50 hover:text-[#0f9d58]"
              >
                <WhatsAppIcon size={12} /> Abrir WhatsApp
              </a>
              <button
                type="button"
                onClick={() => void toggle(row)}
                disabled={busyId === row.id}
                title={treated ? "Marcar como novo" : "Marcar como tratado"}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/60 disabled:opacity-60"
              >
                {busyId === row.id ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : treated ? (
                  "Reabrir"
                ) : (
                  "Marcar tratado"
                )}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function NotesPanel() {
  const { notes: noteRows, loading, refresh } = useAdminData();
  const [notes, setNotes] = useState<Note[]>([]);
  const [source, setSource] = useState<"db" | "local">("db");
  const [dbError, setDbError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Note | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [locked, setLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const migrated = useRef(false);

  useEffect(() => {
    if (loading) return;
    let alive = true;
    if (noteRows === null) {
      setSource("local");
      void readNotes().then((local) => {
        if (alive) setNotes(local);
      });
      return () => {
        alive = false;
      };
    }
    const load = async () => {
      setLocked(true);
      try {
        if (!migrated.current && noteRows.length === 0) {
          const local = await readNotes();
          if (local.length > 0) {
            migrated.current = true;
            setSource("db");
            setNotes(local);
            const results = await Promise.all(
              local.map(async (note) => saveNote(await noteToEncryptedRow(note))),
            );
            if (!alive) return;
            if (results.some((result) => !result.ok)) {
              setSource("local");
              setNotes(await readNotes());
              return;
            }
            refresh();
            return;
          }
        }
        const rows = await readRowNotes(noteRows);
        if (!alive) return;
        setSource("db");
        setNotes(rows);

        // Notas antigas ainda em texto claro → cifra em segundo plano.
        const pending = needsCipher(noteRows);
        if (pending.length > 0) {
          const upgraded = await Promise.all(
            pending.map(async (row) => saveNote(await noteToEncryptedRow(noteFromRow(row)))),
          );
          if (alive && upgraded.some((result) => result.ok)) refresh();
        }
      } finally {
        if (alive) setLocked(false);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, [loading, noteRows, refresh]);

  const open = (note: Note | null) => {
    setSelectedId(note?.id ?? null);
    setDbError(null);
    setDraft(note ? structuredClone(note) : emptyNote());
    setShowFormPassword(false);
  };

  const close = () => {
    setSelectedId(null);
    setDraft(null);
    setDbError(null);
  };

  const save = async () => {
    if (!draft) return;
    if (!draft.name.trim() && !draft.email.trim()) return;
    const saved = { ...draft, savedAt: Date.now() };
    const next = notes.some((note) => note.id === saved.id)
      ? notes.map((note) => (note.id === saved.id ? saved : note))
      : [saved, ...notes];
    setNotes(next);
    if (source === "local") {
      await writeNotes(next);
      close();
      return;
    }
    setDbError(null);
    setSaving(true);
    try {
      const result = await saveNote(await noteToEncryptedRow(saved));
      if (!result.ok) {
        setDbError(result.error ?? "Não foi possível guardar a nota.");
        setNotes(notes);
        return;
      }
      refresh();
      close();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (removingId) return;
    setRemovingId(id);
    try {
      const next = notes.filter((note) => note.id !== id);
      setNotes(next);
      if (source === "local") {
        await writeNotes(next);
        if (selectedId === id) close();
        return;
      }
      setDbError(null);
      const result = await removeNote(id);
      if (!result.ok) {
        setDbError(result.error ?? "Não foi possível remover a nota.");
        setNotes(notes);
        return;
      }
      if (selectedId === id) close();
      refresh();
    } finally {
      setRemovingId(null);
    }
  };

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(key);
    window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1600);
  };

  const term = norm(query.trim());
  const filtered = term
    ? notes.filter((note) =>
        norm(`${note.name} ${note.email} ${note.password} ${note.extra}`).includes(term),
      )
    : notes;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-muted-foreground">
          {term
            ? `${filtered.length} de ${notes.length} notas`
            : notes.length === 1
              ? "1 nota guardada"
              : `${notes.length} notas guardadas`}
          {" · "}
          {source === "local" ? "neste dispositivo" : "base de dados"}
          {source === "db" && " · cifradas"}
          {locked && " · a abrir cofre…"}
        </span>

        <div className="relative w-full sm:ml-auto sm:w-72">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar nome, email ou password"
            aria-label="Pesquisar notas"
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
          />
        </div>

        <button
          type="button"
          onClick={() => open(null)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:ml-0"
        >
          <Plus size={15} /> Nova nota
        </button>
      </div>

      {dbError && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
          {dbError}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="lg:col-span-3">
          {notes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center">
              <StickyNote size={26} className="mx-auto text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold">Ainda sem notas</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
                Guarda aqui o nome da conta ACC, o email e a password para os encontrares rápido.
              </p>
              <button
                type="button"
                onClick={() => open(null)}
                className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Plus size={15} /> Criar primeira nota
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center">
              <Search size={26} className="mx-auto text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold">Sem resultados</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
                Nenhuma nota corresponde a “{query.trim()}”.
              </p>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {filtered.map((note) => (
                <li
                  key={note.id}
                  className="overflow-hidden rounded-xl border border-border bg-surface"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-border bg-background/60 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold">
                        {note.name || "Sem nome"}
                      </p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {note.email || "sem email"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {new Date(note.savedAt).toLocaleDateString("pt-PT", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "2-digit",
                      })}
                    </span>
                  </div>

                  <dl className="space-y-2 px-3 pt-3">
                    <div className="flex items-center gap-2">
                      <dt className="w-16 shrink-0 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                        Email
                      </dt>
                      <dd className="min-w-0 flex-1 truncate font-mono text-xs">
                        {note.email || "—"}
                      </dd>
                      {note.email && (
                        <button
                          type="button"
                          aria-label={`Copiar email de ${note.name || "nota"}`}
                          onClick={() => copy(`${note.id}-email`, note.email)}
                          className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                        >
                          {copied === `${note.id}-email` ? (
                            <Check size={13} className="text-accent" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <dt className="w-16 shrink-0 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                        Pass
                      </dt>
                      <dd className="min-w-0 flex-1 truncate font-mono text-xs">
                        {revealed === note.id ? note.password || "—" : maskSecret(note.password)}
                      </dd>
                      <button
                        type="button"
                        aria-label={revealed === note.id ? "Ocultar password" : "Ver password"}
                        onClick={() =>
                          setRevealed((current) => (current === note.id ? null : note.id))
                        }
                        className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                      >
                        {revealed === note.id ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      {note.password && (
                        <button
                          type="button"
                          aria-label={`Copiar password de ${note.name || "nota"}`}
                          onClick={() => copy(`${note.id}-pass`, note.password)}
                          className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                        >
                          {copied === `${note.id}-pass` ? (
                            <Check size={13} className="text-accent" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                      )}
                    </div>
                  </dl>

                  {note.extra && (
                    <p className="px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                      {note.extra}
                    </p>
                  )}

                  <div className="mt-1 flex items-center gap-2 border-t border-border bg-background/60 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => openWhatsApp(noteWhatsMessage(note))}
                      aria-label={`Enviar nota de ${note.name || "conta"} para o WhatsApp`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#25D366]/40 px-2.5 py-1.5 text-[11px] font-medium text-[#128C7E] transition-colors hover:bg-[#25D366]/10"
                    >
                      <WhatsAppIcon size={12} /> Enviar
                    </button>
                    <button
                      type="button"
                      onClick={() => open(note)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium transition-colors hover:border-primary/60"
                    >
                      <Pencil size={12} /> Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(note.id)}
                      disabled={removingId !== null}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-destructive disabled:opacity-60"
                    >
                      {removingId === note.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Trash2 size={12} />
                      )}
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-2">
          {draft ? (
            <div className="rounded-xl border border-primary/40 bg-surface">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-accent">
                    Credenciais
                  </p>
                  <h2 className="font-display text-sm font-semibold">
                    {selectedId ? "Editar nota" : "Nova nota"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Fechar editor"
                  className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="max-h-[70vh] space-y-3 overflow-y-auto p-4">
                <Field label="Nome da conta ACC">
                  <input
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    placeholder="ACC 1111"
                    maxLength={80}
                    className={fieldClass}
                  />
                </Field>

                <Field label="Email">
                  <input
                    value={draft.email}
                    onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                    type="email"
                    inputMode="email"
                    placeholder="conta@gmail.com"
                    maxLength={120}
                    autoComplete="off"
                    className={fieldClass}
                  />
                </Field>

                <Field label="Password">
                  <div className="relative">
                    <input
                      value={draft.password}
                      onChange={(event) => setDraft({ ...draft, password: event.target.value })}
                      type={showFormPassword ? "text" : "password"}
                      placeholder="password da conta"
                      maxLength={120}
                      autoComplete="new-password"
                      className={cn(fieldClass, "pr-11 font-mono")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowFormPassword((current) => !current)}
                      aria-label={showFormPassword ? "Ocultar password" : "Ver password"}
                      className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {showFormPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </Field>

                <Field label="Anotações">
                  <textarea
                    value={draft.extra}
                    onChange={(event) => setDraft({ ...draft, extra: event.target.value })}
                    rows={4}
                    maxLength={500}
                    placeholder={"Free Fire · nível 62 · PIN do e-mail\nEntregue a ..."}
                    className="w-full resize-none rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                </Field>

                <p className="font-mono text-[11px] text-muted-foreground">
                  Guardado cifrado — só quem tem a chave da sessão consegue ler.
                </p>
              </div>

              <div className="flex gap-2 border-t border-border px-4 py-3">
                <button
                  type="button"
                  onClick={close}
                  className="h-10 flex-1 rounded-md border border-border text-sm font-medium transition-colors hover:border-primary/60"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={saving || (!draft.name.trim() && !draft.email.trim())}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-45"
                >
                  {saving ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> A guardar…
                    </>
                  ) : (
                    <>
                      <Check size={15} /> Guardar
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center">
              <Lock size={24} className="mx-auto text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold">Credenciais</p>
              <p className="mx-auto mt-1 max-w-[24ch] text-sm text-muted-foreground">
                Nome da conta ACC, email e password com pesquisa rápida.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ extras */

function WhatsAppBadge() {
  return (
    <a
      href="https://wa.me/258866789512"
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366]/12 px-2.5 py-1 text-[11px] font-semibold text-[#128C7E] transition-colors hover:bg-[#25D366]/20"
    >
      <WhatsAppIcon size={13} /> suporte
    </a>
  );
}
