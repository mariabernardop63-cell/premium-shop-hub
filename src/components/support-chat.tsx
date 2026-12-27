import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, Bot, CheckCheck, Paperclip, Send, ShieldCheck, Smile, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { ChatAdCard } from "@/components/chat-ad-card";
import { SellAccountModal } from "@/components/sell-account";
import { askSupportAI } from "@/lib/ai";
import { makeReference, methodLabel } from "@/lib/checkout";
import { games, packageGameName, packages } from "@/lib/catalog";
import {
  ensureSupportSession,
  fetchSupportMessages,
  sendSupportMessage,
  sessionIdFor,
  subscribeLive,
  type SupportMessageRow,
  type SupportSessionRow,
} from "@/lib/chat";
import { createOrder, fetchUserOrders } from "@/lib/db";
import { useSteadyFlag } from "@/lib/use-steady-flag";
import { cn } from "@/lib/utils";

const QUICK_REPLIES = [
  "Quero comprar diamantes",
  "Estado do meu pedido",
  "Vender a minha conta",
  "Cartões-presente",
];

const GREETING =
  "Olá! Aqui é a equipa AlphaGamer 👋\nComo podemos ajudar hoje? Escreve e a equipa ou o assistente respondem aqui mesmo.";

const stamp = (iso: string) => {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return "";
  return time.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
};

const SENDER_LABEL: Record<string, string> = {
  ai: "SUPORTE AG",
  admin: "Suporte de admin",
};

/** Marcador emitido pelo assistente quando o cliente confirma um pedido. */
const ORDER_MARKER = /\[CRIAR_PEDIDO\|([^\]]+)\]/i;

/** Resolve "Free Fire África" / "free-fire" para o id do jogo do catálogo. */
const resolveGameId = (value: string): string | undefined => {
  const key = value.trim().toLowerCase();
  if (!key) return undefined;
  return games.find(
    (game) =>
      game.id !== "tudo" && (game.id.toLowerCase() === key || game.name.toLowerCase() === key),
  )?.id;
};

