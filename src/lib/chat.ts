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

const message = (value: unknown): string =>
  (value as { message?: string } | null)?.message ?? "Falha de ligação à base de dados.";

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

export async function fetchChatMessages(limit = 300): Promise<ChatMessageRow[] | null> {
  try {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("*")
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
  const fire = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = undefined;
      onChange();
    }, debounceMs);
  };
  try {
    const channel = supabase.channel(
      `live-${tables.join("-")}-${Math.random().toString(36).slice(2, 8)}`,
    );
    tables.forEach((table) => {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, fire);
    });
    channel.subscribe();
    return () => {
      window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  } catch {
    return () => {
      window.clearTimeout(timer);
    };
  }
}
