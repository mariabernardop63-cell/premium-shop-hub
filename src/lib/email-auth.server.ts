import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { getSupabaseAdmin, hasSupabaseSecretKey } from "@/lib/supabase-admin.server";

/**
 * Envio de OTP e criação/recuperação de contas via Resend (alphagamer.online)
 * com tokens HMAC-SHA256 stateless (compatível com serverless na Vercel).
 */

type OtpPurpose = "signup" | "recovery";

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutos
const RESEND_ENDPOINT = "https://api.resend.com/emails";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fallbackSigningKey = crypto.randomBytes(32).toString("hex");

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function getSigningSecret(): string {
  return readEnv("SESSION_SECRET") || readEnv("RESEND_API_KEY") || fallbackSigningKey;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function signHmac(message: string): string {
  return crypto.createHmac("sha256", getSigningSecret()).update(message).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

type ChallengePayload = {
  p: OtpPurpose;
  e: string;
  n?: string;
  w?: string;
  h: string;
  exp: number;
};

function issueChallenge(
  purpose: OtpPurpose,
  email: string,
  code: string,
  name?: string,
  whatsapp?: string,
): string {
  const payload: ChallengePayload = {
    p: purpose,
    e: email.toLowerCase(),
    ...(name ? { n: name } : {}),
    ...(whatsapp ? { w: whatsapp } : {}),
    h: sha256Hex(`${purpose}:${email.toLowerCase()}:${code}`),
    exp: Date.now() + OTP_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signHmac(encoded);
  return `${encoded}.${signature}`;
}

function verifyChallenge(
  purpose: OtpPurpose,
  email: string,
  code: string,
  token: string,
): { ok: true; payload: ChallengePayload } | { ok: false; error: string } {
  const parts = token.split(".");
  if (parts.length !== 2) {
    return { ok: false, error: "Código inválido ou sessão expirada. Solicite um novo código." };
  }
  const [encoded, sig] = parts;
  if (!encoded || !sig) {
    return { ok: false, error: "Código inválido ou sessão expirada. Solicite um novo código." };
  }
  const expectedSig = signHmac(encoded);
  if (!safeEqual(sig, expectedSig)) {
    return { ok: false, error: "Código de verificação inválido. Solicite um novo código." };
  }

  let payload: ChallengePayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as ChallengePayload;
  } catch {
    return { ok: false, error: "Token de verificação inválido. Solicite um novo código." };
  }

  if (payload.p !== purpose || payload.e !== email.toLowerCase()) {
    return { ok: false, error: "Este código não corresponde ao endereço de e-mail indicado." };
  }
  if (!Number.isFinite(payload.exp) || payload.exp < Date.now()) {
    return { ok: false, error: "O código expirou. Clique em reenviar para receber um novo." };
  }

  const gotHash = sha256Hex(`${purpose}:${email.toLowerCase()}:${code}`);
  if (!safeEqual(gotHash, payload.h)) {
    return { ok: false, error: "Código OTP incorreto. Verifique o seu e-mail e tente novamente." };
  }
  return { ok: true, payload };
}

function buildOtpEmailHtml(params: {
  purpose: OtpPurpose;
  name?: string;
  email: string;
  code: string;
}): string {
  const isSignup = params.purpose === "signup";
  const safeName = params.name ? escapeHtml(params.name) : "";
  const safeEmail = escapeHtml(params.email);
  const safeCode = escapeHtml(params.code);
  const greeting = safeName ? `Olá, ${safeName}!` : "Olá!";
  const title = isSignup ? "Confirme a sua conta" : "Recupere a sua palavra-passe";
  const intro = isSignup
    ? "Obrigado por criar a sua conta na AlphaGamer. Utilize o código de verificação abaixo para confirmar o seu endereço de e-mail e ativar o acesso."
    : "Recebemos um pedido para redefinir a palavra-passe da sua conta AlphaGamer. Utilize o código de verificação abaixo para continuar.";

  return `<!doctype html>
<html lang="pt">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} · AlphaGamer</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F6F7FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F6F7FC;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:20px;overflow:hidden;box-shadow:0 8px 28px rgba(15,23,42,0.06);">
            <tr>
              <td style="padding:24px 28px;background:linear-gradient(135deg,#5A67F5,#4654EB);color:#FFFFFF;">
                <span style="font-size:19px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;">AlphaGamer</span>
                <p style="margin:4px 0 0 0;font-size:12px;opacity:0.85;">alphagamer.online · Moçambique</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 28px 12px 28px;">
                <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#5A67F5;">${title}</p>
                <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:800;color:#0F172A;">${greeting}</h1>
                <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#475569;">${intro}</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F6F7FC;border:1px dashed #CBD5E1;border-radius:14px;">
                  <tr>
                    <td align="center" style="padding:22px 16px;">
                      <span style="display:block;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#64748B;">Código de verificação (6 dígitos)</span>
                      <span style="display:block;margin-top:8px;font-family:'SF Mono',SFMono-Regular,Consolas,Menlo,monospace;font-size:38px;font-weight:800;letter-spacing:0.26em;color:#5A67F5;padding-left:0.26em;">${safeCode}</span>
                      <span style="display:block;margin-top:10px;font-size:12px;color:#64748B;">Válido por 10 minutos para ${safeEmail}</span>
                    </td>
                  </tr>
                </table>
                <p style="margin:20px 0 0 0;font-size:13px;line-height:1.6;color:#64748B;">
                  Se não solicitou este código, pode ignorar este e-mail em segurança. Nunca partilhe o seu código com terceiros.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 28px 24px 28px;border-top:1px solid #F1F5F9;font-size:12px;color:#94A3B8;">
                Precisa de ajuda? Fale connosco no <a href="https://wa.me/258866789512" style="color:#5A67F5;font-weight:600;text-decoration:none;">WhatsApp 86 678 9512</a>.<br/>
                © 2026 AlphaGamer · alphagamer.online
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const apiKey = readEnv("RESEND_API_KEY");
  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY não configurada no servidor." };
  }
  const from = readEnv("RESEND_FROM_EMAIL") || "AlphaGamer <no-reply@alphagamer.online>";

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error("[resend] erro ao enviar email:", response.status, body);
      return {
        ok: false,
        error:
          "Não foi possível enviar o e-mail de verificação neste momento. Tente novamente em instantes.",
      };
    }
    return { ok: true };
  } catch (error) {
    console.error("[resend] falha de ligação:", error);
    return {
      ok: false,
      error: "Falha ao ligar ao serviço de e-mail. Tente novamente.",
    };
  }
}

export type SendOtpResult = {
  ok: boolean;
  configured: boolean;
  challengeToken?: string;
  error?: string;
};

export type VerifyOtpResult = {
  ok: boolean;
  configured: boolean;
  error?: string;
};

export const emailAuthConfigStatus = createServerFn({ method: "GET" }).handler(async () => ({
  resendConfigured: Boolean(readEnv("RESEND_API_KEY")),
  supabaseAdminConfigured: hasSupabaseSecretKey(),
}));

const VALID_MOZ_PREFIXES = new Set(["82", "83", "84", "85", "86", "87", "88"]);

function normalizeMozWhatsApp(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00258")) digits = digits.slice(5);
  else if (digits.length === 12 && digits.startsWith("258")) digits = digits.slice(3);
  else if (digits.length === 10 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length !== 9 || !VALID_MOZ_PREFIXES.has(digits.slice(0, 2))) return null;
  return `+258${digits}`;
}

/** Envia código OTP de 6 dígitos via Resend para criação de conta. */
export const sendSignupOtpEmail = createServerFn({ method: "POST" })
  .validator((input: { email?: string; name?: string; whatsapp?: string }) => input)
  .handler(async ({ data }): Promise<SendOtpResult> => {
    const email = (data?.email ?? "").trim().toLowerCase();
    const name = (data?.name ?? "").trim().slice(0, 80);
    const whatsapp = normalizeMozWhatsApp(data?.whatsapp ?? "");

    if (!EMAIL_RE.test(email)) {
      return { ok: false, configured: true, error: "Introduza um endereço de e-mail válido." };
    }
    if (name.length < 2) {
      return { ok: false, configured: true, error: "Introduza o seu nome de jogador." };
    }
    if (!whatsapp) {
      return {
        ok: false,
        configured: true,
        error: "Introduza um número de WhatsApp válido de Moçambique (9 dígitos, 82–88).",
      };
    }

    const resendReady = Boolean(readEnv("RESEND_API_KEY"));
    const adminReady = hasSupabaseSecretKey();
    if (!resendReady || !adminReady) {
      return { ok: false, configured: false };
    }

    const admin = getSupabaseAdmin();
    if (!admin) return { ok: false, configured: false };

    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    if (existingProfile) {
      return {
        ok: false,
        configured: true,
        error: "Já existe uma conta registada com este endereço de e-mail.",
      };
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const emailSent = await sendResendEmail({
      to: email,
      subject: `${code} é o seu código de verificação AlphaGamer`,
      html: buildOtpEmailHtml({ purpose: "signup", name, email, code }),
    });
    if (!emailSent.ok) {
      return { ok: false, configured: true, error: emailSent.error };
    }

    return {
      ok: true,
      configured: true,
      challengeToken: issueChallenge("signup", email, code, name, whatsapp),
    };
  });

/** Valida OTP e cria o utilizador já confirmado no Supabase Auth. */
export const verifySignupOtpAndCreate = createServerFn({ method: "POST" })
  .validator(
    (input: {
      email?: string;
      name?: string;
      whatsapp?: string;
      password?: string;
      code?: string;
      challengeToken?: string;
    }) => input,
  )
  .handler(async ({ data }): Promise<VerifyOtpResult> => {
    const email = (data?.email ?? "").trim().toLowerCase();
    const name = (data?.name ?? "").trim().slice(0, 80);
    const whatsappInput = normalizeMozWhatsApp(data?.whatsapp ?? "");
    const password = data?.password ?? "";
    const code = (data?.code ?? "").replace(/\D/g, "");
    const challengeToken = data?.challengeToken ?? "";

    if (!EMAIL_RE.test(email) || password.length < 6 || code.length !== 6 || !challengeToken) {
      return {
        ok: false,
        configured: true,
        error: "Verifique o código de 6 dígitos e os dados da sua conta.",
      };
    }

    const admin = getSupabaseAdmin();
    if (!admin) return { ok: false, configured: false };

    const check = verifyChallenge("signup", email, code, challengeToken);
    if (!check.ok) {
      return { ok: false, configured: true, error: check.error };
    }

    const finalName = (check.payload.n || name).trim();
    const finalWhatsApp = check.payload.w || whatsappInput;
    if (!finalWhatsApp) {
      return {
        ok: false,
        configured: true,
        error: "Número de WhatsApp obrigatório em falta. Volte e indique o seu número.",
      };
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: finalName, phone: finalWhatsApp, whatsapp: finalWhatsApp },
    });

    if (createError) {
      const lower = createError.message.toLowerCase();
      if (lower.includes("already") || lower.includes("exists") || lower.includes("registered")) {
        return {
          ok: false,
          configured: true,
          error: "Já existe uma conta registada com este endereço de e-mail.",
        };
      }
      console.error("[signup] erro ao criar utilizador:", createError);
      return {
        ok: false,
        configured: true,
        error: "Não foi possível criar a sua conta neste momento. Tente novamente.",
      };
    }

    if (created.user?.id) {
      await admin.from("profiles").upsert(
        {
          id: created.user.id,
          full_name: finalName,
          email,
          phone: finalWhatsApp,
        },
        { onConflict: "id" },
      );
    }

    return { ok: true, configured: true };
  });

/** Envia código OTP de 6 dígitos via Resend para recuperação de palavra-passe. */
export const sendPasswordResetOtpEmail = createServerFn({ method: "POST" })
  .validator((input: { email?: string }) => input)
  .handler(async ({ data }): Promise<SendOtpResult> => {
    const email = (data?.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return { ok: false, configured: true, error: "Introduza um endereço de e-mail válido." };
    }

    const resendReady = Boolean(readEnv("RESEND_API_KEY"));
    const adminReady = hasSupabaseSecretKey();
    if (!resendReady || !adminReady) {
      return { ok: false, configured: false };
    }

    const admin = getSupabaseAdmin();
    if (!admin) return { ok: false, configured: false };

    const code = String(crypto.randomInt(100000, 1000000));
    const challengeToken = issueChallenge("recovery", email, code);

    // Só enviamos o e-mail se existir conta — mas devolvemos sempre sucesso para
    // não expor se um endereço está ou não registado.
    const { data: profile } = await admin
      .from("profiles")
      .select("full_name")
      .eq("email", email)
      .maybeSingle();

    if (profile) {
      const fullName = (profile as { full_name?: string | null }).full_name;
      const emailSent = await sendResendEmail({
        to: email,
        subject: `${code} é o seu código de recuperação AlphaGamer`,
        html: buildOtpEmailHtml({
          purpose: "recovery",
          ...(fullName ? { name: fullName } : {}),
          email,
          code,
        }),
      });
      if (!emailSent.ok) {
        return { ok: false, configured: true, error: emailSent.error };
      }
    }

    return { ok: true, configured: true, challengeToken };
  });

/** Valida OTP de recuperação via Resend e atualiza a palavra-passe no Supabase. */
export const resetPasswordWithOtp = createServerFn({ method: "POST" })
  .validator(
    (input: { email?: string; code?: string; challengeToken?: string; newPassword?: string }) =>
      input,
  )
  .handler(async ({ data }): Promise<VerifyOtpResult> => {
    const email = (data?.email ?? "").trim().toLowerCase();
    const code = (data?.code ?? "").replace(/\D/g, "");
    const challengeToken = data?.challengeToken ?? "";
    const newPassword = data?.newPassword ?? "";

    if (!EMAIL_RE.test(email) || code.length !== 6 || !challengeToken) {
      return { ok: false, configured: true, error: "Código de verificação inválido." };
    }
    if (newPassword.length < 6) {
      return {
        ok: false,
        configured: true,
        error: "A nova palavra-passe deve ter pelo menos 6 caracteres.",
      };
    }

    const admin = getSupabaseAdmin();
    if (!admin) return { ok: false, configured: false };

    const check = verifyChallenge("recovery", email, code, challengeToken);
    if (!check.ok) {
      return { ok: false, configured: true, error: check.error };
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    const userId = (profile as { id?: string } | null)?.id;
    if (!userId) {
      return {
        ok: false,
        configured: true,
        error: "Não foi possível atualizar esta conta. Verifique o endereço de e-mail.",
      };
    }

    const { error } = await admin.auth.admin.updateUserById(userId, {
      password: newPassword,
    });
    if (error) {
      console.error("[recovery] erro ao atualizar palavra-passe:", error);
      return {
        ok: false,
        configured: true,
        error: "Não foi possível atualizar a palavra-passe. Tente novamente.",
      };
    }

    return { ok: true, configured: true };
  });
