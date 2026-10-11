import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { OrderingMenu } from "@/components/menu/ordering-menu";
import { getPublicMenu } from "@/lib/ordering.functions";

const menuQuery = queryOptions({ queryKey: ["public-menu"], queryFn: () => getPublicMenu(), staleTime: 60_000 });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Cardápio — Comedoria do Tio Lú" },
      { name: "description", content: "Peça café regional, lanches, salgados, bebidas e sobremesas da Comedoria do Tio Lú, em Maceió." },
      { property: "og:title", content: "Cardápio — Comedoria do Tio Lú" },
      { property: "og:description", content: "Comida regional feita com sabor, tradição e gente boa na parte alta de Maceió." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery),
  errorComponent: () => <div className="grid min-h-screen place-items-center bg-background p-6 text-center"><div><h1 className="font-display text-3xl font-bold">O cardápio não carregou</h1><p className="mt-2 text-muted-foreground">Atualize a página para tentar novamente.</p></div></div>,
  notFoundComponent: () => <div className="grid min-h-screen place-items-center bg-background font-bold">Cardápio não encontrado.</div>,
  component: MenuPage,
});

function MenuPage() {
  const { data } = useSuspenseQuery(menuQuery);
  return <OrderingMenu data={data} />;
}