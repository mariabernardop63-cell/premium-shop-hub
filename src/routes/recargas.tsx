import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RecargasView } from "@/components/recargas-view";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/recargas")({
  head: () => ({
    meta: [
      { title: "Recargas — AlphaGamer" },
      {
        name: "description",
        content:
          "Recargas e gift cards oficiais de Free Fire África, PUBG Mobile, Roblox, Call of Duty, Fortnite e eFootball na AlphaGamer.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/recargas` }],
  }),
  validateSearch: (search: Record<string, unknown>): { game?: string } =>
    typeof search["game"] === "string" ? { game: search["game"] } : {},
  component: RecargasPage,
});

function RecargasPage() {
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
