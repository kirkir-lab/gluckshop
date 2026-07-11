"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCart, cartTotal, clearCart } from "@/lib/cart/cart-storage";
import { matchZone } from "@/lib/shipping/match-zone";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { CartLine, ShippingZone } from "@/lib/types";

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [shippingMethod, setShippingMethod] = useState<"pickup" | "courier">("pickup");
  const [postalCode, setPostalCode] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    pickupNote: "",
  });
  const [paymentMethod, setPaymentMethod] = useState<"mercadopago" | "transfer">("mercadopago");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCart(getCart());
    supabaseBrowser()
      .from("shipping_zones")
      .select("*")
      .then(({ data }) => {
        setZones(
          (data ?? []).map((z: any) => ({
            id: z.id,
            name: z.name,
            postalCodes: z.postal_codes,
            isFallback: z.is_fallback,
            cost: Number(z.cost),
          }))
        );
      });
  }, []);

  const matchedZone = shippingMethod === "courier" ? matchZone(postalCode, zones) : null;
  const shippingCost = shippingMethod === "pickup" ? 0 : matchedZone?.cost ?? 0;
  const total = cartTotal(cart) + shippingCost;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (shippingMethod === "courier" && !matchedZone) {
      setError("No pudimos calcular el envío para ese código postal. Probá con otro o elegí retiro en local.");
      return;
    }

    setSubmitting(true);
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName: form.name,
        customerEmail: form.email,
        customerPhone: form.phone,
        shippingMethod,
        shippingAddress: shippingMethod === "courier" ? form.address : null,
        postalCode: shippingMethod === "courier" ? postalCode : null,
        pickupNote: shippingMethod === "pickup" ? form.pickupNote : null,
        shippingZoneId: matchedZone?.id ?? null,
        paymentMethod,
        items: cart.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
      }),
    });

    const data = await res.json();
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error ?? "No pudimos procesar el pedido.");
      return;
    }

    clearCart();
    if (data.redirectUrl) {
      window.location.href = data.redirectUrl;
    } else {
      router.push(`/checkout/pending?orderId=${data.orderId}&whatsapp=${encodeURIComponent(data.whatsappUrl)}`);
    }
  }

  return (
    <main className="min-h-screen bg-mint px-6 py-10">
      <form onSubmit={handleSubmit} className="mx-auto max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-ink">Checkout</h1>

        <input
          className="w-full rounded border px-3 py-2"
          placeholder="Nombre y apellido"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="w-full rounded border px-3 py-2"
          placeholder="Email"
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          className="w-full rounded border px-3 py-2"
          placeholder="Teléfono"
          required
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />

        <div>
          <label className="mb-2 block font-semibold text-ink">Envío</label>
          <select
            className="w-full rounded border px-3 py-2"
            value={shippingMethod}
            onChange={(e) => setShippingMethod(e.target.value as "pickup" | "courier")}
          >
            <option value="pickup">Retiro en el local</option>
            <option value="courier">Envío a domicilio</option>
          </select>
        </div>

        {shippingMethod === "courier" ? (
          <>
            <input
              className="w-full rounded border px-3 py-2"
              placeholder="Dirección"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <input
              className="w-full rounded border px-3 py-2"
              placeholder="Código postal"
              required
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
            />
            {postalCode && (
              <p className="text-sm text-ink/70">
                {matchedZone ? `Costo de envío (${matchedZone.name}): $${matchedZone.cost}` : "Calculando…"}
              </p>
            )}
          </>
        ) : (
          <input
            className="w-full rounded border px-3 py-2"
            placeholder="¿Cuándo pasás a retirar? (día/horario aprox.)"
            value={form.pickupNote}
            onChange={(e) => setForm({ ...form, pickupNote: e.target.value })}
          />
        )}

        <div>
          <label className="mb-2 block font-semibold text-ink">Forma de pago</label>
          <select
            className="w-full rounded border px-3 py-2"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as "mercadopago" | "transfer")}
          >
            <option value="mercadopago">Mercado Pago</option>
            <option value="transfer">Transferencia / WhatsApp</option>
          </select>
        </div>

        <p className="text-lg font-bold text-ink">Total: ${total}</p>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting || cart.length === 0}
          className="w-full rounded-lg bg-yellow py-3 font-semibold text-ink disabled:opacity-50"
        >
          {submitting ? "Procesando…" : "Confirmar pedido"}
        </button>
      </form>
    </main>
  );
}
