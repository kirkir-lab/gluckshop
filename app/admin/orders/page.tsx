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
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
