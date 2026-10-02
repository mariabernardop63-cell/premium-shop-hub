import { pbkdf2Hex, sha256 } from "@/lib/sha256";

/**
 * Credenciais do painel de administração — SÓ do lado do servidor.
 *
 * Este módulo é importado exclusivamente por `admin-server.ts` (server
 * functions), pelo que nunca chega ao bundle do cliente: o browser só recebe
 * a resposta "ok" ou "credenciais incorrectas". Os valores guardam-se como
 * resumos (SHA-256 / PBKDF2-SHA256 com 200 000 iterações) e podem ser
 * substituídos por variáveis de ambiente do servidor (ADMIN_EMAIL,
 * ADMIN_PASSWORD, ADMIN_2FA_CODE), sem tocar no código fonte.
 */

export const PASSWORD_SALT = "alphagamer.admin.password.v1";
export const CODE_SALT = "alphagamer.admin.2fa.v1";
export const NOTES_SALT = "alphagamer.admin.notes.v1";
export const PBKDF2_ITERATIONS = 200_000;

// Resumos do par de acesso por omissão (nunca o texto em claro).
export const EMAIL_DIGEST = "fd231a7a7b8edcefdd370fce6dbb73d0471b3305221605a7858a59547c266efd";
export const PASSWORD_DIGEST = "872ba542f218916db95954b2c06dbebcdf23be09104301e08d7b2a79b3b5632a";
export const CODE_DIGEST = "a90037c5cace347a3c671c05cc14a0a86027ff39ed8f44f9d3773bd7b13e6735";

const env = (name: string): string => {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
};

/**
 * Normalização SIMÉTRICA com o lado do cliente: o servidor compara o email
 * em minúsculas e o código só com dígitos, exactamente como o utilizador
 * digita — assim o login não quebra se a variável de ambiente tiver
 * maiúsculas, espaços ou travessões colados (ex.: "Admin@…", "654 321").
 */
const envEmail = (): string => env("ADMIN_EMAIL").toLowerCase();
const envCode = (): string => env("ADMIN_2FA_CODE").replace(/\D/g, "");

/** Resumo do email de admin (ADMIN_EMAIL no servidor ou o valor por omissão). */
export const expectedEmailDigest = async (): Promise<string> => {
  const configured = envEmail();
  return configured ? sha256(configured) : EMAIL_DIGEST;
};

/** Resumo da palavra passe (ADMIN_PASSWORD no servidor ou o valor por omissão). */
export const expectedPasswordDigest = async (): Promise<string> => {
  const configured = env("ADMIN_PASSWORD");
  return configured
    ? await pbkdf2Hex(configured, PASSWORD_SALT, PBKDF2_ITERATIONS)
    : PASSWORD_DIGEST;
};

/** Resumo do código de dois factores (ADMIN_2FA_CODE no servidor). */
export const expectedCodeDigest = async (): Promise<string> => {
  const configured = envCode();
  return configured ? sha256(CODE_SALT + configured) : CODE_DIGEST;
};

/**
 * Chave do cofre de notas, derivada do resumo da palavra passe.
 * Sai do servidor só depois de uma sessão válida — o cliente nunca a calcula.
 */
export const notesKeyHex = async (): Promise<string> =>
  sha256((await expectedPasswordDigest()) + NOTES_SALT);

/** Estado das variáveis de administração — só booleanos, nunca valores. */
export type AdminEnvStatus = {
  emailSet: boolean;
  passwordSet: boolean;
  codeSet: boolean;
  codeDigitsOk: boolean;
};

/**
 * Diagnóstico para o ecrã de login: diz quais variáveis chegam ao servidor
 * (✓/✗) sem expor nenhum valor. Aqui "✓" significa "existe no servidor" —
 * não que o conteúdo esteja correcto.
 */
export const adminEnvStatus = (): AdminEnvStatus => {
  const code = env("ADMIN_2FA_CODE");
  const digits = code.replace(/\D/g, "");
  return {
    emailSet: Boolean(env("ADMIN_EMAIL")),
    passwordSet: Boolean(env("ADMIN_PASSWORD")),
    codeSet: Boolean(code),
    codeDigitsOk: !code || digits.length >= 4,
  };
};
