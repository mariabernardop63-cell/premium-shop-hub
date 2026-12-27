import {
  adminAuthenticate,
  adminBootstrapStatus,
  adminClaimFirstAdmin,
  adminDeleteOperator,
  adminListOperators,
  adminSaveOperator,
  adminValidateSession,
  type AdminEnvStatus,
  type AdminOperatorView,
  type AdminRole,
  type AdminSessionUser,
} from "@/lib/admin-server";

/**
 * Cliente da autenticação do painel admin (2 chaves: telefone + chave de autenticação).
 * A validação e o controlo de perfil ("geral" vs "ajustes") ocorrem no servidor.
 */

const SESSION_KEY = "alphagamer.admin.session.v3";

const NOTE_PREFIX = "ag1.";
const encoder = new TextEncoder();

let sessionToken: string | null = null;
let notesKeyHex: string | null = null;
let sessionAdmin: AdminSessionUser | null = null;

export type GateResult = {
  ok: boolean;
  error?: string | undefined;
  admin?: AdminSessionUser | undefined;
};

const remember = (token: string, admin: AdminSessionUser, keyHex: string | undefined): void => {
  sessionToken = token;
  sessionAdmin = admin;
  notesKeyHex = admin.role === "geral" ? (keyHex ?? null) : null;
  try {
    window.sessionStorage.setItem(SESSION_KEY, token);
  } catch {
    /* modo privado: sessão fica apenas em memória */
  }
};

export function getAdminSessionUser(): AdminSessionUser | null {
  return sessionAdmin;
}

export function getAdminRole(): AdminRole {
  return sessionAdmin?.role ?? "ajustes";
}

/** Autentica com as 2 chaves: número de telefone e código/chave de autenticação. */
export async function authenticateAdmin(phone: string, code: string): Promise<GateResult> {
  if (!phone.trim() || !code.trim()) {
    return { ok: false, error: "Introduz o número de telefone e a chave de autenticação." };
  }
  try {
    const result = await adminAuthenticate({ data: { phone, code } });
    if (!result.ok || !result.token || !result.admin) {
      return { ok: false, error: result.error ?? "Credenciais incorrectas." };
    }
    remember(result.token, result.admin, result.keyHex);
    return { ok: true, admin: result.admin };
  } catch {
    return { ok: false, error: "Não foi possível validar o acesso agora. Tenta de novo." };
  }
}

/** Configuração inicial do primeiro Admin Geral quando ainda não existem chaves no servidor. */
export async function claimInitialAdmin(
  name: string,
  phone: string,
  code: string,
): Promise<GateResult> {
  try {
    const result = await adminClaimFirstAdmin({ data: { name, phone, code } });
    if (!result.ok || !result.token || !result.admin) {
      return { ok: false, error: result.error ?? "Não foi possível guardar o Admin Geral." };
    }
    remember(result.token, result.admin, result.keyHex);
    return { ok: true, admin: result.admin };
  } catch {
    return { ok: false, error: "Não foi possível guardar a configuração inicial." };
  }
}

/** Restaura sessão válida após refresh da página. */
export async function restoreAdminSession(): Promise<AdminSessionUser | null> {
  if (sessionToken && sessionAdmin) return sessionAdmin;
  let stored: string | null = null;
  try {
    stored = window.sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
  if (!stored) return null;
  try {
    const result = await adminValidateSession({ data: { token: stored } });
    if (!result.ok || !result.admin) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    remember(stored, result.admin, result.keyHex);
    return result.admin;
  } catch {
    return null;
  }
}

export function endAdminSession(): void {
  sessionToken = null;
  sessionAdmin = null;
  notesKeyHex = null;
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignora */
  }
}

export async function fetchAdminConfig(): Promise<AdminEnvStatus | null> {
  try {
    return await adminBootstrapStatus();
  } catch {
    return null;
  }
}

export async function fetchTeamOperators(): Promise<{
  ok: boolean;
  operators?: AdminOperatorView[] | undefined;
  error?: string | undefined;
}> {
  if (!sessionToken) return { ok: false, error: "Sessão expirada." };
  try {
    return await adminListOperators({ data: { token: sessionToken } });
  } catch {
    return { ok: false, error: "Não foi possível carregar os acessos." };
  }
}

export async function saveTeamOperator(operator: {
  id?: string | undefined;
  name: string;
  phone: string;
  key?: string | undefined;
  role: AdminRole;
  active?: boolean | undefined;
}): Promise<{
  ok: boolean;
  operators?: AdminOperatorView[] | undefined;
  error?: string | undefined;
}> {
  if (!sessionToken) return { ok: false, error: "Sessão expirada." };
  try {
    return await adminSaveOperator({ data: { token: sessionToken, operator } });
  } catch {
    return { ok: false, error: "Não foi possível guardar o acesso." };
  }
}

export async function deleteTeamOperator(id: string): Promise<{
  ok: boolean;
  operators?: AdminOperatorView[] | undefined;
  error?: string | undefined;
}> {
  if (!sessionToken) return { ok: false, error: "Sessão expirada." };
  try {
    return await adminDeleteOperator({ data: { token: sessionToken, id } });
  } catch {
    return { ok: false, error: "Não foi possível remover o acesso." };
  }
}

/* ------------------------------------------------------- cofre das notas */

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(hex.length >> 1));
  for (let i = 0; i < out.length; i += 1) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function notesKey(): Promise<CryptoKey | null> {
  if (!notesKeyHex) return null;
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  return subtle.importKey("raw", new Uint8Array(fromHex(notesKeyHex)), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptSecret(plain: string): Promise<string> {
  if (!plain) return plain;
  const key = await notesKey();
  if (!key) return plain;
  try {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const cipher = await globalThis.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      encoder.encode(plain),
    );
    return NOTE_PREFIX + toBase64(iv) + "." + toBase64(new Uint8Array(cipher));
  } catch {
    return plain;
  }
}

export async function decryptSecret(value: string): Promise<string> {
  if (!value || !value.startsWith(NOTE_PREFIX)) return value;
  const key = await notesKey();
  if (!key) return value;
  const body = value.slice(NOTE_PREFIX.length);
  const [ivPart, cipherPart] = body.split(".");
  if (!ivPart || !cipherPart) return value;
  try {
    const plain = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(fromBase64(ivPart)) },
      key,
      fromBase64(cipherPart),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return value;
  }
}

export const isEncryptedValue = (value: string) => value.startsWith(NOTE_PREFIX);
