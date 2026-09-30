import { createServerFn } from "@tanstack/react-start";

export type AiMessage = { role: "system" | "user" | "assistant"; content: string };

export type AiReply = { ok: boolean; reply?: string; error?: string };

const ENDPOINT = "https://tokenharbor.ai/v1/chat/completions";

const PRIMARY_MODEL = "qwen3.8-flash";
const FALLBACK_MODEL = "qwen3.8-flash:free";

const PRIMARY_RETRY_MS = 5 * 60 * 1000;

let primaryRetryAt = 0;

const SYSTEM_PROMPT = [
  "Tu és a assistente de suporte da AlphaGamer, uma loja moçambicana de telemóveis, contas de jogos (ACC), recargas de Free Fire e gift cards.",
  "Falas português de Moçambique, de forma curta, simpática e directa (2 a 5 frases por resposta).",
  "Responde sempre em português e só sobre a AlphaGamer: produtos, preços em MT, entrega, pagamentos (M-Pesa e e-Mola), trocas, garantia e estado de encomendas.",
  "Nunca peças passwords nem códigos OTP. Se te pedirem uma password, recusa com simpatia.",
  "Se precisares de dados internos (estado de uma encomenda, stock, pagamento), diz ao cliente que um membro da equipa responde em seguida.",
  "Não inventes preços: se não souberes, diz que a equipa confirma.",
].join(" ");

const readKey = (): string | undefined => {
  const env: Record<string, string | undefined> | undefined =
    typeof process !== "undefined" ? process.env : undefined;
  return env?.["TOKEN_HARBOR_API_KEY"];
};

const cleanMessages = (messages: AiMessage[]): AiMessage[] => {
  const history = messages
    .filter((entry) => (entry.role === "user" || entry.role === "assistant") && entry.content)
    .slice(-20)
    .map((entry) => ({ role: entry.role, content: entry.content.slice(0, 4000) }));
  return [{ role: "system", content: SYSTEM_PROMPT }, ...history];
};

/** Limite por minuto, para o endpoint não virar um proxy LLM gratuito. */
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 12;
let rateWindowStart = 0;
let rateCount = 0;

const allowRequest = (): boolean => {
  const now = Date.now();
  if (now - rateWindowStart >= RATE_WINDOW_MS) {
    rateWindowStart = now;
    rateCount = 0;
  }
  rateCount += 1;
  return rateCount <= RATE_MAX;
};

async function callModel(
  apiKey: string,
  model: string,
  messages: AiMessage[],
): Promise<{ ok: true; reply: string } | { ok: false; retry: boolean }> {
  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, temperature: 0.6, max_tokens: 320 }),
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    return { ok: false, retry: false };
  }

  if (!response.ok) {
    const raw = await response.text().catch(() => "");
    const retry = response.status === 402 || raw.includes("balance_zero");
    return { ok: false, retry };
  }

  try {
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const reply = payload.choices?.[0]?.message?.content?.trim() ?? "";
    return reply ? { ok: true, reply } : { ok: false, retry: false };
  } catch {
    return { ok: false, retry: false };
  }
}

export const askSupportAI = createServerFn({ method: "POST" })
  .validator((input: { messages: AiMessage[] }) => input)
  .handler(async ({ data }): Promise<AiReply> => {
    const apiKey = readKey();
    if (!apiKey)
      return {
        ok: false,
        error: "O assistente não está configurado. Um membro da equipa responde em breve.",
      };

    const messages = cleanMessages(Array.isArray(data?.messages) ? data.messages : []);
    if (messages.length <= 1)
      return { ok: false, error: "Escreve a tua mensagem para começarmos." };

    if (!allowRequest())
      return {
        ok: false,
        error: "Demasiadas mensagens neste minuto. Um membro da equipa responde em breve.",
      };

    if (Date.now() >= primaryRetryAt) {
      const primary = await callModel(apiKey, PRIMARY_MODEL, messages);
      if (primary.ok) return { ok: true, reply: primary.reply };
      if (primary.retry) primaryRetryAt = Date.now() + PRIMARY_RETRY_MS;
    }

    const fallback = await callModel(apiKey, FALLBACK_MODEL, messages);
    if (fallback.ok) return { ok: true, reply: fallback.reply };
    return {
      ok: false,
      error: "O assistente não está disponível de momento. Um membro da equipa responde em breve.",
    };
  });
