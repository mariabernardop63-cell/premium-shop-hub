import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { internalError } from "@/lib/errors";

function readClientEnv(name: string): string {
  const raw = import.meta.env[name];
  return typeof raw === "string" && raw.trim() ? raw.trim() : "";
}

const DEFAULT_SUPABASE_URL = "https://stemtsdnbmzmqlwwmpxi.supabase.co";
const DEFAULT_LEGACY_PUBLIC_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0ZW10c2RuYm16bXFsd3dtcHhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1MjE1ODQsImV4cCI6MjEwNjA5NzU4NH0.PTJGGCCNzhw7Eafap6wJ95-ysyHPt_f3kx8RDt1rbxc";

const SUPABASE_URL = readClientEnv("VITE_SUPABASE_URL") || DEFAULT_SUPABASE_URL;

// Nova chave oficial Supabase: VITE_SUPABASE_PUBLISHABLE_KEY (sb_publishable_...).
// Mantemos fallback temporário para VITE_SUPABASE_ANON_KEY durante a migração.
const candidatePublicKey =
  readClientEnv("VITE_SUPABASE_PUBLISHABLE_KEY") ||
  readClientEnv("VITE_SUPABASE_ANON_KEY") ||
  DEFAULT_LEGACY_PUBLIC_KEY;

if (candidatePublicKey.startsWith("sb_secret_")) {
  throw new Error(
    "Configuração inválida: nunca coloque uma chave SUPABASE_SECRET_KEY (sb_secret_...) numa variável VITE_*. Use apenas VITE_SUPABASE_PUBLISHABLE_KEY (sb_publishable_...).",
  );
}

const SUPABASE_PUBLISHABLE_KEY = candidatePublicKey;

let sharedClient: SupabaseClient | undefined;

function getSupabase(): SupabaseClient {
  sharedClient ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "alphagamer-auth",
      flowType: "pkce",
    },
  });
  return sharedClient;
}

let publicSharedClient: SupabaseClient | undefined;

function getPublicSupabase(): SupabaseClient {
  publicSharedClient ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "alphagamer-public",
    },
  });
  return publicSharedClient;
}

// O createClient inicializaria o RealtimeClient no módulo e rebenta em SSR/Node 20 (sem WebSocket nativo).
function lazyClient(factory: () => SupabaseClient): SupabaseClient {
  let client: SupabaseClient | undefined;
  const ensure = () => (client ??= factory());
  return new Proxy({} as SupabaseClient, {
    get(_target, property) {
      const instance = ensure();
      const value: unknown = Reflect.get(instance, property, instance);
      return typeof value === "function"
        ? (value as (...args: never[]) => unknown).bind(instance)
        : value;
    },
    set(_target, property, value) {
      return Reflect.set(ensure(), property, value);
    },
    has(_target, property) {
      return Reflect.has(ensure(), property);
    },
  });
}

export const supabase: SupabaseClient = lazyClient(getSupabase);

export const publicSupabase: SupabaseClient = lazyClient(getPublicSupabase);

export type ProfileRow = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  email?: string | null;
  last_seen?: string | null;
  invite_code?: string | null;
  campaign_rewarded_at?: string | null;
  created_at: string;
};

export type OrderRow = {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  status: string;
  kind?: string | null;
  created_at: string;
};

export function authErrorMessage(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? "";
  const lower = message.toLowerCase();
  if (!lower) return "Não foi possível concluir a operação. Tenta novamente.";
  if (lower.includes("invalid login credentials")) return "E-mail ou palavra-passe incorretos.";
  if (lower.includes("over_email_send_rate_limit") || lower.includes("email rate limit exceeded"))
    return "Neste momento não foi possível enviar o e-mail de verificação. Tente novamente mais tarde.";
  if (lower.includes("user already registered") || lower.includes("already been registered"))
    return "Já existe uma conta registada com este endereço de e-mail.";
  if (lower.includes("email not confirmed"))
    return "Confirme o seu e-mail com o código de verificação enviado.";
  if (lower.includes("token has expired") || lower.includes("invalid") || lower.includes("otp"))
    return "Código de verificação inválido ou expirado. Solicite um novo código.";
  if (lower.includes("rate limit") || lower.includes("too many"))
    return "Demasiadas tentativas seguidas. Aguarde um minuto e tente novamente.";
  if (lower.includes("password should be at least"))
    return "A palavra-passe deve ter pelo menos 6 caracteres.";
  if (lower.includes("unable to validate email") || lower.includes("invalid email"))
    return "Introduza um endereço de e-mail válido.";
  if (lower.includes("database error") || lower.includes("failed to fetch"))
    return "Falha de ligação. Verifica a tua internet e tenta outra vez.";
  if (lower.includes("error sending confirmation") || lower.includes("unexpected_failure"))
    return "Não foi possível enviar o email de confirmação. Tenta novamente dentro de um minuto.";
  if (
    lower.includes("upstream request timeout") ||
    lower.includes("gateway") ||
    lower.includes("timeout") ||
    lower.includes("timed out")
  )
    return "O serviço está a demorar a responder (tempo esgotado). Tenta novamente dentro de um minuto.";
  return internalError(error);
}
