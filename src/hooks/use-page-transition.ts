import { useRouter, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

const BAR_MS = 520;
/** Duração mínima do esqueleto: cobre o primeiro instante sem "piscar". */
const SKELETON_MIN_MS = 180;
/** Tecto absoluto: o esqueleto nunca fica no ecrã mais de 1,2s. */
const SKELETON_MAX_MS = 1200;

/**
 * Rotas já abertas nesta sessão. Os dados do catálogo são estáticos e o módulo
 * já está em memória, pelo que voltar a uma rota visitada é instantâneo — não
 * faz sentido voltar a mostrar esqueleto.
 */
const visited = new Set<string>();

export function usePageTransition() {
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [bar, setBar] = useState(false);
  const [skeleton, setSkeleton] = useState(false);
  const [runId, setRunId] = useState(0);

  const barTimer = useRef<number | undefined>(undefined);
  const hideTimer = useRef<number | undefined>(undefined);
  const capTimer = useRef<number | undefined>(undefined);
  const skeletonAt = useRef(0);
  const visible = useRef(false);
  const booted = useRef(false);

  const runBar = useCallback((holdMs = BAR_MS) => {
    window.clearTimeout(barTimer.current);
    setRunId((value) => value + 1);
    setBar(true);
    barTimer.current = window.setTimeout(() => setBar(false), holdMs);
  }, []);

  const hideSkeleton = useCallback(() => {
    window.clearTimeout(hideTimer.current);
    window.clearTimeout(capTimer.current);
    if (!visible.current) return;
    visible.current = false;
    setSkeleton(false);
  }, []);

  const showSkeleton = useCallback(() => {
    if (visible.current) return;
    visible.current = true;
    skeletonAt.current = Date.now();
    setSkeleton(true);
    // Tecto: mesmo que a rota demore, sai ao fim de 1,2s.
    capTimer.current = window.setTimeout(hideSkeleton, SKELETON_MAX_MS);
  }, [hideSkeleton]);

  const scheduleHide = useCallback(() => {
    if (!visible.current) return;
    const wait = Math.max(0, SKELETON_MIN_MS - (Date.now() - skeletonAt.current));
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(hideSkeleton, wait);
  }, [hideSkeleton]);

  // A rota actual conta como visitada.
  useEffect(() => {
    visited.add(pathname);
  }, [pathname]);

  // O clique dispara onBeforeNavigate ANTES de a rota carregar: é aqui que o
  // esqueleto aparece, no mesmo instante, para o destino pedido. Rotas já
  // visitadas não precisam dele (o conteúdo entra de imediato).
  useEffect(() => {
    const unsubscribe = router.subscribe("onBeforeNavigate", (event) => {
      const target = event.toLocation.pathname;
      if (!event.pathChanged) return;
      runBar();
      if (!visited.has(target)) showSkeleton();
    });
    return unsubscribe;
  }, [router, runBar, showSkeleton]);

  // Rota comprometida: o conteúdo novo já está montado — sai o esqueleto.
  useEffect(() => {
    scheduleHide();
    if (booted.current) runBar();
    booted.current = true;
  }, [pathname, scheduleHide, runBar]);

  // Primeira pintura: a barra acompanha o carregamento do documento.
  useEffect(() => {
    runBar();
    return () => {
      window.clearTimeout(barTimer.current);
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(capTimer.current);
    };
  }, [runBar]);

  return { bar, skeleton, runId };
}
