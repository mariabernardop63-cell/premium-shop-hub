import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { deleteTeamOperator, fetchTeamOperators, saveTeamOperator } from "@/lib/admin-auth";
import {
  formatAdminPhoneInput,
  ROLE_DESCRIPTION,
  ROLE_LABEL,
  type AdminOperatorView,
  type AdminRole,
} from "@/lib/admin-roles";
import { cn } from "@/lib/utils";

type DraftOperator = {
  id?: string | undefined;
  name: string;
  phone: string;
  key: string;
  role: AdminRole;
  active: boolean;
};

const emptyDraft = (defaultRole: AdminRole = "ajustes"): DraftOperator => ({
  name: "",
  phone: "",
  key: "",
  role: defaultRole,
  active: true,
});

const fieldClass =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20";

/**
 * Painel → Equipa · Acessos (exclusivo Admin Geral):
 * Gere múltiplos acessos em 2 chaves (Telefone + Chave de autenticação)
 * para suportar 3+ utilizadores com papéis distintos ("geral" vs "ajustes").
 */
export function TeamAccessPanel() {
  const [operators, setOperators] = useState<AdminOperatorView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftOperator | null>(null);
  const [showKey, setShowKey] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchTeamOperators();
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? "Não foi possível carregar os acessos.");
      return;
    }
    setOperators(res.operators ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const startNew = () => {
    setError(null);
    setFeedback(null);
    setShowKey(false);
    setDraft(emptyDraft("ajustes"));
  };

  const startEdit = (op: AdminOperatorView) => {
    setError(null);
    setFeedback(null);
    setShowKey(false);
    setDraft({
      id: op.id,
      name: op.name,
      phone: "",
      key: "",
      role: op.role,
      active: op.active,
    });
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft || busy) return;
    setError(null);
    setFeedback(null);

    const existing = draft.id ? operators.find((o) => o.id === draft.id) : undefined;
    if (!existing && !draft.phone.trim()) {
      setError("Introduz o número de telefone para este utilizador.");
      return;
    }
    if (!existing && draft.key.trim().length < 4) {
      setError("A chave de autenticação deve ter pelo menos 4 caracteres.");
      return;
    }
    if (existing && !draft.phone.trim()) {
      setError("Para editar um acesso, confirma o número de telefone completo.");
      return;
    }

    setBusy(true);
    const res = await saveTeamOperator({
      id: draft.id,
      name: draft.name,
      phone: draft.phone,
      key: draft.key.trim() || undefined,
      role: draft.role,
      active: draft.active,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error ?? "Não foi possível guardar este acesso.");
      return;
    }
    setOperators(res.operators ?? []);
    setDraft(null);
    setFeedback(existing ? "Acesso actualizado com sucesso." : "Novo acesso criado com sucesso.");
  };

  const handleDelete = async (op: AdminOperatorView) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    const res = await deleteTeamOperator(op.id);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Não foi possível remover o acesso.");
      return;
    }
    setOperators(res.operators ?? []);
    if (draft?.id === op.id) setDraft(null);
    setFeedback(`Acesso de ${op.name} removido.`);
  };

  const geralCount = operators.filter((op) => op.role === "geral" && op.active).length;
  const ajustesCount = operators.filter((op) => op.role === "ajustes" && op.active).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            {operators.length} {operators.length === 1 ? "acesso activo" : "acessos configurados"} ·{" "}
            {geralCount} Admin Geral · {ajustesCount} Operadores (Ajustes)
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90"
        >
          <Plus size={15} /> Novo acesso (Telefone + Chave)
        </button>
      </div>

      {/* Resumo de permissões */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
              <ShieldCheck size={16} />
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900">1. Admin Geral</p>
              <p className="text-[11px] text-slate-500">Controlo total do painel</p>
            </div>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            Pode criar, editar e remover contas ACC, definições de pagamento, rodapé, notas
            cifradas, mensagens e gerir todos os acessos da equipa.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-sky-50 text-sky-600">
              <Shield size={16} />
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900">2, 3+ Operadores · Ajustes</p>
              <p className="text-[11px] text-slate-500">Apenas ajustes operacionais</p>
            </div>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            Pode ajustar estados de compras, marcar negociações, responder suporte e restringir
            mensagens no grupo. Nunca pode fazer alterações estruturais nem eliminar registos.
          </p>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}
      {feedback && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
          {feedback}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="lg:col-span-3">
          {loading ? (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-10 text-sm text-slate-500">
              <Loader2 size={16} className="animate-spin text-primary" /> A carregar acessos…
            </div>
          ) : operators.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <UserPlus size={26} className="mx-auto text-slate-400" />
              <p className="mt-3 font-display text-base font-semibold text-slate-900">
                Sem utilizadores adicionados
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Adiciona o primeiro número de telefone e chave de autenticação.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {operators.map((op, index) => (
                <li
                  key={op.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 font-mono text-[11px] font-bold text-slate-700">
                          #{index + 1}
                        </span>
                        <p className="truncate font-display text-sm font-bold text-slate-900">
                          {op.name}
                        </p>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            op.role === "geral"
                              ? "bg-primary/10 text-primary"
                              : "bg-sky-50 text-sky-700",
                          )}
                        >
                          {ROLE_LABEL[op.role]}
                        </span>
                        {!op.active && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                            Inactivo
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-slate-600 tabular-nums">
                        <Phone size={12} className="text-slate-400" aria-hidden="true" />
                        <span>{op.phoneMasked}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-[11px] font-sans text-slate-500">
                          {op.source === "env" ? "Variável de ambiente (Vercel)" : "Cofre servidor"}
                        </span>
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">{ROLE_DESCRIPTION[op.role]}</p>
                    </div>

                    {op.source === "store" && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(op)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil size={12} /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(op)}
                          disabled={busy}
                          aria-label={`Remover ${op.name}`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:border-rose-200 hover:text-rose-600 disabled:opacity-50"
                        >
                          <Trash2 size={12} /> Remover
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-2">
          {draft ? (
            <form
              onSubmit={handleSave}
              className="overflow-hidden rounded-xl border border-primary/40 bg-white shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-primary">
                    2 Chaves
                  </p>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    {draft.id ? "Editar acesso" : "Novo acesso de equipa"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  aria-label="Fechar editor"
                  className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3.5 p-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nome do membro
                  </label>
                  <input
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Ex.: Operador 2"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Chave 1 · Número de telefone
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3 text-xs font-semibold text-slate-500">
                      +258
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={formatAdminPhoneInput(draft.phone)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          phone: e.target.value.replace(/\D/g, "").slice(0, 12),
                        })
                      }
                      placeholder="84 123 4567"
                      className={cn(fieldClass, "pl-13 font-mono")}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Chave 2 · Código / Chave de autenticação
                  </label>
                  <div className="relative">
                    <KeyRound
                      size={15}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type={showKey ? "text" : "password"}
                      value={draft.key}
                      onChange={(e) => setDraft({ ...draft, key: e.target.value })}
                      placeholder={
                        draft.id
                          ? "Deixar vazio para manter a actual"
                          : "Mínimo 4 dígitos/caracteres"
                      }
                      className={cn(fieldClass, "pl-9 pr-10 font-mono")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      aria-label={showKey ? "Ocultar chave" : "Mostrar chave"}
                      className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded text-slate-400 hover:text-slate-700"
                    >
                      {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nível de permissão
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(["ajustes", "geral"] as const).map((roleOption) => (
                      <button
                        key={roleOption}
                        type="button"
                        onClick={() => setDraft({ ...draft, role: roleOption })}
                        className={cn(
                          "rounded-lg border px-3 py-2.5 text-left transition-colors",
                          draft.role === roleOption
                            ? "border-primary bg-primary/8 text-slate-900"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                        )}
                      >
                        <p className="text-xs font-bold">{ROLE_LABEL[roleOption]}</p>
                        <p className="mt-0.5 text-[10px] leading-snug text-slate-500">
                          {roleOption === "geral"
                            ? "Controlo total e alterações"
                            : "Apenas ajustes operacionais"}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {draft.id && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={draft.active}
                      onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                      className="size-4 rounded border-slate-300 accent-primary"
                    />
                    <span>Acesso activo</span>
                  </label>
                )}
              </div>

              <div className="flex gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="h-10 flex-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
                >
                  {busy ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> A guardar…
                    </>
                  ) : (
                    <>
                      <Check size={14} /> Guardar acesso
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <KeyRound size={24} className="mx-auto text-slate-400" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold text-slate-900">
                Gerir 3+ acessos
              </p>
              <p className="mx-auto mt-1 max-w-[28ch] text-xs leading-relaxed text-slate-500">
                Cria ou edita números de telefone e chaves de autenticação. Também podes definir
                ADMIN_1_PHONE/KEY, ADMIN_2_PHONE/KEY e ADMIN_3_PHONE/KEY na Vercel.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
