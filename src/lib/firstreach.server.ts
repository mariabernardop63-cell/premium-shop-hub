import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { getSupabaseAdmin, getSupabaseServerPublic } from "@/lib/supabase-admin.server";

/**
 * Integração oficial com a FirstReach Payments API (https://firstreach.site)
 * Intermediária para pagamentos móveis em Moçambique via Push USSD:
 *   - M-Pesa (Vodacom · prefixos 84/85 · mín. 50 MT)
 *   - e-Mola (Movitel · prefixos 86/87/88 · mín. 10 MT)
 *   - mKesh  (Tmcel   · prefixos 82/83 · mín. 10 MT)
 *
 * Regras de segurança:
 *   - FIRSTREACH_API_KEY e FIRSTREACH_WEBHOOK_SECRET existem APENAS no servidor.
 *   - Nunca enviar wallet_code, merchant_id ou callback_url no payload.
 *   - Sempre usar external_reference + Idempotency-Key.
 *   - Nunca assumir que status === "pending" está pago; liberar apenas em "succeeded".
 *   - Validar X-FirstReach-Signature (HMAC-SHA256 sobre corpo bruto) com timingSafeEqual.
 */

export type FirstReachMethod = "mpesa" | "emola" | "mkesh";
export type FirstReachStatus = "pending" | "succeeded" | "failed";

const DEFAULT_BASE_URL = "https://www.firstreach.site";
const WEBHOOK_REPLAY_WINDOW_SEC = 300; // 5 minutos

export const FIRSTREACH_MIN_AMOUNT: Record<FirstReachMethod, number> = {
  mpesa: 50,
  emola: 10,
  mkesh: 10,
};

export const FIRSTREACH_PREFIXES: Record<FirstReachMethod, readonly string[]> = {
  mpesa: ["84", "85"],
  emola: ["86", "87", "88"],
  mkesh: ["82", "83"],
};

const METHOD_LABEL: Record<FirstReachMethod, string> = {
  mpesa: "M-Pesa",
  emola: "e-Mola",
  mkesh: "mKesh",
};

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

/**
 * Normaliza `FIRSTREACH_BASE_URL`:
 *  1. Remove barras finais e sufixo `/v1` duplicado (ex.: `https://firstreach.site/v1` -> base).
 *  2. Converte `https://firstreach.site` para `https://www.firstreach.site` para evitar o
 *     redirect HTTP 308 da Vercel, que faz o `fetch()` descartar o cabeçalho `Authorization`.
 */
export function normalizeFirstReachBaseUrl(raw?: string): string {
  const fallback = DEFAULT_BASE_URL;
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return fallback;

  const withoutTrailing = trimmed.replace(/\/+$/, "").replace(/\/v1$/i, "");
  try {
    const parsed = new URL(withoutTrailing);
    if (parsed.hostname.toLowerCase() === "firstreach.site") {
      parsed.hostname = "www.firstreach.site";
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return withoutTrailing || fallback;
  }
}

function getFirstReachConfig() {
  const apiKey = readEnv("FIRSTREACH_API_KEY");
  const webhookSecret = readEnv("FIRSTREACH_WEBHOOK_SECRET");
  const baseUrl = normalizeFirstReachBaseUrl(readEnv("FIRSTREACH_BASE_URL"));
  return {
    apiKey,
    webhookSecret,
    baseUrl,
    isSandboxKey: apiKey.startsWith("fr_test_"),
    configured: Boolean(apiKey),
  };
}

function getDbClient() {
  return getSupabaseAdmin() ?? getSupabaseServerPublic();
}

function methodLabelFromAny(raw: unknown): string {
  const val = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (val === "mpesa" || val === "m-pesa") return "M-Pesa";
  if (val === "emola" || val === "e-mola") return "e-Mola";
  if (val === "mkesh" || val === "m-kesh") return "mKesh";
  return typeof raw === "string" && raw.trim() ? raw.trim() : "";
}

/**
 * Normaliza números moçambicanos aceitando:
 *   841234567, 0841234567, 258841234567, +258841234567
 * Retorna sempre "258XXXXXXXXX" se válido para o método escolhido.
 */
export function normalizeMozPhoneForMethod(raw: string, method: FirstReachMethod): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("258")) {
    digits = digits.slice(3);
  } else if (digits.length === 10 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (digits.length !== 9) return null;
  const prefix = digits.slice(0, 2);
  if (!FIRSTREACH_PREFIXES[method].includes(prefix)) return null;
  return `258${digits}`;
}

