"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type ProductForm = {
  name: string;
  category: string;
  description: string;
  status: "draft" | "active";
};

type VariantRow = {
  id: string;
  size: string | null;
  fabric: string | null;
  design: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
};

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState<ProductForm | null>(null);
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [newVariant, setNewVariant] = useState({ size: "", fabric: "", design: "", price: "", stock: "" });
  const [uploading, setUploading] = useState(false);

  function load() {
    fetch(`/api/admin/products/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setForm({
          name: data.product.name,
          category: data.product.category ?? "",
          description: data.product.description ?? "",
          status: data.product.status,
        });
        setVariants(
          data.variants.map((v: any) => ({
            id: v.id,
            size: v.size,
            fabric: v.fabric,
            design: v.design,
            price: v.price,
            stock: v.stock,
            imageUrl: v.image_url,
          }))
        );
      });
  }

  useEffect(load, [id]);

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

  async function handleAddVariant() {
    await fetch("/api/admin/variants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: id,
        size: newVariant.size,
        fabric: newVariant.fabric,
        design: newVariant.design,
        price: Number(newVariant.price),
        stock: Number(newVariant.stock),
      }),
    });
    setNewVariant({ size: "", fabric: "", design: "", price: "", stock: "" });
    load();
  }

  async function handleDeleteVariant(variantId: string) {
    await fetch(`/api/admin/variants/${variantId}`, { method: "DELETE" });
    load();
  }

  async function handleUploadImage(variantId: string, file: File) {
    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body });
    const { url } = await res.json();
    const variant = variants.find((v) => v.id === variantId)!;
    await fetch(`/api/admin/variants/${variantId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...variant, imageUrl: url }),
    });
    setUploading(false);
    load();
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="rounded-lg bg-white p-6 shadow">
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
            Eliminar producto
          </button>
        </div>
      </div>

      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="mb-1 text-lg font-bold">Variantes</h2>
        <p className="mb-4 text-sm text-gray-500">
          Las fotos se suben por variante — agregá el talle/tela/diseño primero y después vas a poder subirle una imagen a cada una.
        </p>

        {variants.length === 0 ? (
          <p className="mb-4 rounded border border-dashed border-gray-300 p-4 text-center text-sm text-gray-500">
            Todavía no hay variantes. Agregá una abajo para poder subirle una foto.
          </p>
        ) : (
          <div className="mb-4 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b">
                  <th className="p-2">Tamaño</th>
                  <th className="p-2">Tela</th>
                  <th className="p-2">Diseño</th>
                  <th className="p-2">Precio</th>
                  <th className="p-2">Stock</th>
                  <th className="p-2">Imagen</th>
                  <th className="p-2"></th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => (
                  <tr key={v.id} className="border-b last:border-0">
                    <td className="p-2">{v.size ?? "—"}</td>
                    <td className="p-2">{v.fabric ?? "—"}</td>
                    <td className="p-2">{v.design ?? "—"}</td>
                    <td className="p-2">${v.price}</td>
                    <td className="p-2">{v.stock}</td>
                    <td className="p-2">
                      <div className="flex items-center gap-2">
                        {v.imageUrl && (
                          <img
                            src={v.imageUrl}
                            alt=""
                            className="h-10 w-10 rounded object-cover"
                          />
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploading}
                          onChange={(e) => e.target.files && handleUploadImage(v.id, e.target.files[0])}
                        />
                      </div>
                    </td>
                    <td className="p-2">
                      <button onClick={() => handleDeleteVariant(v.id)} className="text-red-700">
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Tamaño"
            value={newVariant.size}
            onChange={(e) => setNewVariant({ ...newVariant, size: e.target.value })}
          />
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Tela"
            value={newVariant.fabric}
            onChange={(e) => setNewVariant({ ...newVariant, fabric: e.target.value })}
          />
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Diseño"
            value={newVariant.design}
            onChange={(e) => setNewVariant({ ...newVariant, design: e.target.value })}
          />
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Precio"
            type="number"
            value={newVariant.price}
            onChange={(e) => setNewVariant({ ...newVariant, price: e.target.value })}
          />
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Stock"
            type="number"
            value={newVariant.stock}
            onChange={(e) => setNewVariant({ ...newVariant, stock: e.target.value })}
          />
          <button onClick={handleAddVariant} className="rounded bg-yellow px-4 py-1 font-semibold">
            + Agregar variante
          </button>
        </div>
      </div>
    </div>
  );
}
