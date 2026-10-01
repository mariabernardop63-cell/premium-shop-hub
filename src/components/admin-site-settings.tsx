import { Loader2, MapPin, Mail, Phone, Save, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchSiteSettings, saveSiteSettings } from "@/lib/db";
import { cn } from "@/lib/utils";

const FIELDS: { key: string; label: string; icon: typeof Phone; hint: string }[] = [
  {
    key: "phone",
    label: "Telefone / WhatsApp",
    icon: Phone,
    hint: "Aparece no rodapé e no link do WhatsApp.",
  },
  { key: "email", label: "Email de suporte", icon: Mail, hint: "Email de contacto no rodapé." },
  { key: "hours", label: "Horário", icon: Clock, hint: "Linha de horário do rodapé." },
  { key: "address", label: "Localização", icon: MapPin, hint: "Cidade/país no rodapé." },
];

const fieldClass =
  "w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25";

/**
 * Painel → Site: contactos e horário que aparecem no rodapé da loja, editáveis
 * pelo admin sem tocar no código.
 */
export function SiteSettingsPanel() {
  const [values, setValues] = useState<Record<string, string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchSiteSettings()
      .then((settings) => {
        if (alive) setValues(settings);
      })
      .catch(() => {
        if (alive) setValues({});
      });
    return () => {
      alive = false;
    };
  }, []);

  const save = async () => {
    if (!values) return;
    setSaving(true);
    setFeedback(null);
    setError(null);
    const result = await saveSiteSettings(values);
    setSaving(false);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível guardar.");
      return;
    }
    setFeedback("Guardado — o rodapé mostra os novos dados já na próxima página.");
  };

  if (values === null) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-6 text-sm text-muted-foreground">
        <Loader2 size={16} className="animate-spin" /> A carregar contactos…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-surface">
        <div className="border-b border-border px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-accent">
            Rodapé da loja
          </p>
          <h2 className="font-display text-sm font-semibold">Contactos e horário</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Estes dados aparecem na secção "Contacto" do rodapé de todas as páginas.
          </p>
        </div>

        <div className="grid gap-4 p-4 sm:grid-cols-2">
          {FIELDS.map((field) => {
            const Icon = field.icon;
            return (
              <label key={field.key} className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Icon size={13} aria-hidden="true" /> {field.label}
                </span>
                <input
                  value={values[field.key] ?? ""}
                  onChange={(event) =>
                    setValues((prev) => ({ ...prev!, [field.key]: event.target.value }))
                  }
                  placeholder={field.hint}
                  className={fieldClass}
                />
                <span className="block text-[11px] text-muted-foreground">{field.hint}</span>
              </label>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-3">
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Guardar
          </button>
          <span className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}>
            {error ?? feedback}
          </span>
        </div>
      </div>
    </div>
  );
}
