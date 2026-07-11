import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  const { data, error } = await supabaseServer()
    .from("shipping_zones")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ zones: data });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { error } = await supabaseServer().from("shipping_zones").insert({
    name: body.name,
    postal_codes: body.postalCodes ?? [],
    is_fallback: body.isFallback ?? false,
    cost: body.cost,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
