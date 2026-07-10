"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type ProductForm = {
  name: string;
  category: string;
  description: string;
  status: "draft" | "active";
};

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState<ProductForm | null>(null);

  useEffect(() => {
    fetch(`/api/admin/products/${id}`)
      .then((r) => r.json())
      .then((data) =>
        setForm({
          name: data.product.name,
          category: data.product.category ?? "",
          description: data.product.description ?? "",
          status: data.product.status,
        })
      );
  }, [id]);

  if (!form) return <p>Cargando…</p>;

  async function handleSave() {
    await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
  }

  async function handleDelete() {
    await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    router.push("/admin/products");
  }

  return (
    <div className="max-w-md rounded-lg bg-white p-6 shadow">
      <h1 className="mb-4 text-xl font-bold">Editar producto</h1>
      <input
        className="mb-3 w-full rounded border px-3 py-2"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />
      <input
        className="mb-3 w-full rounded border px-3 py-2"
        value={form.category}
        onChange={(e) => setForm({ ...form, category: e.target.value })}
      />
      <textarea
        className="mb-3 w-full rounded border px-3 py-2"
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />
      <select
        className="mb-3 w-full rounded border px-3 py-2"
        value={form.status}
        onChange={(e) => setForm({ ...form, status: e.target.value as "draft" | "active" })}
      >
        <option value="draft">Borrador</option>
        <option value="active">Activo</option>
      </select>
      <div className="flex gap-2">
        <button onClick={handleSave} className="rounded bg-yellow px-4 py-2 font-semibold">
          Guardar
        </button>
        <button onClick={handleDelete} className="rounded bg-red-100 px-4 py-2 text-red-700">
          Eliminar
        </button>
      </div>
    </div>
  );
}
