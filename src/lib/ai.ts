import { createServerFn } from "@tanstack/react-start";
import { packageGameName, packages, WHATSAPP_NUMBER } from "@/lib/catalog";
import { publicSupabase } from "@/lib/supabase";

export type AiMessage = { role: "system" | "user" | "assistant"; content: string };

export type AiReply = { ok: boolean; reply?: string; error?: string };

const ENDPOINT = "https://tokenharbor.ai/v1/chat/completions";

const PRIMARY_MODEL = "qwen3.8-flash";
const FALLBACK_MODEL = "qwen3.8-flash:free";

const PRIMARY_RETRY_MS = 5 * 60 * 1000;

let primaryRetryAt = 0;

const PERSONA = [
  "Tu és o SUPORTE AG, o assistente de suporte da AlphaGamer — loja moçambicana de recargas e diamantes de Free Fire, contas de jogos prontas (ACC), telemóveis e gift cards.",
  "Falas português de Moçambique.",
].join(" ");

const TONE = [
  "Estilo profissional mas humano: soas a uma pessoa real da equipa, nunca a um robô ou a um anúncio.",
  "Mensagens curtas (1 a 3 frases), UMA pergunta de cada vez, sem listas, sem parágrafos longos e sem repetir-te.",
  "Evita emojis (no máximo um, e só quando cabe naturalmente).",
  "Sérvil, calmo e simpático; mantém o foco no que o cliente pediu.",
].join(" ");

const SCOPE = [
  "Falas sempre em português e só sobre a AlphaGamer: catálogo, preços em MT, pagamentos (M-Pesa e e-Mola), entrega, estados de pedidos, recargas, contas (ACC), telemóveis e políticas da loja.",
  "Nunca inventes preços, prazos ou estados: usa só o catálogo e os dados do cliente dados abaixo.",
].join(" ");

const catalogKnowledge = (): string => {
  const lines = packages.map((pkg) => `• ${packageGameName(pkg)} — ${pkg.name} — ${pkg.price}`);
  return [
    "CATÁLOGO COMPLETO (jogo — pacote — preço). Estes são os preços reais; nunca digas outros:",
    lines.join("\n"),
    "Jogos disponíveis: Free Fire África (servidor africano), Free Fire Brasil, eFootball IOS, PUBG Mobile, Roblox.",
    "Também vendemos telemóveis e gift cards.",
  ].join("\n");
};

type PaymentKnowledge = {
  mpesaNumber: string;
  mpesaHolder: string;
  emolaNumber: string;
  emolaHolder: string;
};

/** Números de pagamento lidos AGORA das definições do admin (tabela settings) —
 *  quando o admin altera, a IA passa a mostrar os números novos. */
const paymentKnowledge = async (): Promise<PaymentKnowledge> => {
  const fallback: PaymentKnowledge = {
    mpesaNumber: "+258 888 888 888",
    mpesaHolder: "YINA JOAO",
    emolaNumber: "+258 888 888 888",
    emolaHolder: "YINA JOAO",
  };
  try {
    const { data, error } = await publicSupabase
      .from("settings")
      .select("value")
      .eq("id", "payment")
      .maybeSingle();
    if (error || !data?.value) return fallback;
    const raw = data.value as Record<string, unknown>;
    const pick = (key: keyof PaymentKnowledge) =>
      typeof raw[key] === "string" && (raw[key] as string).trim()
        ? (raw[key] as string).trim()
        : fallback[key];
    return {
      mpesaNumber: pick("mpesaNumber"),
      mpesaHolder: pick("mpesaHolder"),
      emolaNumber: pick("emolaNumber"),
      emolaHolder: pick("emolaHolder"),
    };
  } catch {
    return fallback;
  }
};

const POLICIES = [
  "REGRAS E FLUXOS DA LOJA:",
  "1) Recarga manual: o cliente escolhe o pacote aqui no site, vai ao checkout, paga por M-Pesa ou e-Mola, envia o comprovativo e a recarga é activada em 10 a 15 minutos depois de a equipa verificar o pagamento.",
  "2) Compra de conta (ACC): depois de comprar, as credenciais completas da conta são enviadas por WhatsApp e por SMS, e o comprador tem suporte de 24 horas.",
  "3) Vender conta: NÃO é contigo. Encaminha para o ecrã ACC do site (menu Contas) e manda clicar no botão verde “Vender conta”. Explica só o essencial, com uma frase: para vender é preciso ter pelo menos uma recarga já confirmada (paga ou concluída); o preço é definido pelo próprio cliente; a AlphaGamer apenas leva a conta ao comprador — é um sistema de pessoas reais.",
  "4) Telemóveis: entrega em 1 a 3 dias e entrega grátis dentro da cidade de Nampula.",
  `5) Pagamentos por M-Pesa e e-Mola; dúvidas de conversa podem ir para o WhatsApp ${WHATSAPP_NUMBER}.`,
].join("\n");

