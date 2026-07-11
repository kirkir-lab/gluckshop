import { NextRequest, NextResponse } from "next/server";
import { MercadoPagoConfig, Payment } from "mercadopago";
import { supabaseServer } from "@/lib/supabase/server";
import { markWebhookProcessed } from "@/lib/mercadopago/idempotency";

const client = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN! });

export async function POST(request: NextRequest) {
  const body = await request.json();

  if (body.type !== "payment") {
    return NextResponse.json({ ok: true });
  }

  const paymentId = String(body.data.id);
  const isNew = await markWebhookProcessed(paymentId);
  if (!isNew) {
    return NextResponse.json({ ok: true, deduped: true });
  }

  const payment = new Payment(client);
  const paymentData = await payment.get({ id: paymentId });

  if (paymentData.status === "approved") {
    const orderId = paymentData.external_reference;
    await supabaseServer()
      .from("orders")
      .update({ status: "pagado", mp_payment_id: paymentId, updated_at: new Date().toISOString() })
      .eq("id", orderId);
  }

  return NextResponse.json({ ok: true });
}
