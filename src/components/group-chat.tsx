import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCheck,
  Eye,
  Gamepad2,
  Gem,
  Handshake,
  Info,
  Loader2,
  Lock,
  Paperclip,
  Send,
  ShieldAlert,
  Smile,
  Store,
  Trophy,
  Users,
  UserPlus,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { useChrome } from "@/components/chrome-context";
import { SellAccountModal } from "@/components/sell-account";
import { fetchProfiles, isOnline, type ProfileAccount } from "@/lib/db";
import { avatarColorFor } from "@/lib/avatar";
import {
  chatWindowStart,
  fetchChatMessages,
  sendChatMessage,
  subscribeLive,
  type ChatMessageRow,
} from "@/lib/chat";
import { useSteadyFlag } from "@/lib/use-steady-flag";
import { cn } from "@/lib/utils";

type Role = "admin" | "suporte" | "vendas" | "membro";

type Member = {
  id: string;
  name: string;
  role: Role;
  color: string;
  avatar: string;
  online: boolean;
  lastSeen: string | null;
};

const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  suporte: "Suporte",
  vendas: "Vendas",
  membro: "Membro",
};

const KNOWN_ROLES: Role[] = ["admin", "suporte", "vendas", "membro"];

const COLORS = [
  "#f6b73c",
  "#7bd0ff",
  "#ff8f6b",
  "#a8e05f",
  "#c9a7ff",
  "#25D366",
  "#ffb3c1",
  "#ffd479",
];

const colorFor = (id: string): string => {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length] ?? "#7bd0ff";
};

