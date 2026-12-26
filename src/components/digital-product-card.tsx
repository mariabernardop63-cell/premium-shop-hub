import { Check, ShoppingCart, Star } from "lucide-react";
import { useChrome } from "@/components/chrome-context";
import { GameThumb } from "@/components/welcome-shell";
import { currencyIconForGame } from "@/lib/cart";
import type { CheckoutItem } from "@/lib/checkout";
import type { DigitalProduct } from "@/lib/digital-store";

export function DigitalProductCard({
  product,
  added,
  onAdd,
}: {
  product: DigitalProduct;
  added: boolean;
  onAdd: (item: CheckoutItem) => void;
}) {
  const { openCheckout } = useChrome();
  const iconAsset = currencyIconForGame(product.gameId);
  const checkoutItem: CheckoutItem = {
    kind: "recharge",
    id: product.id,
    name: product.name,
    price: product.price,
    subtitle: product.subtitle,
    detail: product.detail,
    gameId: product.gameId,
    group: product.group,
    image: iconAsset.src,
  };

  return (
    <article className="flex flex-col justify-between gap-3.5 rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_6px_22px_rgba(24,35,89,0.05)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#5A67F5]/25">
      <div className="flex items-start gap-3.5">
        <GameThumb gameId={product.gameId} />

        <div className="min-w-0 flex-1 pt-0.5">
          <h3 className="text-[15px] font-bold leading-snug text-slate-900">{product.name}</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">{product.subtitle}</p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span
              aria-label="Avaliação 5 de 5"
              className="inline-flex items-center gap-0.5 text-amber-400"
            >
              {[0, 1, 2, 3, 4].map((star) => (
                <Star key={star} size={11} fill="currentColor" aria-hidden="true" />
              ))}
            </span>
            <span className="text-[11px] font-medium text-slate-400">5.0</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <span className="text-base font-extrabold text-slate-900 tabular-nums">
          {product.price}
        </span>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onAdd(checkoutItem)}
            aria-label={`Adicionar ${product.name} ao carrinho`}
            className={`grid size-10 shrink-0 place-items-center rounded-full border transition-colors ${
              added
                ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#5A67F5]/40 hover:text-[#5A67F5]"
            }`}
          >
            {added ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <ShoppingCart size={16} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => openCheckout(checkoutItem)}
            className="min-h-[40px] shrink-0 whitespace-nowrap rounded-full bg-[#5A67F5] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#4956E4]"
          >
            Comprar
          </button>
        </div>
      </div>
    </article>
  );
}
