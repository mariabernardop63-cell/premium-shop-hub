import { useEffect } from "react";
import { Check, X } from "lucide-react";

export type ModalOption = { value: string; label: string; hint?: string };

export function OptionModal({
  open,
  title,
  options,
  value,
  onSelect,
  onClose,
}: {
  open: boolean;
  title: string;
  options: ModalOption[];
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 max-h-[78vh] w-full overflow-y-auto rounded-t-2xl border border-border bg-surface p-4 shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
              Filtrar por
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid size-8 shrink-0 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:text-foreground"
          >
            <X size={15} />
          </button>
        </div>

        <ul className="mt-4 space-y-1.5">
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={option.value}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(option.value);
                    onClose();
                  }}
                  aria-pressed={active}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-left text-sm transition-colors ${
                    active
                      ? "border-primary/60 bg-primary/10 font-semibold text-foreground"
                      : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  <span className="min-w-0">
                    {option.label}
                    {option.hint && (
                      <span className="mt-0.5 block font-mono text-[11px] font-normal text-muted-foreground">
                        {option.hint}
                      </span>
                    )}
                  </span>
                  {active && (
                    <Check size={16} className="shrink-0 text-primary" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
