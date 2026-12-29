CREATE OR REPLACE FUNCTION public.place_online_order(_order jsonb, _items jsonb)
RETURNS TABLE(order_number bigint, total_cents integer, tracking_token uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE o public.orders;
BEGIN
 INSERT INTO public.orders(unit_id,customer_id,table_id,table_label,customer_name,customer_phone,fulfillment_type,neighborhood_id,address,address_number,address_complement,payment_method,change_for_cents,notes,subtotal_cents,delivery_fee_cents,total_cents,coupon_code)
 SELECT input_order.unit_id,input_order.customer_id,input_order.table_id,input_order.table_label,input_order.customer_name,input_order.customer_phone,input_order.fulfillment_type,input_order.neighborhood_id,input_order.address,input_order.address_number,input_order.address_complement,input_order.payment_method,input_order.change_for_cents,input_order.notes,input_order.subtotal_cents,input_order.delivery_fee_cents,input_order.total_cents,input_order.coupon_code
 FROM jsonb_populate_record(NULL::public.orders,_order) AS input_order
 RETURNING orders.* INTO o;
 INSERT INTO public.order_items(order_id,menu_item_id,item_name,quantity,unit_price_cents,selections,notes)
 SELECT o.id,input_item.menu_item_id,input_item.item_name,input_item.quantity,input_item.unit_price_cents,input_item.selections,input_item.notes
 FROM jsonb_populate_recordset(NULL::public.order_items,_items) AS input_item;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pedido sem itens.'; END IF;
 RETURN QUERY SELECT o.order_number,o.total_cents,o.tracking_token;
END
$function$;
REVOKE ALL ON FUNCTION public.place_online_order(jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.place_online_order(jsonb,jsonb) TO service_role;