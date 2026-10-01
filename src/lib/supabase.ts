import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  import.meta.env["VITE_SUPABASE_URL"] ?? "https://stemtsdnbmzmqlwwmpxi.supabase.co";
const SUPABASE_ANON_KEY =
  import.meta.env["VITE_SUPABASE_ANON_KEY"] ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0ZW10c2RuYm16bXFsd3dtcHhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1MjE1ODQsImV4cCI6MjEwNjA5NzU4NH0.PTJGGCCNzhw7Eafap6wJ95-ysyHPt_f3kx8RDt1rbxc";

let sharedClient: SupabaseClient | undefined;

function getSupabase(): SupabaseClient {
  sharedClient ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "alphagamer-auth",
      flowType: "otp",
    },
  });
  return sharedClient;
}

let publicSharedClient: SupabaseClient | undefined;

function getPublicSupabase(): SupabaseClient {
  publicSharedClient ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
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
  if (lower.includes("invalid login credentials")) return "Email ou password incorrectos.";
  if (lower.includes("over_email_send_rate_limit") || lower.includes("email rate limit exceeded"))
    return "O Supabase bloqueou o envio de emails deste projecto (limite do mailer interno). O registo está a meio: configura o SMTP próprio no Supabase para os códigos voltarem a sair.";
  if (lower.includes("user already registered") || lower.includes("already been registered"))
    return "Já existe uma conta com este email.";
  if (lower.includes("email not confirmed")) return "Confirma o teu email com o código enviado.";
  if (lower.includes("token has expired") || lower.includes("invalid") || lower.includes("otp"))
    return "Código inválido ou expirado. Pede um novo código.";
  if (lower.includes("rate limit") || lower.includes("too many"))
    return "Demasiadas tentativas. Aguarda um minuto e tenta novamente.";
  if (lower.includes("password should be at least")) return "A password precisa de 6 caracteres.";
  if (lower.includes("unable to validate email") || lower.includes("invalid email"))
    return "Introduz um email válido.";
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
    return "O servidor do Supabase demorou a responder (tempo esgotado). Tenta novamente dentro de um minuto.";
  return message;
}
