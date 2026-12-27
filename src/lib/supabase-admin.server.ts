import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const DEFAULT_SUPABASE_URL = "https://stemtsdnbmzmqlwwmpxi.supabase.co";

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

export function getServerSupabaseUrl(): string {
  return readEnv("SUPABASE_URL") || readEnv("VITE_SUPABASE_URL") || DEFAULT_SUPABASE_URL;
}

/**
 * Nova chave secreta oficial do Supabase: SUPABASE_SECRET_KEY (sb_secret_...).
 * Mantemos fallback temporário para SUPABASE_SERVICE_ROLE_KEY durante a migração.
 */
function readServerSecretKey(): string {
  return readEnv("SUPABASE_SECRET_KEY") || readEnv("SUPABASE_SERVICE_ROLE_KEY");
}

/**
 * Nova chave pública oficial do Supabase: SUPABASE_PUBLISHABLE_KEY (sb_publishable_...).
 * Mantemos fallback temporário para VITE_SUPABASE_PUBLISHABLE_KEY / legacy anon.
 */
function readServerPublishableKey(): string {
  return (
    readEnv("SUPABASE_PUBLISHABLE_KEY") ||
    readEnv("VITE_SUPABASE_PUBLISHABLE_KEY") ||
    readEnv("SUPABASE_ANON_KEY") ||
    readEnv("VITE_SUPABASE_ANON_KEY")
  );
}

export function hasSupabaseSecretKey(): boolean {
  return Boolean(readServerSecretKey());
}

let cachedAdminClient: SupabaseClient | null = null;
let cachedKey = "";

/**
 * Cliente Supabase privilegiado (Secret Key `sb_secret_...`) — EXCLUSIVO do servidor.
 * Ignora RLS e tem acesso a `auth.admin.*`. Nunca importar em componentes cliente.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const secretKey = readServerSecretKey();
  if (!secretKey) return null;

  const url = getServerSupabaseUrl();
  if (!cachedAdminClient || cachedKey !== `${url}:${secretKey}`) {
    cachedAdminClient = createClient(url, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedKey = `${url}:${secretKey}`;
  }
  return cachedAdminClient;
}

/**
 * Cliente Supabase público no servidor (Publishable Key `sb_publishable_...`),
 * usado apenas como fallback controlado para operações permitidas por RLS quando
 * SUPABASE_SECRET_KEY ainda não foi definida.
 */
export function getSupabaseServerPublic(): SupabaseClient | null {
  const publishableKey = readServerPublishableKey();
  if (!publishableKey || publishableKey.startsWith("sb_secret_")) return null;
  return createClient(getServerSupabaseUrl(), publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
