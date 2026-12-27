import { Check, CheckCircle2, Clock, Copy, Gift, Loader2, Send, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { internalError } from "@/lib/errors";
import { supabase } from "@/lib/supabase";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const generateCode = (): string => {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return `AG${[...bytes].map((byte) => ALPHABET[byte % ALPHABET.length]).join("")}`;
};

const TARGET = 10;
const REWARD = "100 diamantes";

/** Estados de encomenda que significam "já pago" (mesma família do painel). */
const CLAIM_PAID = ["pago", "enviado", "concluido", "verificado"];

type ClaimRow = {
  id: string;
  status: string;
  game_id: string | null;
  buyer_phone: string | null;
};

/**
 * Cartão da campanha de convites no perfil: gera (uma vez) o código do
 * utilizador, mostra o link partilhável e o progresso — quantos convidados
 * entraram e quantos já fizeram uma recarga PAGA pela equipa (pendentes e
 * recusadas não contam). Ao completar as 10 aparecem o estado "Missão
 * completa" e o botão de reivindicar: o utilizador submete o ID do jogo e o
 * WhatsApp, o pedido entra no painel do admin e o estado (pendente ou
 * concluído) fica visível aqui. Quando o admin marca o pedido como pago, o
 * progresso reinicia sozinho (gatilho na BD) para um novo ciclo.
 */
export function InviteCampaignCard({ open }: { open: boolean }) {
  const { user, profile } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  const [invited, setInvited] = useState(0);
  const [qualified, setQualified] = useState(0);
  const [claim, setClaim] = useState<ClaimRow | null>(null);
  const [claimForm, setClaimForm] = useState(false);
  const [gameId, setGameId] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [sending, setSending] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    let codeNow: string | null = null;
    // Até 4 leituras: se faltar código, guarda um (se outra sessão ganhar a
    // corrida, a leitura seguinte apanha o código que ficou gravado).
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const { data } = await supabase
        .from("profiles")
        .select("invite_code")
        .eq("id", user.id)
        .maybeSingle();
      codeNow = data?.invite_code ?? null;
      if (codeNow) break;
      await supabase
        .from("profiles")
        .update({ invite_code: generateCode() })
        .eq("id", user.id)
        .is("invite_code", null);
    }
    setCode(codeNow);

    const [{ data: refs }, { data: claims }] = await Promise.all([
      supabase.from("referrals").select("qualified_at").eq("inviter_id", user.id),
      supabase
        .from("orders")
        .select("id, status, game_id, buyer_phone")
        .eq("user_id", user.id)
        .eq("kind", "premio")
        .eq("payment_method", "campanha")
        .order("created_at", { ascending: false })
        .limit(1),
    ]);
    setInvited(refs?.length ?? 0);
    setQualified(refs?.filter((row) => row.qualified_at !== null).length ?? 0);
    setClaim(claims?.[0] ?? null);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const link = code ? `${window.location.origin}/?ref=${code}` : "";

  const copy = async () => {
    if (!link) return;
    let done = false;
    try {
      await navigator.clipboard.writeText(link);
      done = true;
    } catch {
      const input = document.getElementById("invite-link") as HTMLInputElement | null;
      input?.select();
      try {
        done = document.execCommand("copy");
      } catch {
        done = false;
      }
    }
    if (done) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const progress = Math.min(100, Math.round((qualified / TARGET) * 100));
  const pendingClaim = claim && claim.status === "pendente" ? claim : null;
  const paidClaim = claim && CLAIM_PAID.includes(claim.status) ? claim : null;
  const refusedClaim = claim && claim.status === "recusado" ? claim : null;
  const complete = qualified >= TARGET && !pendingClaim;

  const submitClaim = async () => {
    if (!user || sending) return;
    const gid = gameId.trim();
    const phone = whatsapp.trim();
    if (gid.length < 3 || phone.replace(/\D/g, "").length < 8) {
      setClaimError("Preenche o ID do jogo e o número de WhatsApp para a entrega.");
      return;
    }
    setSending(true);
    setClaimError(null);
    const { error } = await supabase.from("orders").insert({
      user_id: user.id,
      ref: `AG-CAMPAIGN-${user.id.replace(/-/g, "").slice(0, 8)}`,
      kind: "premio",
      item_id: "campaign-100d",
      item_name: `Prémio de campanha: ${REWARD}`,
      item_subtitle: `ID ${gid} · WhatsApp ${phone}`,
      title: `🏆 Prémio: ${REWARD} — campanha de convites`,
      qty: 1,
      unit_price: 0,
      freight: 0,
      amount: 0,
      status: "pendente",
      buyer_name: profile?.full_name || "Cliente AlphaGamer",
      buyer_phone: phone,
      game_id: gid,
      payment_method: "campanha",
    });
    if (error) {
      console.error("alpha: falha interna —", error);
      setClaimError(
        internalError(
          error,
          "Não foi possível enviar o pedido. Tenta novamente dentro de instantes.",
        ),
      );
      setSending(false);
      return;
    }
    await supabase
      .from("profiles")
      .update({ campaign_rewarded_at: new Date().toISOString() })
      .eq("id", user.id);
    setSending(false);
    setClaimForm(false);
    setGameId("");
    setWhatsapp("");
    await load();
  };

  return (
    <section
      aria-label="Programa de indicações"
      className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 text-slate-900 shadow-[0_6px_22px_rgba(24,35,89,0.04)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5A67F5]">
            <Gift size={13} aria-hidden="true" /> Programa de indicações
          </p>
          <h3 className="mt-1 text-sm font-bold leading-snug text-slate-900">
            Convide {TARGET} amigos e receba {REWARD}
          </h3>
        </div>
        {pendingClaim ? (
          <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-700">
            Em validação
          </span>
        ) : complete ? (
          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
            Objetivo concluído
          </span>
        ) : null}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>{loading ? "A carregar…" : `${qualified} de ${TARGET} recargas validadas`}</span>
          <span className="tabular-nums">
            {invited} {invited === 1 ? "amigo registado" : "amigos registados"}
          </span>
        </div>
        <div
          className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#5A67F5]/12"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={TARGET}
          aria-valuenow={qualified}
          aria-label="Progresso do programa de indicações"
        >
          <div
            className="h-full rounded-full bg-[#5A67F5] transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="invite-link"
          readOnly
          value={link}
          aria-label="Link exclusivo de indicação"
          onFocus={(event) => event.target.select()}
          placeholder={loading ? "A gerar o seu link…" : "—"}
          className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-[#F6F7FC] px-2.5 font-mono text-xs text-slate-600 outline-none"
        />
        <button
          type="button"
          onClick={() => void copy()}
          disabled={!link}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#5A67F5] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#4956E4] disabled:opacity-60"
        >
          {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
          {copied ? "Copiado" : "Copiar link"}
        </button>
      </div>

      <ol className="space-y-1.5 rounded-xl border border-slate-100 bg-[#F6F7FC] p-3 text-xs leading-relaxed text-slate-600">
        <li>
          <span className="font-semibold text-slate-900">1.</span> Partilhe o seu link exclusivo com{" "}
          {TARGET} amigos.
        </li>
        <li>
          <span className="font-semibold text-slate-900">2.</span> Cada amigo cria uma conta na
          AlphaGamer através do link partilhado.
        </li>
        <li>
          <span className="font-semibold text-slate-900">3.</span> Assim que os {TARGET} convidados
          concluírem uma recarga aprovada pela nossa equipa, poderá resgatar {REWARD}.
        </li>
      </ol>

      {pendingClaim && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
          <Clock size={14} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            <strong>Pedido em análise.</strong> A nossa equipa recebeu o seu pedido
            {pendingClaim.game_id ? ` (ID ${pendingClaim.game_id})` : ""} e irá efetuar a entrega em
            breve. Após a conclusão, inicia automaticamente um novo ciclo.
          </span>
        </div>
      )}

      {paidClaim && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800">
          <Sparkles size={14} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>
            <strong>Recompensa entregue.</strong> O ciclo foi reiniciado: convide mais {TARGET}{" "}
            amigos e receba novamente {REWARD}.
          </span>
        </div>
      )}

      {refusedClaim && !pendingClaim && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700">
          <Clock size={14} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
          <span>
            <strong>Pedido recusado.</strong> Não foi possível validar este resgate. Em caso de
            dúvida, contacte o nosso suporte através do chat.
          </span>
        </div>
      )}

      {complete && !claimForm && (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <p className="flex items-center gap-2 text-xs font-semibold leading-relaxed text-emerald-700">
            <CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />
            Objetivo concluído — {qualified} de {TARGET} recargas validadas.
          </p>
          <button
            type="button"
            onClick={() => {
              setClaimForm(true);
              setClaimError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <Send size={13} aria-hidden="true" /> Resgatar recompensa
          </button>
        </div>
      )}

      {complete && claimForm && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submitClaim();
          }}
          className="space-y-2.5 rounded-xl border border-[#5A67F5]/25 bg-[#5A67F5]/5 p-3.5"
        >
          <p className="text-xs font-bold text-slate-900">Dados para entrega da recompensa</p>
          <div>
            <label
              htmlFor="claim-game-id"
              className="mb-1 block text-[11px] font-medium text-slate-600"
            >
              ID da conta (Free Fire)
            </label>
            <input
              id="claim-game-id"
              value={gameId}
              onChange={(event) => setGameId(event.target.value)}
              inputMode="numeric"
              placeholder="Ex.: 1234567890"
              className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-[#5A67F5]"
            />
          </div>
          <div>
            <label
              htmlFor="claim-whatsapp"
              className="mb-1 block text-[11px] font-medium text-slate-600"
            >
              Contacto WhatsApp
            </label>
            <input
              id="claim-whatsapp"
              type="tel"
              value={whatsapp}
              onChange={(event) => setWhatsapp(event.target.value)}
              placeholder="Ex.: 84 123 4567"
              className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-[#5A67F5]"
            />
          </div>
          {claimError && <p className="text-[11px] font-medium text-rose-600">{claimError}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5A67F5] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#4956E4] disabled:opacity-60"
            >
              {sending ? (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <Send size={13} aria-hidden="true" />
              )}
              {sending ? "A enviar…" : "Confirmar pedido"}
            </button>
            <button
              type="button"
              onClick={() => setClaimForm(false)}
              disabled={sending}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 disabled:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
