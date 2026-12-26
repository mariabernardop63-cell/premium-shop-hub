import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CheckoutItem } from "@/lib/checkout";
import { parseMT } from "@/lib/format";

export const CART_STORAGE_KEY = "ag_home_cart_v1";

export type CartEntry = {
  item: CheckoutItem;
  qty: number;
};

export type CurrencyIconAsset = {
  src: string;
  alt: string;
  cover?: boolean;
  darkBadge?: boolean;
  indigoBadge?: boolean;
};

export function currencyIconForGame(gameId?: string): CurrencyIconAsset {
  switch (gameId) {
    case "pubg":
      return { src: "/icons/pubg-uc.png", alt: "UC PUBG Mobile", cover: true };
    case "roblox":
      return { src: "/icons/roblox-robux.png", alt: "Robux Roblox" };
    case "efootball":
      return { src: "/icons/efootball-coin.png", alt: "Moedas eFootball" };
    case "codm":
      return { src: "/logos/cod.svg", alt: "Call of Duty Mobile CP", darkBadge: true };
    case "fortnite":
      return { src: "/logos/fortnite.svg", alt: "Fortnite V-Bucks", indigoBadge: true };
    case "apple":
      return { src: "/logos/apple.svg", alt: "Apple Gift Card" };
    case "google-play":
      return { src: "/logos/google-play.svg", alt: "Google Play Gift Card" };
    case "playstation":
      return { src: "/logos/playstation.svg", alt: "PlayStation PSN", darkBadge: true };
    case "steam":
      return { src: "/logos/steam.svg", alt: "Steam Wallet" };
    case "spotify":
      return { src: "/logos/spotify.svg", alt: "Spotify Premium" };
    case "netflix":
      return { src: "/logos/netflix.svg", alt: "Netflix" };
    case "free-fire":
    case "free-fire-br":
    default:
      return { src: "/icons/ff-diamond.png", alt: "Diamantes Free Fire" };
  }
}

export function useCart() {
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const addedTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setCart(
            parsed.filter(
              (entry): entry is CartEntry =>
                typeof entry === "object" &&
                entry !== null &&
                typeof (entry as CartEntry).qty === "number" &&
                (entry as CartEntry).qty > 0 &&
                typeof (entry as CartEntry).item?.id === "string",
            ),
          );
        }
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
    return () => window.clearTimeout(addedTimerRef.current);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart, hydrated]);

  const cartCount = useMemo(() => cart.reduce((sum, entry) => sum + entry.qty, 0), [cart]);
  const cartTotal = useMemo(
    () => cart.reduce((sum, entry) => sum + parseMT(entry.item.price) * entry.qty, 0),
    [cart],
  );

  const addToCart = useCallback((item: CheckoutItem) => {
    setCart((prev) => {
      const existing = prev.find((entry) => entry.item.id === item.id);
      if (existing) {
        return prev.map((entry) =>
          entry.item.id === item.id ? { ...entry, qty: Math.min(20, entry.qty + 1) } : entry,
        );
      }
      return [...prev, { item, qty: 1 }];
    });
    setRecentlyAddedId(item.id);
    window.clearTimeout(addedTimerRef.current);
    addedTimerRef.current = window.setTimeout(() => setRecentlyAddedId(null), 1400);
  }, []);

  const updateCartQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((entry) => (entry.item.id === id ? { ...entry, qty: entry.qty + delta } : entry))
        .filter((entry) => entry.qty > 0),
    );
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((entry) => entry.item.id !== id));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  return {
    cart,
    cartCount,
    cartTotal,
    recentlyAddedId,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
  };
}
