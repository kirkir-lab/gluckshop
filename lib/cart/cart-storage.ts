import type { CartLine } from "@/lib/types";

const STORAGE_KEY = "gluck_cart";

function isBrowser() {
  return typeof window !== "undefined";
}

export function getCart(): CartLine[] {
  if (!isBrowser()) return [];
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as CartLine[]) : [];
}

function saveCart(cart: CartLine[]) {
  if (!isBrowser()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  window.dispatchEvent(new Event("cart:updated"));
}

export function addToCart(line: CartLine) {
  const cart = getCart();
  const existing = cart.find((l) => l.variantId === line.variantId);
  if (existing) {
    existing.quantity += line.quantity;
  } else {
    cart.push({ ...line });
  }
  saveCart(cart);
}

export function updateQuantity(variantId: string, quantity: number) {
  const cart = getCart();
  const line = cart.find((l) => l.variantId === variantId);
  if (line) line.quantity = quantity;
  saveCart(cart);
}

export function removeFromCart(variantId: string) {
  saveCart(getCart().filter((l) => l.variantId !== variantId));
}

export function clearCart() {
  saveCart([]);
}

export function cartTotal(cart: CartLine[]): number {
  return cart.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
}
