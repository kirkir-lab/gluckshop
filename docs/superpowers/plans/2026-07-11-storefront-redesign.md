# Storefront Visual Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Gluck Shop public storefront (catalog, product detail, cart, checkout, and result pages) a real component-based design system with visible navigation and a live cart indicator, replacing the current bare, header-less, copy-pasted-Tailwind pages.

**Architecture:** A new `components/` directory holds presentational, controlled React components (no data-fetching inside them, except `Header` which reads the cart for its badge). All storefront pages move into a Next.js route group `app/(storefront)/` with a shared layout (`Header` + `Footer`) — this does not change any URL, only file location. `/admin/**` and `app/api/**` are untouched. The Gluck logo (provided as a flat image with no transparent version available) is recreated as an SVG component instead of an image asset.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS — no new npm dependencies.

## Global Constraints

- Scope is the public storefront only: `/`, `/products/[id]`, `/cart`, `/checkout`, `/checkout/success`, `/checkout/failure`, `/checkout/pending`. Do not touch anything under `app/admin/**` or `app/api/**`.
- No new npm dependencies — components are built with Tailwind utility classes and inline SVG only.
- No changes to checkout/stock/Mercado Pago/shipping-zone business logic. The one exception is additive: `lib/cart/cart-storage.ts` gains a `cart:updated` browser event dispatch, with no change to any existing function's signature or behavior.
- All colors must come from the existing `tailwind.config.ts` tokens (`mint`, `mint-dark`, `yellow`, `ink`) — no new colors introduced.
- The Gluck logo (wordmark "GLUCK" with a yellow rounded-square smiley replacing the second "U", tagline "HAPPY SHOPPING") is recreated as an SVG component (`GluckLogo`), not an image file — no logo image asset exists in this repo.
- UX standard across every touched page: visible keyboard focus on all interactive elements (`focus-visible:ring-2 focus-visible:ring-ink`), 150–200ms transitions on hover/selection changes, mobile-first layout verified at a 375px viewport (not just "doesn't break" at a shrunk desktop width), visually distinct `disabled`/loading button states (not just changed text), per-field validation messages on the checkout form instead of one generic error.

---

## File Structure

```
components/
  icons.tsx                          # small inline SVG icons: Cart, Plus, Minus, Trash, Check
  GluckLogo.tsx                      # logo recreated in SVG, variants: full | compact | icon
  Button.tsx                         # primary/secondary button, disabled/loading styling
  Badge.tsx                          # small pill label (category, tone variants)
  EmptyState.tsx                     # emoji + title + description + optional CTA
  QuantityStepper.tsx                # +/- quantity control
  VariantPicker.tsx                  # pill selector for product variants
  RadioCardGroup.tsx                 # selectable card group (shipping method, payment method)
  Header.tsx                         # sticky nav: logo + live cart badge
  Footer.tsx                         # full logo + copyright
  StorefrontLayout.tsx               # composes Header + children + Footer
  ProductCard.tsx                    # catalog grid card: image, category badge, name, price

lib/
  cart/cart-storage.ts               # MODIFY: dispatch "cart:updated" from saveCart()
  catalog.ts                         # MODIFY: getActiveProducts() also returns minPrice

app/
  layout.tsx                         # MODIFY: fix metadata, drop Geist fonts, use font-sans
  globals.css                        # MODIFY: remove font-sans override, dark-mode block, Arial fallback
  (storefront)/
    layout.tsx                       # NEW: wraps children in StorefrontLayout
    page.tsx                         # MOVED from app/page.tsx, restyled
    products/[id]/page.tsx           # MOVED from app/products/[id]/page.tsx, restyled
    cart/page.tsx                    # MOVED from app/cart/page.tsx, restyled
    checkout/page.tsx                # MOVED from app/checkout/page.tsx, restyled
    checkout/success/page.tsx        # MOVED, restyled
    checkout/failure/page.tsx        # MOVED, restyled
    checkout/pending/page.tsx        # MOVED, restyled

tests/
  cart/cart-storage.test.ts          # MODIFY: add cart:updated event test
```

- `components/` holds only controlled, presentational units — each receives its data via props and calls back via callbacks. The single exception is `Header`, which reads `lib/cart/cart-storage.ts`'s `getCart()` directly because that is its entire reason to exist (the live cart badge).
- The route group `(storefront)` is a Next.js convention: parentheses in a folder name are excluded from the URL, so moving `app/page.tsx` to `app/(storefront)/page.tsx` keeps it resolving at `/`. This lets `app/(storefront)/layout.tsx` wrap only these pages, exactly like `app/admin/layout.tsx` already wraps only `/admin/**` today.

---

## Task 1: Foundation — root layout cleanup, GluckLogo, icons

