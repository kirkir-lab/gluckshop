import { supabaseBrowser } from "@/lib/supabase/client";
import type { Product, Variant } from "@/lib/types";

export type ProductListItem = Product & { minPrice: number | null };

export async function getActiveProducts(): Promise<ProductListItem[]> {
  const { data, error } = await supabaseBrowser()
    .from("products")
    .select("id, name, description, category, status, images, created_at, updated_at, variants(price)")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => {
    const prices = (p.variants ?? []).map((v: { price: number }) => Number(v.price));
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      category: p.category,
      status: p.status,
      images: p.images,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      minPrice: prices.length > 0 ? Math.min(...prices) : null,
    };
  });
}

export async function getProductWithVariants(
  id: string
): Promise<{ product: Product; variants: Variant[] }> {
  const db = supabaseBrowser();
  const { data: product, error } = await db.from("products").select("*").eq("id", id).single();
  if (error) throw error;

  const { data: variants, error: variantsError } = await db
    .from("variants")
    .select("*")
    .eq("product_id", id)
    .order("created_at", { ascending: true });
  if (variantsError) throw variantsError;

  return {
    product: {
      id: product.id,
      name: product.name,
      description: product.description,
      category: product.category,
      status: product.status,
      images: product.images,
      createdAt: product.created_at,
      updatedAt: product.updated_at,
    },
    variants: (variants ?? []).map((v) => ({
      id: v.id,
      productId: v.product_id,
      size: v.size,
      fabric: v.fabric,
      design: v.design,
      sku: v.sku,
      price: Number(v.price),
      stock: v.stock,
      imageUrl: v.image_url,
    })),
  };
}
