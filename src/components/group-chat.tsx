import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, CheckCheck, Eye, Info, Paperclip, Send, Smile, Users, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { cn } from "@/lib/utils";

type Role = "admin" | "suporte" | "vendas" | "membro";

type Member = {
  id: string;
  name: string;
  role: Role;
  color: string;
  avatar: string;
  online: boolean;
};

const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  suporte: "Suporte",
  vendas: "Vendas",
  membro: "Membro",
};

const MEMBERS: Member[] = [
  {
    id: "yina",
    name: "Yina João",
    role: "admin",
    color: "#f6b73c",
    avatar: "https://i.pravatar.cc/160?img=47",
    online: true,
  },
  {
    id: "rafa",
    name: "Rafa Mucavele",
    role: "suporte",
    color: "#7bd0ff",
    avatar: "https://i.pravatar.cc/160?img=12",
    online: true,
  },
  {
    id: "nelia",
    name: "Nélia Cossa",
    role: "vendas",
    color: "#ff8f6b",
    avatar: "https://i.pravatar.cc/160?img=45",
    online: false,
  },
  {
    id: "carlos",
    name: "Carlos Zandamela",
    role: "membro",
    color: "#a8e05f",
    avatar: "https://i.pravatar.cc/160?img=13",
    online: true,
  },
  {
    id: "fátima",
    name: "Fátima Sitoe",
    role: "membro",
    color: "#c9a7ff",
    avatar: "https://i.pravatar.cc/160?img=32",
    online: false,
  },
];

const memberById = (id: string) => MEMBERS.find((m) => m.id === id);

type GroupMessage = {
  id: number;
  author: string; // "me" para as mensagens do próprio utilizador
  text: string;
  time: string;
  day: string;
  system?: boolean;
};

const DAY_YESTERDAY = "Ontem";
const DAY_TODAY = "Hoje";

const stamp = () => new Date().toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });

const SEED: GroupMessage[] = [
  {
    id: 1,
    author: "yina",
    day: DAY_YESTERDAY,
    time: "18:04",
    text: "Boa malta 👋 Este é o grupo oficial da AlphaGamer. Aqui ficam os lançamentos, promoções e o estado das encomendas.",
    system: false,
  },
  {
    id: 2,
    author: "yina",
    day: DAY_YESTERDAY,
    time: "18:05",
    text: "Regra simples: nada de pedir passwords. Ninguém da equipa pede a tua password, nunca.",
  },
  { id: 3, author: "carlos", day: DAY_YESTERDAY, time: "18:22", text: "Bom join 🙌" },
  {
    id: 4,
    author: "nelia",
    day: DAY_YESTERDAY,
    time: "19:40",
    text: "Stock novo de Oppo R11s chegou hoje. Quem quiser ver os detalhes é só passar pela loja.",
  },
  {
    id: 5,
    author: "rafa",
    day: DAY_TODAY,
    time: "09:12",
    text: "Bom dia! As recargas de Free Fire estão a ser processadas em menos de 10 minutos. Se demorar mais, mandem o UID por aqui que eu verifico.",
  },
  {
    id: 6,
    author: "fátima",
    day: DAY_TODAY,
    time: "09:31",
    text: "Levei 530 diamantes agora, chegou em 3 minutos. Top 🔥",
  },
  {
    id: 7,
    author: "carlos",
    day: DAY_TODAY,
    time: "10:02",
    text: "Pergunta: a entrega para Nampula é grátis mesmo?",
  },
  {
    id: 8,
    author: "yina",
    day: DAY_TODAY,
    time: "10:04",
    text: "Sim! Cidade e distrito de Nampula têm frete grátis. Para as resto do país são 300 MT, entregamos em 2 a 3 dias úteis.",
  },
];

