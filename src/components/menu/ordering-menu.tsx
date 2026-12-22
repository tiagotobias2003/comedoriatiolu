import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bike, Check, ChevronRight, ClipboardList, LogIn, MessageCircle, Minus, Plus, ShoppingBasket, Store, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { MyPromotionCoupons } from "@/components/menu/my-promotion-coupons";
import { quotePromotionCoupon } from "@/lib/promotions.functions";
import { createPublicOrder } from "@/lib/ordering.functions";
import { PlateCartSelection } from "@/components/menu/plate-cart-selection";
import { additionalMenuCategories, plateCartSelection } from "@/lib/menu-categories";
import { extrasForCategory } from "@/lib/extra-rules";
import { ReviewInvite } from "@/components/menu/review-invite";
import { saveTrackedOrder } from "@/components/menu/order-tracking";
import { OrderingHoursStatus, useOrderingHours } from "@/components/menu/ordering-hours-status";
import { assertOrderingOpen } from "@/lib/ordering-hours";
import logoAsset from "@/assets/tio-lu-logo.png.asset.json";
import coverImage from "@/assets/cardapio-capa-regional.jpg";
import cuscuzImage from "@/assets/cardapio-mosaico-cuscuz.jpg";
import macaxeiraImage from "@/assets/cardapio-mosaico-macaxeira.jpg";

type MenuData = {
  units:Array<{id:string;name:string;neighborhood:string;address:string;phone:string}>;
  items: Array<{ id: string; slug: string; name: string; description: string; image_url: string | null; image_src: string | null; category: string; price_cents: number; included_sides: number; protein_group: string; available: boolean; display_order: number; featured: boolean }>;
  options: Array<{ id: string; slug: string; name: string; description: string; image_url: string | null; image_src: string | null; option_group: string; price_cents: number; available: boolean; display_order: number }>;
  extras: Array<{ id: string; slug: string; name: string; description: string; image_url: string | null; image_src: string | null; price_cents: number; available: boolean; display_order: number; applies_to: string }>;
  neighborhoods: Array<{ id: string; name: string; fee_cents: number; available: boolean; display_order: number }>;
};

type CartItem = { key: string; menuItemId: string; name: string; quantity: number; priceCents: number; selectionIds: string[]; extras: Array<{id:string;quantity:number}>; selectionNames: string[]; notes: string };
type MenuItem = MenuData["items"][number];
type ExtraItem = MenuData["extras"][number];

const money = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);

function RestaurantContactButton() {
  return <Button asChild variant="outline" size="touch" className="shrink-0"><a href="https://wa.me/5582988020681" target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true"/>Fale conosco</a></Button>;
}

