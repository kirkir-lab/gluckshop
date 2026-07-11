// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { getCart, addToCart, updateQuantity, removeFromCart, clearCart, cartTotal } from "@/lib/cart/cart-storage";

const line = {
  variantId: "v1",
  productName: "Almohadón Rombos",
  variantLabel: "40x40 / Lino",
  unitPrice: 5000,
  quantity: 1,
  imageUrl: null,
};

describe("cart storage", () => {
  beforeEach(() => clearCart());

  it("starts empty", () => {
    expect(getCart()).toEqual([]);
  });

  it("adds a new line", () => {
    addToCart(line);
    expect(getCart()).toHaveLength(1);
    expect(getCart()[0].variantId).toBe("v1");
  });

  it("increments quantity when adding the same variant twice", () => {
    addToCart(line);
    addToCart(line);
    expect(getCart()).toHaveLength(1);
    expect(getCart()[0].quantity).toBe(2);
  });

  it("updates quantity directly", () => {
    addToCart(line);
    updateQuantity("v1", 5);
    expect(getCart()[0].quantity).toBe(5);
  });

  it("removes a line", () => {
    addToCart(line);
    removeFromCart("v1");
    expect(getCart()).toEqual([]);
  });

  it("computes the total across lines", () => {
    addToCart(line);
    addToCart({ ...line, variantId: "v2", unitPrice: 3000, quantity: 2 });
    expect(cartTotal(getCart())).toBe(5000 * 1 + 3000 * 2);
  });

  it("dispatches a cart:updated event when the cart changes", () => {
    const handler = vi.fn();
    window.addEventListener("cart:updated", handler);
    addToCart(line);
    window.removeEventListener("cart:updated", handler);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
