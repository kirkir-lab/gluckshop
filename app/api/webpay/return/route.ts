import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { commitTransaction } from "@/lib/webpay/client";
import { markPaymentEventProcessed } from "@/lib/payments/idempotency";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const tokenWs = form.get("token_ws")?.toString();
  const tbkToken = form.get("TBK_TOKEN")?.toString();
  const token = tokenWs ?? tbkToken;

  if (!token) {
    return NextResponse.redirect(new URL("/checkout/failure", request.url));
  }

  const db = supabaseServer();
  const isNew = await markPaymentEventProcessed(token);

  if (isNew) {
    if (tokenWs) {
      const { approved } = await commitTransaction(tokenWs);
      await db
        .from("orders")
        .update({ status: approved ? "pagado" : "cancelado", updated_at: new Date().toISOString() })
        .eq("payment_reference", tokenWs);
    } else {
      // Flujo abortado: el usuario canceló o hizo timeout en la página de
      // Transbank antes de terminar. No hay nada que confirmar con commit().
      await db
        .from("orders")
        .update({ status: "cancelado", updated_at: new Date().toISOString() })
        .eq("payment_reference", token);
    }
  }

  const { data: order } = await db.from("orders").select("status").eq("payment_reference", token).single();
  const success = order?.status === "pagado";

  return NextResponse.redirect(new URL(success ? "/checkout/success" : "/checkout/failure", request.url));
}
