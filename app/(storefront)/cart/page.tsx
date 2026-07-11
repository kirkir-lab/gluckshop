"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCart, updateQuantity, removeFromCart, cartTotal } from "@/lib/cart/cart-storage";
import Button from "@/components/Button";
import QuantityStepper from "@/components/QuantityStepper";
import EmptyState from "@/components/EmptyState";
import { TrashIcon } from "@/components/icons";
import type { CartLine } from "@/lib/types";

export default function CartPage() {
  const [cart, setCart] = useState<CartLine[]>([]);

  useEffect(() => setCart(getCart()), []);

  function handleQuantityChange(variantId: string, quantity: number) {
    updateQuantity(variantId, quantity);
    setCart(getCart());
  }

  function handleRemove(variantId: string) {
    removeFromCart(variantId);
    setCart(getCart());
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="text-2xl font-bold text-ink">Tu carrito</h1>

      {cart.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            emoji="🛒"
            title="El carrito está vacío"
            description="Todavía no agregaste nada."
            ctaLabel="Ver catálogo"
            ctaHref="/"
          />
        </div>
      ) : (
        <>
          <div className="mt-6 space-y-4">
            {cart.map((line) => (
              <div key={line.variantId} className="flex items-center gap-4 rounded-xl bg-white p-4 shadow">
                {line.imageUrl && <img src={line.imageUrl} alt="" className="h-16 w-16 rounded object-cover" />}
                <div className="flex-1">
                  <p className="font-semibold text-ink">{line.productName}</p>
                  <p className="text-sm text-ink/60">{line.variantLabel}</p>
                  <p className="text-sm text-ink/60">${line.unitPrice} c/u</p>
                </div>
                <QuantityStepper value={line.quantity} onChange={(quantity) => handleQuantityChange(line.variantId, quantity)} />
                <button
                  onClick={() => handleRemove(line.variantId)}
                  aria-label="Quitar del carrito"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-ink/60 transition-colors duration-150 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                >
                  <TrashIcon className="h-5 w-5" />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between rounded-xl bg-white p-4 shadow">
            <p className="text-lg font-bold text-ink">Total: ${cartTotal(cart)}</p>
            <Link href="/checkout">
              <Button>Ir a pagar</Button>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
