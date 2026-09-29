export const PHONE_DIGITS = 9;

const VALID_PREFIXES = new Set(["82", "83", "84", "85", "86", "87", "88"]);

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

export function normalizePhone(value: string): string {
  return digits(value).slice(0, PHONE_DIGITS);
}

export function isPhoneComplete(value: string): boolean {
  const d = digits(value);
  return d.length === PHONE_DIGITS && VALID_PREFIXES.has(d.slice(0, 2));
}

export function phoneHint(value: string): string | null {
  const d = digits(value);
  if (d.length === 0) return "Falta o número do WhatsApp.";
  if (d.length < PHONE_DIGITS)
    return `Número incompleto — faltam ${PHONE_DIGITS - d.length} ${
      PHONE_DIGITS - d.length === 1 ? "dígito" : "dígitos"
    } (9 no total).`;
  if (!VALID_PREFIXES.has(d.slice(0, 2)))
    return "Número inválido — em Moçambique começa por 82 a 88.";
  return null;
}
