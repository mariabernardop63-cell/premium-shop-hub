import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RecargasView } from "@/components/recargas-view";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/explorar")({
  head: () => ({
    meta: [
      { title: "Recargas — AlphaGamer" },
      {
        name: "description",
        content: "Explora recargas, gift cards e pacotes de todos os jogos na AlphaGamer.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/explorar` }],
  }),
  validateSearch: (search: Record<string, unknown>): { game?: string } =>
    typeof search["game"] === "string" ? { game: search["game"] } : {},
  component: ExplorarPage,
});

function ExplorarPage() {
  const { game } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  return (
    <RecargasView
      selectedGame={game ?? "tudo"}
      onSelectGame={(id) => {
        void navigate({ search: id === "tudo" ? {} : { game: id }, replace: true });
      }}
    />
  );
}
