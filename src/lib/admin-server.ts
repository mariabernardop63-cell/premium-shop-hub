import { createServerFn } from "@tanstack/react-start";
import {
  CODE_SALT,
  PASSWORD_SALT,
  PBKDF2_ITERATIONS,
  adminEnvStatus,
  expectedCodeDigest,
  expectedEmailDigest,
  expectedPasswordDigest,
  notesKeyHex,
  type AdminEnvStatus,
} from "@/lib/admin-credentials";
import { pbkdf2Hex, sha256 } from "@/lib/sha256";

export type { AdminEnvStatus };

/**
 * Autenticação do painel de administração — duas etapas obrigatórias,
 * verificadas NO SERVIDOR (server functions). O bundle do cliente não contém
 * nenhum resumo, sal, iteração nem texto em claro: só recebe "ok" ou um erro.
 *
 *   1. email + palavra passe → devolve um desafio de curta duração;
 *   2. código de dois factores → devolve o token de sessão (4 h) e a chave
 *      do cofre de notas, assinadas/derivadas aqui do lado do servidor.
 */

export type GateResult = { ok: boolean; error?: string | undefined };
export type LoginResult = GateResult & { challenge?: string | undefined };
export type SessionResult = GateResult & {
  token?: string | undefined;
  keyHex?: string | undefined;
};

const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 horas
const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutos
const MAX_ATTEMPTS = 5;
const LOCK_MS = 60_000;

let failedAttempts = 0;
let lockedUntil = 0;

type Purpose = "challenge" | "session";

const env = (name: string): string => {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
};

/** Segredo de assinatura: SESSION_SECRET (Replit Secrets) ou material só do servidor. */
const signingSecret = async (): Promise<string> =>
  env("SESSION_SECRET") || (await expectedPasswordDigest());

const encoder = new TextEncoder();

const toHex = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

/** Comparação em tempo constante. */
const same = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

