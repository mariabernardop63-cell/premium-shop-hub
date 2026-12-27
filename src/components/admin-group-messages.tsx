import { Loader2, Pencil, RefreshCw, ShieldCheck, ShieldOff, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  deleteChatMessage,
  fetchGroupMessages,
  setChatMessageRestricted,
  updateChatMessageBody,
  type GroupMessageRow,
} from "@/lib/db";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20";

const actionClass =
  "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 disabled:opacity-60";

/**
 * Painel → Grupo · Moderação:
 * - Admin Geral (`canAlter=true`): edita, elimina ou restringe qualquer mensagem.
 * - Operador · Ajustes (`canAlter=false`): apenas restringe ou permite mensagens, sem alterar texto nem apagar.
 */
export function GroupModerationPanel({ canAlter = true }: { canAlter?: boolean }) {
  const [messages, setMessages] = useState<GroupMessageRow[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setMessages(await fetchGroupMessages());
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const run = async (task: () => Promise<{ ok: boolean; error?: string }>, done: string) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    setError(null);
    const result = await task();
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível concluir a acção.");
      return;
    }
    setFeedback(done);
    await reload();
  };

  const startEdit = (message: GroupMessageRow) => {
    if (!canAlter) return;
    setEditingId(message.id);
    setDraft(message.body);
    setConfirmingId(null);
    setFeedback(null);
    setError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft("");
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-4 py-3.5 sm:px-5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-primary">
            Comunidade
          </p>
          <h2 className="mt-0.5 font-display text-sm font-semibold text-slate-900">
            Moderar mensagens do grupo
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {canAlter
              ? "Edita, elimina ou restringe qualquer mensagem do grupo. Mensagens restringidas mostram o aviso oficial da equipa com ligação aos Termos de Uso."
              : "Modo apenas de visualização das mensagens do grupo."}
          </p>
          {(error || feedback) && (
            <p
              className={cn(
                "mt-2 text-xs font-medium",
                error ? "text-rose-600" : "text-emerald-600",
              )}
            >
              {error ?? feedback}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 sm:px-5">
          <h3 className="text-xs font-semibold text-slate-600 tabular-nums">
            Mensagens recentes ({messages?.length ?? 0})
          </h3>
          <button
            type="button"
            aria-label="Atualizar mensagens do grupo"
            disabled={busy}
            onClick={() => void reload()}
            className={actionClass}
          >
            <RefreshCw size={13} className={busy ? "animate-spin" : undefined} />
            <span>Atualizar</span>
          </button>
        </div>

        {messages === null ? (
          <p className="flex items-center gap-2 px-4 py-6 text-sm text-slate-500 sm:px-5">
            <Loader2 size={15} className="animate-spin" aria-hidden="true" /> A carregar mensagens…
          </p>
        ) : messages.length === 0 ? (
          <p className="px-4 py-6 text-sm text-slate-500 sm:px-5">
            O grupo ainda não tem mensagens.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {messages.map((message) => {
              const editing = canAlter && editingId === message.id;
              const confirming = canAlter && confirmingId === message.id;
              return (
                <li key={message.id} className="space-y-2.5 px-4 py-3.5 sm:px-5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="font-semibold text-slate-900">
                      {message.author_name ?? "Membro"}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-600">
                      {message.author_role ?? "membro"}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(message.created_at).toLocaleString("pt-MZ", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {message.fake && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-500">
                        simulada
                      </span>
                    )}
                    {message.restricted && (
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] uppercase text-rose-600">
                        restringida
                      </span>
                    )}
                  </div>

                  {editing ? (
                    <textarea
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      rows={2}
                      aria-label="Novo texto da mensagem"
                      className={cn(fieldClass, "resize-none")}
                    />
                  ) : (
                    <p
                      className={cn(
                        "break-words text-sm leading-relaxed",
                        message.restricted ? "italic text-slate-400" : "text-slate-700",
                      )}
                    >
                      {message.body}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {editing ? (
                      <>
                        <button
                          type="button"
                          aria-label="Guardar mensagem"
                          disabled={busy || !draft.trim()}
                          onClick={() =>
                            void run(async () => {
                              const result = await updateChatMessageBody(message.id, draft.trim());
                              if (result.ok) cancelEdit();
                              return result;
                            }, "Mensagem atualizada no grupo.")
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
                        >
                          {busy ? <Loader2 size={13} className="animate-spin" /> : null}
                          Guardar
                        </button>
                        <button
                          type="button"
                          aria-label="Cancelar edição"
                          onClick={cancelEdit}
                          className={actionClass}
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        {canAlter && (
                          <button
                            type="button"
                            aria-label="Editar mensagem"
                            disabled={busy}
                            onClick={() => startEdit(message)}
                            className={actionClass}
                          >
                            <Pencil size={13} />
                            Editar
                          </button>
                        )}
                        {canAlter && (
                          <button
                            type="button"
                            aria-label={
                              message.restricted ? "Remover restrição" : "Restringir mensagem"
                            }
                            disabled={busy}
                            onClick={() =>
                              void run(
                                () => setChatMessageRestricted(message.id, !message.restricted),
                                message.restricted
                                  ? "Restrição removida."
                                  : "Mensagem restringida no grupo.",
                              )
                            }
                            className={cn(
                              actionClass,
                              !message.restricted && "hover:border-rose-200 hover:text-rose-600",
                            )}
                          >
                            {message.restricted ? (
                              <ShieldOff size={13} />
                            ) : (
                              <ShieldCheck size={13} />
                            )}
                            {message.restricted ? "Permitir" : "Restringir"}
                          </button>
                        )}
                        {canAlter &&
                          (confirming ? (
                            <button
                              type="button"
                              aria-label="Confirmar eliminação"
                              disabled={busy}
                              onClick={() =>
                                void run(async () => {
                                  const result = await deleteChatMessage(message.id);
                                  if (result.ok) setConfirmingId(null);
                                  return result;
                                }, "Mensagem eliminada do grupo.")
                              }
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                            >
                              {busy ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Trash2 size={13} />
                              )}
                              Confirmar?
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label="Eliminar mensagem"
                              disabled={busy}
                              onClick={() => {
                                setConfirmingId(message.id);
                                cancelEdit();
                              }}
                              className={cn(
                                actionClass,
                                "hover:border-rose-200 hover:text-rose-600",
                              )}
                            >
                              <Trash2 size={13} />
                              Eliminar
                            </button>
                          ))}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {canAlter && (
        <p className="text-[11px] text-slate-500">
          Nota: restringir substitui o conteúdo no grupo pelo aviso oficial sem apagar o registo
          histórico.
        </p>
      )}
    </div>
  );
}
