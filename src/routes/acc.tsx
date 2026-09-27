import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/acc")({
  head: () => ({
    meta: [
      { title: "Contas — AlphaGamer" },
      {
        name: "description",
        content: "Conta de jogos à venda na AlphaGamer, com filtros por nível, ano e região.",
      },
    ],
  }),
  component: AccLayout,
});

function AccLayout() {
  return <Outlet />;
}
