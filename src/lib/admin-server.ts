import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import {
  authenticateAdminPair,
  claimFirstGeneralAdmin,
  getAdminBootstrapStatus,
  listAllAdminOperators,
  notesKeyHex,
  removeStoredOperator,
  safeEqualStrings,
  saveStoredOperator,
} from "@/lib/admin-credentials";
import type {
  AdminEnvStatus,
  AdminOperatorView,
  AdminRole,
  AdminSessionUser,
} from "@/lib/admin-roles";

export type { AdminEnvStatus, AdminOperatorView, AdminRole, AdminSessionUser };

/**
 * Autenticação do painel de administração — 2 chaves verificadas NO SERVIDOR:
 *   1. Número de telefone
 *   2. Chave / código de autenticação
 *
 * Suporta múltiplos utilizadores (3+) com perfis distintos:
 *   - "geral": controlo total (Admin Geral)
 *   - "ajustes": apenas ajustes operacionais (Operador · Ajustes)
 */

export type GateResult = { ok: boolean; error?: string | undefined };
export type SessionResult = GateResult & {
  token?: string | undefined;
  keyHex?: string | undefined;
  admin?: AdminSessionUser | undefined;
};
export type TeamListResult = GateResult & {
  operators?: AdminOperatorView[] | undefined;
};

const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 horas
const MAX_ATTEMPTS = 5;
const LOCK_MS = 60_000;

let failedAttempts = 0;
let lockedUntil = 0;

const runtimeSessionSecret = crypto.randomBytes(32).toString("hex");

const env = (name: string): string => {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
};

const signingSecret = (): string =>
  env("SESSION_SECRET") || env("ADMIN_1_KEY") || env("SUPABASE_SECRET_KEY") || runtimeSessionSecret;

const signPayload = (encodedPayload: string): string =>
  crypto
    .createHmac("sha256", signingSecret())
    .update(`ag-admin-v3:${encodedPayload}`)
    .digest("hex");

type SessionPayload = AdminSessionUser & { exp: number };

