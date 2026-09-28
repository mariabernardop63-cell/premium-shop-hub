import { useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

const BAR_MS = 520;
/**
 * Espera antes de revelar o esqueleto.
 *
 * Uma troca de ecrã típica resolve-se em ~15-30 ms (os módulos já estão em
 * memória). Esperar aqui significa que a maioria das navegações nunca chega a
 * mostrar esqueleto — e sem esqueleto não há troca de conteúdo a meio do
 * caminho, que era exactamente o que fazia o rodapé saltar e a tela tremer.
 */
const SKELETON_DELAY_MS = 200;
/** Mínimo de exposição: evita piscar quando a rota atrasa só uns milissegundos. */
const SKELETON_MIN_MS = 160;
/** Tecto absoluto: o esqueleto nunca fica no ecrã mais de 1,5 s. */
const SKELETON_MAX_MS = 1500;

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
    if (!visible.current) return;
    visible.current = false;
    setSkeleton(false);
  }, []);

  const showSkeleton = useCallback(
    (to: string) => {
      if (visible.current) return;
      visible.current = true;
      target.current = to;
      setSkeletonPath(to);
      skeletonAt.current = Date.now();
      setSkeleton(true);
      capTimer.current = window.setTimeout(hideSkeleton, SKELETON_MAX_MS);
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

      // Subir ao topo ANTES de o conteúdo novo entrar. O router só repõe o
      // scroll depois de renderizar (evento `onRendered`), e nesse intervalo o
      // documento já tinha encolhido — o browser restringia o scroll de 2006 px
      // para 429 px e a tela dava um salto antes de ir para o zero. Assim a
      // troca acontece sempre com os dois ecrãs no topo, num só movimento.
      // Navegações para trás (índice do histórico a diminuir) ficam de fora:
      // aí é o scroll antigo que tem de ser restaurado.
      const fromIndex = event.fromLocation?.state?.__TSR_index;
      const toIndex = event.toLocation.state?.__TSR_index;
      const isPush = fromIndex === undefined || toIndex > fromIndex;
      if (isPush && window.scrollY > 0) window.scrollTo({ top: 0, left: 0 });

      const to = event.toLocation.pathname;
      target.current = to;
      window.clearTimeout(showTimer.current);
      // Revela só se a navegação ainda estiver mesmo a decorrer quando o
      // temporizador disparar: quando já terminou (ou foi cancelada) o router
      // deixou de estar "pending" — e o esqueleto nunca chega a aparecer.
      showTimer.current = window.setTimeout(() => {
        // Outra navegação chegou entretanto, ou esta já terminou/cancelou-se.
        if (target.current !== to || router.state.status !== "pending") return;
        showSkeleton(to);
      }, SKELETON_DELAY_MS);
    });

    // `onBeforeNavigate` e a mudança de `location` acontecem no arranque da
    // navegação, muito antes do componente novo montar — esconder nesse ponto
    // matava o temporizador do esqueleto antes de ele chegar a disparar.
    // `onRendered` é o momento exacto em que o conteúdo do destino já existe.
    const unsubRendered = router.subscribe("onRendered", (event) => {
      if (!event.pathChanged || event.toLocation.pathname !== target.current) return;
      scheduleHide();
      if (booted.current) runBar();
      booted.current = true;
    });

    return () => {
      unsubBefore();
      unsubRendered();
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
    };
  }, [runBar]);

  return { bar, skeleton, skeletonPath, runId };
}