/** Histórico de pedidos do cliente, enviado ao assistente a cada pergunta. */
const ordersContext = async (
  userId: string,
  userName: string,
  userEmail: string | null,
): Promise<string> => {
  const header = `Cliente: ${userName}${userEmail ? ` · ${userEmail}` : ""}`;
  try {
    const orders = await fetchUserOrders(userId);
    if (orders === null) return `${header}\nPedidos: indisponíveis de momento.`;
    if (orders.length === 0) return `${header}\nPedidos: ainda nenhum pedido.`;
    const lines = orders.slice(0, 12).map((order) => {
      const when = new Date(order.created_at).toLocaleDateString("pt-PT", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      return `• ref ${order.ref || order.id.slice(0, 8)} · ${order.item_name || order.title || "pedido"} · ${order.qty ?? 1}un · ${order.amount ?? 0} MT · estado: ${order.status || "pendente"} · ${when}`;
    });
    return `${header}\nPedidos (${orders.length}):\n${lines.join("\n")}`;
  } catch {
    return `${header}\nPedidos: não foi possível carregar.`;
  }
};

/** Cria o pedido real quando o assistente emite o marcador e devolve o texto limpo. */
const resolveOrderMarker = async (
  reply: string,
  userId: string | null,
  userName: string,
  userEmail: string | null,
  userPhone: string,
): Promise<string> => {
  const match = reply.match(ORDER_MARKER);
  if (!match?.[1]) return reply;
  const clean = reply.replace(ORDER_MARKER, "").trim();
  const [gameKey = "", pkgKey = "", idInGame = "", payKey = ""] = match[1]
    .split("|")
    .map((part) => part.trim());

  const fallback = (text: string) => (clean ? `${clean}\n\n${text}` : text);

  if (!userId) {
    return fallback(
      "Para criar o pedido em teu nome precisas de iniciar sessão. Entra na tua conta e confirma outra vez, que eu trato do resto.",
    );
  }

  const key = (value: string) => value.trim().toLowerCase();
  const gameId = resolveGameId(gameKey);
  const pkg =
    packages.find((item) => key(item.id) === key(pkgKey)) ??
    packages.find(
      (item) => key(item.name) === key(pkgKey) && (gameId ? item.game === gameId : true),
    ) ??
    packages.find((item) => key(item.name) === key(pkgKey));

  if (!pkg) {
    return fallback(
      "Não consegui identificar o pacote no catálogo. Diz-me outra vez o pacote exacto (ex.: 100 Diamantes).",
    );
  }

  const unitPrice = Number(pkg.price.replace(/\./g, "").replace(/[^\d]/g, ""));
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    return fallback("Não consegui confirmar o preço do pacote. A equipa responde já já.");
  }

  const op = key(payKey).startsWith("e") ? "emola" : "mpesa";
  const ref = makeReference();
  const result = await createOrder({
    userId,
    ref,
    kind: "recarga",
    item: {
      id: pkg.id,
      name: `${pkg.name} · ${packageGameName(pkg)}`,
      subtitle: packageGameName(pkg),
    },
    qty: 1,
    unitPrice,
    freight: 0,
    amount: unitPrice,
    buyerName: userName,
    buyerEmail: userEmail,
    buyerPhone: userPhone || "",
    gameId: gameId ?? pkg.game,
    paymentMethod: methodLabel(op),
    note: `ID no jogo: ${idInGame || "?"} · pedido criado pelo SUPORTE AG.`,
  });

  if (!result.ok) {
    return fallback(
      "Não consegui guardar o pedido agora — um membro da equipa entra aqui mesmo e finaliza contigo.",
    );
  }

  const created = [
    "✅ Pedido criado em teu nome.",
    `Referência: ${ref}`,
    `${packageGameName(pkg)} · ${pkg.name} · ${unitPrice} MT · ${methodLabel(op)}`,
    "Estado: pendente — estamos a aguardar a verificação da equipa, não demora.",
  ].join("\n");
  return clean ? `${clean}\n\n${created}` : created;
};

