import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/loja")({
  head: () => ({
    meta: [
      { title: "Loja — AlphaGamer" },
      {
        name: "description",
        content: "Telemóveis em stock na AlphaGamer, com entrega para todas as províncias.",
      },
    ],
  }),
  component: StoreLayout,
});

function StoreLayout() {
  return <Outlet />;
}
