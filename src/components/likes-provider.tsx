import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { deleteLike, fetchLikeRows, insertLike, type LikeTarget } from "@/lib/db";

type LikesContextValue = {
  count: (targetType: LikeTarget, targetId: string) => number;
  liked: (targetType: LikeTarget, targetId: string) => boolean;
  toggle: (targetType: LikeTarget, targetId: string) => Promise<void>;
};

const keyOf = (targetType: LikeTarget, targetId: string) => `${targetType}:${targetId}`;

const LikesContext = createContext<LikesContextValue | null>(null);

/**
 * Curtidas (corações) de produtos e contas: mantém as contagens globais e a
 * lista de o que o utilizador actual já curtiu, com actualização optimista.
 */
export function LikesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let alive = true;
    fetchLikeRows()
      .then((rows) => {
        if (!alive) return;
        const nextCounts: Record<string, number> = {};
        const nextMine: Record<string, boolean> = {};
        for (const row of rows) {
          const key = keyOf(row.target_type, row.target_id);
          nextCounts[key] = (nextCounts[key] ?? 0) + 1;
          if (user && row.user_id === user.id) nextMine[key] = true;
        }
        setCounts(nextCounts);
        setMine(nextMine);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback(
    async (targetType: LikeTarget, targetId: string) => {
      if (!user) return;
      const key = keyOf(targetType, targetId);
      const wasLiked = Boolean(mine[key]);
      setMine((prev) => ({ ...prev, [key]: !wasLiked }));
      setCounts((prev) => ({
        ...prev,
        [key]: Math.max(0, (prev[key] ?? 0) + (wasLiked ? -1 : 1)),
      }));
      const result = wasLiked
        ? await deleteLike(targetType, targetId, user.id)
        : await insertLike(targetType, targetId, user.id);
      if (!result.ok) {
        // Falhou no servidor: desfaz o optimismo.
        setMine((prev) => ({ ...prev, [key]: wasLiked }));
        setCounts((prev) => ({
          ...prev,
          [key]: Math.max(0, (prev[key] ?? 0) + (wasLiked ? 1 : -1)),
        }));
      }
    },
    [mine, user],
  );

  const value = useMemo<LikesContextValue>(
    () => ({
      count: (targetType, targetId) => counts[keyOf(targetType, targetId)] ?? 0,
      liked: (targetType, targetId) => Boolean(mine[keyOf(targetType, targetId)]),
      toggle,
    }),
    [counts, mine, toggle],
  );

  return <LikesContext.Provider value={value}>{children}</LikesContext.Provider>;
}

export function useLikes() {
  const context = useContext(LikesContext);
  if (!context) throw new Error("useLikes deve ser usado dentro de LikesProvider");
  return context;
}
