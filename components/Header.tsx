"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import GluckLogo from "@/components/GluckLogo";
import { CartIcon } from "@/components/icons";
import { getCart } from "@/lib/cart/cart-storage";

export default function Header() {
  const [itemCount, setItemCount] = useState(0);

  useEffect(() => {
    function syncCount() {
      const cart = getCart();
      setItemCount(cart.reduce((n, l) => n + l.quantity, 0));
    }
    syncCount();
    window.addEventListener("cart:updated", syncCount);
    return () => window.removeEventListener("cart:updated", syncCount);
  }, []);

  return (
    <header className="sticky top-0 z-10 border-b border-ink/10 bg-mint/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center">
          <GluckLogo variant="compact" />
        </Link>
        <Link
          href="/cart"
          className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors duration-150 hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          aria-label={`Carrito, ${itemCount} ${itemCount === 1 ? "producto" : "productos"}`}
        >
          <CartIcon className="h-6 w-6" />
          {itemCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-yellow px-1 text-xs font-bold text-ink">
              {itemCount}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
}