**Files:**
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`
- Create: `components/GluckLogo.tsx`
- Create: `components/icons.tsx`

**Interfaces:**
- Produces: `GluckLogo` (props: `variant?: "full" | "compact" | "icon"`, `className?: string`), and `CartIcon` / `PlusIcon` / `MinusIcon` / `TrashIcon` / `CheckIcon` (all take `{ className?: string }`) from `components/icons.tsx` — consumed by every later task in this plan.
- Consumes: nothing from earlier tasks (this is the first task).

- [ ] **Step 1: Confirm nothing depends on the CSS vars being removed**

Run: `grep -rn "bg-background\|text-foreground\|font-geist" app/ components/ 2>/dev/null || true`

Expected: no output (only `app/layout.tsx` and `app/globals.css` themselves reference these, and both are rewritten in this task). If anything else matches, stop and report — do not proceed with Step 2/3 until confirmed clean.

- [ ] **Step 2: Rewrite `app/layout.tsx`**

Replace the full contents of `app/layout.tsx` with:

```tsx
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gluck Shop — Happy Shopping",
  description: "Almohadones, puffs y mantas para tu casa. Envíos a todo el país.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
```

This removes the unused Geist Google Fonts (the project's actual brand typeface is the `ui-rounded` stack already defined in `tailwind.config.ts`'s `fontFamily.sans`, which was being silently overridden — see Step 3), fixes the leftover `create-next-app` title/description, and sets `lang="es"` since the whole site is in Spanish.

- [ ] **Step 3: Rewrite `app/globals.css`**

Replace the full contents of `app/globals.css` with:

```css
@config "../tailwind.config.ts";
@import "tailwindcss";

body {
  color: #1a1a1a;
}
```

This removes: the `--background`/`--foreground` CSS variables and the dark-mode `@media (prefers-color-scheme: dark)` override (the brand uses a fixed mint/yellow/ink palette regardless of OS theme — every page already sets its own `bg-mint`/`bg-white` explicitly, so no page actually depended on these), the `@theme inline` block that was redefining `--font-sans: var(--font-geist-sans)` (this is what silently broke the `ui-rounded` brand typeface from `tailwind.config.ts` — the `font-sans` Tailwind utility was resolving to Geist Sans instead of the configured rounded stack), and the `font-family: Arial, Helvetica, sans-serif` rule on `body` (now that nothing overrides `--font-sans`, the `font-sans` class added to `<body>` in Step 2 correctly resolves to `tailwind.config.ts`'s `["ui-rounded", "system-ui", "sans-serif"]`). The remaining `color: #1a1a1a` is a safety-net fallback matching the `ink` token, in case any future element forgets to set `text-ink` explicitly.

- [ ] **Step 4: Create the icon components**

Create `components/icons.tsx`:

```tsx
type IconProps = {
  className?: string;
};

export function CartIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
      <path d="M2.5 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.6L21 7H6" />
    </svg>
  );
}

export function PlusIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MinusIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 12h14" />
    </svg>
  );
}

export function TrashIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </svg>
  );
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}
```

- [ ] **Step 5: Create the GluckLogo component**

Create `components/GluckLogo.tsx`:

```tsx
type SmileyMarkProps = {
  size: number;
  className?: string;
};

function SmileyMark({ size, className }: SmileyMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="38" height="38" rx="12" fill="#FFC93C" stroke="#1A1A1A" strokeWidth="2" />
      <circle cx="14" cy="16" r="2.2" fill="#1A1A1A" />
      <circle cx="26" cy="16" r="2.2" fill="#1A1A1A" />
      <path
        d="M11 22c2 4 6 6.5 9 6.5s7-2.5 9-6.5"
        stroke="#1A1A1A"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

type GluckLogoProps = {
  variant?: "full" | "compact" | "icon";
  className?: string;
};

export default function GluckLogo({ variant = "full", className }: GluckLogoProps) {
  if (variant === "icon") {
    return <SmileyMark size={32} className={className} />;
  }

  if (variant === "compact") {
    return (
      <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
        <SmileyMark size={28} />
        <span className="text-xl font-bold text-ink">Gluck</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex flex-col items-center gap-1 ${className ?? ""}`}>
      <span className="inline-flex items-center text-4xl font-bold text-ink">
        GL
        <SmileyMark size={36} className="mx-0.5 -translate-y-0.5" />
        CK
      </span>
      <span className="text-xs font-semibold tracking-widest text-ink/70">HAPPY SHOPPING</span>
    </span>
  );
}
```

- [ ] **Step 6: Verify the app still builds and boots**

Run: `npx tsc --noEmit`
Expected: no errors (the two new component files are unused so far — that's fine, they're consumed starting Task 2).

Run: `npm run dev` (reuse an already-running dev server on port 3000 if one exists).
Visit `http://localhost:3000` and view page source (or the browser tab title): confirm the title is now "Gluck Shop — Happy Shopping", not "Create Next App". Confirm no console errors. The page content itself is unchanged in this task — only the `<head>` metadata, global CSS, and two new unused component files.

- [ ] **Step 7: Commit**

```bash
git add app/layout.tsx app/globals.css components/GluckLogo.tsx components/icons.tsx
git commit -m "Fix root layout metadata/typography and add GluckLogo + icon components"
```

---

## Task 2: Header, Footer, StorefrontLayout, live cart badge, route-group migration

