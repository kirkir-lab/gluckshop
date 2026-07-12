"use client";

import { useEffect, useState } from "react";

type OrderRow = {
  id: string;
  customer_name: string;
  customer_phone: string;
  payment_method: string;
  status: string;
  total: number;
  created_at: string;
};

const STATUSES = [
  "pendiente",
  "pendiente_transferencia",
  "pagado",
  "en_preparacion",
  "enviado",
  "entregado",
  "cancelado",
];

const STATUS_COLORS: Record<string, string> = {
  pendiente: "bg-gray-100 text-gray-700",
  pendiente_transferencia: "bg-yellow-100 text-yellow-700",
  pagado: "bg-green-100 text-green-700",
  en_preparacion: "bg-blue-100 text-blue-700",
  enviado: "bg-purple-100 text-purple-700",
  entregado: "bg-green-100 text-green-700",
  cancelado: "bg-red-100 text-red-700",
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [filter, setFilter] = useState("");

  function load() {
    const query = filter ? `?status=${filter}` : "";
    fetch(`/api/admin/orders${query}`)
      .then((r) => r.json())
      .then((data) => setOrders(data.orders ?? []));
  }

  useEffect(load, [filter]);

  async function handleStatusChange(id: string, status: string) {
    await fetch(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    load();
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Pedidos</h1>
        <select
          className="rounded border px-3 py-2"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Todos los estados</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {orders.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
          Todavía no hay pedidos{filter ? " con ese estado" : ""}.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg bg-white shadow">
          <table className="w-full">
            <thead>
              <tr className="border-b text-left">
                <th className="p-3">Cliente</th>
                <th className="p-3">Teléfono</th>
                <th className="p-3">Pago</th>
                <th className="p-3">Total</th>
                <th className="p-3">Estado</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b last:border-0">
                  <td className="p-3">{o.customer_name}</td>
                  <td className="p-3">{o.customer_phone}</td>
                  <td className="p-3">{o.payment_method}</td>
                  <td className="p-3">${o.total}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[o.status] ?? "bg-gray-100 text-gray-700"}`}
                      >
                        {o.status}
                      </span>
                      <select
                        className="rounded border px-2 py-1"
                        value={o.status}
                        onChange={(e) => handleStatusChange(o.id, e.target.value)}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
