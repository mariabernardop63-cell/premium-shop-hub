import type { ReactNode } from "react";

export function BuyBar({
  eyebrow,
  price,
  children,
}: {
  eyebrow: string;
  price: string;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 shadow-[0_-8px_30px_rgba(0,0,0,0.35)] backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 lg:px-10 xl:px-12">
        <div className="min-w-0">
          <p className="truncate font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {eyebrow}
          </p>
          <p className="font-display text-xl font-bold sm:text-2xl">{price}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">{children}</div>
      </div>
    </div>
  );
}