const REPLIES: { author: string; text: string }[] = [
  { author: "rafa", text: "Boa! Se precisares de algo passa no privado que eu trato disso agora." },
  {
    author: "yina",
    text: "Anotado. Qualquer coisa com um pedido é só mandar o código de referência aqui que eu vejo.",
  },
  { author: "nelia", text: "Temos promoção esta semana em dois pacotes — digo-te já qual é." },
  { author: "carlos", text: "Fixe, obrigado pela resposta 👍" },
  { author: "fátima", text: "Eu também tive problema uma vez e resolveram em minutos." },
  { author: "rafa", text: "Confirmado do meu lado. Vou acompanhar até ficar resolvido." },
];

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const value = `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  return value || "AG";
}

function ChatAvatar({
  src,
  name,
  size,
  className,
}: {
  src: string;
  name: string;
  size: number;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const show = src && !broken;
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#2a3942] font-semibold text-[#0b141a]",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) }}
    >
      {show ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          onError={() => setBroken(true)}
          className="size-full object-cover"
        />
      ) : (
        <span
          style={{ color: "#fff", background: "#5e7a8a" }}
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
  const displayName =
    profile?.full_name ?? (user?.user_metadata?.["full_name"] as string | undefined) ?? "Tu";
  const me: Member = useMemo(
    () => ({
      id: "me",
      name: displayName,
      role: "membro",
      color: "#25D366",
      avatar: profile?.avatar_url ?? "",
      online: true,
    }),
    [displayName, profile?.avatar_url],
  );

  const [messages, setMessages] = useState<GroupMessage[]>(SEED);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState<string | null>(null);
  const [showMembers, setShowMembers] = useState(false);
  const nextId = useRef(SEED.length + 1);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const replyTimer = useRef<number | undefined>(undefined);
  const replyIndex = useRef(0);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, typing]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(replyTimer.current);
    };
  }, [open]);

  const send = (text: string) => {
    const value = text.trim();
    if (!value) return;
    const day = DAY_TODAY;
    setMessages((prev) => [
      ...prev,
      { id: nextId.current++, author: "me", text: value, time: stamp(), day },
    ]);
    setDraft("");

    const reply = REPLIES[replyIndex.current % REPLIES.length] ?? REPLIES[0]!;
    replyIndex.current += 1;
    window.clearTimeout(replyTimer.current);
    replyTimer.current = window.setTimeout(() => setTyping(reply.author), 700);
    replyTimer.current = window.setTimeout(() => {
      setTyping(null);
      setMessages((prev) => [
        ...prev,
        { id: nextId.current++, author: reply.author, text: reply.text, time: stamp(), day },
      ]);
    }, 2300);
  };

  const authorOf = (m: GroupMessage): Member =>
    m.author === "me" ? me : (memberById(m.author) ?? MEMBERS[0]!);

  const onlineCount = MEMBERS.filter((m) => m.online).length + 1;

  const membersPanel = (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/5 px-5 py-5 text-center">
        <ChatAvatar
          src="/alphagamer-logo-light.png"
          name="AlphaGamer"
          size={72}
          className="mx-auto rounded-2xl bg-white/10"
        />
        <p className="mt-3 font-display text-base font-semibold text-white">
          AlphaGamer Comunidade
        </p>
        <p className="mt-1 text-xs text-[#8696a0]">
          {MEMBERS.length + 1 + 122} membros · {onlineCount} online
        </p>
        <p className="mx-auto mt-3 max-w-[24ch] text-xs leading-relaxed text-[#8696a0]">
          Canal oficial de novidades, promoções e estado das encomendas.
        </p>
      </div>

      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <p className="font-mono text-[10px] uppercase tracking-widest text-[#8696a0]">
          Membros ({MEMBERS.length + 1})
        </p>
        <span className="rounded-full bg-[#25D366]/15 px-2 py-0.5 text-[10px] font-semibold text-[#25D366]">
          {onlineCount} online
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
        <MemberRow member={me} isYou />
        {MEMBERS.map((member) => (
          <MemberRow key={member.id} member={member} />
        ))}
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

          {/* Cabeçalho */}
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
                {typing && memberById(typing)
                  ? `${memberById(typing)!.name} a escrever…`
                  : `${MEMBERS.length + 1 + 122} membros · ${onlineCount} online`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowMembers(true)}
              aria-label="Ver membros"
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
            {/* Conversa */}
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
                      As mensagens mais antigas estão protegidas
                    </span>
                  </div>

                  {messages.map((message, index) => {
                    if (message.system) {
                      return (
                        <div key={message.id} className="flex justify-center py-1.5">
                          <span className="rounded-md bg-[#18222d] px-2.5 py-1 text-[11px] text-[#8696a0]">
                            {message.text}
                          </span>
                        </div>
                      );
                    }

                    const mine = message.author === "me";
                    const author = authorOf(message);
                    const prev = messages[index - 1];
                    const next = messages[index + 1];
                    const startsRun =
                      !prev || prev.author !== message.author || prev.day !== message.day;
                    const endsRun =
                      !next || next.author !== message.author || next.day !== message.day;
                    const showDay = !prev || prev.day !== message.day;

                    return (
                      <div key={message.id}>
                        {showDay && (
                          <div className="flex justify-center py-3">
                            <span className="rounded-md bg-[#18222d] px-2.5 py-1 text-[11px] font-medium text-[#8696a0] shadow-sm">
                              {message.day === DAY_TODAY
                                ? `Hoje · ${new Date().toLocaleDateString("pt-PT", {
                                    day: "2-digit",
                                    month: "long",
                                    year: "numeric",
                                  })}`
                                : `${DAY_YESTERDAY} · ${new Date(
                                    Date.now() - 86400000,
                                  ).toLocaleDateString("pt-PT", {
                                    day: "2-digit",
                                    month: "long",
                                    year: "numeric",
                                  })}`}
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
                                {message.text}
                              </span>
                              <span className="ml-2 inline-flex translate-y-1 items-center gap-1 float-right text-[10px] leading-none text-white/55">
                                {message.time}
                                {mine && <CheckCheck size={13} className="text-[#53bdeb]" />}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {typing && memberById(typing) && (
                    <div className="flex items-end gap-2 pt-1">
                      <span className="w-8 shrink-0 self-end">
                        <ChatAvatar
                          src={memberById(typing)!.avatar}
                          name={memberById(typing)!.name}
                          size={32}
                        />
                      </span>
                      <div className="rounded-lg rounded-tl-sm bg-[#202c33] px-4 py-3 shadow-sm">
                        <span className="flex items-center gap-1.5">
                          {[0, 150, 300].map((delay) => (
                            <span
                              key={delay}
                              className="size-1.5 animate-bounce rounded-full bg-[#8696a0]"
                              style={{ animationDelay: `${delay}ms`, animationDuration: "1s" }}
                            />
                          ))}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  send(draft);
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
                  disabled={!draft.trim()}
                  aria-label="Enviar mensagem"
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-[#25D366] text-[#0b141a] transition-transform hover:scale-105 disabled:pointer-events-none disabled:opacity-45"
                >
                  <Send size={18} />
                </button>
              </form>
            </div>

            {/* Painel de membros (desktop) */}
            <aside className="hidden w-80 shrink-0 border-l border-white/5 bg-[#111b21] lg:block">
              {membersPanel}
            </aside>
          </div>

          {/* Painel de membros (mobile, folha por cima) */}
          {showMembers && (
            <div className="absolute inset-0 z-20 bg-[#111b21] lg:hidden">
              <div className="flex h-full flex-col">
                <div className="flex shrink-0 items-center justify-between border-b border-white/5 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Users size={17} className="text-[#25D366]" /> Membros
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
              <Eye size={11} className="opacity-70" /> visto recentemente
            </>
          )}
        </span>
      </span>
      <Info size={15} className="shrink-0 text-[#667781]" aria-hidden="true" />
    </div>
  );
}
