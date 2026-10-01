import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Camera,
  Check,
  LogOut,
  Mail,
  Pencil,
  Receipt,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { useChrome } from "@/components/chrome-context";
import { InviteCampaignCard } from "@/components/invite-campaign";
import { SellAccountModal } from "@/components/sell-account";
import { PHONE_DIGITS, isPhoneComplete, normalizePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

const ORDER_BADGE: Record<string, { label: string; className: string }> = {
  pendente: {
    label: "Pendente",
    className: "border-amber-400/40 bg-amber-400/10 text-amber-600",
  },
  pago: {
    label: "Concluído",
    className: "border-emerald-400/40 bg-emerald-400/10 text-emerald-600",
  },
  enviado: {
    label: "Enviado",
    className: "border-sky-400/40 bg-sky-400/10 text-sky-600",
  },
  concluido: {
    label: "Concluído",
    className: "border-emerald-400/40 bg-emerald-400/10 text-emerald-600",
  },
  verificado: {
    label: "Verificado",
    className: "border-sky-400/40 bg-sky-400/10 text-sky-600",
  },
  recusado: {
    label: "Recusado",
    className: "border-red-400/40 bg-red-400/10 text-red-600",
  },
};

function OrderBadge({ status }: { status: string | null }) {
  const entry = ORDER_BADGE[status ?? ""] ?? {
    label: status || "—",
    className: "border-border bg-background text-muted-foreground",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide",
        entry.className,
      )}
    >
      {entry.label}
    </span>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AG";
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

export function ProfileModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user, profile, orders, totalSpent, updateProfile, uploadAvatar, signOut } = useAuth();
  const { requireAuth } = useChrome();
  const [editing, setEditing] = useState(false);
  const [sellOpen, setSellOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const name =
    profile?.full_name ?? (user?.user_metadata?.["full_name"] as string | undefined) ?? "";
  const email = user?.email ?? "";
  const avatarUrl = profile?.avatar_url ?? null;
  const joined = profile?.created_at ?? user?.created_at ?? "";

  const startEditing = () => {
    setFullName(name);
    setPhone(normalizePhone(profile?.phone ?? ""));
    setNotice("");
    setError("");
    setEditing(true);
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice("");
    if (phone.trim() && !isPhoneComplete(phone)) {
      setError("Número inválido.");
      return;
    }
    setError("");
    setBusy(true);
    const result = await updateProfile({ full_name: fullName.trim(), phone: phone.trim() });
    setBusy(false);
    setNotice(result.ok ? "Perfil actualizado." : (result.error ?? "Não foi possível guardar."));
    if (result.ok) setEditing(false);
  };

  const pickAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setNotice("");
    const result = await uploadAvatar(file);
    setBusy(false);
    setNotice(
      result.ok
        ? "Foto de perfil actualizada."
        : (result.error ?? "Não foi possível enviar a foto."),
    );
  };

  const fieldClass =
    "h-10 w-full rounded-md border border-input bg-surface px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25";

  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[90dvh] sm:w-[min(calc(100%-2rem),34rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:border-border sm:bg-surface sm:shadow-2xl"
          >
            <DialogPrimitive.Title className="sr-only">O meu perfil</DialogPrimitive.Title>

            <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3 sm:rounded-t-2xl">
              <span className="font-mono text-xs uppercase tracking-widest text-accent">
                O meu perfil
              </span>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Fechar perfil"
                className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
              >
                <X size={18} />
              </button>
            </header>

            <div className="flex-1 space-y-5 px-4 py-5 sm:px-6">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={busy}
                  aria-label="Editar foto de perfil"
                  className="group relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-lg font-semibold text-foreground ring-1 ring-inset ring-border transition-colors hover:ring-primary/60 disabled:opacity-60"
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" className="size-full object-cover" />
                  ) : (
                    <span>{initials(name || email || "AlphaGamer")}</span>
                  )}
                  <span className="absolute inset-0 grid place-items-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                    <Camera size={18} className="text-white" />
                  </span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={pickAvatar}
                />
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-semibold">
                    {name || "Jogador AlphaGamer"}
                  </p>
                  <p className="flex items-center gap-1.5 truncate font-mono text-xs text-muted-foreground">
                    <Mail size={13} aria-hidden="true" /> {email}
                  </p>
                  <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-primary">
                    <ShieldCheck size={12} aria-hidden="true" /> conta activa
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-border bg-background p-3">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Total gasto
                  </p>
                  <p className="mt-1 font-display text-lg font-bold">
                    {totalSpent.toLocaleString("pt-PT")} MT
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background p-3">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Pedidos
                  </p>
                  <p className="mt-1 font-display text-lg font-bold">{orders.length}</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-3">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Membro desde
                  </p>
                  <p className="mt-1 font-display text-lg font-bold">
                    {joined ? new Date(joined).getFullYear() : "—"}
                  </p>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    // Abre o mesmo fluxo do botão da loja (termos → recarga → formulário),
                    // não o chat: antes mandava a mensagem para o suporte e o utilizador
                    // ficava sem o modal de venda.
                    onOpenChange(false);
                    requireAuth(() => setSellOpen(true));
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Vender conta FF
                </button>
                <button
                  type="button"
                  onClick={startEditing}
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-border bg-background px-4 py-2.5 text-sm font-medium transition-colors hover:border-primary/50"
                >
                  <Pencil size={15} aria-hidden="true" /> Editar perfil
                </button>
              </div>

              {editing && (
                <form
                  onSubmit={saveProfile}
                  className="space-y-3 rounded-lg border border-border bg-background p-4"
                >
                  <div>
                    <label
                      htmlFor="profile-name"
                      className="mb-1.5 block text-xs font-medium text-muted-foreground"
                    >
                      Nome completo ou nome de jogador
                    </label>
                    <input
                      id="profile-name"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value.slice(0, 60))}
                      maxLength={60}
                      className={fieldClass}
                      placeholder="O teu nome ou gamer tag"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-phone"
                      className="mb-1.5 block text-xs font-medium text-muted-foreground"
                    >
                      Número do WhatsApp
                    </label>
                    <input
                      id="profile-phone"
                      value={phone}
                      onChange={(event) => setPhone(normalizePhone(event.target.value))}
                      inputMode="numeric"
                      maxLength={PHONE_DIGITS}
                      aria-invalid={phone.trim().length > 0 && !isPhoneComplete(phone)}
                      className={fieldClass}
                      placeholder="84 000 0000"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
                    >
                      <Check size={15} /> Guardar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded-md border border-border px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}

              {error ? (
                <p className="text-xs text-destructive">{error}</p>
              ) : (
                notice && <p className="text-xs text-accent">{notice}</p>
              )}

              {user && <InviteCampaignCard open={open} />}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
                    <Receipt size={13} aria-hidden="true" /> Histórico
                  </h3>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {orders.length} {orders.length === 1 ? "pedido" : "pedidos"}
                  </span>
                </div>
                {orders.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-background px-4 py-6 text-center">
                    <p className="text-sm text-muted-foreground">Ainda não tens pedidos.</p>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      Quando comprares, o histórico aparece aqui.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
                    {orders.map((order) => (
                      <li
                        key={order.id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{order.title}</p>
                          <p className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                            {new Date(order.created_at).toLocaleDateString("pt-PT")}
                            <OrderBadge status={order.status} />
                          </p>
                        </div>
                        <span className="shrink-0 font-display text-sm font-semibold">
                          {order.kind === "venda"
                            ? "Venda"
                            : `${Number(order.amount).toLocaleString("pt-PT")} MT`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <footer className="flex items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 sm:rounded-b-2xl">
              <span className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                <Smartphone size={13} aria-hidden="true" /> Sessão segura
              </span>
              <button
                type="button"
                onClick={() => {
                  void signOut();
                  onOpenChange(false);
                }}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md border border-border px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive",
                )}
              >
                <LogOut size={15} aria-hidden="true" /> Terminar sessão
              </button>
            </footer>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      {/* Fora do dialog do perfil: fechar o perfil não desmonta o fluxo de venda. */}
      {sellOpen && <SellAccountModal onClose={() => setSellOpen(false)} />}
    </>
  );
}
