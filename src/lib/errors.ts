/**
 * Mensagens de erro para o utilizador.
 *
 * Uma falha interna nunca revela detalhes técnicos (Supabase, API, base de
 * dados, SQL…): o texto real do erro fica apenas na consola, para debugging.
 */

/** Mensagem segura apresentada quando algo falha do nosso lado. */
export const INTERNAL_ERROR = "Ocorreu um erro interno. Tenta novamente dentro de instantes.";

/** Mensagem segura quando o problema é a rede do utilizador. */
const OFFLINE_ERROR = "Sem ligação à internet. Verifica a tua rede e tenta outra vez.";

/**
 * Regista o erro real na consola e devolve uma mensagem segura para o ecrã.
 * Nunca devolve o texto original do erro.
 */
export function internalError(error: unknown, fallback: string = INTERNAL_ERROR): string {
  const raw = (error as { message?: unknown } | null)?.message;
  const detail = typeof raw === "string" && raw ? raw : "";
  if (detail) {
    console.error("alpha: falha interna —", detail);
    const lower = detail.toLowerCase();
    if (
      lower.includes("failed to fetch") ||
      lower.includes("networkerror") ||
      lower.includes("load failed") ||
      lower.includes("network request failed")
    )
      return OFFLINE_ERROR;
  }
  return fallback;
}
