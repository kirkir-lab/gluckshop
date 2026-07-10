import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  const { data, error } = await supabaseServer()
    .from("products")
    .select("id, name, category, status, images")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ products: data });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { data, error } = await supabaseServer()
    .from("products")
    .insert({
      name: body.name,
      description: body.description ?? null,
      category: body.category ?? null,
      status: body.status ?? "draft",
      images: body.images ?? [],
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id });
}
