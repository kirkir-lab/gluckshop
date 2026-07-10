import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { data, error } = await supabaseServer()
    .from("variants")
    .insert({
      product_id: body.productId,
      size: body.size ?? null,
      fabric: body.fabric ?? null,
      design: body.design ?? null,
      sku: body.sku ?? null,
      price: body.price,
      stock: body.stock ?? 0,
      image_url: body.imageUrl ?? null,
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id });
}