**Files:**
- Modify: `lib/cart/cart-storage.ts`
- Modify: `tests/cart/cart-storage.test.ts`
- Create: `components/Header.tsx`
- Create: `components/Footer.tsx`
- Create: `components/StorefrontLayout.tsx`
- Create: `app/(storefront)/layout.tsx`
- Move: `app/page.tsx` → `app/(storefront)/page.tsx`
- Move: `app/products/[id]/page.tsx` → `app/(storefront)/products/[id]/page.tsx`
- Move: `app/cart/page.tsx` → `app/(storefront)/cart/page.tsx`
- Move: `app/checkout/page.tsx` → `app/(storefront)/checkout/page.tsx`
- Move: `app/checkout/success/page.tsx` → `app/(storefront)/checkout/success/page.tsx`
- Move: `app/checkout/failure/page.tsx` → `app/(storefront)/checkout/failure/page.tsx`
- Move: `app/checkout/pending/page.tsx` → `app/(storefront)/checkout/pending/page.tsx`

**Interfaces:**
- Consumes: `GluckLogo`, `CartIcon` (Task 1).
- Produces: `StorefrontLayout` (wraps `children`, no props) — consumed by `app/(storefront)/layout.tsx` only. `saveCart()` in `lib/cart/cart-storage.ts` now dispatches a `window` `"cart:updated"` event on every mutation — consumed by `Header` in this task, and available to any future code without changing `getCart`/`addToCart`/`updateQuantity`/`removeFromCart`/`clearCart`/`cartTotal` signatures.

This task does NOT restyle the inner content of the moved pages — that happens in Tasks 3–7. This task only makes the shared chrome (header/footer) real and wires the file moves; the moved pages keep their existing inner JSX for now (only their outer `<main className="min-h-screen bg-mint ...">` wrapper is trimmed, since `StorefrontLayout` now provides that shell — see Step 6).

- [ ] **Step 1: Write the failing test for the cart:updated event**

Add this test to `tests/cart/cart-storage.test.ts`, inside the existing `describe("cart storage", ...)` block, as the last test (after `"computes the total across lines"`). First add `vi` to the existing import line:

```ts
import { describe, it, expect, beforeEach, vi } from "vitest";
```

Then add the new test:

```ts
  it("dispatches a cart:updated event when the cart changes", () => {
    const handler = vi.fn();
    window.addEventListener("cart:updated", handler);
    addToCart(line);
    window.removeEventListener("cart:updated", handler);
    expect(handler).toHaveBeenCalledTimes(1);
  });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- tests/cart/cart-storage.test.ts`
Expected: FAIL on the new test — `expect(handler).toHaveBeenCalledTimes(1)` receives `0` calls, since no event is dispatched yet. The other 6 pre-existing tests still pass.

- [ ] **Step 3: Add the event dispatch to `lib/cart/cart-storage.ts`**

Modify the `saveCart` function (the single internal choke-point every mutating export already calls through) in `lib/cart/cart-storage.ts`:

```ts
function saveCart(cart: CartLine[]) {
  if (!isBrowser()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  window.dispatchEvent(new Event("cart:updated"));
}
```

This is the only change to this file. `addToCart`, `updateQuantity`, `removeFromCart`, and `clearCart` all call `saveCart` already, so all four now dispatch the event with no per-function change needed.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- tests/cart/cart-storage.test.ts`
Expected: 7 passed (the 6 pre-existing plus the new one).

Run: `npm test` (full suite)
Expected: all pre-existing tests across the project still pass (this change is additive and touches no other file yet).

- [ ] **Step 5: Create Header, Footer, StorefrontLayout**

Create `components/Header.tsx`:

```tsx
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
```

Create `components/Footer.tsx`:

```tsx
import GluckLogo from "@/components/GluckLogo";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-ink/10 bg-white/40 px-6 py-10">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 text-center">
        <GluckLogo variant="full" />
        <p className="text-sm text-ink/60">
          © {new Date().getFullYear()} Gluck Shop. Todos los derechos reservados.
        </p>
      </div>
    </footer>
  );
}
```

Create `components/StorefrontLayout.tsx`:

```tsx
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-mint">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
```

- [ ] **Step 6: Move the storefront pages into the `(storefront)` route group**

Run these moves (parentheses in the path must be quoted):

```bash
mkdir -p "app/(storefront)/products/[id]" "app/(storefront)/cart" "app/(storefront)/checkout/success" "app/(storefront)/checkout/failure" "app/(storefront)/checkout/pending"
git mv app/page.tsx "app/(storefront)/page.tsx"
git mv "app/products/[id]/page.tsx" "app/(storefront)/products/[id]/page.tsx"
git mv app/cart/page.tsx "app/(storefront)/cart/page.tsx"
git mv app/checkout/page.tsx "app/(storefront)/checkout/page.tsx"
git mv app/checkout/success/page.tsx "app/(storefront)/checkout/success/page.tsx"
git mv app/checkout/failure/page.tsx "app/(storefront)/checkout/failure/page.tsx"
git mv app/checkout/pending/page.tsx "app/(storefront)/checkout/pending/page.tsx"
```

None of these files use relative imports (they all use the `@/...` path alias), so no import paths need to change from the move itself. Do not edit these files' inner content yet in this step.

In each of the 7 moved files, make exactly one mechanical edit: replace the outer wrapper. Every file currently starts its returned JSX with a line like:

```tsx
<main className="min-h-screen bg-mint px-6 py-10">
```

(or `<main className="min-h-screen bg-mint px-6 py-10 text-center">` for the success/failure/pending pages, or `<main className="flex min-h-screen items-center justify-center bg-mint">`-style variants — check each file's actual current opening tag). Replace that outer `<main className="min-h-screen bg-mint ...">...</main>` wrapper with a plain `<div>` wrapper that drops `min-h-screen` and `bg-mint` (both now provided by `StorefrontLayout`) but keeps every other class (padding, max-width, text-align, flex-centering) unchanged. For example, `app/(storefront)/page.tsx`'s outer tag changes from:

```tsx
<main className="min-h-screen bg-mint px-6 py-10">
```

to:

```tsx
<div className="px-6 py-10">
```

and its closing `</main>` becomes `</div>`. Apply the equivalent transform to all 7 files — remove `min-h-screen` and `bg-mint` (and `bg-mint px-6 py-10 text-center` → `px-6 py-10 text-center`, etc.), keep everything else, change the tag from `main` to `div`. Do not touch any other JSX in these files in this task — full content restyling is Tasks 3–7.

- [ ] **Step 7: Create the route group layout**

Create `app/(storefront)/layout.tsx`:

```tsx
import StorefrontLayout from "@/components/StorefrontLayout";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <StorefrontLayout>{children}</StorefrontLayout>;
}
```

- [ ] **Step 8: Verify every route still resolves and the cart badge updates live**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm run dev` (reuse an already-running server if present) and check, via curl or the browser, that every one of these returns 200 with the Header now visible: `http://localhost:3000/`, `http://localhost:3000/cart`, `http://localhost:3000/checkout`, `http://localhost:3000/checkout/success`, `http://localhost:3000/checkout/failure`, `http://localhost:3000/checkout/pending`. For `/products/[id]`, use a real product id (create one via the admin panel if none exists, or reuse an existing one).

