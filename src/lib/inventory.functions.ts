import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

const unit=z.enum(["kg","g","l","ml","un"]);
const targetType=z.enum(["menu_item","menu_option","sandwich_extra"]);

async function requireManager(context:{supabase:any;userId:string}){
  const [admin,manager]=await Promise.all([context.supabase.rpc("has_role",{_user_id:context.userId,_role:"admin"}),context.supabase.rpc("has_role",{_user_id:context.userId,_role:"gerente"})]);
  if(!admin.data&&!manager.data)throw new Error("Apenas administradores e gerentes podem alterar estoque e fichas técnicas.");
}

export const getInventoryData=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  await requireManager(context);
  const [ingredients,components,items,options,extras,movements]=await Promise.all([
    context.supabase.from("ingredients").select("*").order("active",{ascending:false}).order("name"),
    context.supabase.from("recipe_components").select("*").order("created_at"),
    context.supabase.from("menu_items").select("id,name,price_cents,category,available").order("display_order"),
    context.supabase.from("menu_options").select("id,name,price_cents,option_group,available").order("display_order"),
    context.supabase.from("sandwich_extras").select("id,name,price_cents,available").order("display_order"),
    context.supabase.from("stock_movements").select("id,ingredient_id,movement_type,quantity,unit_cost_cents,reason,created_at").order("created_at",{ascending:false}).limit(40),
  ]);
  const error=ingredients.error??components.error??items.error??options.error??extras.error??movements.error;
  if(error)throw new Error("Não foi possível carregar o estoque e as fichas técnicas.");
  return {ingredients:ingredients.data??[],components:components.data??[],targets:[...(items.data??[]).map((x)=>({...x,target_type:"menu_item" as const,group:"Pratos e lanches"})),...(options.data??[]).map((x)=>({...x,target_type:"menu_option" as const,group:"Guarnições e acompanhamentos"})),...(extras.data??[]).map((x)=>({...x,target_type:"sandwich_extra" as const,group:"Extras dos lanches"}))],movements:movements.data??[]};
});

export const createIngredient=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({name:z.string().trim().min(2).max(100),unit,minimumStock:z.number().min(0).max(100000000)}).parse(input)).handler(async({data,context})=>{
  await requireManager(context);const {error}=await context.supabase.from("ingredients").insert({name:data.name,unit:data.unit,minimum_stock:data.minimumStock});if(error)throw new Error("Não foi possível cadastrar o ingrediente.");return {ok:true};
});

export const updateIngredient=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({id:z.string().uuid(),name:z.string().trim().min(2).max(100),unit,minimumStock:z.number().min(0).max(100000000),active:z.boolean()}).parse(input)).handler(async({data,context})=>{
  await requireManager(context);const {error}=await context.supabase.from("ingredients").update({name:data.name,unit:data.unit,minimum_stock:data.minimumStock,active:data.active,updated_at:new Date().toISOString()}).eq("id",data.id);if(error)throw new Error("Não foi possível atualizar o ingrediente.");return {ok:true};
});

export const recordStockMovement=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({ingredientId:z.string().uuid(),type:z.enum(["purchase","adjustment_in","adjustment_out"]),quantity:z.number().positive().max(100000000),unitCostCents:z.number().min(0).max(100000000).nullable(),reason:z.string().trim().min(2).max(200)}).parse(input)).handler(async({data,context})=>{
  await requireManager(context);const {error}=await context.supabase.rpc("record_stock_movement",{_ingredient_id:data.ingredientId,_movement_type:data.type,_quantity:data.quantity,_unit_cost_cents:data.type==="purchase"?(data.unitCostCents??0):0,_reason:data.reason});if(error)throw new Error("Não foi possível registrar a movimentação.");return {ok:true};
});

export const saveRecipe=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({targetType,targetId:z.string().uuid(),components:z.array(z.object({ingredientId:z.string().uuid(),quantity:z.number().positive().max(100000000)})).max(100)}).parse(input)).handler(async({data,context})=>{
  await requireManager(context);const {error}=await context.supabase.rpc("replace_recipe_components",{_target_type:data.targetType,_target_id:data.targetId,_components:data.components as Json});if(error)throw new Error("Não foi possível salvar a ficha técnica.");return {ok:true};
});

export const applyRecipePrice=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({targetType,targetId:z.string().uuid(),priceCents:z.number().int().min(0).max(100000000)}).parse(input)).handler(async({data,context})=>{
  await requireManager(context);const table=data.targetType==="menu_item"?"menu_items":data.targetType==="menu_option"?"menu_options":"sandwich_extras";const {error}=await context.supabase.from(table).update({price_cents:data.priceCents,updated_at:new Date().toISOString()}).eq("id",data.targetId);if(error)throw new Error("Não foi possível aplicar o preço sugerido.");return {ok:true};
});