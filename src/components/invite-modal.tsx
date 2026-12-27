import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Gift } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";

const inviteKey = () => `ag-invite-${new Date().toISOString().slice(0, 10)}`;

const readSeen = () => {
  try {
    return window.localStorage.getItem(inviteKey());
  } catch {
    return "1";
  }
};

const markSeen = () => {
  try {
    window.localStorage.setItem(inviteKey(), "1");
  } catch {
    // sem localStorage não há como limitar a uma vez por dia
  }
};

/**
 * Campanha de convites — modal curto que aparece uma vez por dia,30 segundos
 * depois de a loja ficar no ecrã (só com sessão iniciada). É um cartão central
 * pequeno, nunca em ecrã inteiro, mesmo no mobile. "Continuar" abre o perfil,
 * onde estão o link, o progresso e as regras.
 */
export function InviteModal({ onContinue }: { onContinue: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user || readSeen()) return;
    const timer = window.setTimeout(() => {
      if (readSeen()) return;
      markSeen();
      setOpen(true);
    }, 30_000);
    return () => window.clearTimeout(timer);
  }, [user]);

  if (!open) return null;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 w-[min(calc(100%-1.5rem),23rem)] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-[0_24px_60px_rgba(15,23,42,0.18)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#5A67F5]/12 text-[#5A67F5]">
              <Gift size={20} aria-hidden="true" />
            </span>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A67F5]">
              Campanha de convites
            </p>
          </div>

          <DialogPrimitive.Title className="mt-3.5 text-lg font-bold leading-snug text-slate-900">
            Convide 10 amigos e ganhe 100 diamantes
          </DialogPrimitive.Title>

          <DialogPrimitive.Description className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Partilhe o seu link e cada convidado faz uma recarga. O progresso fica guardado no seu
            perfil.
          </DialogPrimitive.Description>

          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onContinue();
              }}
              className="inline-flex h-11 items-center justify-center rounded-2xl bg-[#5A67F5] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#4956E4]"
            >
              Continuar
            </button>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                className="inline-flex h-11 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                Agora não
              </button>
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
