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
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 w-[min(calc(100%-1.5rem),22rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-surface p-5 shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
              <Gift size={20} aria-hidden="true" />
            </span>
            <p className="font-mono text-[10px] uppercase tracking-widest text-accent">
              Campanha de convites
            </p>
          </div>

          <DialogPrimitive.Title className="mt-3 font-display text-lg font-bold leading-snug">
            Convida 10 pessoas e ganha 100 diamantes
          </DialogPrimitive.Title>

          <DialogPrimitive.Description className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Partilha o teu link e cada pessoa faz uma recarga. O progresso fica no teu perfil.
          </DialogPrimitive.Description>

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onContinue();
              }}
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Continuar
            </button>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                className="inline-flex h-10 items-center justify-center rounded-md border border-border px-5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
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
