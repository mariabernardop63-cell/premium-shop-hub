import { useEffect, useMemo, useRef, useState } from "react";
import { useChrome } from "@/components/chrome-context";
import { useCatalog } from "@/components/catalog-provider";
import { LikeButton } from "@/components/like-button";

const SLIDE_MS = 6000;
const SWIPE_PX = 48;
const SLIDE_STYLE = "transform 600ms cubic-bezier(0.32, 0.72, 0, 1)";

export function FeaturedAccounts() {
  const { openCheckout } = useChrome();
  const { featured } = useCatalog();
  const accounts = featured;
  const count = accounts.length;
  const slides = useMemo(
    () =>
      count === 0
        ? []
        : [
            ...(accounts[count - 1] ? [accounts[count - 1]!] : []),
            ...accounts,
            ...(accounts[0] ? [accounts[0]] : []),
          ],
    [accounts, count],
  );
  const last = count;
  const top = count + 1;
  const [index, setIndex] = useState(1);
  const [animate, setAnimate] = useState(true);
  const [drag, setDrag] = useState(0);
  const startX = useRef(0);
  const startY = useRef(0);
  const axis = useRef<"x" | "y" | null>(null);

  useEffect(() => {
    if (count > 1) setIndex(1);
  }, [count]);

  useEffect(() => {
    const timer = setTimeout(() => setIndex((current) => current + 1), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [index]);

  useEffect(() => {
    if (animate) return;
    const frame = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(frame);
  }, [animate]);

  const onTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    if (!touch) return;
    startX.current = touch.clientX;
    startY.current = touch.clientY;
    axis.current = null;
  };

  const onTouchMove = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    if (!touch) return;
    const dx = touch.clientX - startX.current;
    const dy = touch.clientY - startY.current;
    if (!axis.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      axis.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }
    if (axis.current === "x") setDrag(dx);
  };

  const onTouchEnd = () => {
    const offset = drag;
    axis.current = null;
    setDrag(0);
    if (offset <= -SWIPE_PX) setIndex((current) => current + 1);
    else if (offset >= SWIPE_PX) setIndex((current) => current - 1);
  };

  const handleSlideEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    if (event.propertyName !== "transform") return;
    if (index === 0) {
      setAnimate(false);
      setIndex(last);
    } else if (index === top) {
      setAnimate(false);
      setIndex(1);
    }
  };

  if (count === 0) return null;

  const active = index === 0 ? count - 1 : index === top ? 0 : index - 1;

  return (
    <div className="min-w-0 select-none">
      <div
        aria-roledescription="carrossel"
        aria-label="Contas em destaque"
        className="relative overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <div
          className="flex"
          onTransitionEnd={handleSlideEnd}
          style={{
            transform: `translateX(calc(${-index * 100}% + ${drag}px))`,
            transition: animate && axis.current !== "x" ? SLIDE_STYLE : "none",
          }}
        >
          {slides.map((account, position) => (
            <article key={`${account.id}-${position}`} className="w-full shrink-0 grow-0">
              <div className="relative">
                <img
                  src={account.cardImage || account.image}
                  alt={`${account.name}, conta ${account.gameLabel} em destaque`}
                  draggable={false}
                  className="aspect-[50/23] w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-md bg-primary px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-primary-foreground">
                  Em destaque
                </span>
                <span className="absolute right-3 top-3 rounded-md bg-black/70 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-white backdrop-blur">
                  {account.gameLabel}
                </span>
              </div>
              <div className="p-5">
                <h3 className="break-words font-display text-xl font-semibold leading-snug line-clamp-2">
                  {account.name}
                </h3>
                <p className="font-mono text-xs text-muted-foreground">{account.summary}</p>
                <div className="mt-5 flex items-end justify-between gap-3">
                  <p className="font-display text-2xl font-bold">{account.price}</p>
                  <span className="flex items-center gap-2">
                    <LikeButton targetType="acc" targetId={account.id} />
                    <button
                      type="button"
                      onClick={() =>
                        openCheckout({
                          kind: "account",
                          id: account.id,
                          name: account.name,
                          price: account.price,
                          image: account.cardImage || account.image,
                          subtitle: account.gameLabel,
                          detail: account.summary,
                        })
                      }
                      className="rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      Comprar
                    </button>
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-2">
        {accounts.map((account, position) => (
          <button
            key={account.id}
            type="button"
            onClick={() => setIndex(position + 1)}
            aria-label={`Ver ${account.name}`}
            aria-current={active === position}
            className={`h-1.5 rounded-full transition-all ${
              active === position ? "w-6 bg-primary" : "w-1.5 bg-border hover:bg-muted-foreground"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
