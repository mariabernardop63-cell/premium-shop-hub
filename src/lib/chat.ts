import type { RealtimeChannel } from "@supabase/supabase-js";
import { internalError } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import type { DbResult } from "@/lib/db";

export type ChatMessageRow = {
  id: string;
  author_id: string | null;
  author_name: string;
  author_role: string;
  author_avatar: string | null;
  body: string;
  created_at: string;
  restricted: boolean;
};

export type SupportSessionRow = {
  id: string;
  user_id: string | null;
  user_name: string;
  user_email: string | null;
  user_avatar: string | null;
  subject: string;
  ai_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type SupportMessageRow = {
  id: string;
  session_id: string;
  sender: string;
  body: string;
  created_at: string;
};

export type SupportSender = "user" | "ai" | "admin";

// O texto real do erro fica na consola; o utilizador vê só uma mensagem segura.
const message = (value: unknown): string => internalError(value);

const SUPPORT_KEY = "alphagamer-support-id";

export function newId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}

export function visitorSessionId(): string {
  if (typeof window === "undefined") return newId("sup");
  try {
    const stored = window.localStorage.getItem(SUPPORT_KEY);
    if (stored) return stored;
    const created = newId("sup");
    window.localStorage.setItem(SUPPORT_KEY, created);
    return created;
  } catch {
    return newId("sup");
  }
}

export function sessionIdFor(user: { id: string } | null): string {
  return user ? `sup-${user.id}` : visitorSessionId();
}

/**
 * Início da janela rolante de 2 dias (ontem + hoje, hora local do cliente):
 * mensagens mais antigas deixam de ser visíveis — e são apagadas da BD pelo
 * job `purge-old-chat-messages` (pg_cron).
 */
export function chatWindowStart(): Date {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 1);
  return start;
}

export async function fetchChatMessages(limit = 300): Promise<ChatMessageRow[] | null> {
  try {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("*")
      .gte("created_at", chatWindowStart().toISOString())
      .order("created_at", { ascending: true })
      .limit(limit);
    if (error) return null;
    return (data ?? []) as ChatMessageRow[];
  } catch {
    return null;
  }
}

