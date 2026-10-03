import { createFileRoute } from "@tanstack/react-router";
import { OrderLookup } from "@/components/menu/order-tracking";

export const Route = createFileRoute("/acompanhar/")({
  head: () => ({ meta: [
    { title: "Acompanhar pedido — Comedoria do Tio Lú" },
    { name: "description", content: "Consulte a evolução do seu pedido na Comedoria do Tio Lú." },
    { property: "og:title", content: "Acompanhar pedido — Comedoria do Tio Lú" },
    { property: "og:description", content: "Veja quando seu pedido foi recebido, está em preparo ou já está pronto." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: OrderLookup,
});