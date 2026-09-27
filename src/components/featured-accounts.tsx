import { useEffect, useRef, useState } from "react";
import { useChrome } from "@/components/chrome-context";

const accounts = [
  {
    image: "/acc-1111.jpg",
    game: "Free Fire",
    name: "ACC 1111",
    detail: "conta Free Fire · pronta a jogar",
    price: "500 MT",
  },
  {
    image: "/acc-1600.jpg",
    game: "PUBG Mobile",
    name: "ACC 2222",
    detail: "PUBG Mobile · nível 72",
    price: "1600 MT",
  },
  {
    image: "/acc-3.jpg",
    game: "Free Fire",
    name: "ACC 3333",
    detail: "conta Free Fire · pronta a jogar",
    price: "950 MT",
  },
];

const COUNT = accounts.length;
const FIRST = 1;
const LAST = COUNT;
const TOP = COUNT + 1;
const SLIDES = [accounts[COUNT - 1]!, ...accounts, accounts[0]!];

const SLIDE_MS = 6000;
const SWIPE_PX = 48;
const SLIDE_STYLE = "transform 600ms cubic-bezier(0.32, 0.72, 0, 1)";

export function FeaturedAccounts() {
  const { openChat } = useChrome();
  const [index, setIndex] = useState(FIRST);
  const [animate, setAnimate] = useState(true);
  const [drag, setDrag] = useState(0);
  const startX = useRef(0);
  const startY = useRef(0);
  const axis = useRef<"x" | "y" | null>(null);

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
      setIndex(LAST);
    } else if (index === TOP) {
      setAnimate(false);
      setIndex(FIRST);
    }
  };

  const active = index === 0 ? COUNT - 1 : index === TOP ? 0 : index - 1;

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
          {SLIDES.map((account, position) => (
            <article key={`${account.name}-${position}`} className="w-full shrink-0 grow-0">
              <div className="relative">
                <img
                  src={account.image}
                  alt={`${account.name}, conta ${account.game} em destaque`}
                  draggable={false}
                  className="aspect-[50/23] w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-md bg-primary px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-primary-foreground">
                  Em destaque
                </span>
                <span className="absolute right-3 top-3 rounded-md bg-black/70 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-white backdrop-blur">
                  {account.game}
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-display text-xl font-semibold">{account.name}</h3>
                <p className="font-mono text-xs text-muted-foreground">{account.detail}</p>
                <div className="mt-5 flex items-end justify-between gap-3">
                  <p className="font-display text-2xl font-bold">{account.price}</p>
                  <button
                    type="button"
                    onClick={() => openChat()}
                    className="rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    Comprar
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-2">
        {accounts.map((account, position) => (
          <button
            key={account.name}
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