function makeOrderRef(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rnd = String(crypto.randomInt(1000, 10000));
  return `AG-${yy}${mm}${dd}-${rnd}`;
}

function mapFirstReachStatus(raw: unknown): FirstReachStatus {
  const value = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (value === "succeeded" || value === "paid" || value === "success" || value === "completed") {
    return "succeeded";
  }
  if (
    value === "failed" ||
    value === "expired" ||
    value === "cancelled" ||
    value === "canceled" ||
    value === "declined" ||
    value === "rejected" ||
    value === "error"
  ) {
    return "failed";
  }
  return "pending";
}

function extractFirstReachError(
  body: Record<string, unknown>,
  fallbackMessage?: string,
): { code: string; message: string } {
  const errField = body["error"];
  if (errField && typeof errField === "object") {
    const errObj = errField as Record<string, unknown>;
    return {
      code: String(errObj["code"] ?? body["code"] ?? "").trim(),
      message: String(errObj["message"] ?? body["message"] ?? fallbackMessage ?? "").trim(),
    };
  }
  return {
    code: String(errField ?? body["code"] ?? "").trim(),
    message: String(body["message"] ?? fallbackMessage ?? "").trim(),
  };
}

function friendlyFirstReachError(
  codeRaw: unknown,
  messageRaw?: unknown,
  method?: FirstReachMethod,
  httpStatus?: number,
): string {
  const code = String(codeRaw ?? "")
    .trim()
    .toLowerCase();
  const msg = String(messageRaw ?? "")
    .trim()
    .toLowerCase();
  const combined = `${code} ${msg}`;

  if (
    httpStatus === 401 ||
    code === "unauthorized" ||
    code === "invalid_api_key" ||
    combined.includes("invalid_api_key")
  ) {
    return "Falha de autenticação com a FirstReach. Verifique a chave FIRSTREACH_API_KEY no servidor.";
  }
  if (httpStatus === 429 || code === "rate_limit" || combined.includes("rate_limit")) {
    return "Muitas tentativas num curto espaço de tempo. Aguarde alguns segundos e tente novamente.";
  }
  if (code === "invalid_payment_method" || combined.includes("invalid_payment_method")) {
    return "Método de pagamento inválido. Escolha M-Pesa, e-Mola ou mKesh.";
  }
  if (code === "invalid_phone" || combined.includes("invalid_phone")) {
    if (method) {
      return `Número inválido para ${METHOD_LABEL[method]}. Use um número com prefixo ${FIRSTREACH_PREFIXES[method].join("/")}.`;
    }
    return "Número de telemóvel inválido para a operadora selecionada.";
  }
  if (code === "amount_below_minimum" || combined.includes("amount_below_minimum")) {
    if (method) {
      return `O valor mínimo para ${METHOD_LABEL[method]} é ${FIRSTREACH_MIN_AMOUNT[method]} MT.`;
    }
    return "O valor deste pedido está abaixo do mínimo exigido pela operadora.";
  }
  if (combined.includes("insufficient") || combined.includes("saldo")) {
    return "Saldo insuficiente na carteira móvel indicada para concluir este pagamento.";
  }
  if (combined.includes("cancel") || combined.includes("reject") || combined.includes("declined")) {
    return "Pagamento cancelado ou rejeitado no telemóvel. Pode tentar novamente quando quiser.";
  }
  if (combined.includes("expired") || combined.includes("timeout")) {
    return "O tempo para confirmar o PIN expirou. Envie uma nova notificação USSD.";
  }
  if (combined.includes("pin")) {
    return "Confirmação de PIN recusada pela operadora. Verifique o código e tente novamente.";
  }
  if (code === "sandbox_declined") {
    return "Pagamento recusado em modo teste (Sandbox): o número termina em 0000.";
  }
  if (code === "payment_failed") {
    return "A operadora recusou o pagamento. Verifique o número e o saldo disponível.";
  }
  return "Não foi possível processar o pagamento via FirstReach neste momento. Verifique o número e tente novamente.";
}

type FirstReachPaymentPayload = {
  id?: unknown;
  status?: unknown;
  method?: unknown;
  phone?: unknown;
  amount?: unknown;
  currency?: unknown;
  reference?: unknown;
  external_reference?: unknown;
  sandbox?: unknown;
  mode?: unknown;
  failure_reason?: unknown;
  paid_at?: unknown;
};

