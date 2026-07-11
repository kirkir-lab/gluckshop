import Link from "next/link";
import { getActiveProducts } from "@/lib/catalog";

export default async function HomePage() {
  const products = await getActiveProducts();

  return (
    <main className="min-h-screen bg-mint px-6 py-10">
      <h1 className="text-4xl font-bold text-ink">Gluck Shop</h1>
      <p className="mt-2 text-ink/80">Happy Shopping 🛋️</p>

      <div className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
        {products.map((p) => (
          <Link
            key={p.id}
            href={`/products/${p.id}`}
            className="rounded-2xl bg-white p-4 shadow hover:shadow-lg"
          >
            {p.images[0] && (
              <img src={p.images[0]} alt={p.name} className="mb-3 aspect-square w-full rounded-xl object-cover" />
            )}
            <h2 className="font-semibold text-ink">{p.name}</h2>
            {p.category && <p className="text-sm text-ink/60">{p.category}</p>}
          </Link>
        ))}
      </div>

      {products.length === 0 && <p className="mt-8 text-ink/70">Todavía no hay productos publicados.</p>}
    </main>
  );
}
