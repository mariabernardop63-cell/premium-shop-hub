import {
  adminConfigStatus,
  adminLogin,
  adminValidateSession,
  adminVerifyCode,
  type AdminEnvStatus,
} from "@/lib/admin-server";

/**
 * Lado do cliente da autenticação do painel de administração.
 *
 * A verificação acontece no servidor (server functions em `admin-server.ts`):
 * aqui só ficam o token de sessão assinado, o desafio pendente e a chave do
 * cofre de notas — material que o servidor entrega depois de as duas etapas
 * passarem. Nenhum resumo, sal ou palavra passe vive neste módulo.
 */

const SESSION_KEY = "alphagamer.admin.session.v2";

const NOTE_PREFIX = "ag1.";
const encoder = new TextEncoder();

let challenge: string | null = null;
let sessionToken: string | null = null;
let notesKeyHex: string | null = null;

export type GateResult = { ok: boolean; error?: string | undefined };

const remember = (token: string, keyHex: string | undefined): void => {
  sessionToken = token;
  notesKeyHex = keyHex ?? null;
  try {
    window.sessionStorage.setItem(SESSION_KEY, token);
  } catch {
    /* modo privado: a sessão fica só em memória */
  }
};

/** Etapa 1 — email + palavra passe. */
export async function verifyAdminIdentity(email: string, password: string): Promise<GateResult> {
  if (!email.trim() || !password) return { ok: false, error: "Preenche os dois campos." };
  try {
    const result = await adminLogin({ data: { email, password } });
    if (!result.ok || !result.challenge) {
      return { ok: false, error: result.error ?? "Credenciais incorrectas." };
    }
    challenge = result.challenge;
    return { ok: true };
  } catch {
    return { ok: false, error: "Não foi possível verificar agora. Tenta de novo." };
  }
}

/** Etapa 2 — código de dois factores. Só funciona depois da etapa 1. */
export async function verifyAdminSecondFactor(code: string): Promise<GateResult> {
  if (!challenge) return { ok: false, error: "Começa pela etapa do email." };
  try {
    const result = await adminVerifyCode({ data: { challenge, code } });
    if (!result.ok || !result.token) {
      return { ok: false, error: result.error ?? "Código incorrecto." };
    }
    challenge = null;
    remember(result.token, result.keyHex);
    return { ok: true };
  } catch {
    return { ok: false, error: "Não foi possível validar o código. Tenta de novo." };
  }
}

/** Volta a abrir o painel depois de um refresh, dentro do tempo da sessão. */
export async function restoreAdminSession(): Promise<boolean> {
  if (sessionToken && notesKeyHex) return true;
  let stored: string | null = null;
  try {
    stored = window.sessionStorage.getItem(SESSION_KEY);
  } catch {
    return false;
  }
  if (!stored) return false;
  try {
    const result = await adminValidateSession({ data: { token: stored } });
    if (!result.ok) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return false;
    }
    remember(stored, result.keyHex);
    return true;
  } catch {
    return false;
  }
}

export function endAdminSession(): void {
  challenge = null;
  sessionToken = null;
  notesKeyHex = null;
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignora */
  }
}

/** Diagnóstico: quais variáveis de administração chegam ao servidor (✓/✗). */
export async function fetchAdminConfig(): Promise<AdminEnvStatus | null> {
  try {
    return await adminConfigStatus();
  } catch {
    return null;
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

/**
 * Cifra o conteúdo de uma nota antes de ir para a base de dados.
 * Sem chave activa (ou sem WebCrypto) devolve o texto tal qual, para nunca
 * perder dados.
 */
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

/** Descifra um valor guardado; texto antigo em claro é devolvido intacto. */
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