function parsePaymentObject(body: Record<string, unknown>): {
  paymentId: string;
  gatewayRef: string;
  externalRef: string;
  method: string;
  status: FirstReachStatus;
  sandbox: boolean;
  failureReason: string;
} {
  const payment = (
    body["payment"] && typeof body["payment"] === "object"
      ? body["payment"]
      : body["data"] && typeof body["data"] === "object"
        ? body["data"]
        : body
  ) as FirstReachPaymentPayload;

  const paymentId = String(payment.id ?? "").trim();
  const gatewayRef = String(payment.reference ?? "").trim();
  const externalRef = String(payment.external_reference ?? "").trim();
  const method = methodLabelFromAny(payment.method);
  const status = mapFirstReachStatus(payment.status);
  const sandbox = payment.sandbox === true || String(payment.mode ?? "").toLowerCase() === "test";
  const failureReason =
    typeof payment.failure_reason === "string" ? payment.failure_reason.trim() : "";

  return { paymentId, gatewayRef, externalRef, method, status, sandbox, failureReason };
}

/**
 * Atualiza de forma idempotente o estado do pedido no Supabase.
 * Quando passa para "pago", o trigger orders_touch_referral no Supabase
 * qualifica automaticamente os convites da campanha de indicações e a venda
 * entra na receita confirmada do painel de administração.
 */
export async function syncOrderStatusByRefOrPayment(params: {
  orderRef?: string | undefined;
  paymentId?: string | undefined;
  status: FirstReachStatus;
  method?: string | undefined;
  gatewayRef?: string | undefined;
  sandbox?: boolean | undefined;
  failureReason?: string | undefined;
  noteSuffix?: string | undefined;
}): Promise<boolean> {
  const db = getDbClient();
  if (!db) return false;

  const targetStatus =
    params.status === "succeeded" ? "pago" : params.status === "failed" ? "recusado" : "pendente";

  type ExistingOrder = { id: string; status: string | null; proof_message: string | null };
  let existing: ExistingOrder | null = null;

  if (params.orderRef) {
    const { data } = await db
      .from("orders")
      .select("id,status,proof_message")
      .eq("ref", params.orderRef)
      .maybeSingle();
    if (data) existing = data as ExistingOrder;
  }

  if (!existing && params.paymentId) {
    const safeId = params.paymentId.replace(/[%_]/g, "");
    if (safeId.length >= 4) {
      const { data } = await db
        .from("orders")
        .select("id,status,proof_message")
        .ilike("proof_message", `%${safeId}%`)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) existing = data as ExistingOrder;
    }
  }

  if (!existing) return false;

  // Idempotência: nunca regride um pedido já pago/enviado/concluído.
  const current = String(existing.status ?? "").toLowerCase();
  if (["pago", "enviado", "concluido", "verificado"].includes(current)) {
    return true;
  }
  if (targetStatus === "pendente") return true;

  const sandboxTag = params.sandbox ? " [SANDBOX]" : "";
  const statusText =
    params.status === "succeeded"
      ? `FirstReach confirmado${sandboxTag}${params.method ? ` (${params.method})` : ""}`
      : `FirstReach não concluído${sandboxTag}`;

  const existingMsg = existing.proof_message ?? "";
  const metaParts = [
    existingMsg,
    !existingMsg.includes(statusText) ? statusText : "",
    params.paymentId && !existingMsg.includes(params.paymentId) ? `ID: ${params.paymentId}` : "",
    params.gatewayRef && !existingMsg.includes(params.gatewayRef)
      ? `Ref. Op.: ${params.gatewayRef}`
      : "",
    params.failureReason && !existingMsg.includes(params.failureReason)
      ? `Motivo: ${params.failureReason}`
      : "",
    params.noteSuffix && !existingMsg.includes(params.noteSuffix) ? params.noteSuffix : "",
  ].filter(Boolean);

  const { error } = await db
    .from("orders")
    .update({
      status: targetStatus,
      proof_message: metaParts.join(" · "),
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id);

  if (error) {
    console.error("[firstreach] erro ao atualizar pedido:", error);
    return false;
  }
  return true;
}

