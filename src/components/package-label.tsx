import { gameFlag, packageGameName, packageScope, type Pkg } from "@/lib/catalog";

/** Cabeçalho informativo do cartão de recarga: jogo, tipo e alcance (Global / Servidor Africano). */
export function PackageLabel({ pkg }: { pkg: Pick<Pkg, "game" | "group"> }) {
  const flag = gameFlag(pkg.game);
  const scope = packageScope(pkg);

  return (
    <div className="flex min-w-0 flex-col items-start gap-1.5">
      <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        {flag ? `${flag} ` : ""}
        {packageGameName(pkg)} · {pkg.group}
      </span>
      {scope ? (
        <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          {scope}
        </span>
      ) : null}
    </div>
  );
}
