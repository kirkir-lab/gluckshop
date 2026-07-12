"use client";

import { useEffect, useState } from "react";

type Zone = {
  id: string;
  name: string;
  postal_codes: string[];
  is_fallback: boolean;
  cost: number;
};

export default function ShippingZonesPage() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [form, setForm] = useState({ name: "", postalCodes: "", isFallback: false, cost: "" });

  function load() {
    fetch("/api/admin/shipping-zones")
      .then((r) => r.json())
      .then((data) => setZones(data.zones ?? []));
  }

  useEffect(load, []);

  async function handleCreate() {
    await fetch("/api/admin/shipping-zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        postalCodes: form.postalCodes.split(",").map((s) => s.trim()).filter(Boolean),
        isFallback: form.isFallback,
        cost: Number(form.cost),
      }),
    });
    setForm({ name: "", postalCodes: "", isFallback: false, cost: "" });
    load();
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`¿Eliminar la zona "${name}"? Esta acción no se puede deshacer.`)) return;
    await fetch(`/api/admin/shipping-zones/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Zonas de envío</h1>
      {zones.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
          Todavía no hay zonas de envío cargadas.
        </p>
      ) : (
        <table className="w-full rounded-lg bg-white shadow">
          <thead>
            <tr className="border-b text-left">
              <th className="p-3">Zona</th>
              <th className="p-3">CPs</th>
              <th className="p-3">Fallback</th>
              <th className="p-3">Costo</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.id} className="border-b last:border-0">
                <td className="p-3">{z.name}</td>
                <td className="p-3">{z.postal_codes.join(", ")}</td>
                <td className="p-3">{z.is_fallback ? "Sí" : "No"}</td>
                <td className="p-3">${z.cost}</td>
                <td className="p-3">
                  <button onClick={() => handleDelete(z.id, z.name)} className="text-red-700">
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="mb-3 text-lg font-bold">Nueva zona</h2>
        <input
          className="mb-2 w-full rounded border px-3 py-2"
          placeholder="Nombre (ej. CABA)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="mb-2 w-full rounded border px-3 py-2"
          placeholder="Códigos postales separados por coma"
          value={form.postalCodes}
          onChange={(e) => setForm({ ...form, postalCodes: e.target.value })}
        />
        <input
          className="mb-2 w-full rounded border px-3 py-2"
          placeholder="Costo"
          type="number"
          value={form.cost}
          onChange={(e) => setForm({ ...form, cost: e.target.value })}
        />
        <label className="mb-2 flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.isFallback}
            onChange={(e) => setForm({ ...form, isFallback: e.target.checked })}
          />
          Usar como zona por defecto (fallback) si el CP no matchea ninguna otra
        </label>
        <button onClick={handleCreate} className="rounded bg-yellow px-4 py-2 font-semibold">
          Crear zona
        </button>
      </div>
    </div>
  );
}
