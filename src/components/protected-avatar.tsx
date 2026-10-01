import { useState } from "react";
import { avatarColorFor, initialsOf } from "@/lib/avatar";
import { cn } from "@/lib/utils";

/**
 * Avatar usado nas avaliações: mostra a foto de perfil quando existe e
 * iniciais com cor própria quando não existe. A imagem é bloqueada para
 * download (sem botão direito, sem arrastar, sem menu de contexto).
 */
export function ProtectedAvatar({
  name,
  src,
  size = 28,
  className,
}: {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const show = Boolean(src) && !broken;

  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-white select-none [-webkit-touch-callout:none] [-webkit-user-drag:none]",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.36)),
        background: avatarColorFor(name || "AG"),
      }}
      data-avatar="true"
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
    >
      {show ? (
        <img
          src={src ?? undefined}
          alt=""
          title=""
          loading="lazy"
          draggable={false}
          onError={() => setBroken(true)}
          className="size-full object-cover pointer-events-none select-none"
        />
      ) : (
        <span
          className="grid size-full place-items-center"
          style={{ background: avatarColorFor(name || "AG") }}
        >
          {initialsOf(name || "AG")}
        </span>
      )}
    </span>
  );
}
