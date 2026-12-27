import { formatMT } from "@/lib/format";

export type CheckoutKind = "product" | "recharge" | "account";

export type CheckoutItem = {
  kind: CheckoutKind;
  id: string;
  name: string;
  /** Preço em formato do catálogo, ex.: "5.500 MT". */
  price: string;
  image?: string;
  /** Produto: marca. Recarga: nome do jogo. ACC: rótulo do jogo. */
  subtitle?: string;
  detail?: string;
  /** Só recargas. */
  gameId?: string;
  group?: string;
  qty?: number;
};

export type PayMethod = "mpesa" | "emola" | "mkesh";

export const PAYMENT_NUMBER = "+258 86 678 9512";
export const PAYMENT_HOLDER = "AlphaGamer";
export const SUPPORT_WHATSAPP_DIGITS = "258866789512";
export const SUPPORT_WHATSAPP_DISPLAY = "86 678 9512";

export function sellOnWhatsAppUrl(sellerName?: string | null): string {
  const cleanName = sellerName?.trim();
  const message = cleanName
    ? `Olá AlphaGamer! Sou ${cleanName} e quero vender uma conta de jogo.`
    : "Olá AlphaGamer! Quero vender a minha conta de jogo.";
  return `https://wa.me/${SUPPORT_WHATSAPP_DIGITS}?text=${encodeURIComponent(message)}`;
}

export const PRODUCT_LEAD_TIME = "2 a 3 dias úteis";
export const RECHARGE_LEAD_TIME = "5 a 30 minutos";

export function leadTime(kind: CheckoutKind): string {
  return kind === "product" ? PRODUCT_LEAD_TIME : RECHARGE_LEAD_TIME;
}

export function makeReference(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rnd = String(Math.floor(1000 + Math.random() * 9000));
  return `AG-${yy}${mm}${dd}-${rnd}`;
}

