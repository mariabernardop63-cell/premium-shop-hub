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

export function methodMinAmount(method: PayMethod): number {
  if (method === "mpesa") return 50;
  return 10;
}

export function methodPrefixes(method: PayMethod): readonly string[] {
  if (method === "mpesa") return ["84", "85"];
  if (method === "emola") return ["86", "87", "88"];
  return ["82", "83"];
}

function formatPrefixList(prefixes: readonly string[]): string {
  if (prefixes.length <= 1) return prefixes.join("");
  return `${prefixes.slice(0, -1).join(", ")} ou ${prefixes[prefixes.length - 1]}`;
}

export function validateMethodPhone(method: PayMethod, rawDigits: string): string | null {
  const digits = rawDigits.replace(/\D/g, "");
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

export function methodLogo(method: PayMethod): string {
  if (method === "mpesa") return "/payments/mpesa.jpg";
  if (method === "emola") return "/payments/emola.jpg";
  return "/payments/mkesh.svg";
}

export { formatMT };
