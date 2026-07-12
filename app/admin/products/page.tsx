"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type ProductRow = { id: string; name: string; category: string | null; status: string };

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);

  useEffect(() => {
    fetch("/api/admin/products")
      .then((r) => r.json())
      .then((data) => setProducts(data.products ?? []));
  }, []);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Productos</h1>
        <Link href="/admin/products/new" className="rounded-lg bg-yellow px-4 py-2 font-semibold">
          + Nuevo producto
        </Link>
      </div>
      {products.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
          Todavía no hay productos cargados.
        </p>
      ) : (
        <table className="w-full rounded-lg bg-white shadow">
          <thead>
            <tr className="border-b text-left">
              <th className="p-3">Nombre</th>
              <th className="p-3">Categoría</th>
              <th className="p-3">Estado</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b last:border-0">
                <td className="p-3">
                  <Link href={`/admin/products/${p.id}`} className="text-blue-600 underline">
                    {p.name}
                  </Link>
                </td>
                <td className="p-3">{p.category ?? "—"}</td>
                <td className="p-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      p.status === "active" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                    }`}
                  >
                    {p.status === "active" ? "Activo" : "Borrador"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