async function appendRefundNote(params: {
  orderRef?: string | undefined;
  paymentId?: string | undefined;
  note: string;
}): Promise<boolean> {
  const db = getDbClient();
  if (!db) return false;

  type ExistingOrder = { id: string; proof_message: string | null };
  let existing: ExistingOrder | null = null;

  if (params.orderRef) {
    const { data } = await db
      .from("orders")
      .select("id,proof_message")
      .eq("ref", params.orderRef)
      .maybeSingle();
    if (data) existing = data as ExistingOrder;
  }
  if (!existing && params.paymentId) {
    const safeId = params.paymentId.replace(/[%_]/g, "");
    if (safeId.length >= 4) {
      const { data } = await db
        .from("orders")
        .select("id,proof_message")
        .ilike("proof_message", `%${safeId}%`)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) existing = data as ExistingOrder;
    }
  }
  if (!existing) return false;

  const existingMsg = existing.proof_message ?? "";
  if (existingMsg.includes(params.note)) return true;

  const { error } = await db
    .from("orders")
    .update({
      proof_message: [existingMsg, params.note].filter(Boolean).join(" · "),
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id);

  return !error;
}

export type InitiateFirstReachInput = {
  method: FirstReachMethod;
  phone: string;
  amount: number;
  qty: number;
  unitPrice: number;
  freight: number;
  kind: "produto" | "recarga" | "conta";
  item: { id: string; name: string; subtitle?: string | undefined; image?: string | undefined };
  userId?: string | null | undefined;
  buyerName?: string | null | undefined;
  buyerEmail?: string | null | undefined;
  province?: string | undefined;
  district?: string | undefined;
  neighbourhood?: string | undefined;
  gameId?: string | undefined;
  zoneId?: string | undefined;
  orderRef?: string | undefined;
  attempt?: number | undefined;
};

export type InitiateFirstReachResult = {
  ok: boolean;
  configured: boolean;
  status?: FirstReachStatus | undefined;
  sandbox?: boolean | undefined;
  orderRef?: string | undefined;
  paymentId?: string | undefined;
  gatewayRef?: string | undefined;
  failureReason?: string | undefined;
  message?: string | undefined;
  error?: string | undefined;
};

export const firstReachConfigStatus = createServerFn({ method: "GET" }).handler(async () => {
  const cfg = getFirstReachConfig();
  return {
    configured: cfg.configured,
    hasWebhookSecret: Boolean(cfg.webhookSecret),
    sandbox: cfg.isSandboxKey,
  };
});

