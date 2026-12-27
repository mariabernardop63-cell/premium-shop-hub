import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { getSupabaseAdmin, getSupabaseServerPublic } from "@/lib/supabase-admin.server";

/**
 * Integração oficial com a API Débito Pay (https://api.debitopay.com/functions/v1/)
 * Suporta pagamentos C2B via USSD / STK Push em Moçambique:
 *   - M-Pesa (Vodacom · mín. 10 MZN)
 *   - e-Mola (Movitel · mín. 5 MZN)
 *   - mKesh  (Tmcel   · mín. 10 MZN)
 *
 * Todas as chaves secretas ficam EXCLUSIVAMENTE no servidor (process.env).
 */

export type DebitoMethod = "mpesa" | "emola" | "mkesh";
export type PaymentState = "pending" | "paid" | "failed";

const DEFAULT_API_URL = "https://api.debitopay.com/functions/v1/payment-orchestrator";

const MIN_AMOUNT: Record<DebitoMethod, number> = {
  mpesa: 10,
  emola: 5,
  mkesh: 10,
};

const METHOD_LABEL: Record<DebitoMethod, string> = {
  mpesa: "M-Pesa",
  emola: "e-Mola",
  mkesh: "mKesh",
};

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function getDebitoConfig() {
  const apiKey = readEnv("DEBITOPAY_API_KEY");
  const merchantId = readEnv("DEBITOPAY_MERCHANT_ID");
  const walletCode = readEnv("DEBITOPAY_WALLET_CODE");
  const apiUrl = readEnv("DEBITOPAY_API_URL") || DEFAULT_API_URL;
  const webhookSecret = readEnv("DEBITOPAY_WEBHOOK_SECRET");
  return {
    apiKey,
    merchantId,
    walletCode,
    apiUrl,
    webhookSecret,
    configured: Boolean(apiKey && merchantId && walletCode),
  };
}

function getDbClient() {
  return getSupabaseAdmin() ?? getSupabaseServerPublic();
}

function normalizeMozPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 9 && /^[8][2-7]/.test(digits)) {
    return `258${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("258") && /^2588[2-7]/.test(digits)) {
    return digits;
  }
  return null;
}

function makeOrderRef(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rnd = String(crypto.randomInt(1000, 10000));
  return `AG-${yy}${mm}${dd}-${rnd}`;
}

function mapGatewayStatus(raw: unknown): PaymentState {
  const value = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (
    value === "completed" ||
    value === "complete" ||
    value === "paid" ||
    value === "success" ||
    value === "succeeded" ||
    value === "confirmed" ||
    value === "approved" ||
    value === "pago" ||
    value === "concluido"
  ) {
    return "paid";
  }
  if (
    value === "failed" ||
    value === "failure" ||
    value === "error" ||
    value === "cancelled" ||
    value === "canceled" ||
    value === "rejected" ||
    value === "expired" ||
    value === "declined" ||
    value === "recusado"
  ) {
    return "failed";
  }
  return "pending";
}

function friendlyGatewayError(raw: unknown): string {
  const text = String(raw ?? "").toUpperCase();
  if (text.includes("WALLET_NOT_FOUND")) {
    return "Carteira ou número não encontrado na operadora. Verifique o número e tente novamente.";
  }
  if (text.includes("WALLET_INACTIVE")) {
    return "A carteira móvel indicada está inativa ou suspensa. Tente com outro número.";
  }
  if (text.includes("INSUFFICIENT") || text.includes("SALDO")) {
    return "Saldo insuficiente na carteira móvel indicada para concluir este pagamento.";
  }
  if (text.includes("CANCEL") || text.includes("REJECT")) {
    return "Pagamento cancelado ou rejeitado no telemóvel. Pode tentar novamente quando quiser.";
  }
  if (text.includes("EXPIRED") || text.includes("TIMEOUT")) {
    return "O tempo para confirmar o PIN expirou. Envie uma nova notificação USSD.";
  }
  if (text.includes("INVALID_PHONE") || text.includes("MSISDN")) {
    return "Número de telemóvel inválido para a operadora selecionada.";
  }
  return "Não foi possível processar o pagamento via Débito Pay neste momento. Verifique o número e tente novamente.";
}

function extractPaymentMeta(payload: Record<string, unknown>) {
  const nested =
    payload["data"] && typeof payload["data"] === "object"
      ? (payload["data"] as Record<string, unknown>)
      : payload["payment"] && typeof payload["payment"] === "object"
        ? (payload["payment"] as Record<string, unknown>)
        : payload;

  const paymentId = String(
    nested["payment_id"] ??
      nested["transaction_id"] ??
      nested["id"] ??
      payload["payment_id"] ??
      payload["transaction_id"] ??
      "",
  ).trim();

  const gatewayRef = String(
    nested["reference"] ?? nested["operator_reference"] ?? payload["reference"] ?? "",
  ).trim();

  const rawStatus =
    nested["status"] ??
    nested["payment_status"] ??
    payload["status"] ??
    (payload["success"] === true ? "pending" : "");

  return { paymentId, gatewayRef, rawStatus, state: mapGatewayStatus(rawStatus) };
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
  state: PaymentState;
  method?: string | undefined;
  gatewayRef?: string | undefined;
  noteSuffix?: string | undefined;
}): Promise<boolean> {
  const db = getDbClient();
  if (!db) return false;

  const targetStatus =
    params.state === "paid" ? "pago" : params.state === "failed" ? "recusado" : "pendente";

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

  const metaParts = [
    existing.proof_message || "",
    params.state === "paid"
      ? `Débito Pay confirmado${params.method ? ` (${params.method})` : ""}`
      : "Débito Pay não concluído / recusado",
    params.paymentId ? `ID: ${params.paymentId}` : "",
    params.gatewayRef ? `Ref. Op.: ${params.gatewayRef}` : "",
    params.noteSuffix ?? "",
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
    console.error("[debitopay] erro ao atualizar pedido:", error);
    return false;
  }
  return true;
}

export type InitiatePaymentInput = {
  method: DebitoMethod;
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
};

export type InitiatePaymentResult = {
  ok: boolean;
  configured: boolean;
  status?: PaymentState | undefined;
  orderRef?: string | undefined;
  paymentId?: string | undefined;
  gatewayRef?: string | undefined;
  message?: string | undefined;
  error?: string | undefined;
};

export const debitopayConfigStatus = createServerFn({ method: "GET" }).handler(async () => {
  const cfg = getDebitoConfig();
  return {
    configured: cfg.configured,
    hasWebhookSecret: Boolean(cfg.webhookSecret),
  };
});

/** Inicia uma cobrança USSD / STK Push real na Débito Pay (M-Pesa, e-Mola ou mKesh). */
export const initiateDebitopayPayment = createServerFn({ method: "POST" })
  .validator((input: InitiatePaymentInput) => input)
  .handler(async ({ data }): Promise<InitiatePaymentResult> => {
    const cfg = getDebitoConfig();
    const method = data?.method;
    if (method !== "mpesa" && method !== "emola" && method !== "mkesh") {
      return {
        ok: false,
        configured: cfg.configured,
        error: "Método de pagamento inválido. Escolha M-Pesa, e-Mola ou mKesh.",
      };
    }

    const phone = normalizeMozPhone(String(data?.phone ?? ""));
    if (!phone) {
      return {
        ok: false,
        configured: cfg.configured,
        error: "Introduza um número moçambicano válido (ex.: 84, 85, 86, 87, 82 ou 83).",
      };
    }

    const amount = Number(data?.amount ?? 0);
    if (!Number.isFinite(amount) || amount < MIN_AMOUNT[method]) {
      return {
        ok: false,
        configured: cfg.configured,
        error: `O valor mínimo para ${METHOD_LABEL[method]} é ${MIN_AMOUNT[method]} MT.`,
      };
    }

    const orderRef =
      data?.orderRef && /^AG-\d{6}-\d{4}$/.test(data.orderRef) ? data.orderRef : makeOrderRef();

    if (!cfg.configured) {
      return {
        ok: false,
        configured: false,
        orderRef,
        error:
          "A integração automática Débito Pay ainda não tem as chaves configuradas no servidor (DEBITOPAY_API_KEY, DEBITOPAY_MERCHANT_ID e DEBITOPAY_WALLET_CODE).",
      };
    }

    const db = getDbClient();
    const idempotencyKey = crypto.randomUUID();

    // 1. Cria o pedido pendente no Supabase antes de cobrar para garantir rastreabilidade.
    if (db) {
      const { error: insertErr } = await db.from("orders").insert({
        user_id: data.userId || null,
        ref: orderRef,
        kind: data.kind,
        item_id: String(data.item?.id ?? "").slice(0, 120),
        item_name: String(data.item?.name ?? "Produto AlphaGamer").slice(0, 200),
        item_image: data.item?.image ?? null,
        item_subtitle: data.item?.subtitle ?? null,
        title: String(data.item?.name ?? "Produto AlphaGamer").slice(0, 200),
        qty: Math.max(1, Math.min(20, Number(data.qty) || 1)),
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
        proof_message: `Aguardando confirmação USSD Débito Pay (${METHOD_LABEL[method]} · +${phone})`,
      });
      if (insertErr) {
        console.error("[debitopay] erro ao gravar pedido inicial:", insertErr);
      }
    }

    // 2. Chama o Payment Orchestrator oficial da Débito Pay.
    try {
      const response = await fetch(cfg.apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          action: "process",
          payment_method: method,
          merchant_id: cfg.merchantId,
          wallet_code: cfg.walletCode,
          amount,
          currency: "MZN",
          phone,
          reference: orderRef,
        }),
      });

      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;

      if (!response.ok || body["success"] === false) {
        console.error("[debitopay] erro na API:", response.status, body);
        const errorText = friendlyGatewayError(
          body["error"] ?? body["code"] ?? body["message"] ?? response.statusText,
        );
        await syncOrderStatusByRefOrPayment({
          orderRef,
          state: "failed",
          method: METHOD_LABEL[method],
          noteSuffix: `Erro API (${response.status})`,
        });
        return {
          ok: false,
          configured: true,
          status: "failed",
          orderRef,
          error: errorText,
        };
      }

      const meta = extractPaymentMeta(body);

      // Guarda o payment_id na encomenda para correlação por webhook e check-status.
      if (db && meta.paymentId) {
        await db
          .from("orders")
          .update({
            proof_message: `Débito Pay (${METHOD_LABEL[method]} · +${phone}) · payment_id:${meta.paymentId}${
              meta.gatewayRef ? ` · ref:${meta.gatewayRef}` : ""
            }`,
            status:
              meta.state === "paid" ? "pago" : meta.state === "failed" ? "recusado" : "pendente",
            updated_at: new Date().toISOString(),
          })
          .eq("ref", orderRef);
      } else if (meta.state !== "pending") {
        await syncOrderStatusByRefOrPayment({
          orderRef,
          paymentId: meta.paymentId || undefined,
          gatewayRef: meta.gatewayRef || undefined,
          state: meta.state,
          method: METHOD_LABEL[method],
        });
      }

      return {
        ok: meta.state !== "failed",
        configured: true,
        status: meta.state,
        orderRef,
        paymentId: meta.paymentId || undefined,
        gatewayRef: meta.gatewayRef || undefined,
        message:
          meta.state === "paid"
            ? "Pagamento confirmado com sucesso!"
            : meta.state === "failed"
              ? friendlyGatewayError(body["error"] ?? body["message"])
              : "Notificação USSD enviada para o seu telemóvel. Introduza o seu PIN para confirmar.",
        ...(meta.state === "failed"
          ? { error: friendlyGatewayError(body["error"] ?? body["message"]) }
          : {}),
      };
    } catch (error) {
      console.error("[debitopay] falha de ligação:", error);
      return {
        ok: false,
        configured: true,
        orderRef,
        error: "Falha ao comunicar com a Débito Pay. Verifique a ligação e tente novamente.",
      };
    }
  });

export type CheckStatusResult = {
  ok: boolean;
  status: PaymentState;
  paymentId?: string | undefined;
  gatewayRef?: string | undefined;
  error?: string | undefined;
};

/** Consulta em tempo real o estado da transação na Débito Pay (`action: "check-status"`). */
export const checkDebitopayPaymentStatus = createServerFn({ method: "POST" })
  .validator(
    (input: {
      orderRef?: string | undefined;
      paymentId?: string | undefined;
      method?: string | undefined;
    }) => input,
  )
  .handler(async ({ data }): Promise<CheckStatusResult> => {
    const cfg = getDebitoConfig();
    if (!cfg.configured) {
      return { ok: false, status: "pending", error: "Débito Pay não configurado." };
    }

    const orderRef = (data?.orderRef ?? "").trim();
    const paymentId = (data?.paymentId ?? "").trim();
    if (!paymentId && !orderRef) {
      return { ok: false, status: "pending", error: "Identificador de pagamento em falta." };
    }

    try {
      const response = await fetch(cfg.apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          action: "check-status",
          merchant_id: cfg.merchantId,
          ...(paymentId ? { payment_id: paymentId } : {}),
          ...(orderRef ? { reference: orderRef } : {}),
        }),
      });

      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        return {
          ok: false,
          status: "pending",
          error: "A aguardar confirmação da operadora…",
        };
      }

      const meta = extractPaymentMeta(body);
      if (meta.state === "paid" || meta.state === "failed") {
        await syncOrderStatusByRefOrPayment({
          orderRef: orderRef || undefined,
          paymentId: meta.paymentId || paymentId || undefined,
          gatewayRef: meta.gatewayRef || undefined,
          state: meta.state,
          method: data?.method,
        });
      }

      return {
        ok: true,
        status: meta.state,
        paymentId: meta.paymentId || paymentId || undefined,
        gatewayRef: meta.gatewayRef || undefined,
      };
    } catch {
      return { ok: false, status: "pending", error: "A aguardar confirmação da operadora…" };
    }
  });

/**
 * Verificação de assinatura HMAC-SHA256 dos webhooks da Débito Pay.
 * Suporta os cabeçalhos `x-debitopay-signature` / `x-webhook-signature` / `x-debito-signature`.
 */
export function verifyDebitopaySignature(
  rawBody: string,
  headers: Headers,
  secret: string,
): boolean {
  const sigHeader = (
    headers.get("x-debitopay-signature") ??
    headers.get("x-webhook-signature") ??
    headers.get("x-debito-signature") ??
    ""
  ).trim();
  if (!sigHeader || !secret) return false;

  const cleanSig = sigHeader.replace(/^sha256=/i, "");
  const timestamp = (
    headers.get("x-debitopay-timestamp") ??
    headers.get("x-webhook-timestamp") ??
    ""
  ).trim();

  const candidates = [timestamp ? `${timestamp}.${rawBody}` : "", rawBody].filter(Boolean);

  for (const payload of candidates) {
    const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
    const a = Buffer.from(cleanSig);
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }
  return false;
}

/** Handler HTTP do webhook POST /api/webhooks/debitopay (chamado em src/server.ts). */
export async function handleDebitopayWebhook(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "content-type": "application/json" },
    });
  }

  const secret = readEnv("DEBITOPAY_WEBHOOK_SECRET");
  if (!secret) {
    console.error("[debitopay-webhook] DEBITOPAY_WEBHOOK_SECRET não configurada.");
    return new Response(JSON.stringify({ error: "Webhook not configured" }), {
      status: 503,
      headers: { "content-type": "application/json" },
    });
  }

  const rawBody = await request.text();
  if (!verifyDebitopaySignature(rawBody, request.headers, secret)) {
    console.warn("[debitopay-webhook] assinatura HMAC inválida.");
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

  const event = String(payload["event"] ?? "").toLowerCase();
  const data =
    payload["data"] && typeof payload["data"] === "object"
      ? (payload["data"] as Record<string, unknown>)
      : payload;

  const paymentId = String(data["payment_id"] ?? data["transaction_id"] ?? "").trim();
  const reference = String(data["reference"] ?? data["external_reference"] ?? "").trim();
  const method = String(data["method"] ?? data["payment_method"] ?? "").trim();

  let state: PaymentState = "pending";
  if (event.includes("completed") || event.includes("paid") || event.includes("succeeded")) {
    state = "paid";
  } else if (
    event.includes("failed") ||
    event.includes("cancelled") ||
    event.includes("canceled") ||
    event.includes("expired")
  ) {
    state = "failed";
  } else {
    state = mapGatewayStatus(data["status"]);
  }

  const updated = await syncOrderStatusByRefOrPayment({
    orderRef: reference.startsWith("AG-") ? reference : undefined,
    paymentId: paymentId || undefined,
    gatewayRef: reference || undefined,
    state,
    method:
      method === "mpesa"
        ? "M-Pesa"
        : method === "emola"
          ? "e-Mola"
          : method === "mkesh"
            ? "mKesh"
            : method || undefined,
    noteSuffix: event ? `Webhook: ${event}` : "Webhook Débito Pay",
  });

  return new Response(JSON.stringify({ received: true, updated, state }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