Confirm `/admin` and `/admin/products` still work exactly as before (no Header/Footer bleeding into admin — it keeps its own dark nav from `app/admin/layout.tsx`, untouched by this task).

In the browser: open the home page, note the cart icon shows no badge (cart is empty). Add a product to the cart from a product detail page. Confirm the badge appears on the Header with the correct count, without a page reload (the `cart:updated` event flow). Remove the item from `/cart` and confirm the badge disappears again.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "Add Header/Footer/StorefrontLayout, live cart badge, and move storefront pages into a route group"
```

---

## Task 3: Button, Badge, EmptyState, ProductCard, and the catalog page

**Files:**
- Create: `components/Button.tsx`
- Create: `components/Badge.tsx`
- Create: `components/EmptyState.tsx`
- Create: `components/ProductCard.tsx`
- Modify: `lib/catalog.ts`
- Modify: `app/(storefront)/page.tsx`

**Interfaces:**
- Consumes: `GluckLogo` (Task 1), `getActiveProducts()` (existing, modified in this task).
- Produces: `Button` (props: standard `<button>` props plus `variant?: "primary" | "secondary"`, `loading?: boolean`), `Badge` (props: `children`, `tone?: "default" | "warning"`, `className?`), `EmptyState` (props: `emoji`, `title`, `description?`, `ctaLabel?`, `ctaHref?`), `ProductCard` (props: `name`, `category`, `imageUrl`, `minPrice`) — `Button`, `Badge`, `EmptyState` are consumed by Tasks 4–7; `getActiveProducts()`'s new `minPrice` field is consumed only by this task's `ProductCard` usage.

- [ ] **Step 1: Extend `getActiveProducts()` to include each product's minimum variant price**

Modify `lib/catalog.ts` — replace the `getActiveProducts` function:

```ts
export type ProductListItem = Product & { minPrice: number | null };

export async function getActiveProducts(): Promise<ProductListItem[]> {
  const { data, error } = await supabaseBrowser()
    .from("products")
    .select("id, name, description, category, status, images, created_at, updated_at, variants(price)")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => {
    const prices = (p.variants ?? []).map((v: { price: number }) => Number(v.price));
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      category: p.category,
      status: p.status,
      images: p.images,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      minPrice: prices.length > 0 ? Math.min(...prices) : null,
    };
  });
}
```

`variants(price)` is a PostgREST embedded-resource select over the existing `variants.product_id → products.id` foreign key (see `supabase/migrations/0001_init.sql`) — no schema or RLS change is needed; the anon read policy on `variants` already allows this. Leave `getProductWithVariants` untouched.

- [ ] **Step 2: Create Button, Badge, EmptyState**

Create `components/Button.tsx`:

```tsx
import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
  children: ReactNode;
};

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-mint disabled:cursor-not-allowed disabled:opacity-50";

const VARIANTS: Record<"primary" | "secondary", string> = {
  primary: "bg-yellow text-ink hover:bg-yellow/90",
  secondary: "border-2 border-ink bg-transparent text-ink hover:bg-ink/5",
};

export default function Button({ variant = "primary", disabled, children, className, ...rest }: ButtonProps) {
  return (
    <button disabled={disabled} className={`${BASE} ${VARIANTS[variant]} ${className ?? ""}`} {...rest}>
      {children}
    </button>
  );
}
```

Create `components/Badge.tsx`:

```tsx
import type { ReactNode } from "react";

