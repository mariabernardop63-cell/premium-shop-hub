import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Camera,
  Check,
  Gift,
  LogOut,
  Mail,
  Pencil,
  Receipt,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { useChrome } from "@/components/chrome-context";
import { InviteCampaignCard } from "@/components/invite-campaign";
import { SellAccountModal } from "@/components/sell-account";
import { CartDialog, WelcomeHeaderShell } from "@/components/welcome-shell";
import { useCart } from "@/lib/cart";
import { PHONE_DIGITS, isPhoneComplete, normalizePhone } from "@/lib/phone";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/conta")({
  head: () => ({
    meta: [
      { title: "Crie a sua conta — AlphaGamer" },
      {
        name: "description",
        content:
          "Crie a sua conta AlphaGamer para gerir o seu perfil de jogador, acompanhar pedidos e acumular recompensas.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/conta` }],
  }),
  component: MinhaContaPage,
});

const ORDER_STATUS_LABEL: Record<string, { label: string; colorClass: string }> = {
  pendente: { label: "Pendente", colorClass: "text-amber-600" },
  pago: { label: "Concluído", colorClass: "text-emerald-600" },
  enviado: { label: "Enviado", colorClass: "text-sky-600" },
  concluido: { label: "Concluído", colorClass: "text-emerald-600" },
  verificado: { label: "Verificado", colorClass: "text-sky-600" },
  recusado: { label: "Recusado", colorClass: "text-rose-600" },
};

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AG";
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

