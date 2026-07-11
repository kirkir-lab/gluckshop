"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getProductWithVariants } from "@/lib/catalog";
import { addToCart } from "@/lib/cart/cart-storage";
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

  if (!product) return <p className="p-10">Cargando…</p>;

  const selected = variants.find((v) => v.id === selectedId);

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
    <main className="min-h-screen bg-mint px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-ink">{product.name}</h1>
        {product.description && <p className="mt-2 text-ink/80">{product.description}</p>}

        <div className="mt-6">
          <label className="mb-2 block font-semibold text-ink">Elegí una opción</label>
          <select
            className="w-full rounded border px-3 py-2"
            value={selectedId ?? ""}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id} disabled={v.stock === 0}>
                {[v.size, v.fabric, v.design].filter(Boolean).join(" / ")} — ${v.price}
                {v.stock === 0 ? " (sin stock)" : ""}
              </option>
            ))}
          </select>
        </div>

        {selected && (
          <button
            onClick={handleAdd}
            disabled={selected.stock === 0}
            className="mt-6 rounded-lg bg-yellow px-6 py-3 font-semibold text-ink disabled:opacity-50"
          >
            {added ? "¡Agregado!" : "Agregar al carrito"}
          </button>
        )}
      </div>
    </main>
  );
}
