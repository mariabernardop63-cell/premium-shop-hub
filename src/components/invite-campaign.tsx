import { Check, Copy, Gift, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { supabase } from "@/lib/supabase";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const generateCode = (): string => {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return `AG${[...bytes].map((byte) => ALPHABET[byte % ALPHABET.length]).join("")}`;
};

const TARGET = 10;
const REWARD = "100 diamantes";

/**
 * Cartão da campanha de convites no perfil: gera (uma vez) o código do
 * utilizador, mostra o link partilhável, o progresso — quantos convidados
 * entraram e quantos já fizeram uma recarga — e o prémio quando está ganho.
 * Os dados vêm de `profiles` + `referrals` (a BD só atribui convites pelas
 * funções security definer, nunca pelo cliente).
 */
export function InviteCampaignCard({ open }: { open: boolean }) {
  const { user } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  const [invited, setInvited] = useState(0);
  const [qualified, setQualified] = useState(0);
  const [rewardedAt, setRewardedAt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    let codeNow: string | null = null;
    // Até4 leituras: se faltar código, garda um (se outra sessão ganhar a
    // corrida, a leitura seguinte apanha o código que ficou gravado).
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const { data } = await supabase
        .from("profiles")
        .select("invite_code, campaign_rewarded_at")
        .eq("id", user.id)
        .maybeSingle();
      setRewardedAt(data?.campaign_rewarded_at ?? null);
      codeNow = data?.invite_code ?? null;
      if (codeNow) break;
      await supabase
        .from("profiles")
        .update({ invite_code: generateCode() })
        .eq("id", user.id)
        .is("invite_code", null);
    }
    setCode(codeNow);

    const { data: refs } = await supabase
      .from("referrals")
      .select("qualified_at")
      .eq("inviter_id", user.id);
    setInvited(refs?.length ?? 0);
    setQualified(refs?.filter((row) => row.qualified_at !== null).length ?? 0);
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

  return (
    <section
      aria-label="Campanha de convites"
      className="space-y-3 rounded-xl border border-border bg-background p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-accent">
            <Gift size={12} aria-hidden="true" /> Campanha de convites
          </p>
          <h3 className="mt-1 font-display text-sm font-bold leading-snug">
            Convida {TARGET} pessoas e ganha {REWARD}
          </h3>
        </div>
        {rewardedAt && (
          <span className="shrink-0 rounded-full bg-[#0f9d58]/12 px-2.5 py-1 font-mono text-[10px] uppercase text-[#0f9d58]">
            prémio ganho
          </span>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{loading ? "A carregar…" : `${qualified} de ${TARGET} recargas concluídas`}</span>
          <span>
            {invited} {invited === 1 ? "pessoa convidada" : "pessoas convidadas"}
          </span>
        </div>
        <div
          className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary/15"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={TARGET}
          aria-valuenow={qualified}
          aria-label="Progresso da campanha de convites"
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="invite-link"
          readOnly
          value={link}
          aria-label="Link de convite"
          onFocus={(event) => event.target.select()}
          placeholder={loading ? "A gerar o teu link…" : "—"}
          className="h-9 min-w-0 flex-1 rounded-md border border-border bg-surface px-2.5 font-mono text-xs text-muted-foreground outline-none"
        />
        <button
          type="button"
          onClick={() => void copy()}
          disabled={!link}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>

      <ol className="space-y-1.5 rounded-lg border border-border bg-surface p-3 text-xs leading-relaxed text-muted-foreground">
        <li>
          <span className="font-semibold text-foreground">1.</span> Partilha o teu link com {TARGET}{" "}
          pessoas.
        </li>
        <li>
          <span className="font-semibold text-foreground">2.</span> Cada pessoa cria conta na
          AlphaGamer pelo link.
        </li>
        <li>
          <span className="font-semibold text-foreground">3.</span> As {TARGET} fazem uma recarga e
          ganhas {REWARD}.
        </li>
      </ol>

      {rewardedAt && (
        <div className="flex items-start gap-2 rounded-lg border border-[#0f9d58]/30 bg-[#0f9d58]/10 p-3 text-xs leading-relaxed text-[#0f9d58]">
          <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>Ganhaste {REWARD}!</strong> O prémio ficou registado no Histórico e a equipa vai
            entregar a recarga em breve.
          </span>
        </div>
      )}
    </section>
  );
}
