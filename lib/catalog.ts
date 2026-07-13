import { supabaseBrowser } from "@/lib/supabase/client";
import type { Product, Variant } from "@/lib/types";

export type ProductListItem = Product & { minPrice: number | null; thumbnailUrl: string | null };

export async function getActiveProducts(): Promise<ProductListItem[]> {
  const { data, error } = await supabaseBrowser()
    .from("products")
    .select("id, name, description, category, status, images, created_at, updated_at, variants(price, image_url)")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => {
    const variants = (p.variants ?? []) as { price: number; image_url: string | null }[];
    const prices = variants.map((v) => Number(v.price));
    // Images are uploaded per-variant in the admin panel — products.images is
    // rarely set directly, so fall back to the first variant with a photo.
    const variantImage = variants.find((v) => v.image_url)?.image_url ?? null;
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
      thumbnailUrl: p.images?.[0] ?? variantImage,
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
