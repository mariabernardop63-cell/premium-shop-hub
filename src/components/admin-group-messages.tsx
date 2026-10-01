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
  "w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25";

const actionClass =
  "inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60";

/**
 * Painel → Grupo · Moderação: o admin edita, elimina ou restringe qualquer
 * mensagem do grupo (reais e falsas). A mensagem restringida aparece no grupo
 * com o aviso "Esta mensagem foi restringida pela nossa equipe", com ligação
 * para os Termos e Condições.
 */
export function GroupModerationPanel() {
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
      <div className="rounded-xl border border-border bg-surface">
        <div className="border-b border-border px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-accent">Comunidade</p>
          <h2 className="font-display text-sm font-semibold">Moderar mensagens do grupo</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Edita, elimina ou restringe qualquer mensagem do grupo (reais e falsas). Uma mensagem
            restringida aparece para todos com o aviso “Esta mensagem foi restringida pela nossa
            equipe”, com ligação para os Termos e Condições da AlphaGamer.
          </p>
          <span
            className={cn(
              "mt-2 block text-xs",
              error ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {error ?? feedback}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h3 className="font-display text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Mensagens mais recentes ({messages?.length ?? 0})
          </h3>
          <button
            type="button"
            aria-label="Atualizar mensagens do grupo"
            disabled={busy}
            onClick={() => void reload()}
            className={actionClass}
          >
            <RefreshCw size={13} className={busy ? "animate-spin" : undefined} />
            Atualizar
          </button>
        </div>

        {messages === null ? (
          <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <Loader2 size={15} className="animate-spin" aria-hidden="true" /> A carregar mensagens…
          </p>
        ) : messages.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            O grupo ainda não tem mensagens.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {messages.map((message) => {
              const editing = editingId === message.id;
              const confirming = confirmingId === message.id;
              return (
                <li key={message.id} className="space-y-2 px-4 py-3">
                  <p className="text-xs font-semibold">
                    {message.author_name ?? "Membro"}
                    <span className="ml-2 font-mono text-[10px] uppercase text-muted-foreground">
                      {message.author_role ?? "membro"}
                    </span>
                    <span className="ml-2 font-normal text-muted-foreground">
                      {new Date(message.created_at).toLocaleString("pt-MZ", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {message.fake && (
                      <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                        falsa
                      </span>
                    )}
                    {message.restricted && (
                      <span className="ml-2 rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-destructive">
                        restringida
                      </span>
                    )}
                  </p>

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
                        "text-sm",
                        message.restricted
                          ? "text-muted-foreground italic"
                          : "text-muted-foreground",
                      )}
                    >
                      {message.body}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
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
                          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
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
                            !message.restricted && "hover:text-destructive",
                          )}
                        >
                          {message.restricted ? <ShieldOff size={13} /> : <ShieldCheck size={13} />}
                          {message.restricted ? "Permitir" : "Restringir"}
                        </button>
                        {confirming ? (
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
                            className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-2.5 py-1 text-xs font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-60"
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
                            className={cn(actionClass, "hover:text-destructive")}
                          >
                            <Trash2 size={13} />
                            Eliminar
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Dica: a restrição não apaga a mensagem — só substitui o texto no grupo pelo aviso da equipa.
        Usa “Editar” para corrigir e “Eliminar” para remover de vez.
      </p>
    </div>
  );
}
