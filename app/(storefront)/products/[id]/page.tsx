"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getProductWithVariants } from "@/lib/catalog";
import { addToCart } from "@/lib/cart/cart-storage";
import Button from "@/components/Button";
import VariantPicker from "@/components/VariantPicker";
import GluckLogo from "@/components/GluckLogo";
import type { Product, Variant } from "@/lib/types";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    getProductWithVariants(id).then(({ product, variants }) => {
      setProduct(product);
      setVariants(variants);
      setSelectedId(variants[0]?.id ?? null);
    });
  }, [id]);

  if (!product) return <p className="px-6 py-10 text-ink">Cargando…</p>;

  const selected = variants.find((v) => v.id === selectedId);
  const imageUrl = selected?.imageUrl ?? product.images[0] ?? null;

  function handleAdd() {
    if (!product || !selected) return;
    addToCart({
      variantId: selected.id,
      productName: product.name,
      variantLabel: [selected.size, selected.fabric, selected.design].filter(Boolean).join(" / "),
      unitPrice: selected.price,
      quantity: 1,
      imageUrl: selected.imageUrl ?? product.images[0] ?? null,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="grid gap-8 rounded-2xl bg-white p-6 shadow md:grid-cols-2">
        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-mint/40">
          {imageUrl ? (
            <img src={imageUrl} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <GluckLogo variant="icon" className="h-24 w-24 opacity-30" />
          )}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-ink">{product.name}</h1>
          {product.description && <p className="mt-2 text-ink/80">{product.description}</p>}

          <div className="mt-6">
            <p className="mb-2 font-semibold text-ink">Elegí una opción</p>
            <VariantPicker variants={variants} selectedId={selectedId} onSelect={setSelectedId} />
          </div>

          {selected && (
            <Button onClick={handleAdd} disabled={selected.stock === 0} className="mt-6 w-full">
              {added ? "¡Agregado!" : "Agregar al carrito"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
