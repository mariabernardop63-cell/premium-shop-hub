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
import { WhatsAppIcon } from "@/components/brand-icons";
import { InviteCampaignCard } from "@/components/invite-campaign";
import { sellOnWhatsAppUrl } from "@/lib/checkout";
import { PHONE_DIGITS, isPhoneComplete, normalizePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

const ORDER_BADGE: Record<string, { label: string; className: string }> = {
  pendente: {
    label: "Pendente",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  pago: {
    label: "Concluído",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  enviado: {
    label: "Enviado",
    className: "border-sky-200 bg-sky-50 text-sky-700",
  },
  concluido: {
    label: "Concluído",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  verificado: {
    label: "Verificado",
    className: "border-sky-200 bg-sky-50 text-sky-700",
  },
  recusado: {
    label: "Recusado",
    className: "border-rose-200 bg-rose-50 text-rose-700",
  },
};

function OrderBadge({ status }: { status: string | null }) {
  const entry = ORDER_BADGE[status ?? ""] ?? {
    label: status || "—",
    className: "border-slate-200 bg-slate-50 text-slate-600",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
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
  const [editing, setEditing] = useState(false);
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
      setError("Número de WhatsApp inválido.");
      return;
    }
    setError("");
    setBusy(true);
    const result = await updateProfile({ full_name: fullName.trim(), phone: phone.trim() });
    setBusy(false);
    setNotice(result.ok ? "Perfil atualizado." : (result.error ?? "Não foi possível guardar."));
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
        ? "Foto de perfil atualizada."
        : (result.error ?? "Não foi possível enviar a foto."),
    );
  };

  const fieldClass =
    "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#5A67F5] focus:ring-2 focus:ring-[#5A67F5]/15";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ag-overlay fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-white text-slate-900 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:pointer-events-none sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[90dvh] sm:w-[min(calc(100%-2rem),35rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-[0_24px_60px_rgba(15,23,42,0.18)]"
        >
          <DialogPrimitive.Title className="sr-only">O meu perfil</DialogPrimitive.Title>

          <header className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3.5 sm:rounded-t-3xl sm:px-6">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5A67F5]">
              O meu perfil
            </span>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Fechar perfil"
              className="grid size-9 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={18} />
            </button>
          </header>

          <div className="flex-1 space-y-5 px-5 py-5 sm:px-6">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                aria-label="Editar foto de perfil"
                className="group relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#5A67F5]/12 text-lg font-bold text-[#5A67F5] ring-2 ring-[#5A67F5]/20 transition-colors hover:ring-[#5A67F5] disabled:opacity-60"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="size-full object-cover"
                  />
                ) : (
                  <span>{initials(name || email || "AlphaGamer")}</span>
                )}
                <span className="absolute inset-0 grid place-items-center bg-slate-900/55 opacity-0 transition-opacity group-hover:opacity-100">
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
                <p className="truncate text-lg font-bold text-slate-900">
                  {name || "Jogador AlphaGamer"}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                  <Mail size={13} aria-hidden="true" /> <span className="truncate">{email}</span>
                </p>
                <span className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
                  <ShieldCheck size={13} aria-hidden="true" /> Conta verificada
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[#F6F7FC] p-3">
                <p className="text-[11px] font-medium text-slate-500">Total gasto</p>
                <p className="mt-1 text-base font-bold text-slate-900 tabular-nums sm:text-lg">
                  {totalSpent.toLocaleString("pt-PT")} MT
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7FC] p-3">
                <p className="text-[11px] font-medium text-slate-500">Pedidos</p>
                <p className="mt-1 text-base font-bold text-slate-900 tabular-nums sm:text-lg">
                  {orders.length}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7FC] p-3">
                <p className="text-[11px] font-medium text-slate-500">Membro desde</p>
                <p className="mt-1 text-base font-bold text-slate-900 tabular-nums sm:text-lg">
                  {joined ? new Date(joined).getFullYear() : "—"}
                </p>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <a
                href={sellOnWhatsAppUrl(name)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1FB858]"
              >
                <WhatsAppIcon size={16} />
                <span>Vender conta</span>
              </a>
              <button
                type="button"
                onClick={startEditing}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-[#F6F7FC] px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-[#5A67F5]/40 hover:text-[#5A67F5]"
              >
                <Pencil size={15} aria-hidden="true" /> Editar perfil
              </button>
            </div>

            {editing && (
              <form
                onSubmit={saveProfile}
                className="space-y-3 rounded-2xl border border-slate-200 bg-[#F6F7FC] p-4"
              >
                <div>
                  <label
                    htmlFor="profile-name"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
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
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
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
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#5A67F5] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#4956E4] disabled:opacity-60"
                  >
                    <Check size={15} /> Guardar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            {error ? (
              <p className="text-xs font-medium text-rose-600">{error}</p>
            ) : (
              notice && <p className="text-xs font-medium text-[#5A67F5]">{notice}</p>
            )}

            {user && <InviteCampaignCard open={open} />}

            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <Receipt size={14} className="text-[#5A67F5]" aria-hidden="true" /> Histórico
                </h3>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {orders.length} {orders.length === 1 ? "pedido" : "pedidos"}
                </span>
              </div>
              {orders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F6F7FC] px-4 py-6 text-center">
                  <p className="text-sm font-semibold text-slate-800">Ainda não tem pedidos.</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Quando efetuar uma compra, o histórico aparece aqui.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {orders.map((order) => (
                    <li
                      key={order.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {order.title}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          <span>{new Date(order.created_at).toLocaleDateString("pt-PT")}</span>
                          <OrderBadge status={order.status} />
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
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

          <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-[#F8F9FD] px-5 py-3.5 sm:rounded-b-3xl sm:px-6">
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Smartphone size={14} aria-hidden="true" /> Sessão segura
            </span>
            <button
              type="button"
              onClick={() => {
                void signOut();
                onOpenChange(false);
              }}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:text-rose-600"
            >
              <LogOut size={14} aria-hidden="true" /> Terminar sessão
            </button>
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