export async function sendChatMessage(input: {
  authorId: string | null;
  authorName: string;
  authorRole: string;
  authorAvatar: string | null;
  body: string;
}): Promise<DbResult> {
  try {
    const { error } = await supabase.from("chat_messages").insert({
      author_id: input.authorId,
      author_name: input.authorName,
      author_role: input.authorRole,
      author_avatar: input.authorAvatar,
      body: input.body,
    });
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function fetchSupportSessions(): Promise<SupportSessionRow[] | null> {
  try {
    const { data, error } = await supabase
      .from("support_sessions")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) return null;
    return (data ?? []) as SupportSessionRow[];
  } catch {
    return null;
  }
}

export async function fetchSupportMessages(sessionId: string): Promise<SupportMessageRow[] | null> {
  try {
    const { data, error } = await supabase
      .from("support_messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) return null;
    return (data ?? []) as SupportMessageRow[];
  } catch {
    return null;
  }
}

export async function readSupportSession(sessionId: string): Promise<SupportSessionRow | null> {
  try {
    const { data, error } = await supabase
      .from("support_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle();
    if (error) return null;
    return (data as SupportSessionRow) ?? null;
  } catch {
    return null;
  }
}

export async function ensureSupportSession(input: {
  id: string;
  userId: string | null;
  userName: string;
  userEmail: string | null;
  userAvatar: string | null;
  subject?: string;
}): Promise<{ session: SupportSessionRow; created: boolean } | null> {
  const existing = await readSupportSession(input.id);
  if (existing) return { session: existing, created: false };
  try {
    const { data, error } = await supabase
      .from("support_sessions")
      .insert({
        id: input.id,
        user_id: input.userId,
        user_name: input.userName,
        user_email: input.userEmail,
        user_avatar: input.userAvatar,
        subject: input.subject ?? "Suporte geral",
      })
      .select("*")
      .single();
    if (error) {
      const again = await readSupportSession(input.id);
      return again ? { session: again, created: false } : null;
    }
    return { session: data as SupportSessionRow, created: true };
  } catch {
    return null;
  }
}

export async function createSupportSession(input: {
  id: string;
  userId: string | null;
  userName: string;
  userEmail: string | null;
  userAvatar: string | null;
  subject?: string;
}): Promise<DbResult> {
  try {
    const { error } = await supabase.from("support_sessions").upsert(
      {
        id: input.id,
        user_id: input.userId,
        user_name: input.userName,
        user_email: input.userEmail,
        user_avatar: input.userAvatar,
        subject: input.subject ?? "Suporte geral",
      },
      { onConflict: "id" },
    );
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function sendSupportMessage(
  sessionId: string,
  sender: SupportSender,
  body: string,
): Promise<DbResult> {
  try {
    const { error } = await supabase.from("support_messages").insert({
      session_id: sessionId,
      sender,
      body,
    });
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export async function setSupportAi(sessionId: string, enabled: boolean): Promise<DbResult> {
  try {
    const { error } = await supabase
      .from("support_sessions")
      .update({ ai_enabled: enabled })
      .eq("id", sessionId);
    if (error) return { ok: false, error: message(error) };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: message(error) };
  }
}

export type LiveTable =
  | "profiles"
  | "orders"
  | "negotiations"
  | "products"
  | "accounts"
  | "notes"
  | "chat_messages"
  | "support_sessions"
  | "support_messages";

export function subscribeLive(
  tables: LiveTable[],
  onChange: () => void,
  debounceMs = 500,
): () => void {
  if (typeof window === "undefined") return () => undefined;

  let timer: number | undefined;
  let retryTimer: number | undefined;
  let channel: RealtimeChannel | null = null;
  let attempt = 0;
  let stopped = false;

  const fire = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = undefined;
      if (!stopped) onChange();
    }, debounceMs);
  };

  const dropChannel = () => {
    const current = channel;
    channel = null;
    if (current) {
      try {
        void supabase.removeChannel(current);
      } catch {
        /* já removido */
      }
    }
  };

  const scheduleReconnect = () => {
    if (stopped || retryTimer !== undefined) return;
    attempt += 1;
    // espera progressiva (1s, 2s, 4s… até 30s) para não martelar o servidor.
    const delay = Math.min(30_000, 1_000 * 2 ** Math.min(attempt, 5));
    retryTimer = window.setTimeout(() => {
      retryTimer = undefined;
      connect();
    }, delay);
  };

  const connect = () => {
    if (stopped) return;
    dropChannel();
    try {
      const next = supabase.channel(
        `live-${tables.join("-")}-${Math.random().toString(36).slice(2, 8)}`,
      );
      tables.forEach((table) => {
        next.on("postgres_changes", { event: "*", schema: "public", table }, fire);
      });
      channel = next;
      next.subscribe((status) => {
        // ignora callbacks de canais já substituídos ou destruídos.
        if (stopped || channel !== next) return;
        if (status === "SUBSCRIBED") {
          const recovered = attempt > 0;
          attempt = 0;
          // ao religar, actualiza de uma vez: eventos emitidos durante a queda
          // não chegaram ao cliente.
          if (recovered) fire();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          scheduleReconnect();
        }
      });
    } catch {
      scheduleReconnect();
    }
  };

  /**
   * O socket pode morrer em silêncio (computador a dormir, rede a mudar,
   * separador em segundo plano). Quando o separador volta a ficar visível ou a
   * rede regressa, religa o canal e actualiza os dados de uma vez.
   */
  const revive = () => {
    if (stopped || document.visibilityState === "hidden") return;
    attempt = 0;
    window.clearTimeout(retryTimer);
    retryTimer = undefined;
    connect();
    fire();
  };
  document.addEventListener("visibilitychange", revive);
  window.addEventListener("online", revive);

  connect();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    window.clearTimeout(retryTimer);
    document.removeEventListener("visibilitychange", revive);
    window.removeEventListener("online", revive);
    dropChannel();
  };
}
