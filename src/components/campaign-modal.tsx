import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { Check, Smartphone, Zap } from "lucide-react";
import { useEffect, useState } from "react";

const campaignKey = () => `ag-campaign-${new Date().toISOString().slice(0, 10)}`;

const readSeen = () => {
  try {
    return window.localStorage.getItem(campaignKey());
  } catch {
    return "1";
  }
};

const markSeen = () => {
  try {
    window.localStorage.setItem(campaignKey(), "1");
  } catch {
    // sem localStorage não há como limitar a uma vez por dia
  }
};

const BULLETS = [
  "Mais de 20 recargas = entrada automática no sorteio",
  "20 ganhadores levam um Oppo R15",
  "Entrega grátis em qualquer província de Moçambique",
  "Fim da campanha: 10 de Outubro",
];

export function CampaignModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (readSeen()) return;
    const timer = window.setTimeout(() => {
      if (readSeen()) return;
      markSeen();
      setOpen(true);
    }, 60_000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!open) return null;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={
            "fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-background outline-none " +
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[min(calc(100%-2rem),27rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:overflow-y-auto sm:rounded-2xl sm:border sm:border-border sm:bg-surface sm:shadow-2xl " +
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none"
          }
        >
          <div className="flex-1 overflow-y-auto p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                <Smartphone size={22} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-widest text-accent">
                  Campanha · até 10 de Outubro
                </p>
                <DialogPrimitive.Title className="font-display text-lg font-bold leading-snug">
                  Joga, recarrega e ganha um Oppo R15!
                </DialogPrimitive.Title>
              </div>
            </div>

            <DialogPrimitive.Description className="mt-3 text-sm leading-relaxed text-muted-foreground">
              A AlphaGamer está a sortear 20 smartphones Oppo R15 entre os clientes mais ativos. Faz
              mais de 20 recargas até 10 de Outubro e entras automaticamente no sorteio — tu e mais
              19 jogadores vão levar um Oppo R15, com entrega grátis em qualquer província de
              Moçambique. Quanto mais jogas, maiores as tuas hipóteses. Não percas esta
              oportunidade: a campanha termina no dia 10 de Outubro.
            </DialogPrimitive.Description>

            <ul className="mt-4 space-y-2 rounded-xl border border-border bg-surface-2 p-3.5">
              {BULLETS.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2 text-sm">
                  <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-col gap-2.5">
              <Link
                to="/"
                onClick={() => setOpen(false)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Zap size={16} aria-hidden="true" /> Ir comprar agora
              </Link>
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  className="inline-flex h-11 items-center justify-center rounded-md border border-border px-5 text-sm font-medium transition-colors hover:border-primary/60"
                >
                  Não agora
                </button>
              </DialogPrimitive.Close>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
