import type { User } from "@supabase/supabase-js";
import { normalizeMozInput } from "@/lib/checkout";
import { isPhoneComplete } from "@/lib/phone";
import type { ProfileRow } from "@/lib/supabase";

export const GOOGLE_CALLBACK_PATH = "/api/auth/google/callback";
export const GOOGLE_START_PATH = "/api/auth/google/start";

const CANONICAL_HOSTNAMES = new Set(["alphagamer.online", "www.alphagamer.online"]);
const CANONICAL_SITE_ORIGIN = "https://www.alphagamer.online";

/** Garante que o destino pós-login é sempre um caminho relativo interno e seguro. */
export function sanitizeOAuthNextPath(raw?: string | null, fallback = "/conta"): string {
  const candidate = (raw ?? "").trim();
  if (!candidate.startsWith("/")) return fallback;
  if (candidate.startsWith("//") || candidate.startsWith("/\\") || candidate.includes("\\")) {
    return fallback;
  }
  if (/[\r\n\0]/.test(candidate)) return fallback;
  return candidate;
}

/**
 * Resolve a origem pública da requisição para compor o `redirect_uri` do Google OAuth.
 * No domínio de produção (`alphagamer.online` / `www.alphagamer.online`), normaliza
 * para o domínio canónico `https://www.alphagamer.online` (onde o Redirect da Vercel aponta).
 */
export function resolvePublicOrigin(
  requestUrl: string,
  configuredSiteUrl?: string,
  headers?: Pick<Headers, "get">,
): string {
  const parsed = new URL(requestUrl);
  const forwardedHostRaw = headers?.get("x-forwarded-host") ?? headers?.get("host") ?? parsed.host;
  const host = forwardedHostRaw.split(",")[0]?.trim() || parsed.host;
  const hostname = host.split(":")[0]?.toLowerCase() ?? "";

  if (CANONICAL_HOSTNAMES.has(hostname)) {
    const configured = (configuredSiteUrl ?? "").trim().replace(/\/+$/, "");
    if (configured.startsWith("https://")) return configured;
    return CANONICAL_SITE_ORIGIN;
  }

  const protoRaw = headers?.get("x-forwarded-proto") ?? parsed.protocol.replace(":", "");
  const proto = protoRaw.split(",")[0]?.trim() || (hostname === "localhost" ? "http" : "https");
  return `${proto}://${host}`;
}

export function buildGoogleAuthorizeUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
  nonceHash: string;
}): string {
  const params = new URLSearchParams({
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: input.state,
    nonce: input.nonceHash,
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function buildSessionBridgeHash(input: {
  accessToken: string;
  refreshToken: string;
}): string {
  const params = new URLSearchParams({
    ag_at: input.accessToken,
    ag_rt: input.refreshToken,
  });
  return `#${params.toString()}`;
}

export function parseSessionBridgeHash(hash: string): {
  accessToken: string;
  refreshToken: string;
} | null {
  const clean = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!clean || (!clean.includes("ag_at=") && !clean.includes("ag_rt="))) return null;
  const params = new URLSearchParams(clean);
  const accessToken = params.get("ag_at")?.trim() ?? "";
  const refreshToken = params.get("ag_rt")?.trim() ?? "";
  if (!accessToken || !refreshToken) return null;
  return { accessToken, refreshToken };
}

export function isGoogleAuthenticatedUser(user: User | null | undefined): boolean {
  if (!user) return false;
  const appMeta = user.app_metadata as Record<string, unknown> | undefined;
  if (appMeta?.["provider"] === "google") return true;
  const providers = appMeta?.["providers"];
  if (Array.isArray(providers) && providers.includes("google")) return true;
  if (Array.isArray(user.identities)) {
    return user.identities.some((identity) => identity.provider === "google");
  }
  return false;
}

export function hasSavedWhatsapp(
  profile: ProfileRow | null | undefined,
  user: User | null | undefined,
): boolean {
  const candidates = [
    profile?.phone ?? "",
    (user?.user_metadata?.["phone"] as string | undefined) ?? "",
    (user?.user_metadata?.["whatsapp"] as string | undefined) ?? "",
  ];
  return candidates.some((value) => {
    const normalized = normalizeMozInput(value);
    return normalized.length === 9 && isPhoneComplete(normalized);
  });
}

export function needsWhatsappCompletion(input: {
  user: User | null | undefined;
  profile: ProfileRow | null | undefined;
  profileLoaded: boolean;
}): boolean {
  if (!input.user || !input.profileLoaded) return false;
  if (!isGoogleAuthenticatedUser(input.user)) return false;
  return !hasSavedWhatsapp(input.profile, input.user);
}
