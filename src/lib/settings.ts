import type { DbResult } from "@/lib/db";
import { PAYMENT_HOLDER, PAYMENT_NUMBER } from "@/lib/checkout";
import { publicSupabase, supabase } from "@/lib/supabase";

export type PaymentSettings = {
  mpesaNumber: string;
  mpesaHolder: string;
  emolaNumber: string;
  emolaHolder: string;
};

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  mpesaNumber: PAYMENT_NUMBER,
  mpesaHolder: PAYMENT_HOLDER,
  emolaNumber: PAYMENT_NUMBER,
  emolaHolder: PAYMENT_HOLDER,
};

const SETTINGS_KEY = "alphagamer.settings.v1";
const PAYMENT_ROW = "payment";

const readCache = (): PaymentSettings => {
  if (typeof window === "undefined") return DEFAULT_PAYMENT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return normalize(parsed);
  } catch {
    return DEFAULT_PAYMENT_SETTINGS;
  }
};

const writeCache = (value: PaymentSettings) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(value));
  } catch {
    /* modo privado */
  }
};

const normalize = (value: unknown): PaymentSettings => {
  const raw = (value ?? {}) as Record<string, unknown>;
  const pick = (key: keyof PaymentSettings) =>
    typeof raw[key] === "string" && (raw[key] as string).trim()
      ? (raw[key] as string).trim()
      : DEFAULT_PAYMENT_SETTINGS[key];
  return {
    mpesaNumber: pick("mpesaNumber"),
    mpesaHolder: pick("mpesaHolder"),
    emolaNumber: pick("emolaNumber"),
    emolaHolder: pick("emolaHolder"),
  };
};

/** Definições guardadas: base de dados → cache local → valores por omissão. */
export async function fetchPaymentSettings(): Promise<PaymentSettings> {
  try {
    const { data, error } = await publicSupabase
      .from("settings")
      .select("value")
      .eq("id", PAYMENT_ROW)
      .maybeSingle();
    if (!error && data?.value) {
      const value = normalize(data.value);
      writeCache(value);
      return value;
    }
  } catch {
    /* sem ligação — cai no cache */
  }
  return readCache();
}

export function paymentMethodFields(
  settings: PaymentSettings,
  method: "mpesa" | "emola",
): { number: string; holder: string } {
  return method === "mpesa"
    ? { number: settings.mpesaNumber, holder: settings.mpesaHolder }
    : { number: settings.emolaNumber, holder: settings.emolaHolder };
}

/** Guarda as definições de pagamento no Supabase (com cache local de reserva). */
export async function savePaymentSettings(next: PaymentSettings): Promise<DbResult> {
  const value = normalize(next);
  writeCache(value);
  try {
    const { error } = await supabase
      .from("settings")
      .upsert({ id: PAYMENT_ROW, value, updated_at: new Date().toISOString() });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Sem ligação." };
  }
}
