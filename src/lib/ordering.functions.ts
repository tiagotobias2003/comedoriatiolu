import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { employeeAccess } from "@/lib/access";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import { productCategorySchema } from "@/lib/menu-categories";
import { extraFitsCategory, extraTargets } from "@/lib/extra-rules";
import { resolveOrderUnit } from "@/lib/unit-rules";
import { neighborhoodSchema } from "@/lib/neighborhood-rules";
import { assertOrderingOpen } from "@/lib/ordering-hours";

const cartItemSchema = z.object({
  menuItemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20),
  selectionIds: z.array(z.string().uuid()).max(100),
  extras: z.array(z.object({ id: z.string().uuid(), quantity: z.number().int().min(1).max(5) })).max(10).default([]),
  notes: z.string().trim().max(240).default(""),
});

const createOrderSchema = z.object({
  tableId: z.string().uuid().nullable().default(null),
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z.string().trim().max(24).refine((v)=>{const d=v.replace(/\D/g,"");return d.length>=10&&d.length<=13;},"Informe um WhatsApp válido com DDD."),
  fulfillmentType: z.enum(["pickup", "delivery"]),
  neighborhoodId: z.string().uuid().nullable(),
  address: z.string().trim().max(180).nullable(),
  addressNumber: z.string().trim().max(20).nullable(),
  addressComplement: z.string().trim().max(120).nullable(),
  paymentMethod: z.enum(["pix", "cash", "debit_card", "credit_card", "digital_wallet"]),
  changeForCents: z.number().int().min(0).nullable(),
  notes: z.string().trim().max(400).default(""),
  items: z.array(cartItemSchema).min(1).max(30),
});

const trackingTokenSchema = z.object({ token: z.string().uuid() });
const findOrderSchema = z.object({ orderNumber: z.number().int().positive(), phoneLast4: z.string().regex(/^\d{4}$/) });

function trackingDetails(selections: Json): string[] {
  if (!Array.isArray(selections)) return [];
  return selections.flatMap((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const name = typeof entry["name"] === "string" ? entry["name"] : "";
    const quantity = typeof entry["quantity"] === "number" ? entry["quantity"] : 1;
    return name ? [`${quantity > 1 ? `${quantity}× ` : ""}${name}`] : [];
  });
}

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}

async function requireManager(context: { supabase: ReturnType<typeof publicClient>; userId: string }) {
  const [{ data: admin }, { data: manager }] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "gerente" }),
  ]);
  if (!admin && !manager) throw new Error("Acesso restrito à administração.");
}

export const getPublicMenu = createServerFn({ method: "GET" }).handler(async () => {
  const client = publicClient();
  const [items, options, neighborhoods, extras, units] = await Promise.all([
    client.from("menu_items").select("id,slug,name,description,image_url,category,price_cents,included_sides,protein_group,available,display_order,featured").eq("available", true).order("display_order"),
    client.from("menu_options").select("id,slug,name,description,image_url,option_group,price_cents,available,display_order").eq("available", true).order("display_order"),
    client.from("delivery_neighborhoods").select("id,name,fee_cents,available,display_order").eq("available", true).order("display_order"),
    client.from("sandwich_extras").select("id,slug,name,description,image_url,price_cents,available,display_order,applies_to").eq("available", true).order("display_order"),
    client.from("restaurant_units").select("id,name,neighborhood,address,phone").eq("active",true).order("name"),
  ]);
  const error = items.error ?? options.error ?? neighborhoods.error ?? extras.error ?? units.error;
  if (error) throw new Error("Não foi possível carregar o cardápio agora.");
  const menuItems = items.data ?? [];
  const extraItems = extras.data ?? [];
  const optionItems = options.data ?? [];
  const paths = [...menuItems, ...optionItems, ...extraItems].flatMap((item) => item.image_url ? [item.image_url] : []);
  const signedImages = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await client.storage.from("menu-items").createSignedUrls(paths, 3600);
    signed?.forEach((entry, index) => {
      const path = paths[index];
      if (path && entry.signedUrl) signedImages.set(path, entry.signedUrl);
    });
  }
  return {
    items: menuItems.map((item) => ({ ...item, image_src: item.image_url ? signedImages.get(item.image_url) ?? null : null })),
    options: optionItems.map((item) => ({ ...item, image_src: item.image_url ? signedImages.get(item.image_url) ?? null : null })),
    units:units.data??[],
    neighborhoods: neighborhoods.data ?? [],
    extras: extraItems.map((item) => ({ ...item, image_src: item.image_url ? signedImages.get(item.image_url) ?? null : null })),
  };
});

