import Link from "next/link";
import { getActiveProducts } from "@/lib/catalog";
import ProductCard from "@/components/ProductCard";
import EmptyState from "@/components/EmptyState";

export default async function HomePage() {
  const products = await getActiveProducts();

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-4xl font-bold text-ink">Gluck Shop</h1>
      <p className="mt-2 text-ink/80">Happy Shopping 🛋️</p>

      {products.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            emoji="🛋️"
            title="Todavía no hay productos publicados"
            description="Volvé pronto, estamos cargando el catálogo."
          />
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-3">
          {products.map((p) => (
            <Link
              key={p.id}
              href={`/products/${p.id}`}
              className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
            >
              <ProductCard
                name={p.name}
                category={p.category}
                imageUrl={p.images[0] ?? null}
                minPrice={p.minPrice}
                description={p.description}
              />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
