/** Formatação de valores em meticais no padrão do catálogo: "5.500 MT". */
export function formatMT(value: number): string {
  const whole = Math.round(Number.isFinite(value) ? value : 0);
  const grouped = String(Math.abs(whole)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${whole < 0 ? "-" : ""}${grouped} MT`;
}

/**
 * Converte os preços do catálogo ("5.500 MT", "76 MT") em número.
 * O ponto é separador de milhares, não decimal.
 */
export function parseMT(value: string): number {
  const cleaned = value.replace(/[^\d.,-]/g, "");
  const normalized = cleaned.replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", ".");
  const n = Number.parseFloat(normalized);
  return Number.isFinite(n) ? n : 0;
}
