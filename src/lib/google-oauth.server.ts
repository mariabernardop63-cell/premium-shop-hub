import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import {
  GOOGLE_CALLBACK_PATH,
  buildGoogleAuthorizeUrl,
  buildSessionBridgeHash,
  resolvePublicOrigin,
  sanitizeOAuthNextPath,
} from "@/lib/google-oauth";
import { getServerSupabaseUrl, getSupabaseServerPublic } from "@/lib/supabase-admin.server";

const OAUTH_COOKIE = "ag_g_oauth";
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const FALLBACK_PUBLIC_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0ZW10c2RuYm16bXFsd3dtcHhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1MjE1ODQsImV4cCI6MjEwNjA5NzU4NH0.PTJGGCCNzhw7Eafap6wJ95-ysyHPt_f3kx8RDt1rbxc";

type GoogleOAuthStateCookie = {
  state: string;
  nonce: string;
  next: string;
  redirectUri: string;
  exp: number;
};

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function getGoogleCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = readEnv("GOOGLE_CLIENT_ID");
  const clientSecret = readEnv("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function isCustomGoogleOAuthConfigured(): boolean {
  return Boolean(getGoogleCredentials());
}

function getOAuthCookieSecret(): string {
  const explicit = readEnv("SESSION_SECRET");
  if (explicit) return explicit;
  const derived =
    readEnv("GOOGLE_CLIENT_SECRET") || readEnv("SUPABASE_SECRET_KEY") || readEnv("ADMIN_1_KEY");
  if (derived) return createHmac("sha256", "ag-google-oauth-v1").update(derived).digest("hex");
  return "ag-google-oauth-ephemeral-dev";
}

function createHashSha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function signPayload(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function sealGoogleOAuthCookie(
  payload: GoogleOAuthStateCookie,
  secretOverride?: string,
): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(body, secretOverride ?? getOAuthCookieSecret());
  return `${body}.${sig}`;
}

