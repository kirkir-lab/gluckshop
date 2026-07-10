"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewProductPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      <h1 className="mb-4 text-xl font-bold">Nuevo producto</h1>
      <input
        className="mb-3 w-full rounded border px-3 py-2"
        placeholder="Nombre"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        className="mb-3 w-full rounded border px-3 py-2"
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
      <button className="rounded bg-yellow px-4 py-2 font-semibold" type="submit">
        Crear
      </button>
    </form>
  );
}
