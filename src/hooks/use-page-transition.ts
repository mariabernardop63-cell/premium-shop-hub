import { useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

const BAR_MS = 520;
/**
 * Espera antes de revelar o esqueleto.
 *
 * Uma troca de ecrã típica resolve-se em ~15-30 ms (os módulos já estão em
 * memória). Esperar aqui significa que navegações instantâneas nunca piscam
 * esqueleto.
 */
const SKELETON_DELAY_MS = 160;
/** Mínimo de exposição: evita piscar quando a rota atrasa só uns milissegundos. */
const SKELETON_MIN_MS = 180;
/**
 * Tecto absoluto de segurança apenas para falhas reais de rede/erro:
 * em navegação normal o esqueleto só sai quando a rota de destino renderizar.
 */
const SKELETON_MAX_MS = 15_000;

function normalizePath(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

export function usePageTransition() {
  const router = useRouter();
  const [bar, setBar] = useState(false);
  const [skeleton, setSkeleton] = useState(false);
  /** Rota de destino — é ela que o esqueleto desenha, não a rota que está a sair. */
  const [skeletonPath, setSkeletonPath] = useState("/");
  const [runId, setRunId] = useState(0);

  const barTimer = useRef<number | undefined>(undefined);
  const showTimer = useRef<number | undefined>(undefined);
  const hideTimer = useRef<number | undefined>(undefined);
  const capTimer = useRef<number | undefined>(undefined);
  const resolveRaf = useRef<number | undefined>(undefined);
  const skeletonAt = useRef(0);
  const visible = useRef(false);
  const booted = useRef(false);
  const target = useRef("/");

  const runBar = useCallback((holdMs = BAR_MS) => {
    window.clearTimeout(barTimer.current);
    setRunId((value) => value + 1);
    setBar(true);
    barTimer.current = window.setTimeout(() => setBar(false), holdMs);
  }, []);

  const hideSkeleton = useCallback(() => {
    window.clearTimeout(showTimer.current);
    window.clearTimeout(hideTimer.current);
    window.clearTimeout(capTimer.current);
    if (resolveRaf.current !== undefined) {
      window.cancelAnimationFrame(resolveRaf.current);
      resolveRaf.current = undefined;
    }
    if (!visible.current) return;
    visible.current = false;
    setSkeleton(false);
  }, []);

  const showSkeleton = useCallback(
    (to: string) => {
      const normalized = normalizePath(to);
      target.current = normalized;
      setSkeletonPath(normalized);
      window.clearTimeout(capTimer.current);
      capTimer.current = window.setTimeout(hideSkeleton, SKELETON_MAX_MS);

      if (!visible.current) {
        visible.current = true;
        skeletonAt.current = Date.now();
        setSkeleton(true);
      }
    },
    [hideSkeleton],
  );

  const scheduleHide = useCallback(() => {
    window.clearTimeout(showTimer.current);
    if (!visible.current) return;
    const wait = Math.max(0, SKELETON_MIN_MS - (Date.now() - skeletonAt.current));
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(hideSkeleton, wait);
  }, [hideSkeleton]);

  useEffect(() => {
    const unsubBefore = router.subscribe("onBeforeNavigate", (event) => {
      if (!event.pathChanged) return;
      runBar();

      // Subir ao topo ANTES de o conteúdo novo entrar para que a troca
      // aconteça sem saltos de scroll. Em navegação "voltar", preserva o scroll.
      const fromIndex = event.fromLocation?.state?.__TSR_index;
      const toIndex = event.toLocation.state?.__TSR_index;
      const isPush = fromIndex === undefined || toIndex > fromIndex;
      if (isPush && window.scrollY > 0) window.scrollTo({ top: 0, left: 0 });

      const to = normalizePath(event.toLocation.pathname);
      target.current = to;
      window.clearTimeout(showTimer.current);
      window.clearTimeout(hideTimer.current);
      if (resolveRaf.current !== undefined) {
        window.cancelAnimationFrame(resolveRaf.current);
        resolveRaf.current = undefined;
      }

      // Se o esqueleto já estiver visível, troca imediatamente para o desenho
      // da nova rota de destino em vez de mostrar detalhes da rota anterior.
      if (visible.current) {
        showSkeleton(to);
        return;
      }

      showTimer.current = window.setTimeout(() => {
        if (target.current !== to || router.state.status !== "pending") return;
        showSkeleton(to);
      }, SKELETON_DELAY_MS);
    });

    const unsubRendered = router.subscribe("onRendered", (event) => {
      const renderedPath = normalizePath(event.toLocation.pathname);
      if (renderedPath !== target.current) return;
      scheduleHide();
      if (booted.current && event.pathChanged) runBar();
      booted.current = true;
    });

    // Segurança adicional: quando a rota fica "idle" no destino exacto,
    // aguarda dois frames de pintura para garantir que o ecrã novo já apareceu.
    const unsubResolved = router.subscribe("onResolved", () => {
      const currentPath = normalizePath(router.state.location.pathname);
      if (currentPath !== target.current || router.state.status !== "idle") return;
      if (resolveRaf.current !== undefined) window.cancelAnimationFrame(resolveRaf.current);
      resolveRaf.current = window.requestAnimationFrame(() => {
        resolveRaf.current = window.requestAnimationFrame(() => {
          resolveRaf.current = undefined;
          if (
            normalizePath(router.state.location.pathname) === target.current &&
            router.state.status === "idle"
          ) {
            scheduleHide();
          }
        });
      });
    });

    return () => {
      unsubBefore();
      unsubRendered();
      unsubResolved();
    };
  }, [router, runBar, showSkeleton, scheduleHide]);

  // Primeira pintura: a barra acompanha o carregamento do documento.
  useEffect(() => {
    runBar();
    return () => {
      window.clearTimeout(barTimer.current);
      window.clearTimeout(showTimer.current);
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(capTimer.current);
      if (resolveRaf.current !== undefined) window.cancelAnimationFrame(resolveRaf.current);
    };
  }, [runBar]);

  return { bar, skeleton, skeletonPath, runId };
}