export function verifyGoogleOAuthCookie(
  token: string | undefined | null,
  secretOverride?: string,
  now = Date.now(),
): GoogleOAuthStateCookie | null {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!body || !sig) return null;

  const expected = signPayload(body, secretOverride ?? getOAuthCookieSecret());
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as Partial<GoogleOAuthStateCookie>;
    if (
      typeof parsed.state !== "string" ||
      typeof parsed.nonce !== "string" ||
      typeof parsed.next !== "string" ||
      typeof parsed.redirectUri !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp <= now) return null;
    return {
      state: parsed.state,
      nonce: parsed.nonce,
      next: sanitizeOAuthNextPath(parsed.next),
      redirectUri: parsed.redirectUri,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function parseCookieHeader(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function buildCookieString(value: string, maxAge: number, isHttps: boolean): string {
  const parts = [
    `${OAUTH_COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

function redirectToLoginError(
  origin: string,
  message: string,
  clearCookieHeader?: string,
): Response {
  const target = new URL("/entrar", origin);
  target.searchParams.set("error", message);
  const headers = new Headers({
    Location: target.toString(),
    "Cache-Control": "no-store",
  });
  if (clearCookieHeader) headers.append("Set-Cookie", clearCookieHeader);
  return new Response(null, { status: 302, headers });
}

function createServerAuthSupabase() {
  const existing = getSupabaseServerPublic();
  if (existing) return existing;
  const fallbackKey =
    readEnv("SUPABASE_PUBLISHABLE_KEY") ||
    readEnv("VITE_SUPABASE_PUBLISHABLE_KEY") ||
    FALLBACK_PUBLIC_KEY;
  return createClient(getServerSupabaseUrl(), fallbackKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function translateOAuthSupabaseError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes("audience") || lower.includes("aud")) {
    return "O Client ID do Google precisa estar configurado no provedor Google do Supabase.";
  }
  if (lower.includes("nonce")) {
    return "Falha de validação de segurança do login Google. Tente novamente.";
  }
  return "Não foi possível validar a sessão com o Google no Supabase. Tente novamente.";
}

export async function handleGoogleOAuthStart(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.searchParams.get("mode") === "check") {
    return Response.json(
      { customDomainReady: isCustomGoogleOAuthConfigured() },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const origin = resolvePublicOrigin(request.url, readEnv("PUBLIC_SITE_URL"), request.headers);
  const creds = getGoogleCredentials();
  if (!creds) {
    return redirectToLoginError(
      origin,
      "As credenciais GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET ainda não estão configuradas no servidor.",
    );
  }

  const state = randomBytes(24).toString("base64url");
  const rawNonce = randomBytes(24).toString("base64url");
  const nonceHash = createHashSha256(rawNonce);
  const next = sanitizeOAuthNextPath(url.searchParams.get("next"), "/conta");
  const redirectUri = `${origin}${GOOGLE_CALLBACK_PATH}`;

  const sealed = sealGoogleOAuthCookie({
    state,
    nonce: rawNonce,
    next,
    redirectUri,
    exp: Date.now() + OAUTH_STATE_TTL_MS,
  });

  const isHttps = origin.startsWith("https://");
  const googleUrl = buildGoogleAuthorizeUrl({
    clientId: creds.clientId,
    redirectUri,
    state,
    nonceHash,
  });

  const headers = new Headers({
    Location: googleUrl,
    "Cache-Control": "no-store",
  });
  headers.append(
    "Set-Cookie",
    buildCookieString(sealed, Math.floor(OAUTH_STATE_TTL_MS / 1000), isHttps),
  );
  return new Response(null, { status: 302, headers });
}

export async function handleGoogleOAuthCallback(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const origin = resolvePublicOrigin(request.url, readEnv("PUBLIC_SITE_URL"), request.headers);
  const isHttps = origin.startsWith("https://");
  const clearCookie = buildCookieString("", 0, isHttps);

  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    const label =
      oauthError === "access_denied"
        ? "Autenticação com o Google cancelada pelo utilizador."
        : "O Google recusou a autenticação. Tente novamente.";
    return redirectToLoginError(origin, label, clearCookie);
  }

  const creds = getGoogleCredentials();
  if (!creds) {
    return redirectToLoginError(
      origin,
      "Credenciais Google não configuradas no servidor.",
      clearCookie,
    );
  }

  const rawCookie = parseCookieHeader(request.headers.get("cookie"), OAUTH_COOKIE);
  const cookieData = verifyGoogleOAuthCookie(rawCookie);
  const returnedState = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";

  if (!cookieData || !returnedState || !code) {
    return redirectToLoginError(
      origin,
      "Sessão de login expirada ou inválida. Tente entrar novamente com o Google.",
      clearCookie,
    );
  }

  const a = Buffer.from(returnedState, "utf8");
  const b = Buffer.from(cookieData.state, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return redirectToLoginError(
      origin,
      "Validação de estado de segurança falhou. Tente entrar novamente.",
      clearCookie,
    );
  }

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        redirect_uri: cookieData.redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      const errBody = await tokenResponse.text().catch(() => "");
      console.error(
        "[google-oauth] token exchange failed:",
        tokenResponse.status,
        errBody.slice(0, 200),
      );
      return redirectToLoginError(
        origin,
        "Não foi possível trocar o código de autorização com o Google.",
        clearCookie,
      );
    }

    const tokenJson = (await tokenResponse.json()) as {
      id_token?: string;
      access_token?: string;
    };
    const idToken = tokenJson.id_token ?? "";
    const googleAccessToken = tokenJson.access_token ?? "";
    if (!idToken) {
      return redirectToLoginError(
        origin,
        "O Google não devolveu um token de identidade válido.",
        clearCookie,
      );
    }

    const supabase = createServerAuthSupabase();
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: idToken,
      ...(googleAccessToken ? { access_token: googleAccessToken } : {}),
      nonce: cookieData.nonce,
    });

    if (error || !data.session?.access_token || !data.session?.refresh_token) {
      console.error(
        "[google-oauth] supabase signInWithIdToken failed:",
        error?.message ?? "missing session",
      );
      return redirectToLoginError(
        origin,
        translateOAuthSupabaseError(error?.message ?? ""),
        clearCookie,
      );
    }

    const hash = buildSessionBridgeHash({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
    });
    const destination = `${origin}${cookieData.next}${hash}`;

    const headers = new Headers({
      Location: destination,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    });
    headers.append("Set-Cookie", clearCookie);
    return new Response(null, { status: 302, headers });
  } catch (err) {
    console.error("[google-oauth] unexpected callback error:", err);
    return redirectToLoginError(
      origin,
      "Erro inesperado ao concluir o login com o Google. Tente novamente.",
      clearCookie,
    );
  }
}