export const createPublicOrder = createServerFn({ method: "POST" })
  .inputValidator((input) => createOrderSchema.parse(input))
  .handler(async ({ data }) => {
    assertOrderingOpen();
    const client = publicClient();
    const {data:units,error:unitError}=await client.from('restaurant_units').select('id').eq('active',true).order('name');
    if(unitError)throw new Error('Não foi possível consultar as unidades.');
    let table:{id:string;label:string;unit_id:string|null}|null=null;
    if(data.tableId){const {data:t}=await client.from('restaurant_tables').select('id,label,unit_id').eq('id',data.tableId).eq('active',true).maybeSingle();if(!t)throw new Error('Esta mesa não está disponível. Chame um atendente.');table=t;}
    const unitId=resolveOrderUnit(table?.unit_id??null,(units??[]).map((unit)=>unit.id));
    let customerId:string|null=null;
    const authorization=getRequestHeader('authorization');
    if(authorization){const token=authorization.replace(/^Bearer /,'');const {data:user,error}=await client.auth.getUser(token);if(error||!user.user)throw new Error('Entre novamente ou continue sem conta.');customerId=user.user.id;}
    const ids = [...new Set(data.items.map((item) => item.menuItemId))];
    const optionIds = [...new Set(data.items.flatMap((item) => item.selectionIds))];
    const extraIds = [...new Set(data.items.flatMap((item) => item.extras.map((extra) => extra.id)))];
    const [{ data: menuItems, error: itemError }, { data: options, error: optionError }, { data: extras, error: extrasError }] = await Promise.all([
      client.from("menu_items").select("id,slug,name,category,price_cents,included_sides,protein_group,available").in("id", ids).eq("available", true),
      optionIds.length ? client.from("menu_options").select("id,name,option_group,price_cents,available").in("id", optionIds).eq("available", true) : Promise.resolve({ data: [], error: null }),
      extraIds.length ? client.from("sandwich_extras").select("id,name,price_cents,available,applies_to").in("id", extraIds).eq("available", true) : Promise.resolve({ data: [], error: null }),
    ]);
    if (itemError || optionError || extrasError || !menuItems || menuItems.length !== ids.length) throw new Error("Um item do carrinho não está mais disponível.");
    const optionMap = new Map((options ?? []).map((option) => [option.id, option]));
    const extraMap = new Map((extras ?? []).map((extra) => [extra.id, extra]));
    const menuMap = new Map(menuItems.map((item) => [item.id, item]));
    const pricedItems = data.items.map((item) => {
      const menuItem = menuMap.get(item.menuItemId);
      if (!menuItem) throw new Error("Item indisponível.");
      const selected = item.selectionIds.map((id) => optionMap.get(id));
      if (selected.some((option) => !option)) throw new Error("Uma opção selecionada não está disponível.");
      const selectedExtras = item.extras.map(({ id, quantity }) => ({ extra: extraMap.get(id), quantity }));
      if (selectedExtras.some(({ extra }) => !extra)) throw new Error("Um extra selecionado não está disponível.");
      const isFreeBuild = menuItem.category === "prato" && menuItem.slug === "prato-tradicional";
      const validPlateOptions = selected.every((option) => option && ["side", "regular_protein", "special_protein"].includes(option.option_group));
      if (isFreeBuild && (!selected.length || !validPlateOptions)) throw new Error("Escolha ao menos uma opção para montar seu prato.");
      const sides = selected.filter((option) => option?.option_group === "side");
      const proteins = selected.filter((option) => option?.option_group === `${menuItem.protein_group}_protein`);
      if (!isFreeBuild && menuItem.included_sides > 0 && (sides.length !== menuItem.included_sides || proteins.length !== 1 || selected.length !== sides.length + 1)) throw new Error(`Confira a montagem do ${menuItem.name}.`);
      if (!isFreeBuild && menuItem.included_sides === 0 && selected.length > 0) throw new Error("Este item não aceita essas opções.");
      if (selectedExtras.some(({ extra }) => !extra || !extraFitsCategory(extra.applies_to, menuItem.category))) throw new Error("Este extra não é permitido neste item.");
      const extrasTotal = selectedExtras.reduce((sum, { extra, quantity }) => sum + (extra?.price_cents ?? 0) * quantity, 0);
      return {
        ...item,
        menuItem,
        unitPriceCents: menuItem.price_cents + extrasTotal + (isFreeBuild ? selected.reduce((sum, option) => sum + (option?.price_cents ?? 0), 0) : 0),
        selections: [
          ...selected.map((option) => ({ id: option?.id, name: option?.name, price_cents: option?.price_cents ?? 0, type: "choice" })),
          ...selectedExtras.map(({ extra, quantity }) => ({ id: extra?.id, name: extra?.name, price_cents: extra?.price_cents ?? 0, quantity, type: "extra" })),
        ],
      };
    });
    const subtotal = pricedItems.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
    let deliveryFee = 0;
    if (data.fulfillmentType === "delivery") {
      if (!data.neighborhoodId || !data.address || !data.addressNumber) throw new Error("Informe o bairro e o endereço da entrega.");
      const { data: neighborhood } = await client.from("delivery_neighborhoods").select("fee_cents").eq("id", data.neighborhoodId).eq("available", true).maybeSingle();
      if (!neighborhood) throw new Error("Bairro indisponível para entrega.");
      deliveryFee = neighborhood.fee_cents;
    }
    if (data.paymentMethod === "cash" && data.changeForCents !== null && data.changeForCents < subtotal + deliveryFee) throw new Error("O valor para troco deve cobrir o total.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    assertOrderingOpen();
    const { data: order, error: orderError } = await supabaseAdmin.from("orders").insert({
      unit_id:unitId,customer_id:customerId,table_id:table?.id??null,table_label:table?.label??null,
      customer_name: data.customerName,
      customer_phone: data.customerPhone,
      fulfillment_type: data.fulfillmentType,
      neighborhood_id: data.fulfillmentType === "delivery" ? data.neighborhoodId : null,
      address: data.fulfillmentType === "delivery" ? data.address : null,
      address_number: data.fulfillmentType === "delivery" ? data.addressNumber : null,
      address_complement: data.fulfillmentType === "delivery" ? data.addressComplement : null,
      payment_method: data.paymentMethod,
      change_for_cents: data.paymentMethod === "cash" ? data.changeForCents : null,
      notes: table?`MESA: ${table.label}${data.notes?` · ${data.notes}`:''}`:data.notes,
      subtotal_cents: subtotal,
      delivery_fee_cents: deliveryFee,
      total_cents: subtotal + deliveryFee,
    }).select("id,order_number,total_cents,tracking_token").single();
    if (orderError || !order) throw new Error("Não foi possível registrar o pedido.");
    if (customerId) { const { data: profile } = await supabaseAdmin.from("profiles").select("phone").eq("id", customerId).maybeSingle(); if (profile && !profile.phone?.trim()) await supabaseAdmin.from("profiles").update({ phone: data.customerPhone }).eq("id", customerId); }
    const { error: itemsError } = await supabaseAdmin.from("order_items").insert(pricedItems.map((item) => ({
      order_id: order.id,
      menu_item_id: item.menuItem.id,
      item_name: item.menuItem.name,
      quantity: item.quantity,
      unit_price_cents: item.unitPriceCents,
      selections: item.selections as Json[],
      notes: item.notes,
    })));
    if (itemsError) {
      await supabaseAdmin.from("orders").delete().eq("id", order.id);
      throw new Error("Não foi possível salvar os itens do pedido.");
    }
    return { orderNumber: order.order_number, totalCents: order.total_cents, token: order.tracking_token };
  });

export const getPublicOrderTracking = createServerFn({ method: "GET" })
  .inputValidator((input) => trackingTokenSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin.from("orders")
      .select("order_number,fulfillment_type,total_cents,status,created_at,updated_at,order_items(id,item_name,quantity,unit_price_cents,selections)")
      .eq("tracking_token", data.token)
      .maybeSingle();
    if (error || !order) throw new Error("Pedido não encontrado.");
    return {
      orderNumber: Number(order.order_number),
      fulfillmentType: order.fulfillment_type,
      totalCents: order.total_cents,
      status: order.status,
      createdAt: order.created_at,
      updatedAt: order.updated_at,
      items: order.order_items.map((item) => ({ id: item.id, name: item.item_name, quantity: item.quantity, unitPriceCents: item.unit_price_cents, details: trackingDetails(item.selections) })),
    };
  });

