import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { WhatsAppIcon } from "@/components/brand-icons";
import { formatMozInput, normalizeMozInput } from "@/lib/checkout";
import { needsWhatsappCompletion } from "@/lib/google-oauth";
import { isPhoneComplete, phoneHint } from "@/lib/phone";

/**
 * Modal obrigatório exibido após login/registo com Google quando o utilizador
 * ainda não tem um número de WhatsApp moçambicano válido no perfil.
 */
export function WhatsappRequiredModal() {
  const { user, profile, loading, profileLoaded, updateProfile, signOut } = useAuth();
  const [digits, setDigits] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const open = !loading && needsWhatsappCompletion({ user, profile, profileLoaded });

  useEffect(() => {
    if (!open) return;
    setError("");
    setDigits("");
  }, [open]);

  if (!open || !user) return null;

  const displayName =
    profile?.full_name ??
    (user.user_metadata?.["full_name"] as string | undefined) ??
    (user.user_metadata?.["name"] as string | undefined) ??
    user.email ??
    "Jogador";

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!isPhoneComplete(digits)) {
      setError(
        phoneHint(digits) ??
          "Introduza um número de WhatsApp válido de Moçambique (9 dígitos, 82 a 88).",
      );
      return;
    }

    const formatted = `+258${digits}`;
    setBusy(true);
    const result = await updateProfile({ phone: formatted });
    setBusy(false);

    if (!result.ok) {
      setError(result.error ?? "Não foi possível guardar o número de WhatsApp. Tente novamente.");
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={() => undefined}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-[70] bg-slate-900/55 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          aria-describedby="whatsapp-req-desc"
          className="fixed left-1/2 top-1/2 z-[70] w-[min(calc(100%-1.5rem),27rem)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-[0_24px_60px_rgba(15,23,42,0.22)] outline-none sm:p-7"
        >
          <div className="flex items-center gap-3.5">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#25D366]/14 text-[#128C7E]">
              <WhatsAppIcon size={24} />
            </span>
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-lg font-bold leading-snug text-slate-900">
                Complete o seu WhatsApp
              </DialogPrimitive.Title>
              <p className="truncate text-xs font-medium text-slate-500">Olá, {displayName}</p>
            </div>
          </div>

          <DialogPrimitive.Description
            id="whatsapp-req-desc"
            className="mt-4 text-sm leading-relaxed text-slate-600"
          >
            Para concluir o seu acesso com o Google, indique o seu número de WhatsApp. Usamos este
            contacto apenas para notificações de entrega e suporte aos seus pedidos.
          </DialogPrimitive.Description>

          <form
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
            className="mt-5 space-y-4"
          >
            <div>
              <label
                htmlFor="google-required-whatsapp"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Número de WhatsApp (obrigatório)
              </label>
              <div className="flex h-12 items-center overflow-hidden rounded-2xl border border-slate-200 bg-[#F6F7FC] transition-colors focus-within:border-[#5A67F5] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#5A67F5]/15">
                <span className="flex h-full shrink-0 items-center border-r border-slate-200 bg-white/70 px-3.5 text-sm font-semibold text-slate-700 tabular-nums">
                  +258
                </span>
                <input
                  id="google-required-whatsapp"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  autoFocus
                  value={formatMozInput(digits)}
                  onChange={(event) => setDigits(normalizeMozInput(event.target.value))}
                  placeholder="84 123 4567"
                  className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 tabular-nums"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Rede moçambicana (Vodacom 84/85, Movitel 86/87/88 ou Tmcel 82/83).
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#5A67F5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4956E4] disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>A guardar número…</span>
                </>
              ) : (
                <>
                  <Check size={16} aria-hidden="true" />
                  <span>Guardar WhatsApp e continuar</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck size={13} aria-hidden="true" />
                <span>Dados protegidos</span>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-rose-600 disabled:opacity-50"
              >
                <LogOut size={13} aria-hidden="true" />
                <span>Sair desta conta</span>
              </button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
