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
};

export type PayMethod = "mpesa" | "emola";

export const PAYMENT_NUMBER = "+258 888 888 888";
export const PAYMENT_HOLDER = "YINA JOAO";

export const PRODUCT_LEAD_TIME = "2 a 3 dias úteis";
export const RECHARGE_LEAD_TIME = "10 a 15 minutos";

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
  return method === "mpesa" ? "M-Pesa" : "e-Mola";
}

export function methodLogo(method: PayMethod): string {
  return method === "mpesa" ? "/payments/mpesa.jpg" : "/payments/emola.jpg";
}

export { formatMT };