function MinhaContaPage() {
  const { user, profile, orders, totalSpent, updateProfile, uploadAvatar, signOut } = useAuth();
  const { requireAuth } = useChrome();
  const { cart, cartCount, cartTotal, updateCartQty, removeFromCart, clearCart } = useCart();

  const [cartOpen, setCartOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sellOpen, setSellOpen] = useState(false);
  const [fullNameInput, setFullNameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const displayName =
    profile?.full_name ?? (user?.user_metadata?.["full_name"] as string | undefined) ?? "";
  const firstName = displayName.trim().split(/\s+/)[0] ?? "";
  const email = user?.email ?? "";
  const avatarUrl = profile?.avatar_url ?? null;
  const joined = profile?.created_at ?? user?.created_at ?? "";

  const startEditing = () => {
    setFullNameInput(displayName);
    setPhoneInput(normalizePhone(profile?.phone ?? ""));
    setNotice("");
    setError("");
    setEditing(true);
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice("");
    if (phoneInput.trim() && !isPhoneComplete(phoneInput)) {
      setError("Número de WhatsApp inválido.");
      return;
    }
    setError("");
    setBusy(true);
    const result = await updateProfile({
      full_name: fullNameInput.trim(),
      phone: phoneInput.trim(),
    });
    setBusy(false);
    setNotice(
      result.ok
        ? "Perfil atualizado com sucesso."
        : (result.error ?? "Não foi possível guardar as alterações."),
    );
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
        ? "Fotografia de perfil atualizada."
        : (result.error ?? "Não foi possível carregar a fotografia."),
    );
  };

  return (
    <div
      style={{ fontFamily: "var(--font-welcome), var(--font-body), sans-serif" }}
      className="bg-[#F6F7FC] text-slate-900"
    >
      <WelcomeHeaderShell
        activeNav="/conta"
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      >
        <div className="pt-0.5">
          <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl">
            {user ? (firstName ? `Olá, ${firstName}` : "A sua conta") : "Crie a sua conta"}
          </h1>
          <p className="mt-1 text-sm font-medium text-white/80">
            {user
              ? "Gerir perfil de jogador, histórico de pedidos e recompensas AlphaGamer."
              : "Aceda ao seu perfil, acompanhe os seus pedidos e desbloqueie recompensas exclusivas."}
          </p>
        </div>
      </WelcomeHeaderShell>

      <div className="relative z-20 -mt-6 rounded-t-[28px] bg-[#F6F7FC] pb-12 pt-6 md:rounded-t-[32px] md:pt-8">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-12">
          {!user ? (
            <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr] lg:items-stretch">
              <section className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_6px_22px_rgba(24,35,89,0.05)] sm:p-7">
                <div className="flex items-start gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#5A67F5]/12 text-[#5A67F5]">
                    <UserPlus size={22} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                      Aceda ou crie a sua conta AlphaGamer
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-500">
                      Com uma conta registada pode acompanhar o estado das suas recargas e
                      encomendas em tempo real, guardar os seus dados de jogador e participar no
                      nosso programa de indicações.
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Link
                    to="/criar-conta"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#5A67F5] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4956E4]"
                  >
                    <span>Criar conta</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/entrar"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Já tenho conta · Iniciar sessão
                  </Link>
                </div>
              </section>

              <section className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_6px_22px_rgba(24,35,89,0.05)] sm:p-7">
                <div>
                  <div className="flex items-center gap-2.5 text-sm font-bold text-slate-900">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600">
                      <Gift size={17} aria-hidden="true" />
                    </span>
                    <span>Programa de Indicações · Receba 100 Diamantes</span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-500">
                    Crie a sua conta para gerar um link exclusivo de convite. Quando 10 amigos
                    convidados efetuarem a primeira recarga verificada na plataforma, recebe 100
                    Diamantes gratuitamente na sua conta Free Fire.
                  </p>
                </div>
                <div className="mt-5">
                  <Link
                    to="/criar-conta"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A67F5] hover:underline"
                  >
                    <span>Criar conta para obter o meu link</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </section>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[1.25fr_.75fr] lg:items-start">
              <div className="space-y-6">
                {/* Perfil e Nome */}
                <section
                  aria-label="Perfil do utilizador"
                  className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_6px_22px_rgba(24,35,89,0.05)] sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-4">
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        disabled={busy}
                        aria-label="Alterar fotografia de perfil"
                        className="group relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#5A67F5]/12 text-lg font-bold text-[#5A67F5] ring-2 ring-[#5A67F5]/20 transition-colors hover:ring-[#5A67F5] disabled:opacity-60"
                      >
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={displayName || "Avatar"}
                            referrerPolicy="no-referrer"
                            className="size-full object-cover"
                          />
                        ) : (
                          <span>{initialsFor(displayName || email || "AG")}</span>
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
                        <h2 className="truncate text-lg font-bold text-slate-900">
                          {displayName || "Jogador AlphaGamer"}
                        </h2>
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                          <Mail size={13} aria-hidden="true" />
                          <span className="truncate">{email}</span>
                        </p>
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                          <ShieldCheck size={13} aria-hidden="true" />
                          <span>Conta verificada</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={startEditing}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#5A67F5]/40 hover:text-[#5A67F5]"
                      >
                        <Pencil size={14} aria-hidden="true" />
                        <span>Editar perfil</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => requireAuth(() => setSellOpen(true))}
                        className="inline-flex min-h-[40px] items-center rounded-full bg-[#25D366] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
                      >
                        Vender conta FF
                      </button>
                    </div>
                  </div>

                  {/* Resumo numérico */}
                  <div className="mt-5 grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-[#F6F7FC] p-3">
                      <p className="text-[11px] font-medium text-slate-500">Total investido</p>
                      <p className="mt-1 text-base font-bold text-slate-900 tabular-nums sm:text-lg">
                        {totalSpent.toLocaleString("pt-PT")} MT
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F6F7FC] p-3">
                      <p className="text-[11px] font-medium text-slate-500">Pedidos</p>
                      <p className="mt-1 text-base font-bold text-slate-900 tabular-nums sm:text-lg">
                        {orders.length}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F6F7FC] p-3">
                      <p className="text-[11px] font-medium text-slate-500">Membro desde</p>
                      <p className="mt-1 text-base font-bold text-slate-900 tabular-nums sm:text-lg">
                        {joined ? new Date(joined).getFullYear() : "—"}
                      </p>
                    </div>
                  </div>

                  {editing && (
                    <form
                      onSubmit={saveProfile}
                      className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-[#F6F7FC] p-4"
                    >
                      <div>
                        <label
                          htmlFor="conta-name"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          Nome de jogador ou nome completo
                        </label>
                        <input
                          id="conta-name"
                          value={fullNameInput}
                          onChange={(event) => setFullNameInput(event.target.value.slice(0, 60))}
                          maxLength={60}
                          placeholder="O seu nome de jogador"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#5A67F5]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="conta-phone"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          Contacto WhatsApp
                        </label>
                        <input
                          id="conta-phone"
                          value={phoneInput}
                          onChange={(event) => setPhoneInput(normalizePhone(event.target.value))}
                          inputMode="numeric"
                          maxLength={PHONE_DIGITS}
                          placeholder="84 000 0000"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#5A67F5]"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={busy}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#5A67F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4956E4] disabled:opacity-60"
                        >
                          <Check size={14} aria-hidden="true" />
                          <span>Guardar alterações</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(false)}
                          className="inline-flex min-h-[40px] items-center rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}

                  {error ? (
                    <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>
                  ) : (
                    notice && <p className="mt-3 text-xs font-medium text-[#5A67F5]">{notice}</p>
                  )}
                </section>

                {/* Histórico de Compras */}
                <section
                  aria-label="Histórico de compras"
                  className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_6px_22px_rgba(24,35,89,0.05)] sm:p-6"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                      <Receipt size={17} className="text-[#5A67F5]" aria-hidden="true" />
                      <span>Histórico de pedidos</span>
                    </h2>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {orders.length} {orders.length === 1 ? "pedido" : "pedidos"}
                    </span>
                  </div>

                  {orders.length === 0 ? (
                    <div className="rounded-xl bg-[#F6F7FC] p-6 text-center">
                      <p className="text-sm font-semibold text-slate-900">
                        Ainda não efetuou nenhum pedido.
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Todas as suas recargas, gift cards e compras na loja ficarão registados
                        aqui.
                      </p>
                      <Link
                        to="/recargas"
                        className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-[#5A67F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4956E4]"
                      >
                        Explorar recargas
                      </Link>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {orders.map((order) => {
                        const st = ORDER_STATUS_LABEL[order.status ?? ""] ?? {
                          label: order.status || "—",
                          colorClass: "text-slate-500",
                        };
                        return (
                          <li
                            key={order.id}
                            className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {order.title}
                              </p>
                              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                <span>
                                  {new Date(order.created_at).toLocaleDateString("pt-PT")}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className={`font-semibold ${st.colorClass}`}>{st.label}</span>
                              </p>
                            </div>
                            <span className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                              {order.kind === "venda"
                                ? "Venda"
                                : `${Number(order.amount).toLocaleString("pt-PT")} MT`}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:text-rose-600"
                  >
                    <LogOut size={14} aria-hidden="true" />
                    <span>Terminar sessão</span>
                  </button>
                </div>
              </div>

              {/* Programa de Indicações */}
              <div className="[--accent:#4F46E5] [--background:#FFFFFF] [--border:#E2E8F0] [--foreground:#0F172A] [--muted-foreground:#64748B] [--primary-foreground:#FFFFFF] [--primary:#5A67F5] [--surface:#F6F7FC] lg:sticky lg:top-6">
                <InviteCampaignCard open={true} />
              </div>
            </div>
          )}
        </div>
      </div>

      {sellOpen && <SellAccountModal onClose={() => setSellOpen(false)} />}

      <CartDialog
        open={cartOpen}
        onOpenChange={setCartOpen}
        cart={cart}
        cartCount={cartCount}
        cartTotal={cartTotal}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onClear={clearCart}
      />
    </div>
  );
}