/** Inicia um pagamento Push USSD na FirstReach (M-Pesa, e-Mola ou mKesh). */
export const initiateFirstReachPayment = createServerFn({ method: "POST" })
  .validator((input: InitiateFirstReachInput) => input)
  .handler(async ({ data }): Promise<InitiateFirstReachResult> => {
    const cfg = getFirstReachConfig();
    const method = data?.method;
    if (method !== "mpesa" && method !== "emola" && method !== "mkesh") {
      return {
        ok: false,
        configured: cfg.configured,
        error: "Método de pagamento inválido. Escolha M-Pesa, e-Mola ou mKesh.",
      };
    }

    const phone = normalizeMozPhoneForMethod(String(data?.phone ?? ""), method);
    if (!phone) {
      const prefixes = FIRSTREACH_PREFIXES[method];
      const prefixList =
        prefixes.length > 1
          ? `${prefixes.slice(0, -1).join(", ")} ou ${prefixes[prefixes.length - 1]}`
          : prefixes.join("");
      return {
        ok: false,
        configured: cfg.configured,
        error: `Número inválido para ${METHOD_LABEL[method]}. Use um número de 9 dígitos começando por ${prefixList}.`,
      };
    }

    const amount = Number(data?.amount ?? 0);
    if (!Number.isFinite(amount) || amount < FIRSTREACH_MIN_AMOUNT[method]) {
      return {
        ok: false,
        configured: cfg.configured,
        error: `O valor mínimo para ${METHOD_LABEL[method]} é ${FIRSTREACH_MIN_AMOUNT[method]} MT.`,
      };
    }

    const orderRef =
      data?.orderRef && /^AG-\d{6}-\d{4}$/.test(data.orderRef) ? data.orderRef : makeOrderRef();
    const attempt = Math.max(1, Math.min(20, Math.floor(Number(data?.attempt ?? 1))));

    if (!cfg.configured) {
      return {
        ok: false,
        configured: false,
        orderRef,
        error:
          "A integração automática FirstReach ainda não tem a chave FIRSTREACH_API_KEY configurada no servidor.",
      };
    }

    const db = getDbClient();
    const qty = Math.max(1, Math.min(20, Number(data?.qty) || 1));
    const itemName = String(data?.item?.name ?? "Produto AlphaGamer").slice(0, 200);
    const idempotencyKey = `order-${orderRef}-attempt-${attempt}`;

    // 1. Garante registo único em public.orders (pendente) antes de iniciar cobrança.
    if (db) {
      const { data: existingOrder } = await db
        .from("orders")
        .select("id,status")
        .eq("ref", orderRef)
        .maybeSingle();

      if (existingOrder) {
        const existingStatus = String(
          (existingOrder as { status?: string | null }).status ?? "",
        ).toLowerCase();
        if (["pago", "enviado", "concluido", "verificado"].includes(existingStatus)) {
          return {
            ok: true,
            configured: true,
            status: "succeeded",
            orderRef,
            message: "Este pedido já foi pago com sucesso!",
          };
        }
        await db
          .from("orders")
          .update({
            status: "pendente",
            buyer_phone: phone,
            payment_method: METHOD_LABEL[method],
            proof_message: `Aguardando confirmação USSD FirstReach (${METHOD_LABEL[method]} · +${phone})`,
            updated_at: new Date().toISOString(),
          })
          .eq("ref", orderRef);
      } else {
        const { error: insertErr } = await db.from("orders").insert({
          user_id: data.userId || null,
          ref: orderRef,
          kind: data.kind,
          item_id: String(data.item?.id ?? "").slice(0, 120),
          item_name: itemName,
          item_image: data.item?.image ?? null,
          item_subtitle: data.item?.subtitle ?? null,
          title: itemName,
          qty,
          unit_price: Number(data.unitPrice) || amount,
          freight: Math.max(0, Number(data.freight) || 0),
          amount,
          status: "pendente",
          buyer_name: data.buyerName ?? null,
          buyer_email: data.buyerEmail ?? null,
          buyer_phone: phone,
          country: "Moçambique",
          province: data.province || null,
          district: data.district || null,
          neighbourhood: data.neighbourhood || null,
          game_id: data.gameId || null,
          zone_id: data.zoneId || null,
          payment_method: METHOD_LABEL[method],
          proof_message: `Aguardando confirmação USSD FirstReach (${METHOD_LABEL[method]} · +${phone})`,
        });
        if (insertErr) {
          console.error("[firstreach] erro ao gravar pedido inicial:", insertErr);
        }
      }
    }

    // 2. Chama POST /v1/payments na FirstReach (sem wallet_code, merchant_id nem callback_url).
    const requestBody: Record<string, unknown> = {
      method,
      amount,
      currency: "MZN",
      phone,
      description: `Pedido #${orderRef} — ${itemName}`,
      ...(data.buyerName?.trim() ? { customer_name: data.buyerName.trim() } : {}),
      ...(data.buyerEmail?.trim() ? { customer_email: data.buyerEmail.trim() } : {}),
      external_reference: orderRef,
      metadata: {
        site: "alphagamer.online",
        order_id: orderRef,
        item_id: String(data.item?.id ?? "").slice(0, 120),
        qty,
      },
    };

    try {
      const response = await fetch(`${cfg.baseUrl}/v1/payments`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(requestBody),
      });

      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;

      if (!response.ok || body["ok"] === false) {
        const { code: errCode, message: errMsg } = extractFirstReachError(
          body,
          response.statusText,
        );
        console.error("[firstreach] erro na API:", response.status, errCode, errMsg);
        const parsedFail = parsePaymentObject(body);
        const friendly = friendlyFirstReachError(errCode, errMsg, method, response.status);
        await syncOrderStatusByRefOrPayment({
          orderRef,
          paymentId: parsedFail.paymentId || undefined,
          status: "failed",
          method: METHOD_LABEL[method],
          sandbox: cfg.isSandboxKey,
          failureReason: parsedFail.failureReason || errCode || errMsg || undefined,
          noteSuffix: `Erro API (${response.status})`,
        });
        return {
          ok: false,
          configured: true,
          status: "failed",
          sandbox: cfg.isSandboxKey,
          orderRef,
          paymentId: parsedFail.paymentId || undefined,
          failureReason: parsedFail.failureReason || errCode || errMsg || undefined,
          error: friendly,
        };
      }

      const parsed = parsePaymentObject(body);
      const isSandbox = parsed.sandbox || cfg.isSandboxKey;
      const proofBase = `FirstReach (${METHOD_LABEL[method]} · +${phone})${
        isSandbox ? " [SANDBOX]" : ""
      }${parsed.paymentId ? ` · payment_id:${parsed.paymentId}` : ""}${
        parsed.gatewayRef ? ` · ref:${parsed.gatewayRef}` : ""
      }${parsed.failureReason ? ` · Motivo: ${parsed.failureReason}` : ""}`;

      if (db) {
        await db
          .from("orders")
          .update({
            proof_message: proofBase,
            status:
              parsed.status === "succeeded"
                ? "pago"
                : parsed.status === "failed"
                  ? "recusado"
                  : "pendente",
            updated_at: new Date().toISOString(),
          })
          .eq("ref", orderRef);
      }

      if (parsed.status === "failed") {
        const friendly = friendlyFirstReachError(
          parsed.failureReason || "payment_failed",
          parsed.failureReason,
          method,
        );
        return {
          ok: false,
          configured: true,
          status: "failed",
          sandbox: isSandbox,
          orderRef,
          paymentId: parsed.paymentId || undefined,
          gatewayRef: parsed.gatewayRef || undefined,
          failureReason: parsed.failureReason || undefined,
          error: friendly,
        };
      }

      return {
        ok: true,
        configured: true,
        status: parsed.status,
        sandbox: isSandbox,
        orderRef,
        paymentId: parsed.paymentId || undefined,
        gatewayRef: parsed.gatewayRef || undefined,
        message:
          parsed.status === "succeeded"
            ? "Pagamento confirmado com sucesso!"
            : "Notificação USSD enviada para o seu telemóvel. Introduza o seu PIN para confirmar.",
      };
    } catch (error) {
      console.error("[firstreach] falha de ligação:", error);
      return {
        ok: false,
        configured: true,
        sandbox: cfg.isSandboxKey,
        orderRef,
        error: "Falha ao comunicar com a FirstReach. Verifique a ligação e tente novamente.",
      };
    }
  });