const hmacHex = async (message: string): Promise<string> => {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("WebCrypto indisponível no servidor.");
  const key = await subtle.importKey(
    "raw",
    encoder.encode(await signingSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await subtle.sign("HMAC", key, encoder.encode(message));
  return toHex(signature);
};

const issue = async (purpose: Purpose, ttl: number): Promise<string> => {
  const exp = String(Date.now() + ttl);
  return `${purpose}.${exp}.${await hmacHex(`${purpose}:${exp}`)}`;
};

const check = async (purpose: Purpose, token: unknown): Promise<boolean> => {
  if (typeof token !== "string") return false;
  const [givenPurpose, expPart, signature] = token.split(".");
  if (givenPurpose !== purpose || !expPart || !signature) return false;
  const exp = Number(expPart);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  return same(signature, await hmacHex(`${purpose}:${expPart}`));
};

const lockRemaining = (): number => Math.max(0, lockedUntil - Date.now());

const lockedError = (): LoginResult => {
  const seconds = Math.ceil(lockRemaining() / 1000);
  return { ok: false, error: `Bloqueado. Tenta de novo em ${seconds}s.` };
};

const registerFailure = (): LoginResult => {
  failedAttempts += 1;
  if (failedAttempts >= MAX_ATTEMPTS) {
    lockedUntil = Date.now() + LOCK_MS;
    failedAttempts = 0;
    return { ok: false, error: "Demasiadas tentativas. Aguarda um minuto." };
  }
  return { ok: false, error: "Credenciais incorrectas." };
};

// Avisa UMA vez por instância se o servidor não tem as variáveis — é a causa
// número um de "funcionava e agora diz credenciais incorrectas".
let warnedMissingEnv = false;
const warnMissingEnv = (status: AdminEnvStatus): void => {
  if (warnedMissingEnv) return;
  if (!status.emailSet || !status.passwordSet || !status.codeSet) {
    warnedMissingEnv = true;
    console.error(
      '[admin] variáveis ADMIN_EMAIL/ADMIN_PASSWORD/ADMIN_2FA_CODE ausentes no servidor — a usar as credenciais por omissão do código (que não conheces). Verifica na Vercel se existem nos ambientes Production E Preview, sem marcação "sensitive", e faz redeploy.',
      status,
    );
  }
};

/** Etapa 1 — email + palavra passe. Em caso de sucesso devolve um desafio. */
export const adminLogin = createServerFn({ method: "POST" })
  .validator((input: { email?: string; password?: string }) => input)
  .handler(async ({ data }): Promise<LoginResult> => {
    try {
      if (lockRemaining() > 0) return lockedError();

      const email = (data?.email ?? "").trim().toLowerCase();
      const password = (data?.password ?? "").trim();
      if (!email || !password) return { ok: false, error: "Preenche os dois campos." };

      const status = adminEnvStatus();
      warnMissingEnv(status);

      const [wantedEmail, wantedPassword] = await Promise.all([
        expectedEmailDigest(),
        expectedPasswordDigest(),
      ]);
      const [gotEmail, gotPassword] = await Promise.all([
        sha256(email),
        pbkdf2Hex(password, PASSWORD_SALT, PBKDF2_ITERATIONS),
      ]);

      const emailOk = same(gotEmail, wantedEmail);
      const passwordOk = same(gotPassword, wantedPassword);
      if (!emailOk || !passwordOk) {
        // Detalhe real só na consola do servidor (nunca no ecrã).
        console.warn("[admin] etapa 1 rejeitada", {
          variaveis: status,
          emailCorresponde: emailOk,
          passwordCorresponde: passwordOk,
        });
        return registerFailure();
      }

      console.info("[admin] etapa 1 aceite");
      failedAttempts = 0;
      lockedUntil = 0;
      return { ok: true, challenge: await issue("challenge", CHALLENGE_TTL_MS) };
    } catch {
      return { ok: false, error: "Não foi possível verificar agora. Tenta de novo." };
    }
  });

/** Etapa 2 — código de dois factores. Só funciona com um desafio válido. */
export const adminVerifyCode = createServerFn({ method: "POST" })
  .validator((input: { challenge?: string; code?: string }) => input)
  .handler(async ({ data }): Promise<SessionResult> => {
    try {
      if (lockRemaining() > 0) return lockedError();
      if (!(await check("challenge", data?.challenge))) {
        return { ok: false, error: "A sessão expirou. Começa de novo pela etapa do email." };
      }

      const typed = (data?.code ?? "").replace(/\D/g, "");
      if (typed.length < 4) return { ok: false, error: "Introduz o código de segurança." };

      const wanted = await expectedCodeDigest();
      if (!same(sha256(CODE_SALT + typed), wanted)) {
        console.warn("[admin] etapa 2 rejeitada", {
          variaveis: adminEnvStatus(),
          codeCorresponde: false,
        });
        return registerFailure();
      }

      console.info("[admin] etapa 2 aceite");
      failedAttempts = 0;
      lockedUntil = 0;
      return {
        ok: true,
        token: await issue("session", SESSION_TTL_MS),
        keyHex: await notesKeyHex(),
      };
    } catch {
      return { ok: false, error: "Não foi possível validar o código. Tenta de novo." };
    }
  });

/** Volta a abrir o painel depois de um refresh, dentro do tempo da sessão. */
export const adminValidateSession = createServerFn({ method: "POST" })
  .validator((input: { token?: string }) => input)
  .handler(async ({ data }): Promise<SessionResult> => {
    try {
      if (!(await check("session", data?.token))) {
        return { ok: false, error: "Sessão terminada. Entra outra vez." };
      }
      return { ok: true, keyHex: await notesKeyHex() };
    } catch {
      return { ok: false, error: "Não foi possível validar a sessão." };
    }
  });

/**
 * Diagnóstico público (só booleanos) — o ecrã de login mostra quais
 * variáveis ADMIN_* chegam ao servidor, para não haver dúvidas entre
 * "valor errado" e "variável em falta na Vercel".
 */
export const adminConfigStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminEnvStatus> => adminEnvStatus(),
);