export const findPublicOrder = createServerFn({ method: "POST" })
  .inputValidator((input) => findOrderSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin.from("orders")
      .select("order_number,customer_phone,tracking_token")
      .eq("order_number", data.orderNumber)
      .maybeSingle();
    const digits = order?.customer_phone.replace(/\D/g, "") ?? "";
    if (error || !order || !digits.endsWith(data.phoneLast4)) throw new Error("Pedido não encontrado. Confira os dados informados.");
    return { orderNumber: Number(order.order_number), token: order.tracking_token };
  });

export const getOrderAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await employeeAccess(context,"menu");
    const [items, options, extras, neighborhoods, orders] = await Promise.all([
      context.supabase.from("menu_items").select("*").order("display_order"),
      context.supabase.from("menu_options").select("*").order("option_group").order("display_order"),
      context.supabase.from("sandwich_extras").select("*").order("display_order"),
      context.supabase.from("delivery_neighborhoods").select("*").order("display_order"),
      context.supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(50),
    ]);
    const error = items.error ?? options.error ?? extras.error ?? neighborhoods.error ?? orders.error;
    if (error) throw new Error("Não foi possível carregar a operação.");
    const menuItems = items.data ?? [];
    const optionItems = options.data ?? [];
    const extraItems = extras.data ?? [];
    const paths = [...menuItems, ...optionItems, ...extraItems].flatMap((item) => item.image_url ? [item.image_url] : []);
    const signedImages = new Map<string, string>();
    if (paths.length) {
      const { data: signed } = await context.supabase.storage.from("menu-items").createSignedUrls(paths, 3600);
      signed?.forEach((entry, index) => {
        const path = paths[index];
        if (path && entry.signedUrl) signedImages.set(path, entry.signedUrl);
      });
    }
    return {
      items: menuItems.map((item) => ({ ...item, image_src: item.image_url ? signedImages.get(item.image_url) ?? null : null })),
      options: optionItems.map((item) => ({ ...item, image_src: item.image_url ? signedImages.get(item.image_url) ?? null : null })),
      extras: extraItems.map((item) => ({ ...item, image_src: item.image_url ? signedImages.get(item.image_url) ?? null : null })),
      neighborhoods: neighborhoods.data ?? [],
      orders: orders.data ?? [],
    };
  });

