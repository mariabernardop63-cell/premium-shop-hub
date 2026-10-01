import { Loader2, Megaphone, Send, Trash2, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  createFakeProfile,
  deleteChatMessage,
  deleteFakeProfile,
  fetchFakeChatMessages,
  fetchFakeProfiles,
  publishFakeMessage,
  type FakeMessageRow,
  type FakeProfileRow,
} from "@/lib/db";
import { cn } from "@/lib/utils";

const ROLES = ["membro", "vendas", "suporte", "admin"] as const;

const fieldClass =
  "w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25";

/**
 * Painel → Fake grupo: o admin cria perfis fictícios (nome + papel) e publica
 * mensagens no grupo da comunidade como se fossem de membros reais.
 */
export function FakeGroupPanel() {
  const [profiles, setProfiles] = useState<FakeProfileRow[] | null>(null);
  const [messages, setMessages] = useState<FakeMessageRow[]>([]);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<string>("membro");
  const [selectedId, setSelectedId] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [nextProfiles, nextMessages] = await Promise.all([
      fetchFakeProfiles(),
      fetchFakeChatMessages(),
    ]);
    setProfiles(nextProfiles);
    setMessages(nextMessages);
    setSelectedId((current) =>
      current && nextProfiles.some((profile) => profile.id === current)
        ? current
        : (nextProfiles[0]?.id ?? ""),
    );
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

  const selected = profiles?.find((profile) => profile.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-surface">
        <div className="border-b border-border px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-accent">Comunidade</p>
          <h2 className="font-display text-sm font-semibold">Perfis do grupo</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Cria vários perfis (nome e papel) e usa-os para publicar mensagens no grupo da
            comunidade. As mensagens aparecem em tempo real, com avatar de iniciais e cor própria de
            cada perfil.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2 p-4">
          <label className="min-w-48 flex-1 space-y-1.5">
            <span className="block text-xs font-medium text-muted-foreground">Nome do perfil</span>
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Ex.: Margarida"
              className={fieldClass}
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-muted-foreground">Papel</span>
            <select
              value={newRole}
              onChange={(event) => setNewRole(event.target.value)}
              className={cn(fieldClass, "min-w-36")}
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={busy || !newName.trim()}
            onClick={() =>
              void run(async () => {
                const result = await createFakeProfile(newName.trim(), newRole);
                if (result.ok) {
                  setNewName("");
                  // Passa a publicar já como o perfil recém-criado.
                  if (result.id) setSelectedId(result.id);
                }
                return result;
              }, "Perfil criado.")
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2.5 text-sm font-medium transition-colors hover:border-primary/60 disabled:opacity-60"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
            Criar perfil
          </button>
        </div>

        {profiles && profiles.length > 0 && (
          <ul className="flex flex-wrap gap-2 border-t border-border px-4 py-3">
            {profiles.map((profile) => (
              <li
                key={profile.id}
                className="flex items-center gap-2 rounded-full border border-border bg-surface-2 py-1 pl-3 pr-1.5 text-xs"
              >
                <span className="font-semibold">{profile.name}</span>
                <span className="rounded-full bg-background px-2 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                  {profile.role}
                </span>
                <button
                  type="button"
                  aria-label={`Remover perfil ${profile.name}`}
                  disabled={busy}
                  onClick={() => void run(() => deleteFakeProfile(profile.id), "Perfil removido.")}
                  className="grid size-6 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-destructive disabled:opacity-60"
                >
                  <Trash2 size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-border bg-surface">
        <div className="border-b border-border px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-accent">
            Publicar no grupo
          </p>
          <h2 className="font-display text-sm font-semibold">Nova mensagem</h2>
        </div>

        <div className="space-y-3 p-4">
          <label className="block space-y-1.5">
            <span className="block text-xs font-medium text-muted-foreground">Enviar como</span>
            <select
              value={selectedId}
              onChange={(event) => setSelectedId(event.target.value)}
              className={cn(fieldClass, "max-w-sm")}
            >
              {(profiles ?? []).map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name} · {profile.role}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="block text-xs font-medium text-muted-foreground">Mensagem</span>
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={3}
              placeholder="Ex.: Boa tarde pessoal, alguém já comprou o Oppo R15 aqui?"
              className={cn(fieldClass, "resize-none")}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy || !selected || !body.trim()}
              onClick={() =>
                void run(async () => {
                  if (!selected) return { ok: false, error: "Cria um perfil primeiro." };
                  const result = await publishFakeMessage(
                    { id: selected.id, name: selected.name, role: selected.role },
                    body.trim(),
                  );
                  if (result.ok) setBody("");
                  return result;
                }, "Mensagem publicada no grupo.")
              }
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              Publicar no grupo
            </button>
            <span className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}>
              {error ?? feedback}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Megaphone size={15} className="text-accent" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold">
            Mensagens publicadas ({messages.length})
          </h2>
        </div>
        {messages.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Ainda não publicaste nenhuma mensagem no grupo.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {messages.map((message) => (
              <li key={message.id} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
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
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{message.body}</p>
                </div>
                <button
                  type="button"
                  aria-label="Remover mensagem"
                  disabled={busy}
                  onClick={() =>
                    void run(() => deleteChatMessage(message.id), "Mensagem removida.")
                  }
                  className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-destructive disabled:opacity-60"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Dica: dá nomes diferentes aos perfis e alterna papéis (membro, vendas, suporte) para as
        mensagens parecerem uma conversa real da comunidade.
      </p>
    </div>
  );
}
