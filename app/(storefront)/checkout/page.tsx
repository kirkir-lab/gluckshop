"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCart, cartTotal, clearCart } from "@/lib/cart/cart-storage";
import { matchZone } from "@/lib/shipping/match-zone";
import { supabaseBrowser } from "@/lib/supabase/client";
import Button from "@/components/Button";
import RadioCardGroup from "@/components/RadioCardGroup";
import type { CartLine, ShippingZone } from "@/lib/types";

type FormErrors = Partial<Record<"name" | "email" | "phone" | "address" | "postalCode", string>>;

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
  const [paymentMethod, setPaymentMethod] = useState<"webpay" | "transfer">("webpay");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});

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

  function validate(): FormErrors {
    const errors: FormErrors = {};
    if (!form.name.trim()) errors.name = "Ingresá tu nombre y apellido.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errors.email = "Ingresá un email válido.";
    if (!form.phone.trim()) errors.phone = "Ingresá un teléfono de contacto.";
    if (shippingMethod === "courier") {
      if (!form.address.trim()) errors.address = "Ingresá la dirección de envío.";
      if (!postalCode.trim()) errors.postalCode = "Ingresá el código postal.";
    }
    return errors;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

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
    <div className="mx-auto max-w-4xl px-6 py-10">
      <form onSubmit={handleSubmit} className="grid gap-6 md:grid-cols-3">
        <div className="space-y-4 rounded-2xl bg-white p-6 shadow md:col-span-2">
          <h1 className="text-2xl font-bold text-ink">Checkout</h1>

          <div>
            <label htmlFor="checkout-name" className="sr-only">
              Nombre y apellido
            </label>
            <input
              id="checkout-name"
              className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.name ? "border-red-400" : "border-ink/20"}`}
              placeholder="Nombre y apellido"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              aria-invalid={!!fieldErrors.name}
              aria-describedby={fieldErrors.name ? "checkout-name-error" : undefined}
            />
            {fieldErrors.name && (
              <p id="checkout-name-error" className="mt-1 text-sm text-red-600">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="checkout-email" className="sr-only">
              Email
            </label>
            <input
              id="checkout-email"
              className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.email ? "border-red-400" : "border-ink/20"}`}
              placeholder="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? "checkout-email-error" : undefined}
            />
            {fieldErrors.email && (
              <p id="checkout-email-error" className="mt-1 text-sm text-red-600">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="checkout-phone" className="sr-only">
              Teléfono
            </label>
            <input
              id="checkout-phone"
              className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.phone ? "border-red-400" : "border-ink/20"}`}
              placeholder="Teléfono"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              aria-invalid={!!fieldErrors.phone}
              aria-describedby={fieldErrors.phone ? "checkout-phone-error" : undefined}
            />
            {fieldErrors.phone && (
              <p id="checkout-phone-error" className="mt-1 text-sm text-red-600">
                {fieldErrors.phone}
              </p>
            )}
          </div>

          <div>
            <p className="mb-2 font-semibold text-ink">Envío</p>
            <RadioCardGroup
              name="Método de envío"
              value={shippingMethod}
              onChange={(v) => setShippingMethod(v as "pickup" | "courier")}
              options={[
                { value: "pickup", label: "Retiro en el local", description: "Sin costo" },
                { value: "courier", label: "Envío a domicilio", description: "Costo según código postal" },
              ]}
            />
          </div>

          {shippingMethod === "courier" ? (
            <>
              <div>
                <label htmlFor="checkout-address" className="sr-only">
                  Dirección
                </label>
                <input
                  id="checkout-address"
                  className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.address ? "border-red-400" : "border-ink/20"}`}
                  placeholder="Dirección"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  aria-invalid={!!fieldErrors.address}
                  aria-describedby={fieldErrors.address ? "checkout-address-error" : undefined}
                />
                {fieldErrors.address && (
                  <p id="checkout-address-error" className="mt-1 text-sm text-red-600">
                    {fieldErrors.address}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="checkout-postal-code" className="sr-only">
                  Código postal
                </label>
                <input
                  id="checkout-postal-code"
                  className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.postalCode ? "border-red-400" : "border-ink/20"}`}
                  placeholder="Código postal"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  aria-invalid={!!fieldErrors.postalCode}
                  aria-describedby={fieldErrors.postalCode ? "checkout-postal-code-error" : undefined}
                />
                {fieldErrors.postalCode && (
                  <p id="checkout-postal-code-error" className="mt-1 text-sm text-red-600">
                    {fieldErrors.postalCode}
                  </p>
                )}
                {postalCode && (
                  <p className="mt-1 text-sm text-ink/70">
                    {matchedZone ? `Costo de envío (${matchedZone.name}): $${matchedZone.cost}` : "Calculando…"}
                  </p>
                )}
              </div>
            </>
          ) : (
            <input
              className="w-full rounded border border-ink/20 px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              placeholder="¿Cuándo pasás a retirar? (día/horario aprox.)"
              value={form.pickupNote}
              onChange={(e) => setForm({ ...form, pickupNote: e.target.value })}
            />
          )}

          <div>
            <p className="mb-2 font-semibold text-ink">Forma de pago</p>
            <RadioCardGroup
              name="Forma de pago"
              value={paymentMethod}
              onChange={(v) => setPaymentMethod(v as "webpay" | "transfer")}
              options={[
                { value: "webpay", label: "Webpay Plus", description: "Pago online con tarjetas chilenas" },
                { value: "transfer", label: "Transferencia / WhatsApp", description: "Coordinás por WhatsApp" },
              ]}
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="h-fit space-y-4 rounded-2xl bg-white p-6 shadow">
          <h2 className="font-semibold text-ink">Resumen</h2>
          <div className="space-y-1 text-sm text-ink/70">
            <div className="flex justify-between">
              <span>Productos</span>
              <span>${cartTotal(cart)}</span>
            </div>
            <div className="flex justify-between">
              <span>Envío</span>
              <span>${shippingCost}</span>
            </div>
          </div>
          <p className="border-t border-ink/10 pt-3 text-lg font-bold text-ink">Total: ${total}</p>
          <Button type="submit" disabled={submitting || cart.length === 0} className="w-full">
            {submitting ? "Procesando…" : "Confirmar pedido"}
          </Button>
        </div>
      </form>
    </div>
  );
}
