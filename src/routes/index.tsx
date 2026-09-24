import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  Beef,
  ChefHat,
  Fish,
  LogIn,
  MapPin,
  Sandwich,
  Soup,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import logoAsset from "@/assets/tio-lu-logo.jpeg.asset.json";
import regionalPlate from "@/assets/cardapio-prato-regional.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Cardápio — Comedoria do Tio Lú" },
      { name: "description", content: "Conheça os pratos regionais, especiais e sanduíches da Comedoria do Tio Lú, em Maceió." },
      { property: "og:title", content: "Cardápio — Comedoria do Tio Lú" },
      { property: "og:description", content: "Comida regional feita com sabor, tradição e gente boa na parte alta de Maceió." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MenuPage,
});

const sides = [
  "Cuscuz nordestino",
  "Macaxeira cozida",
  "Inhame",
  "Aligot de macaxeira",
  "Mousseline de inhame",
  "Nhoque de macaxeira",
];

const proteins = [
  "Charque acebolado",
  "Bife de carne de sol",
  "Guisado de frango",
  "Guisado de boi",
  "Guisado de carneiro",
  "Filé de frango grelhado",
  "Bife grelhado",
  "Calabresa acebolada",
];

const specials = [
  "Strogonoff de carne",
  "Strogonoff de frango",
  "Strogonoff de camarão",
  "Tilápia grelhada",
  "Tilápia empanada",
];

const sandwiches = [
  "X-carne de sol",
  "X-contra-filé",
  "X-frango",
  "X-tilápia",
  "X-carneiro",
  "Misto quente",
  "Hot dog",
];

const plateOptions = [
  { name: "Tradicional", detail: "1 guarnição + 1 proteína", icon: UtensilsCrossed },
  { name: "Completo", detail: "2 guarnições + 1 proteína", icon: ChefHat },
  { name: "Tio Lú", detail: "2 guarnições + 1 especial", icon: Sparkles },
];

function MenuPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
          <Link to="/" aria-label="Início" className="flex items-center gap-3">
            <img src={logoAsset.url} alt="Comedoria do Tio Lú" className="size-16 rounded-2xl object-cover shadow-lg sm:size-20" />
          </Link>
          <Button asChild variant="glass" size="sm" className="border-primary-foreground/30 bg-background/75 text-foreground backdrop-blur-md hover:bg-background">
            <Link to="/auth"><LogIn aria-hidden="true" /> Área da equipe</Link>
          </Button>
        </div>
      </header>

      <section className="relative flex min-h-[88svh] items-end overflow-hidden">
        <img
          src={regionalPlate}
          alt="Prato regional com cuscuz, macaxeira e carne de sol acebolada"
          width={1600}
          height={1000}
          className="absolute inset-0 h-full w-full object-cover object-[66%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-foreground via-foreground/80 to-foreground/10" />
        <div className="relative mx-auto w-full max-w-7xl px-5 pb-16 pt-40 sm:px-8 sm:pb-20 lg:px-10">
          <div className="max-w-2xl text-primary-foreground">
            <p className="mb-4 flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.18em] text-secondary">
              <MapPin className="size-4" aria-hidden="true" /> Parte alta de Maceió
            </p>
            <h1 className="font-display text-5xl font-bold leading-[1.02] sm:text-6xl lg:text-7xl">Comedoria do Tio Lú</h1>
            <p className="mt-5 max-w-xl text-lg font-semibold leading-relaxed text-primary-foreground/85 sm:text-xl">
              Café regional e lanches com sabor, tradição e comida feita para reunir gente boa.
            </p>
            <Button asChild variant="pos" size="touch" className="mt-8">
              <a href="#cardapio">Ver cardápio <ArrowDown aria-hidden="true" /></a>
            </Button>
          </div>
        </div>
      </section>

      <section id="cardapio" className="app-backdrop scroll-mt-6 px-5 py-16 sm:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-primary">Monte do seu jeito</p>
            <h2 className="font-display mt-2 text-4xl font-bold sm:text-5xl">Café regional</h2>
            <p className="mt-4 text-lg text-muted-foreground">Escolha o tamanho do prato e combine os sabores da casa.</p>
          </div>

          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {plateOptions.map(({ name, detail, icon: Icon }, index) => (
              <article key={name} className="glass-panel relative min-h-52 overflow-hidden rounded-2xl p-6">
                <span className="absolute right-5 top-4 font-display text-5xl font-bold text-primary/15">0{index + 1}</span>
                <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground"><Icon aria-hidden="true" /></span>
                <h3 className="font-display mt-7 text-2xl font-bold">{name}</h3>
                <p className="mt-2 font-bold text-muted-foreground">{detail}</p>
              </article>
            ))}
          </div>

          <div className="mt-16 grid gap-8 lg:grid-cols-2">
            <MenuList icon={Soup} eyebrow="Para começar" title="Guarnições" items={sides} tone="secondary" />
            <MenuList icon={Beef} eyebrow="Escolha a sua" title="Proteínas" items={proteins} tone="accent" />
          </div>
        </div>
      </section>

      <section className="bg-foreground px-5 py-16 text-primary-foreground sm:px-8 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[.8fr_1.2fr] lg:items-start">
          <div className="lg:sticky lg:top-10">
            <span className="grid size-12 place-items-center rounded-xl bg-primary"><Sparkles aria-hidden="true" /></span>
            <p className="mt-6 text-sm font-extrabold uppercase tracking-[0.18em] text-secondary">Sabores especiais</p>
            <h2 className="font-display mt-2 text-4xl font-bold sm:text-5xl">Para quando a fome pede um capricho a mais.</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {specials.map((item, index) => (
              <article key={item} className="flex min-h-28 items-center gap-4 rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 p-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/20 font-display text-lg font-bold text-secondary">{index + 1}</span>
                <div><Fish className="mb-2 size-4 text-primary" aria-hidden="true" /><h3 className="text-lg font-extrabold">{item}</h3></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-4 border-b border-border pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-accent">Lanches</p>
              <h2 className="font-display mt-2 text-4xl font-bold sm:text-5xl">Sanduíches</h2>
            </div>
            <Sandwich className="size-12 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-5 divide-y divide-border">
            {sandwiches.map((item, index) => (
              <article key={item} className="flex min-h-20 items-center gap-5 py-4">
                <span className="w-8 font-display text-lg font-bold text-primary">{String(index + 1).padStart(2, "0")}</span>
                <h3 className="text-lg font-extrabold sm:text-xl">{item}</h3>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-muted px-5 py-8 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <img src={logoAsset.url} alt="" className="size-12 rounded-xl object-cover" />
            <div><p className="font-display font-bold">Comedoria do Tio Lú</p><p className="text-sm text-muted-foreground">Café regional e lanches · Maceió, AL</p></div>
          </div>
          <p className="text-sm font-bold text-muted-foreground">Sabor · Tradição · Gente boa</p>
        </div>
      </footer>
    </main>
  );
}

function MenuList({ icon: Icon, eyebrow, title, items, tone }: {
  icon: typeof Soup;
  eyebrow: string;
  title: string;
  items: string[];
  tone: "secondary" | "accent";
}) {
  const iconClasses = tone === "secondary" ? "bg-secondary text-secondary-foreground" : "bg-accent text-accent-foreground";
  return (
    <article className="glass-panel rounded-2xl p-6 sm:p-8">
      <div className="flex items-center gap-4 border-b border-border pb-5">
        <span className={`grid size-11 place-items-center rounded-xl ${iconClasses}`}><Icon aria-hidden="true" /></span>
        <div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p><h3 className="font-display text-3xl font-bold">{title}</h3></div>
      </div>
      <ul className="mt-4 grid gap-x-6 sm:grid-cols-2">
        {items.map((item) => <li key={item} className="flex min-h-12 items-center border-b border-border/70 py-2 font-bold"><span className="mr-3 size-1.5 shrink-0 rounded-full bg-primary" />{item}</li>)}
      </ul>
    </article>
  );
}