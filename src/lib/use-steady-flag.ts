import { useEffect, useState } from "react";

export function useSteadyFlag(active: boolean, delayMs = 1500): boolean {
  const [steady, setSteady] = useState(false);

  useEffect(() => {
    if (!active) {
      setSteady(false);
      return;
    }
    const timer = window.setTimeout(() => setSteady(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);

  return steady;
}
