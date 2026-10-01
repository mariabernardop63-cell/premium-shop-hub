import { Heart } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { useChrome } from "@/components/chrome-context";
import { useLikes } from "@/components/likes-provider";
import type { LikeTarget } from "@/lib/db";
import { cn } from "@/lib/utils";

/**
 * Botão de curtir (coração) com contador — funciona em produtos e contas ACC.
 * Exige sessão para clicar (mesmo fluxo dos outros botões da loja).
 */
export function LikeButton({
  targetType,
  targetId,
  className,
  size = 15,
}: {
  targetType: LikeTarget;
  targetId: string;
  className?: string;
  size?: number;
}) {
  const { requireAuth } = useChrome();
  const { user } = useAuth();
  const { count, liked, toggle } = useLikes();
  const isLiked = liked(targetType, targetId);
  const total = count(targetType, targetId);

  return (
    <button
      type="button"
      aria-pressed={isLiked}
      aria-label={isLiked ? `Remover curtida (${total})` : `Curtir (${total})`}
      onClick={(event) => {
        // Evita navegar quando o coração fica por cima de um Link/card.
        event.preventDefault();
        event.stopPropagation();
        if (!user) {
          requireAuth(() => void toggle(targetType, targetId));
          return;
        }
        void toggle(targetType, targetId);
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-1 transition-colors",
        isLiked ? "text-rose-500 hover:text-rose-600" : "text-muted-foreground hover:text-rose-500",
        className,
      )}
    >
      <Heart size={size} className={cn(isLiked && "fill-current")} aria-hidden="true" />
      <span className="text-xs font-semibold tabular-nums">{total}</span>
    </button>
  );
}
