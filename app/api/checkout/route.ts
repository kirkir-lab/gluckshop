import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { matchZone } from "@/lib/shipping/match-zone";
import type { ShippingZone } from "@/lib/types";

function buildWhatsappUrl(orderId: string, total: number) {
  const phone = process.env.NEXT_PUBLIC_STORE_WHATSAPP ?? "";
  const text = encodeURIComponent(
    `Hola! Hice el pedido ${orderId} por $${total} y quiero coordinar el pago por transferencia.`
  );
  return `https://wa.me/${phone}?text=${text}`;
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const db = supabaseServer();

  let shippingCost = 0;
  let shippingZoneId: string | null = null;

  if (body.shippingMethod === "courier") {
    const { data: zoneRows } = await db.from("shipping_zones").select("*");
    const zones: ShippingZone[] = (zoneRows ?? []).map((z: any) => ({
      id: z.id,
      name: z.name,
      postalCodes: z.postal_codes,
      isFallback: z.is_fallback,
      cost: Number(z.cost),
    }));
    const zone = matchZone(body.postalCode, zones);
    if (!zone) {
      return NextResponse.json({ error: "No pudimos calcular el envío para ese código postal." }, { status: 400 });
    }
    shippingCost = zone.cost;
    shippingZoneId = zone.id;
  }

  const status = body.paymentMethod === "transfer" ? "pendiente_transferencia" : "pendiente";

  // The RPC's JSON items expect snake_case keys (variant_id) to match the
  // `v_item->>'variant_id'` lookup inside create_order — the cart sends camelCase.
  const items = (body.items as { variantId: string; quantity: number }[]).map((i) => ({
    variant_id: i.variantId,
    quantity: i.quantity,
  }));

  const { data: orderId, error } = await db.rpc("create_order", {
    p_customer_name: body.customerName,
    p_customer_email: body.customerEmail,
    p_customer_phone: body.customerPhone,
    p_shipping_method: body.shippingMethod,
    p_shipping_address: body.shippingAddress,
    p_postal_code: body.postalCode,
    p_pickup_note: body.pickupNote,
    p_shipping_zone_id: shippingZoneId,
    p_shipping_cost: shippingCost,
    p_payment_method: body.paymentMethod,
    p_status: status,
    p_items: items,
  });

  if (error) {
    if (error.message.startsWith("INSUFFICIENT_STOCK")) {
      return NextResponse.json(
        { error: "Uno de los productos ya no tiene stock suficiente." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (body.paymentMethod === "transfer") {
    const { data: order } = await db.from("orders").select("total").eq("id", orderId).single();
    return NextResponse.json({
      orderId,
      whatsappUrl: buildWhatsappUrl(orderId, order?.total ?? 0),
    });
  }

  if (body.paymentMethod === "mercadopago") {
    const { data: items, error: itemsError } = await db
      .from("order_items")
      .select("variant_id, quantity, unit_price")
      .eq("order_id", orderId);

    if (itemsError || !items || items.length === 0) {
      return NextResponse.json(
        { error: "No pudimos generar el link de pago. Contactanos con tu número de pedido." },
        { status: 500 }
      );
    }

    const { createPreference } = await import("@/lib/mercadopago/client");
    const redirectUrl = await createPreference({
      orderId,
      items: items.map((i) => ({
        title: `Variante ${i.variant_id}`,
        unitPrice: Number(i.unit_price),
        quantity: i.quantity,
      })),
      shippingCost,
    });

    return NextResponse.json({ orderId, redirectUrl });
  }

  return NextResponse.json({ orderId });
}
