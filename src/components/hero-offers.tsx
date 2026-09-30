import { useEffect, useMemo, useState } from "react";
import { useChrome } from "@/components/chrome-context";
import { gameById, packageGameName, packages, type Pkg } from "@/lib/catalog";
import { cn } from "@/lib/utils";

const OFFER_IDS = ["ff-100", "ff-210", "ef-300"];
const SLIDE_MS = 5000;

export function HeroOffers() {
  const { openCheckout } = useChrome();
  const offers = useMemo(
    () =>
      OFFER_IDS.map((id) => packages.find((item) => item.id === id)).filter((item): item is Pkg =>
        Boolean(item),
      ),
    [],
  );
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined" || offers.length < 2) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const timer = window.setTimeout(
      () => setIndex((value) => (value + 1) % offers.length),
      SLIDE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [index, offers.length]);

  const buy = (pkg: Pkg) => {
    openCheckout({
      kind: "recharge",
      id: pkg.id,
      name: pkg.name,
      price: pkg.price,
      subtitle: gameById(pkg.game)?.name ?? pkg.detail,
      detail: pkg.detail,
      gameId: pkg.game,
      group: pkg.group,
    });
  };

  return (
    <div className="mt-7 md:hidden">
      <div className="overflow-hidden rounded-2xl border border-white/12 bg-white/[0.06] shadow-[0_18px_44px_-26px_rgba(0,0,0,0.95)] backdrop-blur-md">
        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}
        >
          {offers.map((pkg) => (
            <Slide key={pkg.id} pkg={pkg} onBuy={() => buy(pkg)} />
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-2">
        {offers.map((pkg, position) => (
          <button
            key={pkg.id}
            type="button"
            onClick={() => setIndex(position)}
            aria-label={`Ver ${pkg.name}`}
            aria-current={position === index}
            className={cn(
              "h-1.5 rounded-full transition-all duration-300",
              position === index ? "w-6 bg-primary" : "w-1.5 bg-white/25 hover:bg-white/45",
            )}
          />
        ))}
      </div>
    </div>
  );
}

function Slide({ pkg, onBuy }: { pkg: Pkg; onBuy: () => void }) {
  const game = gameById(pkg.game);
  const Icon = pkg.icon;

  return (
    <div className="flex w-full shrink-0 items-center gap-2.5 p-3">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#0e1a22] ring-1 ring-white/10 min-[360px]:size-14">
        {game?.logo ? (
          <img
            src={game.logo}
            alt=""
            aria-hidden="true"
            className={cn("w-auto object-contain", game.logoClass ?? "h-8")}
          />
        ) : (
          <Icon size={22} className="text-accent" aria-hidden="true" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate font-mono text-[9.5px] uppercase tracking-widest text-accent">
          {packageGameName(pkg)}
        </p>
        <p className="truncate font-display text-sm font-semibold text-white">{pkg.name}</p>
        <p className="hidden text-[11px] leading-snug text-hero-muted line-clamp-2 min-[360px]:block">
          {pkg.detail}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <p className="font-display text-lg font-bold leading-none text-primary">{pkg.price}</p>
        <button
          type="button"
          onClick={onBuy}
          className="rounded-md bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Comprar
        </button>
      </div>
    </div>
  );
}