export function SupportChat({
  open,
  onOpenChange,
  seed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seed?: string;
}) {
  const { user, profile } = useAuth();
  const [session, setSession] = useState<SupportSessionRow | null>(null);
  const [messages, setMessages] = useState<SupportMessageRow[] | null>(null);
  const [fails, setFails] = useState(0);
  const [draft, setDraft] = useState("");
  const [typingCount, setTypingCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sellOpen, setSellOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSeed = useRef("");
  const sendRef = useRef<(text: string) => void>(() => undefined);

  const typing = typingCount > 0;
  const showSetup = useSteadyFlag(fails >= 2, 1200);

  const load = useCallback(async (sessionId: string) => {
    const rows = await fetchSupportMessages(sessionId);
    if (rows === null) {
      setFails((value) => value + 1);
      return null;
    }
    setFails(0);
    setMessages((previous) => {
      const pending = (previous ?? []).filter((row) => row.id.startsWith("local-"));
      if (pending.length === 0) return rows;
      const kept = pending.filter(
        (row) =>
          !rows.some(
            (other) =>
              other.sender === row.sender &&
              other.body === row.body &&
              Math.abs(new Date(other.created_at).getTime() - new Date(row.created_at).getTime()) <
                60000,
          ),
      );
      return [...rows, ...kept];
    });
    return rows;
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, typing]);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 60);
  }, [open]);

  const userId = user?.id ?? null;
  const userName =
    profile?.full_name ?? (user?.user_metadata?.["full_name"] as string | undefined) ?? "Visitante";
  const userEmail = profile?.email ?? user?.email ?? null;
  const userAvatar = profile?.avatar_url ?? null;

  const bootstrap = useCallback(async () => {
    setNotice(null);
    setFails(0);
    const sessionId = sessionIdFor(userId ? { id: userId } : null);
    const [ensured, rows] = await Promise.all([
      ensureSupportSession({
        id: sessionId,
        userId,
        userName,
        userEmail,
        userAvatar,
      }),
      fetchSupportMessages(sessionId),
    ]);
    if (rows !== null) setMessages(rows);
    if (!ensured) {
      setSession(null);
      if (rows === null) setFails((value) => value + 1);
      return;
    }
    setSession(ensured.session);
    if (ensured.created) {
      const greeting: SupportMessageRow = {
        id: `local-${Date.now()}-greeting`,
        session_id: ensured.session.id,
        sender: "ai",
        body: GREETING,
        created_at: new Date().toISOString(),
      };
      setMessages((previous) => [...(previous ?? []), greeting]);
      void sendSupportMessage(ensured.session.id, "ai", GREETING).then(() => undefined);
    }
    if (rows === null) setFails((value) => value + 1);
  }, [userId, userName, userEmail, userAvatar]);

  useEffect(() => {
    if (!open) return;
    void bootstrap();
  }, [open, bootstrap]);

  useEffect(() => {
    if (!open || fails === 0) return;
    const timer = window.setTimeout(() => {
      if (session) void load(session.id);
      else void bootstrap();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [open, fails, session, load, bootstrap]);

  useEffect(() => {
    if (!open || !session) return;
    const sessionId = session.id;
    const stop = subscribeLive(["support_messages"], () => {
      void load(sessionId);
    });
    const poll = window.setInterval(() => {
      if (!document.hidden) void load(sessionId);
    }, 10000);
    return () => {
      stop();
      window.clearInterval(poll);
    };
  }, [open, session, load]);

  const send = async (text: string) => {
    const value = text.trim();
    if (!value || busy) return;
    if (!session) {
      setNotice("O chat ainda não está pronto. Tenta novamente dentro de instantes.");
      return;
    }
    setDraft("");
    setNotice(null);

    const optimistic: SupportMessageRow = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      session_id: session.id,
      sender: "user",
      body: value,
      created_at: new Date().toISOString(),
    };
    const history = [...(messages ?? []), optimistic].slice(-20).map((row) => ({
      role: row.sender === "user" ? ("user" as const) : ("assistant" as const),
      content: row.body,
    }));

    setMessages((prev) => [...(prev ?? []), optimistic]);
    setBusy(true);

    if (session.ai_enabled) {
      setTypingCount((count) => count + 1);
      void (async () => {
        const context = userId ? await ordersContext(userId, userName, userEmail) : undefined;
        return askSupportAI({ data: { messages: history, context } });
      })()
        .then(async (ai) => {
          if (ai.ok && ai.reply) {
            const body = ORDER_MARKER.test(ai.reply)
              ? await resolveOrderMarker(
                  ai.reply,
                  userId,
                  userName,
                  userEmail,
                  profile?.phone ?? "",
                )
              : ai.reply;
            const reply: SupportMessageRow = {
              id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              session_id: session.id,
              sender: "ai",
              body,
              created_at: new Date().toISOString(),
            };
            setMessages((prev) => [...(prev ?? []), reply]);
            await sendSupportMessage(session.id, "ai", body);
          } else {
            setNotice(ai.error ?? "O assistente não está disponível de momento.");
          }
        })
        .catch(() => setNotice("Não consegui responder agora. Escreve outra vez, por favor."))
        .finally(() => setTypingCount((count) => Math.max(0, count - 1)));
    }

    const saved = await sendSupportMessage(session.id, "user", value);
    setBusy(false);
    if (!saved.ok) {
      setMessages((prev) => (prev ?? []).filter((row) => row.id !== optimistic.id));
      setNotice(saved.error ?? "Não foi possível enviar a mensagem.");
    }
  };

  sendRef.current = (text: string) => {
    void send(text);
  };

  useEffect(() => {
    if (!open || !seed || lastSeed.current === seed) return;
    lastSeed.current = seed;
    const timer = window.setTimeout(() => sendRef.current(seed), 400);
    return () => window.clearTimeout(timer);
  }, [open, seed]);

  const dayLabel = new Date().toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const showList = messages !== null && !showSetup;

  // Anúncios como no grupo: o primeiro logo a seguir à saudação e depois a
  // cada 5, 7 ou 10 mensagens, alternando as ofertas de CHAT_ADS.
  const feed = useMemo(() => {
    if (!showList || messages === null) return null;
    type FeedItem = { kind: "msg"; message: SupportMessageRow } | { kind: "ad"; ad: number };
    const items: FeedItem[] = [];
    const gaps = [5, 7, 10];
    let since = 0;
    let ads = 0;
    messages.forEach((message) => {
      items.push({ kind: "msg", message });
      since += 1;
      const gap = ads === 0 ? 1 : (gaps[(ads - 1) % gaps.length] ?? Number.POSITIVE_INFINITY);
      if (since >= gap) {
        items.push({ kind: "ad", ad: ads });
        ads += 1;
        since = 0;
      }
    });
    return items;
  }, [messages, showList]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          className={cn(
            "fixed inset-0 z-50 flex h-dvh flex-col overflow-hidden bg-white text-slate-900 outline-none",
            "sm:inset-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:h-[min(720px,calc(100dvh-2rem))] sm:w-[min(calc(100%-2rem),27rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:overflow-hidden sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-[0_24px_60px_rgba(15,23,42,0.18)]",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none",
          )}
        >
          <header className="flex shrink-0 items-center gap-3 bg-[#5A67F5] px-3.5 py-3 text-white sm:rounded-t-3xl sm:px-4">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="-ml-1 grid size-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/15 sm:hidden"
              aria-label="Voltar"
            >
              <ArrowLeft size={20} />
            </button>
            <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white/20">
              <img
                src="/alphagamer-logo-light.png"
                alt=""
                aria-hidden="true"
                className="size-8 object-contain"
              />
              <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#5A67F5] bg-[#25D366]" />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <DialogPrimitive.Title className="truncate text-[15px] font-bold text-white">
                Suporte AlphaGamer
              </DialogPrimitive.Title>
              <p className="truncate text-[12px] text-white/80">
                {typing
                  ? "a escrever…"
                  : showSetup
                    ? "chat indisponível"
                    : session?.ai_enabled
                      ? "assistente e equipa online"
                      : "equipa online"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="hidden size-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/15 sm:grid"
              aria-label="Fechar chat"
            >
              <X size={18} />
            </button>
          </header>

          <DialogPrimitive.Description className="sr-only">
            Canal de suporte da AlphaGamer.
          </DialogPrimitive.Description>

          <div
            ref={listRef}
            aria-live="polite"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#F6F7FC] px-3 py-4 sm:px-4"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, rgba(15,23,42,0.045) 1px, transparent 0)",
              backgroundSize: "18px 18px",
            }}
          >
            <div className="flex min-h-full flex-col justify-end gap-2.5">
              <div className="flex justify-center pb-2">
                <span className="rounded-full border border-slate-200/80 bg-white px-3 py-1 text-[11px] font-medium text-slate-500 shadow-xs">
                  Hoje · {dayLabel}
                </span>
              </div>

              {messages === null && !showSetup && (
                <p className="py-6 text-center text-sm text-slate-500">A carregar a conversa…</p>
              )}

              {showSetup && (
                <div className="mx-auto max-w-[34ch] rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-center">
                  <p className="text-sm font-bold text-slate-900">Chat indisponível de momento</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Não foi possível guardar a conversa. Tenta novamente dentro de instantes.
                  </p>
                  <button
                    type="button"
                    onClick={() => void bootstrap()}
                    className="mt-2.5 rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-100"
                  >
                    Tentar novamente
                  </button>
                </div>
              )}

              {showList &&
                feed?.map((item) => {
                  if (item.kind === "ad") {
                    return (
                      <ChatAdCard
                        key={`ad-${item.ad}`}
                        index={item.ad}
                        onSell={() => setSellOpen(true)}
                        onClose={() => onOpenChange(false)}
                      />
                    );
                  }
                  const message = item.message;
                  const mine = message.sender === "user";
                  const badge = SENDER_LABEL[message.sender];
                  return (
                    <div
                      key={message.id}
                      className={cn("flex", mine ? "justify-end" : "justify-start")}
                    >
                      <div
                        className={cn(
                          "max-w-[85%] px-3.5 py-2.5 text-sm leading-snug shadow-xs",
                          mine
                            ? "rounded-2xl rounded-tr-md bg-[#5A67F5] text-white"
                            : "rounded-2xl rounded-tl-md border border-slate-200/80 bg-white text-slate-800",
                        )}
                      >
                        {!mine && badge && (
                          <span
                            className={cn(
                              "mb-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide",
                              message.sender === "admin"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-[#5A67F5]/10 text-[#5A67F5]",
                            )}
                          >
                            {message.sender === "admin" ? (
                              <ShieldCheck size={10} />
                            ) : (
                              <Bot size={10} />
                            )}
                            {badge}
                          </span>
                        )}
                        <span className="whitespace-pre-wrap break-words">{message.body}</span>
                        <span
                          className={cn(
                            "mt-1 flex items-center justify-end gap-1 text-[10px] leading-none tabular-nums",
                            mine ? "text-white/75" : "text-slate-400",
                          )}
                        >
                          {stamp(message.created_at)}
                          {mine && <CheckCheck size={13} className="text-white/85" />}
                        </span>
                      </div>
                    </div>
                  );
                })}

              {typing && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-slate-200/80 bg-white px-4 py-3.5 shadow-xs">
                    {[0, 150, 300].map((delay) => (
                      <span
                        key={delay}
                        className="size-1.5 animate-bounce rounded-full bg-slate-400"
                        style={{ animationDelay: `${delay}ms`, animationDuration: "1s" }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {notice && (
                <p className="pt-2 text-center text-[11px] font-medium leading-relaxed text-amber-700">
                  {notice}
                </p>
              )}
            </div>
          </div>

          {!showSetup && (
            <div className="shrink-0 border-t border-slate-100 bg-white px-3 pt-2.5 sm:px-4">
              <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {QUICK_REPLIES.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => {
                      if (reply === "Vender a minha conta") {
                        setSellOpen(true);
                        return;
                      }
                      void send(reply);
                    }}
                    className="shrink-0 rounded-full border border-[#5A67F5]/25 bg-[#5A67F5]/8 px-3 py-1.5 text-xs font-semibold text-[#5A67F5] transition-colors hover:bg-[#5A67F5]/15"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!showSetup && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void send(draft);
              }}
              className="flex shrink-0 items-end gap-2 bg-white px-3 pb-3 pt-1 sm:px-4"
              style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
            >
              <div className="flex min-h-11 flex-1 items-center gap-1 rounded-full border border-slate-200 bg-[#F6F7FC] pl-3.5 pr-1.5 focus-within:border-[#5A67F5] focus-within:bg-white">
                <input
                  ref={inputRef}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  aria-label="Mensagem"
                  placeholder="Mensagem"
                  className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
                />
                <button
                  type="button"
                  aria-label="Anexar"
                  className="grid size-8 shrink-0 place-items-center rounded-full text-slate-400 transition-colors hover:text-slate-700"
                >
                  <Paperclip size={17} />
                </button>
                <button
                  type="button"
                  aria-label="Emojis"
                  className="hidden size-8 shrink-0 place-items-center rounded-full text-slate-400 transition-colors hover:text-slate-700 sm:grid"
                >
                  <Smile size={18} />
                </button>
              </div>
              <button
                type="submit"
                disabled={!draft.trim() || busy}
                aria-label="Enviar mensagem"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-[#5A67F5] text-white transition-colors hover:bg-[#4956E4] disabled:pointer-events-none disabled:opacity-45"
              >
                <Send size={18} />
              </button>
            </form>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
      {sellOpen && <SellAccountModal onClose={() => setSellOpen(false)} />}
    </DialogPrimitive.Root>
  );
}
