import { createFileRoute } from "@tanstack/react-router";
import { OrderTracking } from "@/components/menu/order-tracking";

export const Route = createFileRoute("/acompanhar/$token")({
  head: () => ({ meta: [
    { title: "Status do pedido — Comedoria do Tio Lú" },
    { name: "description", content: "Acompanhe em tempo real a evolução do seu pedido." },
    { property: "og:title", content: "Status do pedido — Comedoria do Tio Lú" },
    { property: "og:description", content: "Acompanhe em tempo real a evolução do seu pedido na Comedoria do Tio Lú." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TrackingPage,
});

function TrackingPage() {
  const { token } = Route.useParams();
  return <OrderTracking token={token}/>;
}