const issueSessionToken = (admin: AdminSessionUser): string => {
  const payload: SessionPayload = {
    ...admin,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `v3.${encoded}.${signPayload(encoded)}`;
};

const verifySessionToken = (token: unknown): SessionPayload | null => {
  if (typeof token !== "string") return null;
  const [version, encoded, signature] = token.split(".");
  if (version !== "v3" || !encoded || !signature) return null;
  const expected = signPayload(encoded);
  if (!safeEqualStrings(signature, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed || typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    if (parsed.role !== "geral" && parsed.role !== "ajustes") return null;
    return parsed;
  } catch {
    return null;
  }
};

const lockRemaining = (): number => Math.max(0, lockedUntil - Date.now());

const lockedError = (): SessionResult => {
  const seconds = Math.ceil(lockRemaining() / 1000);
  return { ok: false, error: `Acesso bloqueado temporariamente. Tenta em ${seconds}s.` };
};

const registerFailure = (): SessionResult => {
  failedAttempts += 1;
  if (failedAttempts >= MAX_ATTEMPTS) {
    lockedUntil = Date.now() + LOCK_MS;
    failedAttempts = 0;
    return { ok: false, error: "Demasiadas tentativas. Aguarda 60 segundos." };
  }
  return { ok: false, error: "Número de telefone ou chave de autenticação incorrectos." };
};

/** Estado de configuração e contagem de chaves/acessos (apenas booleanos/contagens). */
export const adminBootstrapStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<AdminEnvStatus> => getAdminBootstrapStatus(),
);

/** Configuração inicial do Admin Geral quando ainda não há acessos no servidor. */
export const adminClaimFirstAdmin = createServerFn({ method: "POST" })
  .validator((input: { name?: string; phone?: string; code?: string }) => input)
  .handler(async ({ data }): Promise<SessionResult> => {
    try {
      const result = await claimFirstGeneralAdmin({
        name: data?.name ?? "",
        phone: data?.phone ?? "",
        key: data?.code ?? "",
      });
      if (!result.ok || !result.admin) {
        return { ok: false, error: result.error ?? "Não foi possível guardar o Admin Geral." };
      }
      const adminUser: AdminSessionUser = {
        id: result.admin.id,
        name: result.admin.name,
        phoneMasked: result.admin.phoneMasked,
        role: result.admin.role,
        source: result.admin.source,
      };
      return {
        ok: true,
        admin: adminUser,
        token: issueSessionToken(adminUser),
        keyHex: notesKeyHex(),
      };
    } catch {
      return { ok: false, error: "Não foi possível concluir a configuração inicial." };
    }
  });

/** Autenticação em duas chaves: número de telefone + chave de autenticação. */
export const adminAuthenticate = createServerFn({ method: "POST" })
  .validator((input: { phone?: string; code?: string }) => input)
  .handler(async ({ data }): Promise<SessionResult> => {
    try {
      if (lockRemaining() > 0) return lockedError();

      const phone = (data?.phone ?? "").trim();
      const code = (data?.code ?? "").trim();
      if (!phone || !code) {
        return { ok: false, error: "Introduz o número de telefone e a chave de autenticação." };
      }

      const matched = await authenticateAdminPair(phone, code);
      if (!matched) {
        return registerFailure();
      }

      failedAttempts = 0;
      lockedUntil = 0;

      const adminUser: AdminSessionUser = {
        id: matched.id,
        name: matched.name,
        phoneMasked: matched.phoneMasked,
        role: matched.role,
        source: matched.source,
      };

      return {
        ok: true,
        admin: adminUser,
        token: issueSessionToken(adminUser),
        keyHex: matched.role === "geral" ? notesKeyHex() : undefined,
      };
    } catch {
      return { ok: false, error: "Não foi possível validar as credenciais agora. Tenta de novo." };
    }
  });

/** Valida token guardado no refresh e devolve perfil + chave de notas (se Admin Geral). */
export const adminValidateSession = createServerFn({ method: "POST" })
  .validator((input: { token?: string }) => input)
  .handler(async ({ data }): Promise<SessionResult> => {
    try {
      const payload = verifySessionToken(data?.token);
      if (!payload) {
        return { ok: false, error: "Sessão expirada. Inicia sessão novamente." };
      }
      const adminUser: AdminSessionUser = {
        id: payload.id,
        name: payload.name,
        phoneMasked: payload.phoneMasked,
        role: payload.role,
        source: payload.source,
      };
      return {
        ok: true,
        admin: adminUser,
        keyHex: payload.role === "geral" ? notesKeyHex() : undefined,
      };
    } catch {
      return { ok: false, error: "Não foi possível validar a sessão." };
    }
  });

/** Lista todos os acessos de administração (exclusivo Admin Geral). */
export const adminListOperators = createServerFn({ method: "POST" })
  .validator((input: { token?: string }) => input)
  .handler(async ({ data }): Promise<TeamListResult> => {
    const payload = verifySessionToken(data?.token);
    if (!payload) return { ok: false, error: "Sessão inválida ou expirada." };
    if (payload.role !== "geral") {
      return { ok: false, error: "Apenas o Admin Geral pode gerir os acessos da equipa." };
    }
    return { ok: true, operators: await listAllAdminOperators() };
  });

/** Adiciona ou actualiza um acesso de telefone + chave (exclusivo Admin Geral). */
export const adminSaveOperator = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token?: string;
      operator?: {
        id?: string | undefined;
        name?: string;
        phone?: string;
        key?: string | undefined;
        role?: AdminRole;
        active?: boolean | undefined;
      };
    }) => input,
  )
  .handler(async ({ data }): Promise<TeamListResult> => {
    const payload = verifySessionToken(data?.token);
    if (!payload) return { ok: false, error: "Sessão inválida ou expirada." };
    if (payload.role !== "geral") {
      return { ok: false, error: "Apenas o Admin Geral pode criar ou alterar acessos." };
    }
    const op = data?.operator;
    if (!op) return { ok: false, error: "Dados do acesso em falta." };

    const saved = await saveStoredOperator({
      id: op.id,
      name: op.name ?? "",
      phone: op.phone ?? "",
      key: op.key,
      role: op.role === "geral" ? "geral" : "ajustes",
      active: op.active,
    });
    if (!saved.ok) {
      return { ok: false, error: saved.error ?? "Não foi possível guardar o acesso." };
    }
    return { ok: true, operators: await listAllAdminOperators() };
  });

/** Remove um acesso guardado no servidor (exclusivo Admin Geral). */
export const adminDeleteOperator = createServerFn({ method: "POST" })
  .validator((input: { token?: string; id?: string }) => input)
  .handler(async ({ data }): Promise<TeamListResult> => {
    const payload = verifySessionToken(data?.token);
    if (!payload) return { ok: false, error: "Sessão inválida ou expirada." };
    if (payload.role !== "geral") {
      return { ok: false, error: "Apenas o Admin Geral pode remover acessos." };
    }
    const id = (data?.id ?? "").trim();
    if (!id) return { ok: false, error: "Identificador em falta." };
    const removed = await removeStoredOperator(id);
    if (!removed.ok) {
      return { ok: false, error: removed.error ?? "Não foi possível remover o acesso." };
    }
    return { ok: true, operators: await listAllAdminOperators() };
  });