export const createMenuItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    id: z.string().uuid(), name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500), imagePath: z.string().trim().max(500).nullable(),
    category: productCategorySchema, priceCents: z.number().int().min(0),
    available: z.boolean(), displayOrder: z.number().int().min(0).max(999),
    featured: z.boolean().default(false),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    if (data.imagePath && !data.imagePath.startsWith(`items/${data.id}/`)) throw new Error("Caminho de imagem inválido.");
    const slugBase = data.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
    const { error } = await context.supabase.from("menu_items").insert({
      id: data.id, slug: `${slugBase}-${data.id.slice(0, 8)}`, name: data.name,
      description: data.description, image_url: data.imagePath, category: data.category,
      price_cents: data.priceCents, available: data.available, display_order: data.displayOrder,
      featured: data.featured, included_sides: 0, protein_group: "none",
    });
    if (error) throw new Error("Não foi possível cadastrar o item.");
    return { ok: true };
  });

export const updateMenuPrice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), priceCents: z.number().int().min(0), available: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    const { error } = await context.supabase.from("menu_items").update({ price_cents: data.priceCents, available: data.available, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error("Não foi possível alterar o item.");
    return { ok: true };
  });

export const setMenuCategoryAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ category: productCategorySchema, available: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    const { error } = await context.supabase.from("menu_items").update({ available: data.available, updated_at: new Date().toISOString() }).eq("category", data.category);
    if (error) throw new Error("Não foi possível alterar a categoria.");
    return { ok: true };
  });

export const updateMenuContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500),
    imagePath: z.string().trim().max(500).nullable(),
    category: productCategorySchema.optional(),
    featured: z.boolean().optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    if (data.imagePath && !data.imagePath.startsWith(`items/${data.id}/`)) throw new Error("Caminho de imagem inválido.");
    const { error } = await context.supabase.from("menu_items").update({
      name: data.name,
      description: data.description,
      image_url: data.imagePath,
      ...(data.category ? { category: data.category } : {}),
      ...(data.featured !== undefined ? { featured: data.featured } : {}),
      updated_at: new Date().toISOString(),
    }).eq("id", data.id);
    if (error) throw new Error("Não foi possível salvar a foto e a descrição.");
    return { ok: true };
  });

