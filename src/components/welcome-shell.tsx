import { Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { useChrome } from "@/components/chrome-context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { currencyIconForGame, type CartEntry } from "@/lib/cart";
import { formatMT } from "@/lib/checkout";
import { parseMT } from "@/lib/format";

export const WELCOME_NAV = [
  { to: "/", label: "Home" },
  { to: "/jogos", label: "Jogos" },
  { to: "/loja", label: "Loja" },
  { to: "/conta", label: "Minha Conta" },
] as const;

export function GameThumb({
  gameId,
  customSrc,
  sizeClass = "size-14",
  roundedClass = "rounded-xl",
}: {
  gameId?: string | undefined;
  customSrc?: string | undefined;
  sizeClass?: string | undefined;
  roundedClass?: string | undefined;
}) {
  const iconAsset = currencyIconForGame(gameId);
  const src = customSrc || iconAsset.src;
  const containerClasses = iconAsset.darkBadge
    ? "bg-slate-900 p-2"
    : iconAsset.indigoBadge
      ? "bg-[#5A67F5] p-2"
      : iconAsset.cover
        ? ""
        : "border border-slate-100 bg-slate-50/90 p-1.5";

  const imgClasses = iconAsset.cover
    ? "size-full object-cover"
    : iconAsset.darkBadge || iconAsset.indigoBadge
      ? "size-full object-contain brightness-0 invert"
      : "size-full object-contain";

  return (
    <div
      className={`grid ${sizeClass} shrink-0 place-items-center overflow-hidden ${roundedClass} ${containerClasses}`}
    >
      <img src={src} alt={iconAsset.alt} referrerPolicy="no-referrer" className={imgClasses} />
    </div>
  );
}

export function WelcomeHeaderShell({
  activeNav,
  cartCount,
  onOpenCart,
  children,
}: {
  activeNav: "/" | "/jogos" | "/loja" | "/conta";
  cartCount: number;
  onOpenCart: () => void;
  children: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#6170F8] via-[#5664EE] to-[#4754E0] pb-12 pt-5 text-white sm:pb-14 md:pt-4">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-14 -top-16 size-64 rounded-full bg-white/10" />
        <div className="absolute right-12 top-10 size-44 rounded-full bg-[#7F8BFF]/25" />
        <div className="absolute -bottom-24 -left-12 size-64 rounded-full bg-white/[0.07]" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-12">
        {/* Desktop Top Bar (3-zone contract) */}
        <div className="mb-7 hidden items-center justify-between gap-8 border-b border-white/15 pb-4 md:flex">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-lg font-bold tracking-tight text-white"
          >
            <img
              src="/alphagamer-logo-light.png"
              alt=""
              aria-hidden="true"
              className="size-7 shrink-0 object-contain"
            />
            <span>AlphaGamer</span>
          </Link>

          <nav
            aria-label="Navegação principal"
            className="flex items-center gap-7 text-sm font-medium text-white/80"
          >
            {WELCOME_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`shrink-0 whitespace-nowrap transition-colors hover:text-white ${
                  activeNav === item.to ? "font-semibold text-white" : ""
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Abrir carrinho${cartCount > 0 ? ` (${cartCount} itens)` : ""}`}
              className="relative inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#4D5BE6] shadow-sm transition-colors hover:bg-white/95"
            >
              <ShoppingCart size={15} aria-hidden="true" />
              <span>Carrinho</span>
              {cartCount > 0 && (
                <span className="inline-grid min-w-[20px] place-items-center rounded-full bg-[#5A67F5] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Brand + Carrinho Row */}
        <div className="mb-3 flex items-center justify-between gap-4 md:hidden">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2 whitespace-nowrap text-base font-bold tracking-tight text-white"
          >
            <img
              src="/alphagamer-logo-light.png"
              alt=""
              aria-hidden="true"
              className="size-7 shrink-0 object-contain"
            />
            <span>AlphaGamer</span>
          </Link>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Abrir carrinho${cartCount > 0 ? ` (${cartCount} itens)` : ""}`}
            className="relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/40 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm backdrop-blur-sm transition-transform active:scale-95"
          >
            <ShoppingCart size={16} aria-hidden="true" />
            <span>Carrinho</span>
            {cartCount > 0 && (
              <span className="inline-grid min-w-[18px] place-items-center rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#4D5BE6] tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>

        {children}
      </div>
    </section>
  );
}

export function CartDialog({
  open,
  onOpenChange,
  cart,
  cartCount,
  cartTotal,
  onUpdateQty,
  onRemove,
  onClear,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cart: CartEntry[];
  cartCount: number;
  cartTotal: number;
  onUpdateQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  const { user } = useAuth();
  const { openCheckout } = useChrome();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-slate-900">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 text-xl font-bold text-slate-900">
            <span className="grid size-9 place-items-center rounded-xl bg-[#5A67F5]/12 text-[#5A67F5]">
              <ShoppingCart size={18} aria-hidden="true" />
            </span>
            O teu carrinho
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-500">
            {cart.length === 0
              ? "Ainda não adicionaste recargas ou itens ao carrinho."
              : `${cartCount} ${cartCount === 1 ? "item guardado" : "itens guardados"} para finalizar compra.`}
          </DialogDescription>
        </DialogHeader>

        {cart.length === 0 ? (
          <div className="mt-2 rounded-2xl border border-slate-200 bg-[#F6F7FC] p-5 text-center">
            <p className="text-sm font-semibold text-slate-900">Carrinho vazio</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Toca no ícone de carrinho num pacote ou explora as recargas disponíveis.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link
                to="/recargas"
                onClick={() => onOpenChange(false)}
                className="inline-flex min-h-[40px] items-center rounded-full bg-[#5A67F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4956E4]"
              >
                Ver recargas
              </Link>
              <Link
                to="/conta"
                onClick={() => onOpenChange(false)}
                className="inline-flex min-h-[40px] items-center rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Minha Conta
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-2 space-y-3">
            <div className="max-h-[48dvh] space-y-2.5 overflow-y-auto pr-0.5">
              {cart.map(({ item, qty }) => {
                const lineTotal = parseMT(item.price) * qty;
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-[#F6F7FC] p-3"
                  >
                    <GameThumb gameId={item.gameId} customSrc={item.image} sizeClass="size-12" />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900">{item.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {item.subtitle} ·{" "}
                        <span className="font-semibold text-slate-700 tabular-nums">
                          {formatMT(lineTotal)}
                        </span>
                      </p>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, -1)}
                          aria-label={`Diminuir quantidade de ${item.name}`}
                          className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-slate-900 tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, 1)}
                          aria-label={`Aumentar quantidade de ${item.name}`}
                          className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        >
                          <Plus size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remover ${item.name} do carrinho`}
                          className="ml-1 grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onOpenChange(false);
                        openCheckout({ ...item, qty });
                      }}
                      className="min-h-[38px] shrink-0 whitespace-nowrap rounded-full bg-[#5A67F5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4956E4]"
                    >
                      Pagar
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="text-sm font-medium text-slate-500">Total estimado</span>
              <span className="text-base font-bold text-slate-900 tabular-nums">
                {formatMT(cartTotal)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={onClear}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Limpar carrinho
              </button>
              {user ? (
                <Link
                  to="/conta"
                  onClick={() => onOpenChange(false)}
                  className="text-xs font-semibold text-[#5A67F5] hover:underline"
                >
                  Ver os meus pedidos
                </Link>
              ) : (
                <Link
                  to="/entrar"
                  onClick={() => onOpenChange(false)}
                  className="text-xs font-semibold text-[#5A67F5] hover:underline"
                >
                  Entrar na conta
                </Link>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