type BadgeProps = {
  children: ReactNode;
  tone?: "default" | "warning";
  className?: string;
};

const TONES: Record<"default" | "warning", string> = {
  default: "bg-mint text-ink",
  warning: "bg-red-100 text-red-700",
};

export default function Badge({ children, tone = "default", className }: BadgeProps) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]} ${className ?? ""}`}>
      {children}
    </span>
  );
}
```

Create `components/EmptyState.tsx`:

```tsx
import Link from "next/link";

type EmptyStateProps = {
  emoji: string;
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
};

export default function EmptyState({ emoji, title, description, ctaLabel, ctaHref }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl bg-white/60 px-6 py-16 text-center">
      <span className="text-5xl" aria-hidden="true">
        {emoji}
      </span>
      <p className="text-lg font-semibold text-ink">{title}</p>
      {description && <p className="text-ink/70">{description}</p>}
      {ctaLabel && ctaHref && (
        <Link
          href={ctaHref}
          className="mt-4 rounded-lg bg-yellow px-6 py-3 font-semibold text-ink transition-colors duration-150 hover:bg-yellow/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Create ProductCard**

Create `components/ProductCard.tsx`:

```tsx
import Badge from "@/components/Badge";
import GluckLogo from "@/components/GluckLogo";

type ProductCardProps = {
  name: string;
  category: string | null;
  imageUrl: string | null;
  minPrice: number | null;
};

export default function ProductCard({ name, category, imageUrl, minPrice }: ProductCardProps) {
  return (
    <div className="group rounded-2xl bg-white p-4 shadow transition-shadow duration-150 hover:shadow-lg">
      <div className="mb-3 flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-mint/40">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <GluckLogo variant="icon" className="opacity-30" />
        )}
      </div>
      {category && (
        <Badge className="mb-2" tone="default">
          {category}
        </Badge>
      )}
      <h2 className="font-semibold text-ink">{name}</h2>
      {minPrice !== null && <p className="mt-1 text-sm text-ink/70">Desde ${minPrice}</p>}
    </div>
  );
}
```

- [ ] **Step 4: Rewrite the catalog page**

Replace the full contents of `app/(storefront)/page.tsx`:

```tsx
import Link from "next/link";
import { getActiveProducts } from "@/lib/catalog";
import ProductCard from "@/components/ProductCard";
import EmptyState from "@/components/EmptyState";

