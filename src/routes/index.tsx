import { createFileRoute, redirect } from "@tanstack/react-router";

// No head() here: the home route inherits title/description/og/twitter from
// __root.tsx, and ships no og:image so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  beforeLoad: () => { throw redirect({ to: "/auth" }); },
  head: () => ({ meta: [
    { title: "Comedoria do Tio Lú — Sistema de Gestão" },
    { name: "description", content: "Sistema de vendas, caixa, delivery, estoque e CMV da Comedoria do Tio Lú." },
    { property: "og:title", content: "Comedoria do Tio Lú — Sistema de Gestão" },
    { property: "og:description", content: "Sistema de vendas, caixa, delivery, estoque e CMV da Comedoria do Tio Lú." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ]}),
  component: () => null,
});
