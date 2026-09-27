/**
 * Navegação SPA antes de o React hidratar.
 *
 * O clique é apanhado por um <script> inline no <head> (src/routes/__root.tsx),
 * que corre desde a primeira-parse do HTML — muito antes do bundle carregar.
 * Esse script:
 *   1. enquanto <html> ainda não tem data-app-ready, cancela a navegação
 *      nativa do browser (que causava um reload a sério, sem barra/esqueleto);
 *   2. guarda o URL pendente em window.__agPendingNav;
 *   3. entrega-o por aqui (window.__agDeliver) assim que a app estiver pronta.
 * Se a app nunca arrancar (JS falha), o próprio script navega ao fim de 4s.
 */
type MinimalRouter = { history: { push: (href: string) => void } };

type EarlyGlobals = {
  __agDeliver?: (href: string) => void;
  __agNav?: () => string | null;
  __agPendingNav?: string | null;
};

const globals = () => window as unknown as EarlyGlobals;

export function setNavigationDeliverer(router: MinimalRouter) {
  if (typeof window === "undefined") return;
  globals().__agDeliver = (href) => router.history.push(href);
}

/** Entrega o clique que ficou pendente enquanto a app carregava. */
export function flushPendingNavigation() {
  if (typeof window === "undefined") return;
  const pending = globals().__agNav?.() ?? globals().__agPendingNav ?? null;
  if (!pending) return;
  globals().__agPendingNav = null;
  globals().__agDeliver?.(pending);
}
