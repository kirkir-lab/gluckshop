"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCart, updateQuantity, removeFromCart, cartTotal } from "@/lib/cart/cart-storage";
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
    <main className="min-h-screen bg-mint px-6 py-10">
      <h1 className="text-2xl font-bold text-ink">Tu carrito</h1>

      {cart.length === 0 && <p className="mt-4 text-ink/70">El carrito está vacío.</p>}

      <div className="mt-6 space-y-4">
        {cart.map((line) => (
          <div key={line.variantId} className="flex items-center gap-4 rounded-xl bg-white p-4 shadow">
            {line.imageUrl && <img src={line.imageUrl} alt="" className="h-16 w-16 rounded object-cover" />}
            <div className="flex-1">
              <p className="font-semibold text-ink">{line.productName}</p>
              <p className="text-sm text-ink/60">{line.variantLabel}</p>
              <p className="text-sm text-ink/60">${line.unitPrice} c/u</p>
            </div>
            <input
              type="number"
              min={1}
              className="w-16 rounded border px-2 py-1"
              value={line.quantity}
              onChange={(e) => handleQuantityChange(line.variantId, Number(e.target.value))}
            />
            <button onClick={() => handleRemove(line.variantId)} className="text-red-700">
              Quitar
            </button>
          </div>
        ))}
      </div>

      {cart.length > 0 && (
        <div className="mt-6 flex items-center justify-between rounded-xl bg-white p-4 shadow">
          <p className="text-lg font-bold text-ink">Total: ${cartTotal(cart)}</p>
          <Link href="/checkout" className="rounded-lg bg-yellow px-6 py-3 font-semibold text-ink">
            Ir a pagar
          </Link>
        </div>
      )}
    </main>
  );
}
