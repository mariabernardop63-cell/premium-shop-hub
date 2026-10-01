import { createContext, useContext } from "react";
import type { CheckoutItem } from "@/lib/checkout";

export type AuthMode = "signin" | "signup" | "reset";

export type ChromeContextValue = {
  openChat: (message?: string) => void;
  openGroupChat: () => void;
  openCheckout: (item: CheckoutItem) => void;
  openProfile: () => void;
  startAuth: (mode?: AuthMode) => void;
  requireAuth: (action?: () => void) => boolean;
  setBuyBar: (visible: boolean) => void;
};

export const ChromeContext = createContext<ChromeContextValue | null>(null);

export function useChrome() {
  const context = useContext(ChromeContext);
  if (!context) throw new Error("useChrome precisa estar dentro de <SiteChrome>");
  return context;
}