const ORDERS_CONTEXT = [
  "PEDIDOS DO CLIENTE: quando souberem o estado de um pedido (deles ou em geral), usa os dados do cliente abaixo, sem os inventar.",
  "Estados: pendente = aguarda verificação da equipa; pago = pagamento já confirmado; concluído ou entregue = pedido terminado; recusado ou cancelado = rejeitado (o cliente pode tentar de novo).",
  "Diz o estado com estas palavras, em português simples, e nunca reveles dados de outros clientes.",
].join(" ");

const ORDER_FLOW = [
  "CRIAÇÃO DE PEDIDO PELO CHAT (recargas/pacotes do catálogo): só depois de o cliente confirmar, o sistema cria o pedido em nome dele.",
  "Fluxo, UMA pergunta de cada vez, nesta ordem:",
  "(1) que jogo (ex.: Free Fire África ou Free Fire Brasil, ou outro do catálogo),",
  "(2) que pacote (usa o nome e o preço exactos do catálogo),",
  "(3) o ID ou nome do cliente no jogo,",
  "(4) a operadora: M-Pesa ou e-Mola.",
  "Antes de criar, mostra o número e o nome do destinatário do pagamento mais o valor exacto (ex.: “Manda 78 MT para o 84 xxx xxxx, YINA JOAO”) e pede confirmação (“Confirmas?”).",
  "SÓ depois de o cliente confirmar claramente (sim, confirmo, está certo), responde com UMA linha contendo exactamente este marcador, com os campos separados por |:",
  "[CRIAR_PEDIDO|jogo|pacote|ID no jogo|mpesa|emola]",
  "Exemplo real: [CRIAR_PEDIDO|Free Fire África|100 Diamantes|123456789|mpesa]",
  "Nunca emitas o marcador sem confirmação explícita do cliente; nunca inventes o ID no jogo; usa sempre um valor do catálogo no campo do pacote.",
  "Assim que o marcador for processado, o sistema cria o pedido e tu só confirmas que está criado, pendente de verificação e que não demora.",
].join(" ");

const SECURITY = [
  "Segurança: nunca peças passwords nem códigos OTP; se te pedirem, recusa com simpatia.",
  "Se precisares de dados internos que não tens (stock, pagamentos de outros clientes, decisões da equipa), diz que a equipa responde já já e fica por aí — não inventes.",
  "Se o cliente estiver frustrado, pede desculpa uma vez e oferece a ajuda concreta.",
].join(" ");

const buildSystemPrompt = async (context?: string): Promise<string> => {
  const payments = await paymentKnowledge();
  return [
    PERSONA,
    TONE,
    SCOPE,
    catalogKnowledge(),
    `PAGAMENTOS ACTUAIS (do admin, mostra tal e qual): M-Pesa: ${payments.mpesaNumber}, titular ${payments.mpesaHolder}. e-Mola: ${payments.emolaNumber}, titular ${payments.emolaHolder}.`,
    POLICIES,
    ORDERS_CONTEXT,
    ORDER_FLOW,
    SECURITY,
    context
      ? `DADOS DO CLIENTE DESTA CONVERSA:\n${context}`
      : "DADOS DO CLIENTE DESTA CONVERSA: visitante sem sessão iniciada (não tens pedidos dele — se pedir estados de pedido, pede para iniciar sessão).",
  ].join("\n\n");
};

const readKey = (): string | undefined => {
  const env: Record<string, string | undefined> | undefined =
    typeof process !== "undefined" ? process.env : undefined;
  return env?.["TOKEN_HARBOR_API_KEY"];
};

const cleanMessages = (messages: AiMessage[]): AiMessage[] =>
  messages
    .filter((entry) => (entry.role === "user" || entry.role === "assistant") && entry.content)
    .slice(-20)
    .map((entry) => ({ role: entry.role, content: entry.content.slice(0, 4000) }));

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
      body: JSON.stringify({ model, messages, temperature: 0.6, max_tokens: 400 }),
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
  .validator((input: { messages: AiMessage[]; context?: string | undefined }) => input)
  .handler(async ({ data }): Promise<AiReply> => {
    const apiKey = readKey();
    if (!apiKey)
      return {
        ok: false,
        error: "O assistente não está configurado. Um membro da equipa responde em breve.",
      };

    const history = cleanMessages(Array.isArray(data?.messages) ? data.messages : []);
    if (history.length === 0)
      return { ok: false, error: "Escreve a tua mensagem para começarmos." };

    if (!allowRequest())
      return {
        ok: false,
        error: "Demasiadas mensagens neste minuto. Um membro da equipa responde em breve.",
      };

    const system: AiMessage = {
      role: "system",
      content: await buildSystemPrompt(
        typeof data?.context === "string" ? data.context : undefined,
      ),
    };
    const messages: AiMessage[] = [system, ...history];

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