const roleOf = (value: string | null | undefined): Role =>
  KNOWN_ROLES.includes(value as Role) ? (value as Role) : "membro";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const value = `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  return value || "AG";
}

const dayOf = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  const same = (a: Date, b: Date) =>
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear();
  if (same(date, today)) return "Hoje";
  if (same(date, yesterday)) return "Ontem";
  return date.toLocaleDateString("pt-PT", { day: "2-digit", month: "long", year: "numeric" });
};

const DAY_TODAY = "Hoje";

const FAKE_MEMBERS = 280;

type ChatAd = { tag: string; title: string; text: string; cta: string };

const CHAT_ADS: ChatAd[] = [
  {
    tag: "Recarga Free Fire",
    title: "100 diamantes por 78 MT",
    text: "Entrega instantânea no servidor africano — recarrega agora e continua a jogar sem parar.",
    cta: "Comprar · 78 MT",
  },
  {
    tag: "Contas prontas",
    title: "ACC Free Fire à venda",
    text: "Nível, ID e fotos visíveis antes da compra, com entrega acompanhada pela equipa.",
    cta: "Ver contas",
  },
  {
    tag: "Vender conta",
    title: "Tens uma conta parada?",
    text: "Vende-a na AlphaGamer: o preço é definido por ti e nós tratamos do resto.",
    cta: "Vender conta",
  },
  {
    tag: "Loja AlphaGamer",
    title: "Smartphones novos e 2ª mão",
    text: "Entrega em todas as províncias de Moçambique, com compra protegida.",
    cta: "Ver loja",
  },
  {
    tag: "Campanha de convites",
    title: "Convida 10 pessoas e ganha 100 diamantes",
    text: "Cada pessoa faz uma recarga e o prémio é teu. O teu link e o progresso estão no perfil.",
    cta: "Ver progresso",
  },
  {
    tag: "Sorteio Oppo R15",
    title: "Joga, recarrega e ganha um Oppo R15!",
    text: "Mais de 20 recargas até 10 de Outubro entram no sorteio de 20 smartphones, com entrega grátis.",
    cta: "Fazer recarga",
  },
];

const blockDownload = (event: SyntheticEvent) => {
  event.preventDefault();
};

const isToday = (iso: string | null | undefined): boolean => {
  if (!iso) return false;
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return false;
  const date = new Date(time);
  const now = new Date();
  return (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  );
};

const stampOf = (iso: string) => {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return "";
  return time.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
};

function ChatAvatar({
  src,
  name,
  size,
  className,
  protect = true,
}: {
  src: string;
  name: string;
  size: number;
  className?: string;
  protect?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const show = src && !broken;
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#2a3942] font-semibold text-[#0b141a]",
        protect &&
          "select-none [-webkit-touch-callout:none] [-webkit-user-drag:none] [-webkit-user-select:none]",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) }}
      onContextMenu={protect ? blockDownload : undefined}
      onDragStart={protect ? blockDownload : undefined}
    >
      {show ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          draggable={false}
          onError={() => setBroken(true)}
          className={cn("size-full object-cover", protect && "pointer-events-none")}
        />
      ) : (
        <span
          style={{ color: "#fff", background: avatarColorFor(name || "AG") }}
          className="grid size-full place-items-center"
        >
          {initialsOf(name)}
        </span>
      )}
    </span>
  );
}

export function GroupChat({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { user, profile } = useAuth();
  const { openCheckout, openProfile, requireAuth } = useChrome();
  const [sellOpen, setSellOpen] = useState(false);
  const displayName =
    profile?.full_name ?? (user?.user_metadata?.["full_name"] as string | undefined) ?? "Tu";

  const [rows, setRows] = useState<ChatMessageRow[] | null>(null);
  const [people, setPeople] = useState<ProfileAccount[] | null>(null);
  const [fails, setFails] = useState(0);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [showMembers, setShowMembers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const peopleRef = useRef<ProfileAccount[] | null>(null);

  const showSetup = useSteadyFlag(fails >= 2, 1200);

  const load = useCallback(async (withPeople = false) => {
    const [messages, profiles] = await Promise.all([
      fetchChatMessages(),
      withPeople || !peopleRef.current ? fetchProfiles() : Promise.resolve(null),
    ]);
    if (messages === null) {
      setFails((value) => value + 1);
      return null;
    }
    setFails(0);
    setRows((previous) => {
      const pending = (previous ?? []).filter((row) => row.id.startsWith("local-"));
      if (pending.length === 0) return messages;
      const kept = pending.filter(
        (row) =>
          !messages.some(
            (other) =>
              other.author_id === row.author_id &&
              other.body === row.body &&
              Math.abs(new Date(other.created_at).getTime() - new Date(row.created_at).getTime()) <
                60000,
          ),
      );
      return [...messages, ...kept];
    });
    if (profiles) {
      peopleRef.current = profiles;
      setPeople(profiles);
    }
    return messages;
  }, []);

  useEffect(() => {
    if (!open) return;
    setFails(0);
    void load(true);
    const stop = subscribeLive(["chat_messages", "profiles"], () => {
      void load();
    });
    const poll = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 10000);
    const focus = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      stop();
      window.clearInterval(poll);
      window.clearTimeout(focus);
    };
  }, [open, load]);

  useEffect(() => {
    if (!open || fails === 0) return;
    const timer = window.setTimeout(() => void load(), 3000);
    return () => window.clearTimeout(timer);
  }, [open, fails, load]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [rows, open]);

  const me: Member = useMemo(
    () => ({
      id: user?.id ?? "me",
      name: displayName,
      role: "membro",
      color: "#25D366",
      avatar: profile?.avatar_url ?? "",
      online: true,
      lastSeen: new Date().toISOString(),
    }),
    [user?.id, displayName, profile?.avatar_url],
  );

  const members: Member[] = useMemo(() => {
    if (!people) return [];
    return people.map((entry) => ({
      id: entry.id,
      name: entry.full_name || entry.email || "Membro",
      role: "membro" as Role,
      color: colorFor(entry.id),
      avatar: entry.avatar_url ?? "",
      online: isOnline(entry.last_seen),
      lastSeen: entry.last_seen,
    }));
  }, [people]);

  const visibleMembers = useMemo(
    () =>
      members.filter((entry) => entry.id !== user?.id && (entry.online || isToday(entry.lastSeen))),
    [members, user?.id],
  );

  const onlineCount = visibleMembers.length + (user ? 1 : 0);
  const memberCount =
    members.filter((entry) => entry.id !== user?.id).length + (user ? 1 : 0) + FAKE_MEMBERS;

  // Janela rolante de 2 dias: só ontem + hoje ficam visíveis no grupo.
  const windowStart = chatWindowStart().getTime();
  const visibleRows = rows?.filter((row) => Date.parse(row.created_at) >= windowStart) ?? null;

  // Anúncios naturais: entram a cada 5, 7 ou 10 mensagens e alternam 4 ofertas.
  const feed = useMemo(() => {
    if (visibleRows === null) return null;
    type FeedItem =
      { kind: "msg"; row: ChatMessageRow; index: number } | { kind: "ad"; ad: number };
    const items: FeedItem[] = [];
    const gaps = [5, 7, 10];
    let since = 0;
    let ads = 0;
    visibleRows.forEach((row, index) => {
      items.push({ kind: "msg", row, index });
      since += 1;
      const gap = gaps[ads % gaps.length] ?? Number.POSITIVE_INFINITY;
      if (since >= gap) {
        items.push({ kind: "ad", ad: ads });
        ads += 1;
        since = 0;
      }
    });
    return items;
  }, [visibleRows]);

  const memberOf = (row: ChatMessageRow): Member => {
    if (row.author_id && row.author_id === user?.id) return me;
    const found = members.find((entry) => entry.id === row.author_id);
    if (found) return found;
    return {
      id: row.author_id ?? row.id,
      name: row.author_name || "Membro",
      role: roleOf(row.author_role),
      color: colorFor(row.author_id ?? row.id),
      avatar: row.author_avatar ?? "",
      online: false,
      lastSeen: null,
    };
  };

  const send = async (text: string) => {
    const value = text.trim();
    if (!value || busy) return;
    if (!user) {
      setNotice("Inicia sessão para participares no grupo.");
      return;
    }
    setBusy(true);
    setNotice(null);
    setDraft("");

    const tempId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: ChatMessageRow = {
      id: tempId,
      author_id: user.id,
      author_name: displayName,
      author_role: "membro",
      author_avatar: profile?.avatar_url ?? null,
      body: value,
      created_at: new Date().toISOString(),
      restricted: false,
    };
    setRows((previous) => [...(previous ?? []), optimistic]);
    setPendingIds((previous) => [...previous, tempId]);

    const result = await sendChatMessage({
      authorId: user.id,
      authorName: displayName,
      authorRole: "membro",
      authorAvatar: profile?.avatar_url ?? null,
      body: value,
    });

    setPendingIds((previous) => previous.filter((id) => id !== tempId));
    setBusy(false);

    if (!result.ok) {
      setRows((previous) => (previous ?? []).filter((row) => row.id !== tempId));
      setNotice(result.error ?? "Não foi possível enviar a mensagem.");
      return;
    }
    void load();
  };

  const membersPanel = (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/5 px-5 py-5 text-center">
        <ChatAvatar
          src="/alphagamer-logo-light.png"
          name="AlphaGamer"
          size={72}
          protect={false}
          className="mx-auto rounded-2xl bg-white/10"
        />
        <p className="mt-3 font-display text-base font-semibold text-white">
          AlphaGamer Comunidade
        </p>
        <p className="mt-1 text-xs text-[#8696a0]">
          {memberCount} membros · {onlineCount} online
        </p>
        <p className="mx-auto mt-3 max-w-[24ch] text-xs leading-relaxed text-[#8696a0]">
          Canal oficial de novidades, promoções e estado das encomendas.
        </p>
      </div>

      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <p className="font-mono text-[10px] uppercase tracking-widest text-[#8696a0]">
          Membros online ({onlineCount})
        </p>
        <span className="rounded-full bg-[#25D366]/15 px-2 py-0.5 text-[10px] font-semibold text-[#25D366]">
          {memberCount} no grupo
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
        {user && <MemberRow member={me} isYou />}
        {visibleMembers.map((member) => (
          <MemberRow key={member.id} member={member} />
        ))}
        {visibleMembers.length === 0 && (
          <p className="px-4 py-6 text-center text-xs text-[#8696a0]">
            {user ? "Ninguém mais está online hoje." : "Ainda não há outros membros registados."}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "fixed inset-0 z-50 flex h-dvh flex-col overflow-hidden bg-[#0b141a] outline-none",
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-[min(760px,calc(100dvh-2rem))] sm:w-[min(calc(100%-2rem),62rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:border-white/10 sm:shadow-2xl",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none",
          )}
        >
          <DialogPrimitive.Title className="sr-only">
            AlphaGamer Comunidade — chat em grupo
          </DialogPrimitive.Title>

          <header className="flex shrink-0 items-center gap-3 border-b border-white/5 bg-[#202c33] px-3 py-2.5 sm:rounded-t-2xl">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="-ml-1 grid size-9 shrink-0 place-items-center rounded-full text-[#aebac1] transition-colors hover:bg-white/10 sm:hidden"
              aria-label="Voltar"
            >
              <ArrowLeft size={20} />
            </button>

            <ChatAvatar
              src="/alphagamer-logo-light.png"
              name="AlphaGamer"
              size={40}
              protect={false}
              className="rounded-full"
            />

            <div className="min-w-0 flex-1 leading-tight">
              <p className="flex items-center gap-1.5 truncate font-display text-[15px] font-semibold text-white">
                AlphaGamer Comunidade
                <span className="inline-grid size-4 place-items-center rounded-full bg-[#25D366] text-[#0b141a]">
                  <svg
                    viewBox="0 0 24 24"
                    className="size-3"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                  </svg>
                </span>
              </p>
              <p className="truncate text-[12px] text-[#8696a0]">
                {memberCount} membros · {onlineCount} online
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowMembers(true)}
              aria-label="Ver membros online"
              className="grid size-9 shrink-0 place-items-center rounded-full text-[#aebac1] transition-colors hover:bg-white/10 lg:hidden"
            >
              <Users size={19} />
            </button>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Fechar chat"
              className="hidden size-9 shrink-0 place-items-center rounded-full text-[#aebac1] transition-colors hover:bg-white/10 sm:grid"
            >
              <X size={18} />
            </button>
          </header>

          <div className="flex min-h-0 flex-1">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div
                ref={listRef}
                aria-live="polite"
                className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
                style={{
                  backgroundColor: "#0b141a",
                  backgroundImage:
                    "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0)",
                  backgroundSize: "20px 20px",
                }}
              >
                <div className="flex min-h-full flex-col justify-end gap-0.5">
                  <div className="flex justify-center pb-3 pt-1">
                    <span className="rounded-md bg-[#18222d] px-2.5 py-1 text-[11px] font-medium text-[#8696a0] shadow-sm">
                      Grupo oficial · mensagens em tempo real
                    </span>
                  </div>

                  {rows === null && !showSetup && (
                    <p className="py-6 text-center text-sm text-[#8696a0]">A carregar…</p>
                  )}

                  {showSetup && (
                    <div className="mx-auto mt-6 max-w-[38ch] rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3.5 text-center">
                      <p className="text-sm font-medium text-white">
                        Grupo indisponível de momento
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#8696a0]">
                        Não foi possível carregar as mensagens do grupo. Tenta novamente dentro de
                        instantes.
                      </p>
                      <button
                        type="button"
                        onClick={() => void load(true)}
                        className="mt-2.5 rounded-full border border-amber-400/40 px-3 py-1.5 text-xs font-medium text-amber-400 transition-colors hover:bg-amber-400/15"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  )}

                  {visibleRows !== null && visibleRows.length === 0 && !showSetup && (
                    <div className="mx-auto mt-6 max-w-[30ch] text-center">
                      <p className="text-sm text-[#8696a0]">
                        Ainda não há mensagens. Diz olá à comunidade 👋
                      </p>
                    </div>
                  )}

                  {feed?.map((item) => {
                    if (item.kind === "ad") {
                      const variant = item.ad % CHAT_ADS.length;
                      const ad = CHAT_ADS[variant];
                      if (!ad) return null;
                      return (
                        <div key={`ad-${item.ad}`} className="my-1.5 flex justify-center px-1">
                          <div className="w-full max-w-[26rem] overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-br from-primary/15 via-[#18222d] to-[#18222d] px-3.5 py-3 shadow-md">
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-widest text-accent">
                                {variant === 0 && <Gem size={11} aria-hidden="true" />}
                                {variant === 1 && <Gamepad2 size={11} aria-hidden="true" />}
                                {variant === 2 && <Handshake size={11} aria-hidden="true" />}
                                {variant === 3 && <Store size={11} aria-hidden="true" />}
                                {variant === 4 && <UserPlus size={11} aria-hidden="true" />}
                                {variant === 5 && <Trophy size={11} aria-hidden="true" />}
                                {ad.tag}
                              </span>
                              <span className="rounded-sm bg-white/10 px-1.5 py-px font-mono text-[9px] uppercase tracking-wide text-[#8696a0]">
                                Anúncio
                              </span>
                            </div>
                            <p className="mt-1.5 font-display text-sm font-semibold text-white">
                              {ad.title}
                            </p>
                            <p className="mt-0.5 text-[12px] leading-snug text-[#8696a0]">
                              {ad.text}
                            </p>
                            <div className="mt-2.5 flex justify-end">
                              {variant === 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onOpenChange(false);
                                    openCheckout({
                                      kind: "recharge",
                                      id: "ff-100",
                                      name: "100 Diamantes",
                                      price: "78 MT",
                                      subtitle: "Free Fire África",
                                      detail: "entrega rápida · recarga instantânea",
                                      gameId: "free-fire",
                                      group: "Recargas",
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                                >
                                  {ad.cta}
                                </button>
                              )}
                              {variant === 1 && (
                                <Link
                                  to="/acc"
                                  onClick={() => onOpenChange(false)}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0f9d58] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                                >
                                  {ad.cta}
                                </Link>
                              )}
                              {variant === 2 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onOpenChange(false);
                                    requireAuth(() => setSellOpen(true));
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                                >
                                  {ad.cta}
                                </button>
                              )}
                              {variant === 3 && (
                                <Link
                                  to="/loja"
                                  onClick={() => onOpenChange(false)}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
                                >
                                  {ad.cta}
                                </Link>
                              )}
                              {variant === 4 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onOpenChange(false);
                                    requireAuth(() => openProfile());
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                                >
                                  {ad.cta}
                                </button>
                              )}
                              {variant === 5 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onOpenChange(false);
                                    openCheckout({
                                      kind: "recharge",
                                      id: "ff-100",
                                      name: "100 Diamantes",
                                      price: "78 MT",
                                      subtitle: "Free Fire África",
                                    });
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                                >
                                  {ad.cta}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    }
                    const row = item.row;
                    const index = item.index;
                    const mine = !!row.author_id && row.author_id === user?.id;
                    const pending = mine && pendingIds.includes(row.id);
                    const author = memberOf(row);
                    const day = dayOf(row.created_at);
                    const source = visibleRows ?? [];
                    const prev = source[index - 1];
                    const next = source[index + 1];
                    const prevDay = prev ? dayOf(prev.created_at) : null;
                    const prevAuthor = prev?.author_id ?? null;
                    const nextAuthor = next?.author_id ?? null;
                    const startsRun = !prev || prevAuthor !== row.author_id || prevDay !== day;
                    const endsRun = !next || nextAuthor !== row.author_id;
                    const showDay = prevDay !== day;

                    return (
                      <div key={row.id}>
                        {showDay && (
                          <div className="flex justify-center py-3">
                            <span className="rounded-md bg-[#18222d] px-2.5 py-1 text-[11px] font-medium text-[#8696a0] shadow-sm">
                              {day === DAY_TODAY
                                ? `Hoje · ${new Date(row.created_at).toLocaleDateString("pt-PT", {
                                    day: "2-digit",
                                    month: "long",
                                    year: "numeric",
                                  })}`
                                : day}
                            </span>
                          </div>
                        )}

                        <div
                          className={cn(
                            "flex items-end gap-2",
                            mine ? "justify-end" : "justify-start",
                          )}
                        >
                          {!mine && (
                            <span className="w-8 shrink-0 self-end">
                              {endsRun && (
                                <ChatAvatar src={author.avatar} name={author.name} size={32} />
                              )}
                            </span>
                          )}

                          <div className={cn("max-w-[78%] min-w-0", mine && "items-end")}>
                            {!mine && startsRun && (
                              <span
                                className="mb-1 flex items-center gap-1.5 pl-1 text-[12px] font-semibold leading-none"
                                style={{ color: author.color }}
                              >
                                {author.name}
                                <span className="rounded-sm bg-white/10 px-1 py-px text-[9px] font-medium uppercase tracking-wide text-[#8696a0]">
                                  {ROLE_LABEL[author.role]}
                                </span>
                              </span>
                            )}

                            <div
                              className={cn(
                                "relative max-w-full px-2.5 py-1.5 text-[13.5px] leading-[1.4] shadow-sm",
                                mine
                                  ? "rounded-lg rounded-tr-sm bg-[#005c4b] text-white"
                                  : "rounded-lg rounded-tl-sm bg-[#202c33] text-[#e9edef]",
                              )}
                            >
                              <span className="whitespace-pre-wrap break-words">
                                {row.restricted ? (
                                  <>
                                    <ShieldAlert
                                      size={13}
                                      className="mr-1 inline align-[-2px] text-amber-400"
                                      aria-hidden="true"
                                    />
                                    Esta mensagem foi restringida pela nossa equipe.{" "}
                                    <Link
                                      to="/termos"
                                      onClick={() => onOpenChange(false)}
                                      className="text-[#53bdeb] underline underline-offset-2"
                                    >
                                      Saiba mais em Termos e Condições da AlphaGamer
                                    </Link>
                                    .
                                  </>
                                ) : (
                                  row.body
                                )}
                              </span>
                              <span className="ml-2 inline-flex translate-y-1 items-center gap-1 float-right text-[10px] leading-none text-white/55">
                                {stampOf(row.created_at)}
                                {mine && (
                                  <CheckCheck
                                    size={13}
                                    className={pending ? "text-white/45" : "text-[#53bdeb]"}
                                  />
                                )}
                              </span>
                            </div>

                            {pending && (
                              <span className="mt-1 flex items-center justify-end gap-1.5 pr-1 text-[10px] leading-none text-[#8696a0]">
                                <Loader2 size={11} className="animate-spin" />a enviar…
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {notice && (
                    <p className="pt-2 text-center text-[11px] text-amber-400">{notice}</p>
                  )}
                </div>
              </div>

              {user ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void send(draft);
                  }}
                  className="flex shrink-0 items-end gap-2 border-t border-white/5 bg-[#202c33] px-3 py-2.5 sm:px-4"
                  style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
                >
                  <div className="flex min-h-11 flex-1 items-center gap-1 rounded-full bg-[#2a3942] pl-4 pr-2">
                    <input
                      ref={inputRef}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      aria-label="Mensagem para o grupo"
                      placeholder="Mensagem para o grupo"
                      className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-[#e9edef] outline-none placeholder:text-[#8696a0]"
                    />
                    <button
                      type="button"
                      aria-label="Anexar"
                      className="grid size-8 shrink-0 place-items-center rounded-full text-[#8696a0] transition-colors hover:text-[#e9edef]"
                    >
                      <Paperclip size={17} />
                    </button>
                    <button
                      type="button"
                      aria-label="Emojis"
                      className="hidden size-8 shrink-0 place-items-center rounded-full text-[#8696a0] transition-colors hover:text-[#e9edef] sm:grid"
                    >
                      <Smile size={18} />
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={!draft.trim() || busy}
                    aria-label="Enviar mensagem"
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-[#25D366] text-[#0b141a] transition-transform hover:scale-105 disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Send size={18} />
                  </button>
                </form>
              ) : (
                <div className="flex shrink-0 items-center gap-3 border-t border-white/5 bg-[#202c33] px-4 py-3.5 sm:px-5">
                  <Lock size={15} className="shrink-0 text-[#8696a0]" aria-hidden="true" />
                  <p className="flex-1 text-xs leading-relaxed text-[#8696a0]">
                    Inicia sessão para enviarem mensagens ao grupo.
                  </p>
                </div>
              )}
            </div>

            <aside className="hidden w-80 shrink-0 border-l border-white/5 bg-[#111b21] lg:block">
              {membersPanel}
            </aside>
          </div>

          {showMembers && (
            <div className="absolute inset-0 z-20 bg-[#111b21] lg:hidden">
              <div className="flex h-full flex-col">
                <div className="flex shrink-0 items-center justify-between border-b border-white/5 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Users size={17} className="text-[#25D366]" /> Membros online
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowMembers(false)}
                    aria-label="Fechar membros"
                    className="grid size-9 place-items-center rounded-full text-[#aebac1] transition-colors hover:bg-white/10"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">{membersPanel}</div>
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
      {sellOpen && <SellAccountModal onClose={() => setSellOpen(false)} />}
    </DialogPrimitive.Root>
  );
}

function MemberRow({ member, isYou }: { member: Member; isYou?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-white/5">
      <span className="relative">
        <ChatAvatar src={member.avatar} name={member.name} size={40} />
        <span
          className={cn(
            "absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#111b21]",
            member.online ? "bg-[#25D366]" : "bg-[#667781]",
          )}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium text-[#e9edef]">
            {isYou ? `${member.name} (tu)` : member.name}
          </span>
          {member.role === "admin" && (
            <span className="rounded-sm bg-[#f6b73c]/15 px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide text-[#f6b73c]">
              Admin
            </span>
          )}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[11px] text-[#8696a0]">
          {member.online ? (
            <>
              <span className="size-1.5 rounded-full bg-[#25D366]" /> online
            </>
          ) : (
            <>
              <Eye size={11} className="opacity-70" /> online hoje
            </>
          )}
        </span>
      </span>
      <Info size={15} className="shrink-0 text-[#667781]" aria-hidden="true" />
    </div>
  );
}
