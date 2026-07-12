"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewProductPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!name.trim()) {
      setNameError("Ingresá un nombre para el producto.");
      return;
    }
    setNameError(null);

    setSubmitting(true);
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, category, description, status: "draft" }),
    });
    const data = await res.json();
    router.push(`/admin/products/${data.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md rounded-lg bg-white p-6 shadow">
      <h1 className="mb-1 text-xl font-bold">Nuevo producto</h1>
      <p className="mb-4 text-sm text-gray-500">
        Se crea como <strong>Borrador</strong> — no aparece en la tienda hasta que lo actives desde la página de edición.
      </p>
      <input
        className="w-full rounded border px-3 py-2"
        placeholder="Nombre"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {nameError && <p className="mt-1 text-sm text-red-600">{nameError}</p>}
      <input
        className="mb-3 mt-3 w-full rounded border px-3 py-2"
        placeholder="Categoría"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
      />
      <textarea
        className="mb-3 w-full rounded border px-3 py-2"
        placeholder="Descripción"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <button
        className="rounded bg-yellow px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50"
        type="submit"
        disabled={submitting}
      >
        {submitting ? "Creando…" : "Crear"}
      </button>
    </form>
  );
}