export function OrderingMenu({ data }: { data: MenuData }) {
  const hours = useOrderingHours();
  const [hoursError, setHoursError] = useState("");
  const [table,setTable]=useState<{id:string;label:string;unit_id:string|null}|null>(null);
  useEffect(()=>{const id=new URLSearchParams(window.location.search).get("mesa");if(!id||!/^[0-9a-f-]{36}$/i.test(id))return;void supabase.from("restaurant_tables").select("id,label,unit_id").eq("id",id).eq("active",true).maybeSingle().then(({data})=>{if(data)setTable(data);});},[]);
  const [signedIn,setSignedIn]=useState(false);
  const [savedPhone,setSavedPhone]=useState("");
  useEffect(()=>{void supabase.auth.getUser().then(async({data})=>{setSignedIn(Boolean(data.user));if(data.user){const {data:p}=await supabase.from("profiles").select("phone").eq("id",data.user.id).maybeSingle();if(p?.phone)setSavedPhone(p.phone);}});},[]);
  const [sandwichBuilder, setSandwichBuilder] = useState<MenuItem | null>(null);
  const [plateQuantities, setPlateQuantities] = useState<Record<string,number>>({});
  const [plateNotes, setPlateNotes] = useState("");
  const [extraQuantities, setExtraQuantities] = useState<Record<string,number>>({});
  const [extraPicker, setExtraPicker] = useState<ExtraItem | null>(null);
  const [itemNotes, setItemNotes] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">("pickup");
  const [neighborhoodId, setNeighborhoodId] = useState("");
  const [customerName, setCustomerName] = useState(''), [customerPhone, setCustomerPhone] = useState('');
  const [couponInput, setCouponInput] = useState(''), [appliedCode, setAppliedCode] = useState('');
  const quoteCoupon = useServerFn(quotePromotionCoupon);
  const [payment, setPayment] = useState("pix");
  const [confirmed, setConfirmed] = useState<{ orderNumber: number; totalCents: number; token: string } | null>(null);
  const createOrder = useServerFn(createPublicOrder);
  const orderMutation = useMutation({ mutationFn: createOrder, onSuccess: (result) => { saveTrackedOrder({ token: result.token, orderNumber: result.orderNumber, savedAt: new Date().toISOString() }); setConfirmed(result); setCart([]); setPlateQuantities({}); setPlateNotes(""); setCheckout(false); setCartOpen(false); setCouponInput(""); setAppliedCode(""); } });

  const sides = data.options.filter((option) => option.option_group === "side");
  const plate = data.items.find((item) => item.category === "prato");
  const proteins = data.options.filter((option) => option.option_group === "regular_protein" || option.option_group === "special_protein");
  const sandwiches = data.items.filter((item) => item.category === "sanduiche");
  const sandwichExtras = extrasForCategory(data.extras, "sanduiche");
  const highlights = data.items.filter((item) => item.category === "combo" || item.featured);
  const plateSelection = plateCartSelection(data.options, plateQuantities);
  const plateTotal = plate && plateSelection.count ? plate.price_cents + plateSelection.totalCents : 0;
  const subtotal = cart.reduce((sum, item) => sum + item.priceCents * item.quantity, 0) + plateTotal;
  const deliveryFee = fulfillment === "delivery" ? data.neighborhoods.find((item) => item.id === neighborhoodId)?.fee_cents ?? 0 : 0;
  const coupon = useQuery({ queryKey: ['coupon-quote', appliedCode, customerName, customerPhone || savedPhone, subtotal], queryFn: () => quoteCoupon({ data: { code: appliedCode, name: customerName, phone: customerPhone || savedPhone, subtotal } }), enabled: !!appliedCode, retry: false, staleTime: 0 });
  const discount = appliedCode && coupon.isSuccess ? coupon.data.discountCents : 0;
  const total = subtotal + deliveryFee - discount;
  const couponUnready = !!couponInput.trim() && (appliedCode !== couponInput.trim().toUpperCase() || !coupon.isSuccess || coupon.isFetching);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0) + plateSelection.count;

  function addItem(item: MenuItem, selectionIds: string[] = [], selectionNames: string[] = [], notes = "", extras: Array<{id:string;quantity:number}> = []) {
    const extrasPrice=extras.reduce((sum,entry)=>sum+(data.extras.find((extra)=>extra.id===entry.id)?.price_cents??0)*entry.quantity,0);
    const optionsPrice=selectionIds.reduce((sum,id)=>sum+(data.options.find((option)=>option.id===id)?.price_cents??0),0);
    const key = `${item.id}-${selectionIds.join("-")}-${extras.map((entry)=>`${entry.id}:${entry.quantity}`).join("-")}-${notes}`;
    setCart((current) => {
      const existing = current.find((entry) => entry.key === key);
      if (existing) return current.map((entry) => entry.key === key ? { ...entry, quantity: entry.quantity + 1 } : entry);
      return [...current, { key, menuItemId: item.id, name: item.name, quantity: 1, priceCents: item.price_cents+extrasPrice+optionsPrice, selectionIds, extras, selectionNames, notes }];
    });
    setCartOpen(true);
  }

  function openSandwichBuilder(item:MenuItem){setSandwichBuilder(item);setExtraQuantities({});setItemNotes("");}

  function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { assertOrderingOpen(); } catch (error) { setHoursError(error instanceof Error ? error.message : "Restaurante fechado."); return; }
    setHoursError("");
    const form = new FormData(event.currentTarget);
    const changeText = String(form.get("changeFor") ?? "").replace(/[^0-9,]/g, "").replace(",", ".");
    orderMutation.mutate({ data: {
      couponCode: appliedCode || null,
      tableId:table?.id??null,
      customerName: String(form.get("customerName") ?? ""), customerPhone: String(form.get("customerPhone") ?? ""),
      fulfillmentType: fulfillment, neighborhoodId: fulfillment === "delivery" ? neighborhoodId : null,
      address: fulfillment === "delivery" ? String(form.get("address") ?? "") : null,
      addressNumber: fulfillment === "delivery" ? String(form.get("addressNumber") ?? "") : null,
      addressComplement: fulfillment === "delivery" ? String(form.get("addressComplement") ?? "") : null,
      paymentMethod: payment as "pix" | "cash" | "debit_card" | "credit_card" | "digital_wallet",
      changeForCents: payment === "cash" && changeText ? Math.round(Number(changeText) * 100) : null,
      notes: String(form.get("orderNotes") ?? ""),
      items: [...(plate && plateSelection.count ? [{ menuItemId: plate.id, quantity: 1, selectionIds: plateSelection.selectionIds, extras: [], notes: plateNotes }] : []), ...cart.map((item) => ({ menuItemId: item.menuItemId, quantity: item.quantity, selectionIds: item.selectionIds, extras:item.extras, notes: item.notes }))],
    } });
  }

  return <main className="menu-theme min-h-screen bg-background font-menu-body text-foreground">
    <header className="fixed inset-x-0 top-0 z-40 border-b border-primary-foreground/10 bg-primary/95 text-primary-foreground backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-8">
        <Link to="/" className="flex items-center gap-3"><img src={logoAsset.url} alt="Comedoria do Tio Lú" className="size-12 rounded-md object-cover sm:size-14"/><span className="hidden font-menu-display text-xl font-bold sm:block">Comedoria do Tio Lú</span></Link>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/acompanhar"><ClipboardList/><span className="hidden sm:inline">Acompanhar pedido</span></Link></Button>
          <Button asChild variant="ghost" size="sm" className="hidden text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground lg:inline-flex"><Link to={signedIn?"/dashboard":"/auth"}><LogIn/> {signedIn?"Minha conta":"Entrar / cadastrar"}</Link></Button>
          <Button variant="secondary" size="touch" onClick={() => setCartOpen(true)} className="relative"><ShoppingBasket/> Carrinho <span className="grid size-6 place-items-center rounded-full bg-primary text-xs text-primary-foreground">{cartCount}</span></Button>
        </div>
      </div>
    </header>

    <section aria-labelledby="menu-cover-title" className="bg-primary px-4 pb-4 pt-22 sm:px-8 sm:pb-8 sm:pt-24">
      <div className="mx-auto grid h-[500px] max-w-7xl grid-cols-2 grid-rows-2 gap-2 overflow-hidden sm:h-[620px] sm:gap-4">
        <div className="group relative col-span-2 row-span-1 overflow-hidden rounded-md sm:col-span-1 sm:row-span-2">
          <img src={coverImage} alt="Mesa de café regional com cuscuz, carne de sol, macaxeira e café" width={1600} height={1008} fetchPriority="high" className="h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-[1.03]"/>
          <div className="absolute inset-0 bg-gradient-to-t from-primary/95 via-primary/20 to-transparent"/>
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-10">
            <p className="mb-2 font-menu-body text-xs font-bold uppercase text-secondary sm:text-sm">Tradição e sabor</p>
            <h1 id="menu-cover-title" className="max-w-lg font-menu-display text-4xl font-bold leading-none text-primary-foreground sm:text-7xl">Café Regional</h1>
            <p className="mt-3 max-w-md text-sm text-primary-foreground/80 sm:text-base">Monte seu prato com os sabores da nossa terra.</p>
          </div>
        </div>
        <MosaicTile src={cuscuzImage} alt="Cuscuz nordestino com carne de sol" label="Cuscuz & carne de sol" />
        <MosaicTile src={macaxeiraImage} alt="Macaxeira com queijo coalho" label="Sabores da nossa terra" />
      </div>
    </section>

    <OrderingHoursStatus hours={hours}/>
    <div className="border-b bg-card px-5 py-4 sm:px-8"><div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-muted-foreground">Precisa de ajuda? Fale com o restaurante pelo WhatsApp.</p><RestaurantContactButton/></div></div>

    {highlights.length>0&&<section id="destaques" className="bg-card px-5 py-14 sm:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl"><SectionTitle step="★" script="Para aproveitar" title="Combos e destaques" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{highlights.map((item) => <ProductCard key={item.id} item={item} onAdd={() => item.category==="sanduiche"?openSandwichBuilder(item):addItem(item)} action="Adicionar" />)}</div>
      </div>
    </section>}

    <section id="opcoes" className="scroll-mt-20 bg-background px-5 pb-16 pt-14 sm:px-8 lg:pb-24 lg:pt-20">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between"><SectionTitle step="1" script="Escolha à vontade" title="Monte seu prato" /><p className="max-w-md text-sm leading-relaxed text-muted-foreground sm:text-right">Escolha quantas porções quiser. Cada opção possui seu próprio valor.</p></div>
        <h3 className="mt-10 font-menu-display text-2xl font-bold">Guarnições</h3>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">{sides.map((option)=><OptionListItem key={option.id} option={option} quantity={plateQuantities[option.id]??0} onAdd={()=>setPlateQuantities((current)=>({...current,[option.id]:(current[option.id]??0)+1}))}/>)}</div>
        <h3 className="mt-12 font-menu-display text-2xl font-bold">Acompanhamentos</h3>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">{proteins.map((option)=><OptionListItem key={option.id} option={option} quantity={plateQuantities[option.id]??0} onAdd={()=>setPlateQuantities((current)=>({...current,[option.id]:(current[option.id]??0)+1}))}/>)}</div>
      </div>
    </section>

    <section className="bg-primary px-5 py-16 text-primary-foreground sm:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl"><SectionTitle step="2" script="Entre dois pães" title="Lanches" inverse />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{sandwiches.map((item) => <ProductCard key={item.id} item={item} onAdd={() => openSandwichBuilder(item)} action="Escolher extras" dark />)}</div>
      </div>
    </section>

    {sandwiches.length > 0 && sandwichExtras.length > 0 && <section id="extras" className="bg-background px-5 py-14 sm:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
          <SectionTitle step="★" script="Para acompanhar" title="Extras dos lanches" />
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground sm:text-right">Escolha o extra e diga em qual lanche ele vai.</p>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{sandwichExtras.map((extra) => <ExtraListItem key={extra.id} extra={extra} onAdd={() => setExtraPicker(extra)} />)}</div>
      </div>
    </section>}

    {additionalMenuCategories.map((category, index) => {
      const items = data.items.filter((item) => item.category === category.value);
      return <section key={category.value} id={category.value} className={`${index % 2 === 0 ? "bg-card" : "bg-background"} px-5 py-14 sm:px-8 lg:py-20`}>
        <div className="mx-auto max-w-7xl"><SectionTitle step={String(index + 3)} script="Nosso cardápio" title={category.label} />
          {items.length ? <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <ProductCard key={item.id} item={item} onAdd={() => addItem(item)} action="Adicionar" />)}</div> : <p className="mt-6 text-muted-foreground">Itens indisponível neste momento.</p>}
        </div>
      </section>;
    })}

    <section className="bg-secondary px-5 py-12 text-secondary-foreground sm:px-8"><div className="mx-auto flex max-w-4xl flex-col items-center gap-5 text-center"><p className="text-4xl" aria-hidden="true">★★★★★</p><h2 className="font-menu-display text-3xl font-bold sm:text-4xl">Gostou da nossa comida?</h2><p className="max-w-xl text-lg">Sua opinião ajuda a Comedoria do Tio Lú a crescer. Leva menos de um minuto!</p><a href="https://share.google/7RSr8Wnwj4OSBMaK2" target="_blank" rel="noopener noreferrer" className="inline-flex animate-pulse items-center gap-2 rounded-full bg-primary px-8 py-4 text-lg font-bold text-primary-foreground shadow-[var(--shadow-action)] transition-transform hover:scale-105 hover:animate-none">⭐ Avalie nossos serviços no Google</a></div></section>
    <footer className="border-t-4 border-secondary bg-primary px-5 py-8 text-primary-foreground"><div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="font-menu-display text-xl font-bold">Comedoria do Tio Lú</p><p className="font-menu-body text-lg text-secondary">Sabor · tradição · gente boa</p><Button asChild variant="ghost" size="sm"><Link to={signedIn?"/dashboard":"/auth"}><LogIn/> {signedIn?"Minha conta":"Entrar / cadastrar"}</Link></Button></div></footer>

    <Dialog open={Boolean(sandwichBuilder)} onOpenChange={(open)=>!open&&setSandwichBuilder(null)}><DialogContent className="menu-theme max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
      {sandwichBuilder&&<><DialogHeader><DialogTitle className="font-menu-display text-3xl">Complete seu {sandwichBuilder.name}</DialogTitle><DialogDescription>Acrescente acompanhamentos e porções extras, se desejar.</DialogDescription></DialogHeader>
        <div className="space-y-3">{sandwichExtras.map((extra)=>{const quantity=extraQuantities[extra.id]??0;return <div key={extra.id} className="flex items-center gap-3 rounded-xl border p-3"><div className="min-w-0 flex-1"><p className="font-bold">{extra.name}</p><p className="text-sm text-muted-foreground">+ {money(extra.price_cents)} cada</p></div><Button variant="outline" size="icon" aria-label={`Diminuir ${extra.name}`} disabled={quantity===0} onClick={()=>setExtraQuantities((current)=>({...current,[extra.id]:Math.max(0,quantity-1)}))}><Minus/></Button><span className="w-6 text-center font-bold">{quantity}</span><Button variant="outline" size="icon" aria-label={`Aumentar ${extra.name}`} disabled={quantity===5} onClick={()=>setExtraQuantities((current)=>({...current,[extra.id]:quantity+1}))}><Plus/></Button></div>})}</div>
        <div><Label htmlFor="sandwich-notes">Observação</Label><Textarea id="sandwich-notes" value={itemNotes} onChange={(event)=>setItemNotes(event.target.value)} placeholder="Ex.: sem cebola" className="mt-2" maxLength={240}/></div>
        <div className="flex items-center justify-between border-t pt-4"><strong className="text-xl">{money(sandwichBuilder.price_cents+Object.entries(extraQuantities).reduce((sum,[id,quantity])=>sum+(data.extras.find((extra)=>extra.id===id)?.price_cents??0)*quantity,0))}</strong><Button variant="pos" size="touch" onClick={()=>{const extras=Object.entries(extraQuantities).filter(([,quantity])=>quantity>0).map(([id,quantity])=>({id,quantity}));const names=extras.map((entry)=>`${entry.quantity}× ${data.extras.find((extra)=>extra.id===entry.id)?.name??"Extra"}`);addItem(sandwichBuilder,[],names,itemNotes,extras);setSandwichBuilder(null);}}>Adicionar ao carrinho</Button></div>
      </>}
    </DialogContent></Dialog>

    <Dialog open={Boolean(extraPicker)} onOpenChange={(open)=>!open&&setExtraPicker(null)}><DialogContent className="menu-theme max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-lg">
      {extraPicker&&<><DialogHeader><DialogTitle className="font-menu-display text-3xl">Extra {extraPicker.name}</DialogTitle><DialogDescription>Escolha em qual lanche incluir este extra (+ {money(extraPicker.price_cents)}).</DialogDescription></DialogHeader>
        <div className="grid gap-2">{sandwiches.map((item)=><Button key={item.id} variant="outline" className="justify-between gap-3 px-4 py-3 text-base" onClick={()=>{addItem(item,[],[extraPicker.name],"",[{id:extraPicker.id,quantity:1}]);setExtraPicker(null);}}><span className="min-w-0 truncate text-left">{item.name}</span><strong className="shrink-0">{money(item.price_cents+extraPicker.price_cents)}</strong></Button>)}</div>
      </>}
    </DialogContent></Dialog>

    <Sheet open={cartOpen} onOpenChange={(open) => { setCartOpen(open); if (!open) setCheckout(false); }}><SheetContent className="menu-theme flex w-full flex-col bg-background p-0 sm:max-w-xl"><SheetHeader className="border-b p-6 text-left"><SheetTitle className="font-menu-display text-3xl">Carrinho de compras</SheetTitle><SheetDescription>{cartCount ? `${cartCount} item(ns) no carrinho` : "Seu carrinho está vazio."}</SheetDescription><RestaurantContactButton/></SheetHeader>
      <OrderingHoursStatus hours={hours}/><div className="min-h-0 flex-1 overflow-y-auto p-5">{plate && <PlateCartSelection options={data.options} quantities={plateQuantities} setQuantities={setPlateQuantities} notes={plateNotes} setNotes={setPlateNotes} />}{cartCount === 0 ? <div className="grid min-h-64 place-items-center text-center text-muted-foreground"><div><ShoppingBasket className="mx-auto mb-3 size-12"/><p>Nenhum item selecionado.</p></div></div> : <div className="space-y-3">{cart.map((item)=><article key={item.key} className="rounded-xl border bg-card p-4"><div className="flex gap-3"><div className="min-w-0 flex-1"><h3 className="font-extrabold">{item.name}</h3>{item.selectionNames.length>0&&<p className="mt-1 text-xs text-muted-foreground">{item.selectionNames.join(" · ")}</p>}<p className="mt-2 font-bold text-primary">{money(item.priceCents*item.quantity)}</p></div><Button variant="ghost" size="icon" aria-label={`Remover ${item.name}`} onClick={()=>setCart((current)=>current.filter((entry)=>entry.key!==item.key))}><Trash2/></Button></div><div className="mt-3 flex items-center gap-2"><Button variant="outline" size="icon" aria-label="Diminuir" onClick={()=>setCart((current)=>current.map((entry)=>entry.key===item.key?{...entry,quantity:Math.max(1,entry.quantity-1)}:entry))}><Minus/></Button><span className="w-8 text-center font-extrabold">{item.quantity}</span><Button variant="outline" size="icon" aria-label="Aumentar" onClick={()=>setCart((current)=>current.map((entry)=>entry.key===item.key?{...entry,quantity:entry.quantity+1}:entry))}><Plus/></Button></div></article>)}</div>}{checkout && cartCount > 0 && <section className="mt-6 border-t pt-5"><h3 className="mb-5 font-menu-display text-2xl font-bold">Finalizar pedido</h3>      <form onSubmit={submitOrder} onChange={e => { const target = e.target; if (target instanceof HTMLInputElement) { if (target.name === 'customerName') setCustomerName(target.value); if (target.name === 'customerPhone') setCustomerPhone(target.value); } }} className="space-y-5">{table&&<p role="status" className="rounded-xl border-2 border-primary bg-primary/10 p-3 text-center text-lg font-extrabold text-primary">Pedido para a {table.label}</p>}<div className="grid grid-cols-2 gap-2"><Choice active={fulfillment==="pickup"} onClick={()=>setFulfillment("pickup")}><Store/> Retirada</Choice><Choice active={fulfillment==="delivery"} onClick={()=>setFulfillment("delivery")}><Bike/> Delivery</Choice></div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Nome" name="customerName" required/><div><Field key={savedPhone} label="WhatsApp (obrigatório)" name="customerPhone" type="tel" required placeholder="(82) 99999-9999" defaultValue={savedPhone} pattern="[\s\d()+\-]{10,24}"/><p className="mt-1 text-xs text-muted-foreground">{savedPhone?"Número do seu cadastro. Você pode alterar.":"Com DDD. Usaremos para falar sobre o pedido."}</p></div></div>
        {fulfillment==="delivery"&&<><div><Label>Bairro</Label><Select value={neighborhoodId} onValueChange={setNeighborhoodId}><SelectTrigger className="mt-2 h-11"><SelectValue placeholder="Selecione o bairro"/></SelectTrigger><SelectContent className="menu-theme">{data.neighborhoods.map((item)=><SelectItem key={item.id} value={item.id}>{item.name} · {money(item.fee_cents)}</SelectItem>)}</SelectContent></Select></div><div className="grid grid-cols-[1fr_100px] gap-3"><Field label="Endereço" name="address" required/><Field label="Número" name="addressNumber" required/></div><Field label="Complemento" name="addressComplement"/></>}
        <MyPromotionCoupons name={customerName} phone={customerPhone || savedPhone} onApply={code => { setCouponInput(code); setAppliedCode(code); }}/>
        <section className="rounded-xl border-2 border-primary/30 p-4"><Label htmlFor="coupon-code">Tem um cupom promocional?</Label><div className="mt-2 flex gap-2"><Input id="coupon-code" placeholder="Ex.: TL-8K3P4D6A" value={couponInput} maxLength={50} onChange={e => { setCouponInput(e.target.value.toUpperCase()); setAppliedCode(''); }}/><Button type="button" disabled={!couponInput.trim() || !customerName.trim() || !(customerPhone || savedPhone)} onClick={() => { const code = couponInput.trim().toUpperCase(); if (code === appliedCode) void coupon.refetch(); else setAppliedCode(code); }}>Aplicar</Button></div><p className="mt-2 text-xs text-muted-foreground">Informe o mesmo nome e WhatsApp do cadastro da promoção.</p>{appliedCode && coupon.isFetching && <p role="status">Validando cupom...</p>}{appliedCode && coupon.error && <p role="alert" className="mt-2 text-destructive">{coupon.error.message}</p>}{appliedCode && coupon.isSuccess && !coupon.isFetching && <p role="status" className="mt-2 font-bold text-primary">Cupom aplicado: {coupon.data.promotionName} · Desconto de {money(discount)}</p>}{couponInput && <Button type="button" variant="ghost" size="sm" onClick={() => { setCouponInput(''); setAppliedCode(''); }}>Remover cupom</Button>}</section>
        <div><Label>Pagamento</Label><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">{[["pix","Pix"],["cash","Dinheiro"],["debit_card","Débito"],["credit_card","Crédito"],["digital_wallet","Carteira digital"]].map(([id,label])=><Choice key={id} active={payment===id} onClick={()=>setPayment(id ?? "pix")}>{label}</Choice>)}</div></div>
        {payment==="cash"&&<Field label="Troco para" name="changeFor" placeholder="Ex.: 100,00"/>}<div><Label htmlFor="order-notes">Observações do pedido</Label><Textarea id="order-notes" name="orderNotes" className="mt-2" maxLength={400}/></div>
        {hoursError&&<p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive">{hoursError}</p>}
        {orderMutation.error&&<p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive">{orderMutation.error.message}</p>}
        <div className="rounded-xl bg-muted p-4 text-sm"><div className="flex justify-between"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>{appliedCode && coupon.isSuccess && <div className="mt-2 flex justify-between text-primary"><span>Desconto ({appliedCode})</span><strong>− {money(discount)}</strong></div>}<div className="mt-2 flex justify-between"><span>Entrega</span><strong>{money(deliveryFee)}</strong></div><div className="mt-3 flex justify-between border-t pt-3 text-lg"><strong>Total</strong><strong>{money(total)}</strong></div></div>
        <Button type="submit" variant="pos" size="touch" className="w-full" disabled={!hours?.open || couponUnready || orderMutation.isPending || (fulfillment==="delivery"&&!neighborhoodId)}>{orderMutation.isPending?"Enviando...":"Confirmar pedido"}</Button>
      </form>
</section>}<div className="p-5"><ReviewInvite compact/></div></div>
      {cartCount>0&&<div className="border-t bg-card p-5"><div className="mb-4 flex justify-between text-lg font-extrabold"><span>Subtotal</span><span>{money(subtotal)}</span></div><div className="grid gap-3"><Button variant="outline" size="touch" className="w-full border-2 text-lg font-extrabold" onClick={()=>{setCheckout(false);setCartOpen(false);}}><ShoppingBasket/>Voltar a comprar</Button>{!checkout && <Button variant="pos" size="touch" className="w-full" disabled={!hours?.open} onClick={()=>setCheckout(true)}>Finalizar pedido <ChevronRight/></Button>}</div></div>}
    </SheetContent></Sheet>

    <Dialog open={Boolean(confirmed)} onOpenChange={(open)=>!open&&setConfirmed(null)}><DialogContent className="menu-theme rounded-2xl text-center sm:max-w-md"><div className="mx-auto grid size-16 place-items-center rounded-full bg-accent text-accent-foreground"><Check className="size-8"/></div><DialogHeader className="text-center"><DialogTitle className="font-menu-display text-3xl">Pedido confirmado!</DialogTitle><DialogDescription>A Comedoria recebeu seu pedido e já vai cuidar de tudo.</DialogDescription></DialogHeader>{confirmed&&<><div className="rounded-xl bg-muted p-5"><p className="text-sm font-bold text-muted-foreground">NÚMERO DO PEDIDO</p><p className="font-menu-display text-4xl font-bold text-primary">#{String(confirmed.orderNumber).padStart(4,"0")}</p><p className="mt-2 font-extrabold">{money(confirmed.totalCents)}</p></div><Button asChild variant="pos" size="touch"><Link to="/acompanhar/$token" params={{token:confirmed.token}}><ClipboardList/>Acompanhar pedido</Link></Button></>}<Button variant="outline" size="touch" onClick={()=>setConfirmed(null)}>Voltar ao cardápio</Button></DialogContent></Dialog>
  </main>;
}

function MosaicTile({src,alt,label}:{src:string;alt:string;label:string}) { return <div className="group relative overflow-hidden rounded-md"><img src={src} alt={alt} width={912} height={912} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"/><div className="absolute inset-0 bg-gradient-to-t from-primary/85 via-transparent to-transparent"/><p className="absolute inset-x-0 bottom-0 p-3 font-menu-display text-base font-bold text-primary-foreground sm:p-6 sm:text-2xl">{label}</p></div> }
function SectionTitle({step,script,title,inverse=false}:{step:string;script:string;title:string;inverse?:boolean}) { return <div className="flex items-end gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary font-menu-display text-lg font-bold text-secondary-foreground">{step}</span><div><p className={`font-menu-body text-sm font-bold uppercase ${inverse?"text-secondary":"text-accent"}`}>{script}</p><h2 className={`font-menu-display text-4xl font-bold sm:text-5xl ${inverse?"text-primary-foreground":""}`}>{title}</h2></div></div> }
function ProductCard({item,onAdd,action,dark=false}:{item:MenuItem;onAdd:()=>void;action:string;dark?:boolean}) { const [imageFailed,setImageFailed]=useState(false); const showImage=Boolean(item.image_src)&&!imageFailed; return <article className={`flex min-h-64 overflow-hidden rounded-md border ${dark?"border-primary-foreground/15 bg-primary-foreground/5":"border-foreground/10 bg-card shadow-lg"}`}><div className="flex w-full flex-col"><div className={`relative aspect-[4/3] overflow-hidden ${dark?"bg-primary-foreground/10":"bg-muted"}`}>{showImage?<img src={item.image_src ?? undefined} alt={item.name} loading="lazy" className="h-full w-full object-cover" onError={()=>setImageFailed(true)}/>:<div className="grid h-full place-items-center px-6 text-center"><div><ShoppingBasket className={`mx-auto size-9 ${dark?"text-primary-foreground/35":"text-muted-foreground"}`}/><p className={`mt-2 text-xs font-semibold ${dark?"text-primary-foreground/55":"text-muted-foreground"}`}>Foto em breve</p></div></div>}</div><div className="flex flex-1 flex-col p-6"><h3 className="font-menu-display text-2xl font-bold">{item.name}</h3><p className={`mt-3 flex-1 text-sm leading-relaxed ${dark?"text-primary-foreground/65":"text-muted-foreground"}`}>{item.description||"Descrição em breve."}</p><div className="mt-5 flex items-center justify-between gap-3"><strong className={`text-xl ${dark?"text-secondary":"text-primary"}`}>{money(item.price_cents)}</strong><Button variant={dark?"secondary":"pos"} onClick={onAdd}><Plus/>{action}</Button></div></div></div></article> }
function ExtraListItem({extra,onAdd}:{extra:ExtraItem;onAdd:()=>void}){const [failed,setFailed]=useState(false);return <article className="group flex min-h-28 overflow-hidden rounded-md border bg-card transition-shadow hover:shadow-md"><div className="w-24 shrink-0 bg-muted">{extra.image_src&&!failed?<img src={extra.image_src} alt={extra.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" onError={()=>setFailed(true)}/>:<div className="grid h-full place-items-center text-muted-foreground"><ShoppingBasket className="size-7"/></div>}</div><div className="flex min-w-0 flex-1 items-center gap-3 p-3 sm:p-4"><div className="min-w-0 flex-1"><h4 className="font-menu-display text-base font-bold">{extra.name}</h4><p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{extra.description||"Descrição em breve."}</p><strong className="mt-2 block text-primary">+ {money(extra.price_cents)}</strong></div><Button variant="pos" size="icon" aria-label={`Adicionar ${extra.name} a um lanche`} onClick={onAdd} className="shrink-0"><Plus/></Button></div></article>}

function OptionListItem({option,quantity,onAdd}:{option:MenuData["options"][number];quantity:number;onAdd:()=>void}){const [failed,setFailed]=useState(false);return <article className="group flex min-h-28 overflow-hidden rounded-md border bg-card transition-shadow hover:shadow-md"><div className="w-28 shrink-0 bg-muted sm:w-36">{option.image_src&&!failed?<img src={option.image_src} alt={option.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" onError={()=>setFailed(true)}/>:<div className="grid h-full place-items-center text-muted-foreground"><ShoppingBasket className="size-7"/></div>}</div><div className="flex min-w-0 flex-1 items-center gap-3 p-3 sm:p-4"><div className="min-w-0 flex-1"><h4 className="font-menu-display text-base font-bold">{option.name}</h4><p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{option.description||"Descrição em breve."}</p><strong className="mt-2 block text-primary">{money(option.price_cents)}</strong></div><div className="flex shrink-0 flex-col items-center gap-1"><Button variant="pos" size="icon" aria-label={`Adicionar ${option.name}`} onClick={onAdd}><Plus/></Button>{quantity>0&&<span className="text-xs font-extrabold text-primary">{quantity}×</span>}</div></div></article>}
function Choice({active,onClick,children}:{active:boolean;onClick:()=>void;children:ReactNode}) { return <Button type="button" variant={active?"pos":"outline"} className="h-auto min-h-12 whitespace-normal px-4 py-3 text-left" onClick={onClick}>{active&&<Check/>}{children}</Button> }
function Field({label,name,type="text",required=false,placeholder,defaultValue,pattern}:{label:string;name:string;type?:string;required?:boolean;placeholder?:string;defaultValue?:string;pattern?:string}) { return <div><Label htmlFor={name}>{label}</Label><Input id={name} name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue} pattern={pattern} className="mt-2 h-11"/></div> }