export type CheckFirstReachStatusResult = {
  ok: boolean;
  status: FirstReachStatus;
  sandbox?: boolean | undefined;
  paymentId?: string | undefined;
  gatewayRef?: string | undefined;
  failureReason?: string | undefined;
  error?: string | undefined;
};

/** Consulta o estado do pagamento via GET /v1/payments/:id (polling fallback). */
export const checkFirstReachPaymentStatus = createServerFn({ method: "POST" })
  .validator(
    (input: { paymentId: string; orderRef?: string | undefined; method?: string | undefined }) =>
      input,
  )
  .handler(async ({ data }): Promise<CheckFirstReachStatusResult> => {
    const cfg = getFirstReachConfig();
    if (!cfg.configured) {
      return { ok: false, status: "pending", error: "FirstReach não configurada." };
    }

    const paymentId = (data?.paymentId ?? "").trim();
    const orderRef = (data?.orderRef ?? "").trim();
    if (!paymentId) {
      return { ok: false, status: "pending", error: "Identificador de pagamento em falta." };
    }

    try {
      const response = await fetch(`${cfg.baseUrl}/v1/payments/${encodeURIComponent(paymentId)}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          Accept: "application/json",
        },
      });

      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok || body["ok"] === false) {
        return {
          ok: false,
          status: "pending",
          error: "A aguardar confirmação da operadora…",
        };
      }

      const parsed = parsePaymentObject(body);
      const isSandbox = parsed.sandbox || cfg.isSandboxKey;
      const effectiveRef = orderRef || parsed.externalRef || undefined;
      const effectivePaymentId = parsed.paymentId || paymentId;

      if (parsed.status === "succeeded" || parsed.status === "failed") {
        await syncOrderStatusByRefOrPayment({
          orderRef: effectiveRef,
          paymentId: effectivePaymentId,
          gatewayRef: parsed.gatewayRef || undefined,
          status: parsed.status,
          method: parsed.method || data?.method,
          sandbox: isSandbox,
          failureReason: parsed.failureReason || undefined,
        });
      }

      return {
        ok: true,
        status: parsed.status,
        sandbox: isSandbox,
        paymentId: effectivePaymentId,
        gatewayRef: parsed.gatewayRef || undefined,
        failureReason: parsed.failureReason || undefined,
      };
    } catch {
      return { ok: false, status: "pending", error: "A aguardar confirmação da operadora…" };
    }
  });

/**
 * Valida o cabeçalho `X-FirstReach-Signature` (formato: `t=<unix_ts>,v1=<hex_hmac_sha256>`).
 * Exige:
 *   - Corpo bruto exato (rawBody)
 *   - Janela de proteção contra replay de 5 minutos (300s)
 *   - Comparação em tempo constante (`crypto.timingSafeEqual`)
 */
export function verifyFirstReachSignature(
  rawBody: string,
  sigHeader: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!rawBody || !sigHeader || !secret) return false;

  const parts = sigHeader.split(",").map((segment) => segment.trim());
  let timestampRaw = "";
  let v1 = "";

  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key === "t" && !timestampRaw) timestampRaw = val;
    if (key === "v1" && !v1) v1 = val;
  }

  if (!timestampRaw || !/^\d+$/.test(timestampRaw)) return false;
  if (!v1 || !/^[a-f0-9]{64}$/i.test(v1)) return false;

  const ts = Number(timestampRaw);
  if (!Number.isSafeInteger(ts) || Math.abs(nowSeconds - ts) > WEBHOOK_REPLAY_WINDOW_SEC) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(`${timestampRaw}.${rawBody}`)
    .digest("hex");

  const actualBuf = Buffer.from(v1, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Handler HTTP do webhook POST /webhooks/firstreach (e alias /api/webhooks/firstreach).
 * Chamado diretamente em src/server.ts para garantir acesso ao raw body intacto.
 */
export async function handleFirstReachWebhook(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "content-type": "application/json" },
    });
  }

  const secret = readEnv("FIRSTREACH_WEBHOOK_SECRET");
  if (!secret) {
    console.error("[firstreach-webhook] FIRSTREACH_WEBHOOK_SECRET não configurada.");
    return new Response(JSON.stringify({ error: "Webhook not configured" }), {
      status: 503,
      headers: { "content-type": "application/json" },
    });
  }

  const rawBody = await request.text();
  const sigHeader = (request.headers.get("x-firstreach-signature") ?? "").trim();

  if (!verifyFirstReachSignature(rawBody, sigHeader, secret)) {
    console.warn("[firstreach-webhook] assinatura HMAC inválida ou expirada.");
    return new Response(JSON.stringify({ error: "Invalid signature" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  const eventType = String(payload["type"] ?? request.headers.get("x-firstreach-event") ?? "")
    .trim()
    .toLowerCase();

  if (eventType === "webhook.test") {
    return new Response(JSON.stringify({ received: true, test: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  const parsed = parsePaymentObject(payload);
  const deliveryId = (request.headers.get("x-firstreach-delivery") ?? "").trim();
  const noteSuffix = [
    eventType ? `Webhook: ${eventType}` : "Webhook FirstReach",
    deliveryId ? `delivery:${deliveryId}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  if (eventType === "payment.succeeded") {
    const updated = await syncOrderStatusByRefOrPayment({
      orderRef: parsed.externalRef || undefined,
      paymentId: parsed.paymentId || undefined,
      gatewayRef: parsed.gatewayRef || undefined,
      status: "succeeded",
      method: parsed.method || undefined,
      sandbox: parsed.sandbox,
      noteSuffix,
    });
    return new Response(JSON.stringify({ received: true, updated, type: eventType }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  if (eventType === "payment.failed" || eventType === "payment.expired") {
    const updated = await syncOrderStatusByRefOrPayment({
      orderRef: parsed.externalRef || undefined,
      paymentId: parsed.paymentId || undefined,
      gatewayRef: parsed.gatewayRef || undefined,
      status: "failed",
      method: parsed.method || undefined,
      sandbox: parsed.sandbox,
      failureReason:
        parsed.failureReason || (eventType === "payment.expired" ? "expired" : undefined),
      noteSuffix,
    });
    return new Response(JSON.stringify({ received: true, updated, type: eventType }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  if (eventType === "payment.refunded") {
    const updated = await appendRefundNote({
      orderRef: parsed.externalRef || undefined,
      paymentId: parsed.paymentId || undefined,
      note: `FirstReach reembolsado${parsed.sandbox ? " [SANDBOX]" : ""}${deliveryId ? ` (${deliveryId})` : ""}`,
    });
    return new Response(JSON.stringify({ received: true, updated, type: eventType }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ received: true, ignored: true, type: eventType }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