export default async function HomePage() {
  const products = await getActiveProducts();

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-4xl font-bold text-ink">Gluck Shop</h1>
      <p className="mt-2 text-ink/80">Happy Shopping 🛋️</p>

      {products.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            emoji="🛋️"
            title="Todavía no hay productos publicados"
            description="Volvé pronto, estamos cargando el catálogo."
          />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <Link key={p.id} href={`/products/${p.id}`}>
              <ProductCard name={p.name} category={p.category} imageUrl={p.images[0] ?? null} minPrice={p.minPrice} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm test`
Expected: all tests still pass (this task doesn't touch any tested module).

In the browser at `http://localhost:3000` (1280px viewport, then resize to 375px): confirm each product card shows an image (or the faded logo icon placeholder for products without one), a category badge, the name, and "Desde $X" using the lowest-priced variant. Confirm hovering a card lifts its shadow and slightly zooms its image. Temporarily set a product's status to `draft` via `/admin/products/[id]` to confirm the catalog empties out and the `EmptyState` renders, then set it back to `active`.

- [ ] **Step 6: Commit**

```bash
git add components/Button.tsx components/Badge.tsx components/EmptyState.tsx components/ProductCard.tsx lib/catalog.ts "app/(storefront)/page.tsx"
git commit -m "Add Button/Badge/EmptyState/ProductCard and restyle the catalog page"
```

---

## Task 4: VariantPicker and the product detail page

**Files:**
- Create: `components/VariantPicker.tsx`
- Modify: `app/(storefront)/products/[id]/page.tsx`

**Interfaces:**
- Consumes: `Button` (Task 3), `GluckLogo` (Task 1), `Variant` type (existing, `lib/types.ts`).
- Produces: `VariantPicker` (props: `variants: Variant[]`, `selectedId: string | null`, `onSelect: (id: string) => void`) — used only by this page.

- [ ] **Step 1: Create VariantPicker**

Create `components/VariantPicker.tsx`:

```tsx
"use client";

import type { Variant } from "@/lib/types";

type VariantPickerProps = {
  variants: Variant[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

function variantLabel(v: Variant) {
  return [v.size, v.fabric, v.design].filter(Boolean).join(" / ") || "Opción única";
}

export default function VariantPicker({ variants, selectedId, onSelect }: VariantPickerProps) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Elegí una opción">
      {variants.map((v) => {
        const isSelected = v.id === selectedId;
        const outOfStock = v.stock === 0;
        return (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={outOfStock}
            onClick={() => onSelect(v.id)}
            className={`rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
              outOfStock
                ? "cursor-not-allowed border-ink/10 text-ink/30 line-through"
                : isSelected
                  ? "border-ink bg-ink text-white"
                  : "border-ink/20 text-ink hover:border-ink/50"
            }`}
          >
            {variantLabel(v)} — ${v.price}
            {outOfStock ? " (sin stock)" : ""}
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Rewrite the product detail page**

Replace the full contents of `app/(storefront)/products/[id]/page.tsx`:

```tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getProductWithVariants } from "@/lib/catalog";
import { addToCart } from "@/lib/cart/cart-storage";
import Button from "@/components/Button";
import VariantPicker from "@/components/VariantPicker";
import GluckLogo from "@/components/GluckLogo";
import type { Product, Variant } from "@/lib/types";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    getProductWithVariants(id).then(({ product, variants }) => {
      setProduct(product);
      setVariants(variants);
      setSelectedId(variants[0]?.id ?? null);
    });
  }, [id]);

  if (!product) return <p className="px-6 py-10 text-ink">Cargando…</p>;

  const selected = variants.find((v) => v.id === selectedId);
  const imageUrl = selected?.imageUrl ?? product.images[0] ?? null;

  function handleAdd() {
    if (!product || !selected) return;
    addToCart({
      variantId: selected.id,
      productName: product.name,
      variantLabel: [selected.size, selected.fabric, selected.design].filter(Boolean).join(" / "),
      unitPrice: selected.price,
      quantity: 1,
      imageUrl: selected.imageUrl ?? product.images[0] ?? null,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="grid gap-8 rounded-2xl bg-white p-6 shadow md:grid-cols-2">
        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-mint/40">
          {imageUrl ? (
            <img src={imageUrl} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <GluckLogo variant="icon" className="h-24 w-24 opacity-30" />
          )}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-ink">{product.name}</h1>
          {product.description && <p className="mt-2 text-ink/80">{product.description}</p>}

          <div className="mt-6">
            <p className="mb-2 font-semibold text-ink">Elegí una opción</p>
            <VariantPicker variants={variants} selectedId={selectedId} onSelect={setSelectedId} />
          </div>

          {selected && (
            <Button onClick={handleAdd} disabled={selected.stock === 0} className="mt-6 w-full">
              {added ? "¡Agregado!" : "Agregar al carrito"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
```

Note this now also renders the product/variant image, which the previous version of this page never displayed at all despite the data being available.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

In the browser (1280px, then 375px): open a product with 2+ variants (use `Almohadón Liso Lino`-style test data if present, or create one via `/admin` — needs at least one variant with stock and one with `stock: 0`). Confirm: the image renders (or the faded icon placeholder if the variant has no image), clicking a variant pill selects it (visually filled/dark), the out-of-stock variant pill is struck through and unclickable, the price shown in each pill matches that variant, and "Agregar al carrito" is disabled only when the selected variant has 0 stock. Add to cart and confirm the Header's cart badge increments without a reload.

- [ ] **Step 4: Commit**

```bash
git add components/VariantPicker.tsx "app/(storefront)/products/[id]/page.tsx"
git commit -m "Add VariantPicker and restyle the product detail page"
```

---

## Task 5: QuantityStepper and the cart page

**Files:**
- Create: `components/QuantityStepper.tsx`
- Modify: `app/(storefront)/cart/page.tsx`

**Interfaces:**
- Consumes: `Button`, `EmptyState` (Task 3), `MinusIcon`, `PlusIcon`, `TrashIcon` (Task 1).
- Produces: `QuantityStepper` (props: `value: number`, `onChange: (value: number) => void`, `min?: number`) — used only by this page.

- [ ] **Step 1: Create QuantityStepper**

Create `components/QuantityStepper.tsx`:

```tsx
"use client";

import { MinusIcon, PlusIcon } from "@/components/icons";

type QuantityStepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
};

export default function QuantityStepper({ value, onChange, min = 1 }: QuantityStepperProps) {
  return (
    <div className="inline-flex items-center rounded-lg border border-ink/20">
      <button
        type="button"
        aria-label="Restar uno"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="flex h-9 w-9 items-center justify-center text-ink transition-colors duration-150 hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
      >
        <MinusIcon className="h-4 w-4" />
      </button>
      <span className="w-8 text-center font-semibold text-ink" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        aria-label="Sumar uno"
        onClick={() => onChange(value + 1)}
        className="flex h-9 w-9 items-center justify-center text-ink transition-colors duration-150 hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
      >
        <PlusIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Rewrite the cart page**

Replace the full contents of `app/(storefront)/cart/page.tsx`:

```tsx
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
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

In the browser (1280px, then 375px): add 2 different variants to the cart. Open `/cart`, confirm both lines render with the stepper. Click "+" a few times, confirm the quantity and the total update live. Click "−" down to 1, confirm the minus button disables at 1 (can't go to 0 this way). Click the trash icon on one line, confirm it's removed and the Header badge count drops accordingly. Remove the last line and confirm the `EmptyState` with "Ver catálogo" CTA appears.

- [ ] **Step 4: Commit**

```bash
git add components/QuantityStepper.tsx "app/(storefront)/cart/page.tsx"
git commit -m "Add QuantityStepper and restyle the cart page"
```

---

## Task 6: RadioCardGroup, per-field validation, and the checkout page

**Files:**
- Create: `components/RadioCardGroup.tsx`
- Modify: `app/(storefront)/checkout/page.tsx`

**Interfaces:**
- Consumes: `Button` (Task 3), `CheckIcon` (Task 1).
- Produces: `RadioCardGroup` (props: `options: { value: string; label: string; description?: string }[]`, `value: string`, `onChange: (value: string) => void`, `name: string`) — used only by this page.

- [ ] **Step 1: Create RadioCardGroup**

Create `components/RadioCardGroup.tsx`:

```tsx
"use client";

import { CheckIcon } from "@/components/icons";

type RadioOption = {
  value: string;
  label: string;
  description?: string;
};

type RadioCardGroupProps = {
  options: RadioOption[];
  value: string;
  onChange: (value: string) => void;
  name: string;
};

export default function RadioCardGroup({ options, value, onChange, name }: RadioCardGroupProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={name}>
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(option.value)}
            className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
              isSelected ? "border-ink bg-ink/5" : "border-ink/15 hover:border-ink/40"
            }`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                isSelected ? "border-ink bg-ink text-white" : "border-ink/30"
              }`}
            >
              {isSelected && <CheckIcon className="h-3 w-3" />}
            </span>
            <span>
              <span className="block font-semibold text-ink">{option.label}</span>
              {option.description && <span className="block text-sm text-ink/60">{option.description}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Rewrite the checkout page**

Replace the full contents of `app/(storefront)/checkout/page.tsx`:

```tsx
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
  const [paymentMethod, setPaymentMethod] = useState<"mercadopago" | "transfer">("mercadopago");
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
            <input
              className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.name ? "border-red-400" : "border-ink/20"}`}
              placeholder="Nombre y apellido"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            {fieldErrors.name && <p className="mt-1 text-sm text-red-600">{fieldErrors.name}</p>}
          </div>

          <div>
            <input
              className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.email ? "border-red-400" : "border-ink/20"}`}
              placeholder="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            {fieldErrors.email && <p className="mt-1 text-sm text-red-600">{fieldErrors.email}</p>}
          </div>

          <div>
            <input
              className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.phone ? "border-red-400" : "border-ink/20"}`}
              placeholder="Teléfono"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            {fieldErrors.phone && <p className="mt-1 text-sm text-red-600">{fieldErrors.phone}</p>}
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
                <input
                  className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.address ? "border-red-400" : "border-ink/20"}`}
                  placeholder="Dirección"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
                {fieldErrors.address && <p className="mt-1 text-sm text-red-600">{fieldErrors.address}</p>}
              </div>
              <div>
                <input
                  className={`w-full rounded border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${fieldErrors.postalCode ? "border-red-400" : "border-ink/20"}`}
                  placeholder="Código postal"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                />
                {fieldErrors.postalCode && <p className="mt-1 text-sm text-red-600">{fieldErrors.postalCode}</p>}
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
              onChange={(v) => setPaymentMethod(v as "mercadopago" | "transfer")}
              options={[
                { value: "mercadopago", label: "Mercado Pago", description: "Pago online" },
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
```

Note the `required` HTML attributes from the previous version are dropped — validation is now handled entirely by the `validate()` function and `fieldErrors` state, so the browser's native validation popups (which would otherwise fire before or alongside the custom messages) are no longer in play. The POST body shape, `/api/checkout` call, and redirect/pending logic are byte-for-byte unchanged from the previous version.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

In the browser (1280px, then 375px), with at least one item in the cart: click "Confirmar pedido" with all fields empty, confirm a distinct red message appears under each invalid field (name, email, phone) rather than one generic error, and the request is never sent (no network call). Fill in valid data, select "Envío a domicilio", leave address/postal code empty, submit again, confirm those two fields now show their own messages. Fill everything in with a postal code that matches (or falls back to) a configured shipping zone, confirm the "Costo de envío" line and the sidebar total update correctly, and that submitting with "Transferencia / WhatsApp" completes the existing flow (redirects to `/checkout/pending`) exactly as it did before this task — this task must not change checkout's actual behavior, only its presentation and validation UX.

- [ ] **Step 4: Commit**

```bash
git add components/RadioCardGroup.tsx "app/(storefront)/checkout/page.tsx"
git commit -m "Add RadioCardGroup, per-field validation, and restyle the checkout page"
```

---

## Task 7: Success, failure, and pending pages

**Files:**
- Modify: `app/(storefront)/checkout/success/page.tsx`
- Modify: `app/(storefront)/checkout/failure/page.tsx`
- Modify: `app/(storefront)/checkout/pending/page.tsx`

**Interfaces:**
- Consumes: `Button` (Task 3).
- Produces: nothing consumed elsewhere — these are terminal pages.

- [ ] **Step 1: Rewrite the success page**

Replace the full contents of `app/(storefront)/checkout/success/page.tsx`:

```tsx
export default function CheckoutSuccessPage() {
  return (
    <div className="mx-auto max-w-lg px-6 py-16 text-center">
      <div className="rounded-2xl bg-white p-8 shadow">
        <span className="text-5xl" aria-hidden="true">
          🎉
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink">¡Gracias por tu compra!</h1>
        <p className="mt-2 text-ink/80">Tu pago fue aprobado. Te vamos a contactar para coordinar la entrega.</p>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Rewrite the failure page**

Replace the full contents of `app/(storefront)/checkout/failure/page.tsx`:

```tsx
import Link from "next/link";
import Button from "@/components/Button";

export default function CheckoutFailurePage() {
  return (
    <div className="mx-auto max-w-lg px-6 py-16 text-center">
      <div className="rounded-2xl bg-white p-8 shadow">
        <span className="text-5xl" aria-hidden="true">
          😕
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink">El pago no se pudo procesar</h1>
        <p className="mt-2 text-ink/80">Podés intentar de nuevo desde tu carrito.</p>
        <Link href="/cart" className="mt-6 inline-block">
          <Button variant="secondary">Volver al carrito</Button>
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Rewrite the pending page**

Replace the full contents of `app/(storefront)/checkout/pending/page.tsx`:

```tsx
"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Button from "@/components/Button";

function PendingContent() {
  const params = useSearchParams();
  const orderId = params.get("orderId");
  const whatsapp = params.get("whatsapp");

  return (
    <div className="mx-auto max-w-lg px-6 py-16 text-center">
      <div className="rounded-2xl bg-white p-8 shadow">
        <span className="text-5xl" aria-hidden="true">
          📦
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink">¡Pedido recibido!</h1>
        <p className="mt-2 text-ink/80">
          Tu pedido <strong>{orderId}</strong> está pendiente de pago por transferencia.
        </p>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-6 inline-block">
            <Button>Coordinar por WhatsApp</Button>
          </a>
        )}
      </div>
    </div>
  );
}

export default function CheckoutPendingPage() {
  return (
    <Suspense fallback={null}>
      <PendingContent />
    </Suspense>
  );
}
```

This keeps the `Suspense` boundary around `useSearchParams()` from the earlier production-build fix — do not remove it.

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm run build`
Expected: succeeds, exit 0, `/checkout/pending` still listed as a static (`○`) route (confirms the `Suspense` boundary is intact).

In the browser: visit `/checkout/success`, `/checkout/failure`, and `/checkout/pending?orderId=test-123&whatsapp=https%3A%2F%2Fwa.me%2F123` directly. Confirm all three now sit inside the Header/Footer chrome and use the shared card styling, and that the failure page's "Volver al carrito" and pending page's "Coordinar por WhatsApp" render as proper `Button` components.

- [ ] **Step 5: Commit**

```bash
git add "app/(storefront)/checkout/success/page.tsx" "app/(storefront)/checkout/failure/page.tsx" "app/(storefront)/checkout/pending/page.tsx"
git commit -m "Restyle checkout success/failure/pending pages"
```

---

## Task 8: Full verification pass

**Files:** none (verification only; fix forward in this task's own commit if anything is found broken)

**Interfaces:** none — this task consumes the entire finished storefront from Tasks 1–7 and produces nothing for later tasks (it is the last task in this plan).

- [ ] **Step 1: Automated checks**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm test`
Expected: all tests pass, including the new `cart:updated` test from Task 2.

Run: `npm run build`
Expected: succeeds, exit 0, full route table printed with every storefront route present (`/`, `/products/[id]`, `/cart`, `/checkout`, `/checkout/success`, `/checkout/failure`, `/checkout/pending`) alongside the untouched `/admin/**` and `/api/**` routes.

- [ ] **Step 2: Full manual flow at desktop width (1280px)**

Using the running dev server: start at `/`, click into a product, pick a variant, add to cart (confirm badge updates), go to `/cart`, adjust quantity, proceed to `/checkout`, fill the form, submit with "Transferencia / WhatsApp", confirm landing on `/checkout/pending` with a working WhatsApp link. Confirm `/admin` still logs in and works exactly as before (unaffected by this plan).

- [ ] **Step 3: Full manual flow at mobile width (375px)**

Resize the browser (or use the preview tool's mobile preset) to 375px wide and repeat the same flow from Step 2. Confirm: the Header doesn't overflow or wrap awkwardly, the catalog grid drops to 2 columns, the product detail image/info stack vertically instead of side-by-side, the checkout form and its summary sidebar stack (summary below the form, not squeezed beside it), and every button/pill/stepper remains comfortably tappable (no overlapping touch targets).

- [ ] **Step 4: Keyboard navigation spot-check**

Tab through the home page: confirm a visible focus ring appears on the cart icon link and on each product card link, in a sensible order. Tab through the checkout form: confirm focus rings appear on every input and on both `RadioCardGroup`s' selectable cards.

- [ ] **Step 5: Fix forward if anything is broken**

If any check in Steps 1–4 fails, fix it directly in the relevant file (it will be one of the files touched in Tasks 1–7) and re-run the specific check that failed until it passes. Do not proceed to Step 6 with a known-broken check.

- [ ] **Step 6: Commit (only if Step 5 required changes)**

```bash
git add -A
git commit -m "Fix issues found during storefront redesign verification pass"
```

If Step 5 required no changes, skip this commit — there is nothing to commit.