export function orderTimestamp(): string {
  return new Date().toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const PLAYER_ID_MIN = 7;
export const PLAYER_ID_MAX = 20;

export function methodLabel(method: PayMethod): string {
  if (method === "mpesa") return "M-Pesa";
  if (method === "emola") return "e-Mola";
  return "mKesh";
}

export function methodOperator(method: PayMethod): string {
  if (method === "mpesa") return "Vodacom · 84 / 85";
  if (method === "emola") return "Movitel · 86 / 87 / 88";
  return "Tmcel · 82 / 83";
}

export function methodOperatorName(method: PayMethod): string {
  if (method === "mpesa") return "Vodacom";
  if (method === "emola") return "Movitel";
  return "Tmcel";
}

export function methodMinAmount(method: PayMethod): number {
  if (method === "mpesa") return 50;
  return 10;
}

export function methodPrefixes(method: PayMethod): readonly string[] {
  if (method === "mpesa") return ["84", "85"];
  if (method === "emola") return ["86", "87", "88"];
  return ["82", "83"];
}

/** Limpa entradas coladas (+258, 00258, espaços, 0 inicial) e devolve até 9 dígitos locais. */
export function normalizeMozInput(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00258")) digits = digits.slice(5);
  else if (digits.length > 9 && digits.startsWith("258")) digits = digits.slice(3);
  else if (digits.length === 10 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 9);
}

/** Formata visualmente como "84 123 4567". */
export function formatMozInput(raw: string): string {
  const clean = normalizeMozInput(raw);
  if (clean.length <= 2) return clean;
  if (clean.length <= 5) return `${clean.slice(0, 2)} ${clean.slice(2)}`;
  return `${clean.slice(0, 2)} ${clean.slice(2, 5)} ${clean.slice(5)}`;
}

/** Deteta automaticamente a carteira móvel pelos primeiros 2 dígitos moçambicanos. */
export function detectPayMethod(raw: string): PayMethod | null {
  const digits = normalizeMozInput(raw);
  if (digits.length < 2) return null;
  const prefix = digits.slice(0, 2);
  if (prefix === "84" || prefix === "85") return "mpesa";
  if (prefix === "86" || prefix === "87" || prefix === "88") return "emola";
  if (prefix === "82" || prefix === "83") return "mkesh";
  return null;
}

function formatPrefixList(prefixes: readonly string[]): string {
  if (prefixes.length <= 1) return prefixes.join("");
  return `${prefixes.slice(0, -1).join(", ")} ou ${prefixes[prefixes.length - 1]}`;
}

export function validateMethodPhone(method: PayMethod, rawDigits: string): string | null {
  const digits = normalizeMozInput(rawDigits);
  if (digits.length === 0) return null;
  if (digits.length >= 2) {
    const prefix = digits.slice(0, 2);
    const allowed = methodPrefixes(method);
    if (!allowed.includes(prefix)) {
      return `Para ${methodLabel(method)}, use um número que comece por ${formatPrefixList(allowed)}.`;
    }
  }
  if (digits.length < 9) {
    return `Introduza os 9 dígitos do número ${methodLabel(method)}.`;
  }
  return null;
}

export function validatePlayerId(
  raw: string,
  numericOnly: boolean,
): { ok: boolean; error: string | null } {
  const value = raw.trim();
  if (value.length === 0) {
    return {
      ok: false,
      error: `Dados incorretos. Introduza entre ${PLAYER_ID_MIN} e ${PLAYER_ID_MAX} ${numericOnly ? "dígitos" : "caracteres"}.`,
    };
  }
  if (numericOnly && !/^\d+$/.test(value)) {
    return {
      ok: false,
      error: "Dados incorretos. Use apenas números no ID do jogador.",
    };
  }
  if (value.length < PLAYER_ID_MIN || value.length > PLAYER_ID_MAX) {
    return {
      ok: false,
      error: `Dados incorretos. O ID deve ter entre ${PLAYER_ID_MIN} e ${PLAYER_ID_MAX} ${numericOnly ? "dígitos" : "caracteres"}.`,
    };
  }
  return { ok: true, error: null };
}

export function classifyPaymentFailure(reason?: string | null): {
  title: string;
  detail: string;
  kind: "cancel" | "insufficient" | "pin" | "timeout" | "sandbox" | "generic";
} {
  const text = String(reason ?? "").toLowerCase();
  if (text.includes("sandbox_declined") || text.includes("0000")) {
    return {
      kind: "sandbox",
      title: "Pagamento recusado (Sandbox)",
      detail: "O número terminado em 0000 simula uma falha no modo de teste da FirstReach.",
    };
  }
  if (
    text.includes("tempo") ||
    text.includes("timeout") ||
    text.includes("expired") ||
    text.includes("expir")
  ) {
    return {
      kind: "timeout",
      title: "Tempo esgotado",
      detail:
        "Não recebemos a confirmação do PIN em 2 minutos. Nenhuma cobrança foi confirmada — tente novamente.",
    };
  }
  if (
    text.includes("cancel") ||
    text.includes("reject") ||
    text.includes("declined") ||
    text.includes("rejeit")
  ) {
    return {
      kind: "cancel",
      title: "Transação cancelada",
      detail:
        "O pagamento foi cancelado ou rejeitado no telemóvel. Pode tentar novamente quando quiser.",
    };
  }
  if (text.includes("insufficient") || text.includes("saldo") || text.includes("funds")) {
    return {
      kind: "insufficient",
      title: "Saldo insuficiente",
      detail:
        "A carteira móvel indicada não tem saldo suficiente para concluir este pagamento. Carregue o saldo e tente novamente.",
    };
  }
  if (text.includes("pin") || text.includes("password") || text.includes("senha")) {
    return {
      kind: "pin",
      title: "PIN incorreto ou recusado",
      detail:
        "A operadora recusou a confirmação do PIN. Verifique o código e envie uma nova tentativa.",
    };
  }
  return {
    kind: "generic",
    title: "Pagamento falhou",
    detail:
      reason && reason.trim()
        ? reason.trim()
        : "A transação não pôde ser concluída na operadora. Verifique o número e o saldo e tente novamente.",
  };
}

export function methodLogo(method: PayMethod): string {
  if (method === "mpesa") return "/payments/mpesa.jpg";
  if (method === "emola") return "/payments/emola.jpg";
  return "/payments/mkesh.webp";
}

export { formatMT };