export const updateMenuOption = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500),
    imagePath: z.string().trim().max(500).nullable(),
    priceCents: z.number().int().min(0),
    available: z.boolean(),
    displayOrder: z.number().int().min(0).max(999),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    if (data.imagePath && !data.imagePath.startsWith(`options/${data.id}/`)) throw new Error("Caminho de imagem inválido.");
    const { error } = await context.supabase.from("menu_options").update({ name: data.name, description: data.description, image_url: data.imagePath, price_cents: data.priceCents, available: data.available, display_order: data.displayOrder, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error("Não foi possível alterar a opção.");
    return { ok: true };
  });

export const createMenuOption = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500),
    imagePath: z.string().trim().max(500).nullable(),
    optionGroup: z.enum(["side", "regular_protein", "special_protein"]),
    priceCents: z.number().int().min(0),
    available: z.boolean(),
    displayOrder: z.number().int().min(0).max(999),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    if (data.imagePath && !data.imagePath.startsWith(`options/${data.id}/`)) throw new Error("Caminho de imagem inválido.");
    const slugBase = data.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "opcao";
    const { error } = await context.supabase.from("menu_options").insert({
      id: data.id,
      slug: `${slugBase}-${data.id.slice(0, 8)}`,
      name: data.name,
      description: data.description,
      image_url: data.imagePath,
      option_group: data.optionGroup,
      price_cents: data.priceCents,
      available: data.available,
      display_order: data.displayOrder,
    });
    if (error) throw new Error("Não foi possível cadastrar a opção.");
    return { ok: true };
  });

export const updateSandwichExtra = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500),
    imagePath: z.string().trim().max(500).nullable(),
    priceCents: z.number().int().min(0),
    available: z.boolean(),
    appliesTo: z.enum(extraTargets),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    if (data.imagePath && !data.imagePath.startsWith(`extras/${data.id}/`)) throw new Error("Caminho de imagem inválido.");
    const { error } = await context.supabase.from("sandwich_extras").update({
      name: data.name,
      description: data.description,
      image_url: data.imagePath,
      price_cents: data.priceCents,
      available: data.available,
      applies_to: data.appliesTo,
      updated_at: new Date().toISOString(),
    }).eq("id", data.id);
    if (error) throw new Error("Não foi possível alterar o extra.");
    return { ok: true };
  });

export const createSandwichExtra = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500),
    imagePath: z.string().trim().max(500).nullable(),
    priceCents: z.number().int().min(0),
    available: z.boolean(),
    displayOrder: z.number().int().min(0).max(999),
    appliesTo: z.enum(extraTargets),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    if (data.imagePath && !data.imagePath.startsWith(`extras/${data.id}/`)) throw new Error("Caminho de imagem inválido.");
    const slugBase = data.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "extra";
    const { error } = await context.supabase.from("sandwich_extras").insert({
      id: data.id,
      slug: `${slugBase}-${data.id.slice(0, 8)}`,
      name: data.name,
      description: data.description,
      image_url: data.imagePath,
      price_cents: data.priceCents,
      available: data.available,
      display_order: data.displayOrder,
      applies_to: data.appliesTo,
    });
    if (error) throw new Error("Não foi possível cadastrar o extra.");
    return { ok: true };
  });

export const saveNeighborhood = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => neighborhoodSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    const values = {
      name: data.name,
      fee_cents: data.feeCents,
      available: data.available,
      display_order: data.displayOrder,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { data: updated, error } = await context.supabase.from("delivery_neighborhoods")
        .update(values).eq("id", data.id).select("id").maybeSingle();
      if (error || !updated) throw new Error("Não foi possível alterar o bairro.");
    } else {
      const { error } = await context.supabase.from("delivery_neighborhoods").insert(values);
      if (error) throw new Error("Não foi possível cadastrar o bairro.");
    }
    return { ok: true };
  });

export const updateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), status: z.enum(["received", "confirmed", "preparing", "ready", "out_for_delivery", "completed", "cancelled"]) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireManager(context);
    const { error } = await context.supabase.from("orders").update({ status: data.status, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error("Não foi possível atualizar o pedido.");
    return { ok: true };
  });