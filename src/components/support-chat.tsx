import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, CheckCheck, Paperclip, Send, Smile, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Message = {
  id: number;
  from: "agent" | "user";
  text: string;
  time: string;
  status?: "sent" | "read";
};

type Reply = { match?: string[]; text: string };

const QUICK_REPLIES = [
  "Quero comprar diamantes",
  "Estado do meu pedido",
  "Vender a minha conta",
  "Gift cards",
];

const GREETING = "Olá! Aqui é a equipa AlphaGamer 👋\nComo podemos ajudar hoje?";

const AUTO_REPLIES: Reply[] = [
  {
    match: ["diamantes", "recarga", "free fire", "ff"],
    text: "Certo! As recargas de Free Fire são entregues em poucos minutos. Diz-me o pack e a tua região que eu verifico a disponibilidade.",
  },
  {
    match: ["pedido", "encomenda", "estado"],
    text: "Passa-me o número do pedido (ex.: AG-1024) que eu vejo o estado agora mesmo.",
  },
  {
    match: ["vender", "conta", "venda"],
    text: "Para vender a tua conta precisamos do nickname, nível e prints. Com isso faço a avaliação e procuro comprador.",
  },
  {
    match: ["gift", "card", "robux", "steam"],
    text: "Temos gift cards de Roblox e Steam. Qual pretendes e de que valor?",
  },
  {
    match: ["telemóvel", "telemovel", "oppo", "samsung", "loja"],
    text: "Os telemóveis estão em stock na loja — levantamento em Maputo ou entrega ao domicílio. Qual deles te interessa?",
  },
];

const FALLBACK_REPLY = "Recebido! Um agente responde em breve — normalmente em menos de 5 minutos.";

const stamp = () => new Date().toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });

export function SupportChat({
  open,
  onOpenChange,
  seed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seed?: string;
}) {
  const [messages, setMessages] = useState<Message[]>([
    { id: 0, from: "agent", text: GREETING, time: stamp(), status: "read" },
  ]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [dayLabel] = useState(() =>
    new Date().toLocaleDateString("pt-PT", { day: "2-digit", month: "long", year: "numeric" }),
  );
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const replyTimer = useRef<number | undefined>(undefined);
  const sendRef = useRef<(text: string) => void>(() => undefined);
  const lastSeed = useRef("");

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, typing]);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(replyTimer.current);
  }, [open]);

  const answer = (text: string) => {
    const lower = text.toLowerCase();
    const reply =
      AUTO_REPLIES.find((entry) => entry.match?.some((word) => lower.includes(word)))?.text ??
      FALLBACK_REPLY;
    replyTimer.current = window.setTimeout(() => {
      setTyping(false);
      setMessages((prev) => [
        ...prev,
        { id: nextId.current++, from: "agent", text: reply, time: stamp(), status: "read" },
      ]);
    }, 1500);
  };

  const send = (text: string) => {
    const value = text.trim();
    if (!value) return;
    setMessages((prev) => [
      ...prev,
      { id: nextId.current++, from: "user", text: value, time: stamp(), status: "sent" },
    ]);
    setDraft("");
    setTyping(true);
    answer(value);
  };

  sendRef.current = send;

  useEffect(() => {
    if (!open || !seed || lastSeed.current === seed) return;
    lastSeed.current = seed;
    sendRef.current(seed);
  }, [open, seed]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          className={cn(
            "fixed inset-0 z-50 flex h-dvh flex-col overflow-hidden bg-background outline-none",
            "sm:inset-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:h-[min(720px,calc(100dvh-2rem))] sm:w-[min(calc(100%-2rem),26rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none",
          )}
        >
          <header className="flex shrink-0 items-center gap-3 bg-primary px-3 py-2.5 text-primary-foreground sm:rounded-t-2xl sm:px-4">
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
              <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-primary bg-[#25D366]" />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <DialogPrimitive.Title className="truncate font-display text-[15px] font-semibold">
                Suporte AlphaGamer
              </DialogPrimitive.Title>
              <p className="truncate text-[12px] text-primary-foreground/85">
                {typing ? "a escrever…" : "online agora"}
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
            className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain bg-[#0b0e13] px-3 py-4 sm:px-4"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.035) 1px, transparent 0)",
              backgroundSize: "18px 18px",
            }}
          >
            <div className="flex min-h-full flex-col justify-end">
              <div className="flex justify-center pb-2">
                <span className="rounded-md bg-[#18222d] px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-sm">
                  Hoje · {dayLabel}
                </span>
              </div>

              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn("flex", message.from === "user" ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[85%] px-3 py-2 text-sm leading-snug shadow-sm",
                      message.from === "agent"
                        ? "rounded-2xl rounded-tl-md bg-[#1a2230] text-foreground"
                        : "rounded-2xl rounded-tr-md bg-primary text-primary-foreground",
                    )}
                  >
                    <span className="whitespace-pre-wrap break-words">{message.text}</span>
                    <span
                      className={cn(
                        "mt-0.5 flex items-center justify-end gap-1 text-[10px] leading-none",
                        message.from === "user"
                          ? "text-primary-foreground/75"
                          : "text-muted-foreground",
                      )}
                    >
                      {message.time}
                      {message.from === "user" && (
                        <CheckCheck size={13} className="text-primary-foreground/80" />
                      )}
                    </span>
                  </div>
                </div>
              ))}

              {typing && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md bg-[#1a2230] px-4 py-3.5 shadow-sm">
                    {[0, 150, 300].map((delay) => (
                      <span
                        key={delay}
                        className="size-1.5 animate-bounce rounded-full bg-muted-foreground"
                        style={{ animationDelay: `${delay}ms`, animationDuration: "1s" }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 bg-[#0b0e13] px-3 pt-2 sm:px-4">
            <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {QUICK_REPLIES.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => send(reply)}
                  className="shrink-0 rounded-full border border-primary/35 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
                >
                  {reply}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              send(draft);
            }}
            className="flex shrink-0 items-end gap-2 bg-[#0b0e13] px-3 pb-3 pt-1 sm:px-4"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          >
            <div className="flex min-h-11 flex-1 items-center gap-1 rounded-full bg-[#1a2230] pl-3 pr-1.5">
              <input
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                aria-label="Mensagem"
                placeholder="Mensagem"
                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none placeholder:text-muted-foreground"
              />
              <button
                type="button"
                aria-label="Anexar"
                className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
              >
                <Paperclip size={17} />
              </button>
              <button
                type="button"
                aria-label="Emojis"
                className="hidden size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground sm:grid"
              >
                <Smile size={18} />
              </button>
            </div>
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Enviar mensagem"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-45"
            >
              <Send size={18} />
            </button>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
