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
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 max-h-[78vh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-[0_24px_60px_rgba(15,23,42,0.18)] sm:max-w-md sm:rounded-3xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A67F5]">
              Filtrar por
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-slate-900">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <X size={16} />
          </button>
        </div>

        <ul className="mt-4 space-y-2">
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
                  className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition-colors ${
                    active
                      ? "border-[#5A67F5] bg-[#5A67F5]/8 font-semibold text-slate-900"
                      : "border-slate-200 bg-[#F6F7FC] text-slate-700 hover:border-[#5A67F5]/40 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  <span className="min-w-0">
                    {option.label}
                    {option.hint && (
                      <span className="mt-0.5 block text-xs font-normal text-slate-500">
                        {option.hint}
                      </span>
                    )}
                  </span>
                  {active && (
                    <Check size={16} className="shrink-0 text-[#5A67F5]" aria-hidden="true" />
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
