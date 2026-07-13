# Gluck Shop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a working ecommerce for Gluck Shop (almohadones): public storefront with variant-based products and guest checkout (Mercado Pago or manual transfer), calculated shipping by postal code, and a custom-auth admin panel to manage products, stock, shipping zones, and orders.

**Architecture:** Single Next.js (App Router, TypeScript) app deployed on Vercel. Supabase Postgres for data, Supabase Storage for product images. Admin auth is custom (bcrypt + `admin_users` table + iron-session cookie), not Supabase Auth. Cart lives in browser localStorage. Order creation and stock decrement happen atomically inside a single Postgres function (`create_order`) so partial/oversold orders are impossible. Mercado Pago Checkout Pro handles online payment; a webhook confirms it idempotently via a `webhook_events` table.

**Tech Stack:** Next.js 14+ (App Router), TypeScript, Tailwind CSS, `@supabase/supabase-js`, `bcryptjs`, `iron-session`, `mercadopago` (official SDK v2), Vitest for unit tests.

## Global Constraints

- No customer accounts — checkout is 100% guest, per spec section 9.
- No free-shipping threshold — explicitly out of scope, per spec section 4.
- No Correo Argentino/Andreani API integration — shipping zones/costs are admin-entered manually, per spec section 5.
- Admin login uses the `admin_users` table + bcrypt + signed cookie session — never Supabase Auth, per spec section 2 and the user's explicit instruction.
- Stock must never go negative and must never be oversold under concurrent checkouts — enforced via the atomic `create_order` Postgres function, per spec section 4 and 7.
- Mercado Pago webhook processing must be idempotent — duplicate/retried webhooks must not double-apply effects, per spec section 7.
- Brand palette: mint green background/accent, yellow (`#FFC93C`-ish) for primary CTAs, black for text/outlines, rounded friendly typography — per the Gluck Shop logo.
- No admin roles/permissions, no reports/analytics, no free-shipping threshold, no client accounts — all explicitly out of scope per spec section 9. Do not add them.

---

## File Structure

```
gluckshop/
  app/
    layout.tsx
    globals.css
    page.tsx                          # storefront catalog (home)
    products/[id]/page.tsx            # product detail + variant picker
    cart/page.tsx                     # cart page
    checkout/page.tsx                 # checkout form
    checkout/success/page.tsx
    checkout/pending/page.tsx
    api/
      checkout/route.ts               # creates order (MP or transfer path)
      mercadopago/webhook/route.ts
    admin/
      layout.tsx                      # admin shell (nav)
      login/page.tsx
      page.tsx                        # redirects to /admin/products
      products/page.tsx
      products/new/page.tsx
      products/[id]/page.tsx          # edit product + its variants
      orders/page.tsx
      shipping-zones/page.tsx
  lib/
    supabase/client.ts                 # browser client (anon key)
    supabase/server.ts                 # server client (service role)
    auth/password.ts
    auth/session.ts
    shipping/match-zone.ts
    cart/cart-storage.ts
    mercadopago/client.ts
    types.ts
  middleware.ts
  supabase/migrations/0001_init.sql
  scripts/create-admin-user.ts
  tests/
    auth/password.test.ts
    shipping/match-zone.test.ts
    cart/cart-storage.test.ts
    orders/idempotency.test.ts
  vitest.config.ts
  .env.local.example
  tailwind.config.ts
  package.json
```

- `lib/` holds all pure/reusable logic, separated by domain (auth, shipping, cart, mercadopago), so each file has one responsibility and can be tested without spinning up the whole app.
- `app/api/` holds the two server-side endpoints that must run with elevated (service-role) DB access: checkout creation and the MP webhook.
- `app/admin/` mirrors the public `app/` tree but is entirely gated by `middleware.ts`.

---

## Task 1: Project scaffold, Tailwind theme, Supabase clients

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `tailwind.config.ts`, `postcss.config.mjs`
- Create: `app/layout.tsx`, `app/globals.css`, `app/page.tsx`
- Create: `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/types.ts`
- Create: `.env.local.example`, `.gitignore`

**Interfaces:**
- Produces: `supabaseBrowser()` (browser client), `supabaseServer()` (service-role client, server-only), and shared TS types (`Product`, `Variant`, `ShippingZone`, `Order`, `OrderItem`) used by every later task.

- [ ] **Step 1: Scaffold the Next.js app**

Run:
```bash
npx create-next-app@latest . --typescript --tailwind --app --eslint --src-dir=false --import-alias "@/*" --use-npm
```
Expected: project files created (`app/`, `package.json`, `tailwind.config.ts`, etc.) in the current directory (`gluckshop`).

- [ ] **Step 2: Install runtime dependencies**

Run:
```bash
npm install @supabase/supabase-js bcryptjs iron-session mercadopago
npm install -D vitest @types/bcryptjs
```
Expected: `package.json` `dependencies`/`devDependencies` updated, `node_modules` populated.

- [ ] **Step 3: Add environment variable template**

Create `.env.local.example`:
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SESSION_SECRET=
MERCADOPAGO_ACCESS_TOKEN=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```
Copy it to `.env.local` (untracked) and fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` once the Supabase project exists (Task 2). Generate `SESSION_SECRET` with:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

- [ ] **Step 4: Add brand theme to Tailwind config**

Edit `tailwind.config.ts`:
```ts
import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        --gris-medio: #808080;
  --turquesa-oscuro: #00CED1;
        yellow: "#FFC93C",
        ink: "#1A1A1A",
      },
      fontFamily: {
        sans: ["ui-rounded", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
```

- [ ] **Step 5: Write shared types**

Create `lib/types.ts`:
```ts
export type Product = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: "draft" | "active";
  images: string[];
  createdAt: string;
  updatedAt: string;
};

export type Variant = {
  id: string;
  productId: string;
  size: string | null;
  fabric: string | null;
  design: string | null;
  sku: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
};

export type ShippingZone = {
  id: string;
  name: string;
  postalCodes: string[];
  isFallback: boolean;
  cost: number;
};

export type OrderStatus =
  | "pendiente"
  | "pendiente_transferencia"
  | "pagado"
  | "en_preparacion"
  | "enviado"
  | "entregado"
  | "cancelado";

export type Order = {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingMethod: "pickup" | "courier";
  shippingAddress: string | null;
  postalCode: string | null;
  pickupNote: string | null;
  shippingZoneId: string | null;
  shippingCost: number;
  paymentMethod: "mercadopago" | "transfer";
  status: OrderStatus;
  mpPaymentId: string | null;
  total: number;
  createdAt: string;
};

export type OrderItem = {
  id: string;
  orderId: string;
  variantId: string;
  quantity: number;
  unitPrice: number;
};

export type CartLine = {
  variantId: string;
  productName: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string | null;
};
```

- [ ] **Step 6: Write Supabase client helpers**

Create `lib/supabase/client.ts`:
```ts
import { createClient } from "@supabase/supabase-js";

export function supabaseBrowser() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

Create `lib/supabase/server.ts`:
```ts
import "server-only";
import { createClient } from "@supabase/supabase-js";

export function supabaseServer() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
```
Run `npm install server-only` if it isn't already present.

- [ ] **Step 7: Replace the default home page with a placeholder catalog shell**

Edit `app/page.tsx`:
```tsx
export default function HomePage() {
  return (
    <main className="min-h-screen bg-mint px-6 py-10">
      <h1 className="text-4xl font-bold text-ink">Gluck Shop</h1>
      <p className="mt-2 text-ink/80">Happy Shopping — catálogo próximamente.</p>
    </main>
  );
}
```

- [ ] **Step 8: Verify the app builds and runs**

Run: `npm run dev`
Expected: server starts on `http://localhost:3000`, page shows "Gluck Shop" on a mint background with no console errors.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "Scaffold Next.js app with brand theme and Supabase clients"
```

---

## Task 2: Supabase schema — tables and atomic order function

**Files:**
- Create: `supabase/migrations/0001_init.sql`

**Interfaces:**
- Produces: tables `products`, `variants`, `shipping_zones`, `orders`, `order_items`, `admin_users`, `webhook_events`; Postgres function `create_order(...)` returning the new order's `uuid`, raising `INSUFFICIENT_STOCK:<variant_id>` on oversell.
- Consumes: none (first schema migration).

- [ ] **Step 1: Write the migration file**

Create `supabase/migrations/0001_init.sql`:
```sql
create extension if not exists pgcrypto;

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category text,
  status text not null default 'draft' check (status in ('draft','active')),
  images text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  size text,
  fabric text,
  design text,
  sku text unique,
  price numeric(10,2) not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table shipping_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  postal_codes text[] not null default '{}',
  is_fallback boolean not null default false,
  cost numeric(10,2) not null check (cost >= 0),
  created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  shipping_method text not null check (shipping_method in ('pickup','courier')),
  shipping_address text,
  postal_code text,
  pickup_note text,
  shipping_zone_id uuid references shipping_zones(id),
  shipping_cost numeric(10,2) not null default 0,
  payment_method text not null check (payment_method in ('mercadopago','transfer')),
  status text not null default 'pendiente' check (status in
    ('pendiente','pendiente_transferencia','pagado','en_preparacion','enviado','entregado','cancelado')),
  mp_payment_id text,
  total numeric(10,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  variant_id uuid not null references variants(id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(10,2) not null,
  created_at timestamptz not null default now()
);

create table admin_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table webhook_events (
  id text primary key,
  processed_at timestamptz not null default now()
);

create or replace function create_order(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_shipping_method text,
  p_shipping_address text,
  p_postal_code text,
  p_pickup_note text,
  p_shipping_zone_id uuid,
  p_shipping_cost numeric,
  p_payment_method text,
  p_status text,
  p_items jsonb
) returns uuid
language plpgsql
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_variant_id uuid;
  v_quantity integer;
  v_price numeric;
  v_updated_rows integer;
  v_total numeric := 0;
begin
  insert into orders (
    customer_name, customer_email, customer_phone, shipping_method,
    shipping_address, postal_code, pickup_note, shipping_zone_id,
    shipping_cost, payment_method, status, total
  ) values (
    p_customer_name, p_customer_email, p_customer_phone, p_shipping_method,
    p_shipping_address, p_postal_code, p_pickup_note, p_shipping_zone_id,
    p_shipping_cost, p_payment_method, p_status, 0
  ) returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item->>'variant_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;

    select price into v_price from variants where id = v_variant_id;
    if v_price is null then
      raise exception 'VARIANT_NOT_FOUND:%', v_variant_id;
    end if;

    update variants
    set stock = stock - v_quantity, updated_at = now()
    where id = v_variant_id and stock >= v_quantity;

    get diagnostics v_updated_rows = row_count;
    if v_updated_rows = 0 then
      raise exception 'INSUFFICIENT_STOCK:%', v_variant_id;
    end if;

    insert into order_items (order_id, variant_id, quantity, unit_price)
    values (v_order_id, v_variant_id, v_quantity, v_price);

    v_total := v_total + (v_price * v_quantity);
  end loop;

  update orders set total = v_total + p_shipping_cost where id = v_order_id;

  return v_order_id;
end;
$$;
```

- [ ] **Step 2: Apply the migration**

Use the Supabase MCP `apply_migration` tool (name: `init_schema`, the SQL above) against the project's dev/default branch. If working from the CLI instead: `supabase db push`.
Expected: no errors; `list_tables` (MCP) or `\dt` shows all 7 tables.

- [ ] **Step 3: Sanity-check the order function manually**

Insert one throwaway product/variant via SQL, then call:
```sql
select create_order(
  'Test', 'test@test.com', '1111', 'pickup', null, null, 'hoy 18hs', null, 0,
  'transfer', 'pendiente_transferencia',
  jsonb_build_array(jsonb_build_object('variant_id', '<variant-id-here>', 'quantity', 1))
);
```
Expected: returns a new order `uuid`; `select * from orders` shows `total` equal to the variant's price; `select stock from variants where id = '<variant-id-here>'` shows stock reduced by 1. Delete the throwaway rows afterward.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0001_init.sql
git commit -m "Add Supabase schema and atomic create_order function"
```

---

## Task 3: Password hashing + admin user seed script

**Files:**
- Create: `lib/auth/password.ts`
- Create: `tests/auth/password.test.ts`
- Create: `scripts/create-admin-user.ts`
- Create: `vitest.config.ts`

**Interfaces:**
- Produces: `hashPassword(password: string): Promise<string>`, `verifyPassword(password: string, hash: string): Promise<boolean>` — consumed by Task 4's login route and `scripts/create-admin-user.ts`.

- [ ] **Step 1: Write the failing test**

Create `tests/auth/password.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("password hashing", () => {
  it("verifies a correct password against its hash", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(await verifyPassword("correct-horse-battery-staple", hash)).toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("never stores the password in plain text", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(hash).not.toBe("correct-horse-battery-staple");
  });
});
```

- [ ] **Step 2: Add Vitest config and path alias**

Create `vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
  test: {
    environment: "node",
  },
});
```
Add to `package.json` `scripts`: `"test": "vitest run"`.

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- tests/auth/password.test.ts`
Expected: FAIL — `Cannot find module '@/lib/auth/password'`.

- [ ] **Step 4: Implement the module**

Create `lib/auth/password.ts`:
```ts
import bcrypt from "bcryptjs";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- tests/auth/password.test.ts`
Expected: 3 passed.

- [ ] **Step 6: Write the admin user seed script**

Create `scripts/create-admin-user.ts`:
```ts
import { supabaseServer } from "@/lib/supabase/server";
import { hashPassword } from "@/lib/auth/password";

async function main() {
  const [, , username, password] = process.argv;
  if (!username || !password) {
    console.error("Usage: tsx scripts/create-admin-user.ts <username> <password>");
    process.exit(1);
  }
  const passwordHash = await hashPassword(password);
  const { error } = await supabaseServer()
    .from("admin_users")
    .insert({ username, password_hash: passwordHash });
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  console.log(`Admin user "${username}" created.`);
}

main();
```
Add to `package.json` `scripts`: `"create-admin": "tsx scripts/create-admin-user.ts"`. Run `npm install -D tsx` if not present.

- [ ] **Step 7: Run the seed script against the real Supabase project**

Run: `npm run create-admin -- <tu-usuario> <tu-contraseña>`
Expected: "Admin user "<tu-usuario>" created." — verify with a `select username from admin_users;` in Supabase.

- [ ] **Step 8: Commit**

```bash
git add lib/auth/password.ts tests/auth/password.test.ts scripts/create-admin-user.ts vitest.config.ts package.json
git commit -m "Add password hashing and admin user seed script"
```

---

## Task 4: Admin session, login/logout, middleware protection

**Files:**
- Create: `lib/auth/session.ts`
- Create: `app/admin/login/page.tsx`
- Create: `app/api/admin/login/route.ts`
- Create: `app/api/admin/logout/route.ts`
- Create: `middleware.ts`
- Create: `app/admin/layout.tsx`
- Modify: `app/admin/page.tsx` (redirect to `/admin/products`)

**Interfaces:**
- Consumes: `verifyPassword` from Task 3 (`lib/auth/password.ts`), `supabaseServer` from Task 1.
- Produces: `getSession()` helper (returns iron-session with `adminUsername?: string`), used by `middleware.ts` and every `app/admin/**` page to confirm the request is authenticated.

- [ ] **Step 1: Write the session helper**

Create `lib/auth/session.ts`:
```ts
import type { SessionOptions } from "iron-session";
import { getIronSession } from "iron-session";
import { cookies } from "next/headers";

export interface SessionData {
  adminUsername?: string;
}

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: "gluck_admin_session",
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
    sameSite: "lax",
  },
};

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}
```

- [ ] **Step 2: Write the login API route with lockout logic**

Create `app/api/admin/login/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { verifyPassword } from "@/lib/auth/password";
import { getSession } from "@/lib/auth/session";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const GENERIC_ERROR = "Usuario o contraseña incorrectos.";

export async function POST(request: NextRequest) {
  const { username, password } = await request.json();
  if (!username || !password) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 400 });
  }

  const db = supabaseServer();
  const { data: user } = await db
    .from("admin_users")
    .select("id, username, password_hash, failed_attempts, locked_until")
    .eq("username", username)
    .maybeSingle();

  if (!user) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    const attempts = user.failed_attempts + 1;
    const lockedUntil =
      attempts >= MAX_ATTEMPTS
        ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString()
        : null;
    await db
      .from("admin_users")
      .update({ failed_attempts: attempts, locked_until: lockedUntil })
      .eq("id", user.id);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  await db
    .from("admin_users")
    .update({ failed_attempts: 0, locked_until: null })
    .eq("id", user.id);

  const session = await getSession();
  session.adminUsername = user.username;
  await session.save();

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: Write the logout route**

Create `app/api/admin/logout/route.ts`:
```ts
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";

export async function POST() {
  const session = await getSession();
  session.destroy();
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 4: Write the login page**

Create `app/admin/login/page.tsx`:
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      const body = await res.json();
      setError(body.error ?? "Error al iniciar sesión.");
      return;
    }
    router.push("/admin/products");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-mint">
      <form onSubmit={handleSubmit} className="w-80 rounded-2xl bg-white p-8 shadow-lg">
        <h1 className="mb-6 text-2xl font-bold text-ink">Gluck Shop Admin</h1>
        <input
          className="mb-3 w-full rounded-lg border px-3 py-2"
          placeholder="Usuario"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          className="mb-3 w-full rounded-lg border px-3 py-2"
          placeholder="Contraseña"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
        <button className="w-full rounded-lg bg-yellow py-2 font-semibold text-ink" type="submit">
          Ingresar
        </button>
      </form>
    </main>
  );
}
```

- [ ] **Step 5: Write the middleware**

Create `middleware.ts` (project root):
```ts
import { NextRequest, NextResponse } from "next/server";
import { getIronSession } from "iron-session";
import { sessionOptions, SessionData } from "@/lib/auth/session";

export const config = {
  matcher: ["/admin/:path*"],
};

export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/admin/login") {
    return NextResponse.next();
  }

  const response = NextResponse.next();
  const session = await getIronSession<SessionData>(request, response, sessionOptions);

  if (!session.adminUsername) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  return response;
}
```

- [ ] **Step 6: Write the admin shell layout**

Create `app/admin/layout.tsx`:
```tsx
import Link from "next/link";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="flex gap-6 bg-ink px-6 py-4 text-white">
        <Link href="/admin/products">Productos</Link>
        <Link href="/admin/orders">Pedidos</Link>
        <Link href="/admin/shipping-zones">Envíos</Link>
        <form action="/api/admin/logout" method="post" className="ml-auto">
          <button type="submit">Salir</button>
        </form>
      </nav>
      <main className="p-6">{children}</main>
    </div>
  );
}
```

- [ ] **Step 7: Add the `/admin` redirect page**

Create `app/admin/page.tsx`:
```tsx
import { redirect } from "next/navigation";

export default function AdminIndexPage() {
  redirect("/admin/products");
}
```

- [ ] **Step 8: Verify manually**

Run: `npm run dev`. Visit `http://localhost:3000/admin` — expect redirect to `/admin/login`. Log in with the admin user from Task 3 — expect redirect to `/admin/products` (page not built yet, 404 is fine for now, but no redirect loop). Confirm 5 wrong-password attempts in a row lock the account (6th correct attempt still fails until `locked_until` passes).

- [ ] **Step 9: Commit**

```bash
git add lib/auth/session.ts app/admin app/api/admin middleware.ts
git commit -m "Add admin login, logout, session, and route protection"
```

---

## Task 5: Admin — products CRUD (no variants yet)

**Files:**
- Create: `app/admin/products/page.tsx`
- Create: `app/admin/products/new/page.tsx`
- Create: `app/admin/products/[id]/page.tsx`
- Create: `app/api/admin/products/route.ts`
- Create: `app/api/admin/products/[id]/route.ts`

**Interfaces:**
- Consumes: `Product` type (Task 1), `supabaseServer()` (Task 1).
- Produces: REST endpoints `GET/POST /api/admin/products`, `GET/PATCH/DELETE /api/admin/products/[id]` — consumed by Task 6 (variants nest under the same product edit page).

- [ ] **Step 1: Write the products list/create API route**

Create `app/api/admin/products/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  const { data, error } = await supabaseServer()
    .from("products")
    .select("id, name, category, status, images")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ products: data });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { data, error } = await supabaseServer()
    .from("products")
    .insert({
      name: body.name,
      description: body.description ?? null,
      category: body.category ?? null,
      status: body.status ?? "draft",
      images: body.images ?? [],
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id });
}
```

- [ ] **Step 2: Write the single-product API route**

Create `app/api/admin/products/[id]/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = supabaseServer();
  const { data: product, error } = await db
    .from("products")
    .select("*")
    .eq("id", id)
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 404 });

  const { data: variants } = await db
    .from("variants")
    .select("*")
    .eq("product_id", id)
    .order("created_at", { ascending: true });

  return NextResponse.json({ product, variants: variants ?? [] });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const { error } = await supabaseServer()
    .from("products")
    .update({
      name: body.name,
      description: body.description ?? null,
      category: body.category ?? null,
      status: body.status,
      images: body.images ?? [],
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error } = await supabaseServer().from("products").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: Write the products list page**

Create `app/admin/products/page.tsx`:
```tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type ProductRow = { id: string; name: string; category: string | null; status: string };

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);

  useEffect(() => {
    fetch("/api/admin/products")
      .then((r) => r.json())
      .then((data) => setProducts(data.products ?? []));
  }, []);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Productos</h1>
        <Link href="/admin/products/new" className="rounded-lg bg-yellow px-4 py-2 font-semibold">
          + Nuevo producto
        </Link>
      </div>
      <table className="w-full rounded-lg bg-white shadow">
        <thead>
          <tr className="border-b text-left">
            <th className="p-3">Nombre</th>
            <th className="p-3">Categoría</th>
            <th className="p-3">Estado</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className="border-b last:border-0">
              <td className="p-3">
                <Link href={`/admin/products/${p.id}`} className="text-blue-600 underline">
                  {p.name}
                </Link>
              </td>
              <td className="p-3">{p.category ?? "—"}</td>
              <td className="p-3">{p.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 4: Write the new-product page**

Create `app/admin/products/new/page.tsx`:
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewProductPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, category, description, status: "draft" }),
    });
    const data = await res.json();
    router.push(`/admin/products/${data.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md rounded-lg bg-white p-6 shadow">
      <h1 className="mb-4 text-xl font-bold">Nuevo producto</h1>
      <input
        className="mb-3 w-full rounded border px-3 py-2"
        placeholder="Nombre"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        className="mb-3 w-full rounded border px-3 py-2"
        placeholder="Categoría"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
      />
      <textarea
        className="mb-3 w-full rounded border px-3 py-2"
        placeholder="Descripción"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <button className="rounded bg-yellow px-4 py-2 font-semibold" type="submit">
        Crear
      </button>
    </form>
  );
}
```

- [ ] **Step 5: Write the product edit page (fields only — variants added in Task 6)**

Create `app/admin/products/[id]/page.tsx`:
```tsx
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type ProductForm = {
  name: string;
  category: string;
  description: string;
  status: "draft" | "active";
};

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState<ProductForm | null>(null);

  useEffect(() => {
    fetch(`/api/admin/products/${id}`)
      .then((r) => r.json())
      .then((data) =>
        setForm({
          name: data.product.name,
          category: data.product.category ?? "",
          description: data.product.description ?? "",
          status: data.product.status,
        })
      );
  }, [id]);

  if (!form) return <p>Cargando…</p>;

  async function handleSave() {
    await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
  }

  async function handleDelete() {
    await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    router.push("/admin/products");
  }

  return (
    <div className="max-w-md rounded-lg bg-white p-6 shadow">
      <h1 className="mb-4 text-xl font-bold">Editar producto</h1>
      <input
        className="mb-3 w-full rounded border px-3 py-2"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />
      <input
        className="mb-3 w-full rounded border px-3 py-2"
        value={form.category}
        onChange={(e) => setForm({ ...form, category: e.target.value })}
      />
      <textarea
        className="mb-3 w-full rounded border px-3 py-2"
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />
      <select
        className="mb-3 w-full rounded border px-3 py-2"
        value={form.status}
        onChange={(e) => setForm({ ...form, status: e.target.value as "draft" | "active" })}
      >
        <option value="draft">Borrador</option>
        <option value="active">Activo</option>
      </select>
      <div className="flex gap-2">
        <button onClick={handleSave} className="rounded bg-yellow px-4 py-2 font-semibold">
          Guardar
        </button>
        <button onClick={handleDelete} className="rounded bg-red-100 px-4 py-2 text-red-700">
          Eliminar
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Verify manually**

Run `npm run dev`, log into `/admin`, create a product from `/admin/products/new`, confirm it appears in `/admin/products`, edit its name/status and confirm the change persists on reload, then delete it and confirm it disappears from the list.

- [ ] **Step 7: Commit**

```bash
git add app/admin/products app/api/admin/products
git commit -m "Add admin product CRUD"
```

---

## Task 6: Admin — variants CRUD with image upload

**Files:**
- Modify: `app/admin/products/[id]/page.tsx` (add variants section)
- Create: `app/api/admin/variants/route.ts`
- Create: `app/api/admin/variants/[id]/route.ts`
- Create: `app/api/admin/upload/route.ts`

**Interfaces:**
- Consumes: `Variant` type (Task 1), `supabaseServer()` (Task 1), the product edit page from Task 5.
- Produces: REST endpoints for variants — consumed by the storefront catalog (Task 8) which reads `variants` directly via the public Supabase client.

- [ ] **Step 1: Write the Supabase Storage bucket setup**

Via Supabase MCP `apply_migration` (name `create_product_images_bucket`) or SQL editor:
```sql
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;
```
Expected: `product-images` bucket exists and is public (read-only for anonymous, writes still require the service-role key used server-side).

- [ ] **Step 2: Write the image upload API route**

Create `app/api/admin/upload/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });

  const db = supabaseServer();
  const path = `${crypto.randomUUID()}-${file.name}`;
  const { error } = await db.storage
    .from("product-images")
    .upload(path, await file.arrayBuffer(), { contentType: file.type });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data } = db.storage.from("product-images").getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl });
}
```

- [ ] **Step 3: Write the variants API routes**

Create `app/api/admin/variants/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { data, error } = await supabaseServer()
    .from("variants")
    .insert({
      product_id: body.productId,
      size: body.size ?? null,
      fabric: body.fabric ?? null,
      design: body.design ?? null,
      sku: body.sku ?? null,
      price: body.price,
      stock: body.stock ?? 0,
      image_url: body.imageUrl ?? null,
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id });
}
```

Create `app/api/admin/variants/[id]/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const { error } = await supabaseServer()
    .from("variants")
    .update({
      size: body.size ?? null,
      fabric: body.fabric ?? null,
      design: body.design ?? null,
      sku: body.sku ?? null,
      price: body.price,
      stock: body.stock,
      image_url: body.imageUrl ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error } = await supabaseServer().from("variants").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
```

**Next.js 16 note:** route handler `params` is a `Promise` in this Next.js version — always `const { id } = await params;` before use, never destructure/access synchronously (this bit Task 5's `products/[id]/route.ts` with a 500 error until fixed).

- [ ] **Step 4: Add the variants section to the product edit page**

Edit `app/admin/products/[id]/page.tsx` — add state and a variants table below the existing form (full replacement of the file):
```tsx
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type ProductForm = {
  name: string;
  category: string;
  description: string;
  status: "draft" | "active";
};

type VariantRow = {
  id: string;
  size: string | null;
  fabric: string | null;
  design: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
};

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState<ProductForm | null>(null);
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [newVariant, setNewVariant] = useState({ size: "", fabric: "", design: "", price: "", stock: "" });
  const [uploading, setUploading] = useState(false);

  function load() {
    fetch(`/api/admin/products/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setForm({
          name: data.product.name,
          category: data.product.category ?? "",
          description: data.product.description ?? "",
          status: data.product.status,
        });
        setVariants(
          data.variants.map((v: any) => ({
            id: v.id,
            size: v.size,
            fabric: v.fabric,
            design: v.design,
            price: v.price,
            stock: v.stock,
            imageUrl: v.image_url,
          }))
        );
      });
  }

  useEffect(load, [id]);

  if (!form) return <p>Cargando…</p>;

  async function handleSave() {
    await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
  }

  async function handleDelete() {
    await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    router.push("/admin/products");
  }

  async function handleAddVariant() {
    await fetch("/api/admin/variants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: id,
        size: newVariant.size,
        fabric: newVariant.fabric,
        design: newVariant.design,
        price: Number(newVariant.price),
        stock: Number(newVariant.stock),
      }),
    });
    setNewVariant({ size: "", fabric: "", design: "", price: "", stock: "" });
    load();
  }

  async function handleDeleteVariant(variantId: string) {
    await fetch(`/api/admin/variants/${variantId}`, { method: "DELETE" });
    load();
  }

  async function handleUploadImage(variantId: string, file: File) {
    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body });
    const { url } = await res.json();
    const variant = variants.find((v) => v.id === variantId)!;
    await fetch(`/api/admin/variants/${variantId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...variant, imageUrl: url }),
    });
    setUploading(false);
    load();
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="rounded-lg bg-white p-6 shadow">
        <h1 className="mb-4 text-xl font-bold">Editar producto</h1>
        <input
          className="mb-3 w-full rounded border px-3 py-2"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="mb-3 w-full rounded border px-3 py-2"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        />
        <textarea
          className="mb-3 w-full rounded border px-3 py-2"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <select
          className="mb-3 w-full rounded border px-3 py-2"
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value as "draft" | "active" })}
        >
          <option value="draft">Borrador</option>
          <option value="active">Activo</option>
        </select>
        <div className="flex gap-2">
          <button onClick={handleSave} className="rounded bg-yellow px-4 py-2 font-semibold">
            Guardar
          </button>
          <button onClick={handleDelete} className="rounded bg-red-100 px-4 py-2 text-red-700">
            Eliminar producto
          </button>
        </div>
      </div>

      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="mb-4 text-lg font-bold">Variantes</h2>
        <table className="mb-4 w-full text-left">
          <thead>
            <tr className="border-b">
              <th className="p-2">Tamaño</th>
              <th className="p-2">Tela</th>
              <th className="p-2">Diseño</th>
              <th className="p-2">Precio</th>
              <th className="p-2">Stock</th>
              <th className="p-2">Imagen</th>
              <th className="p-2"></th>
            </tr>
          </thead>
          <tbody>
            {variants.map((v) => (
              <tr key={v.id} className="border-b last:border-0">
                <td className="p-2">{v.size ?? "—"}</td>
                <td className="p-2">{v.fabric ?? "—"}</td>
                <td className="p-2">{v.design ?? "—"}</td>
                <td className="p-2">${v.price}</td>
                <td className="p-2">{v.stock}</td>
                <td className="p-2">
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={(e) => e.target.files && handleUploadImage(v.id, e.target.files[0])}
                  />
                </td>
                <td className="p-2">
                  <button onClick={() => handleDeleteVariant(v.id)} className="text-red-700">
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex flex-wrap gap-2">
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Tamaño"
            value={newVariant.size}
            onChange={(e) => setNewVariant({ ...newVariant, size: e.target.value })}
          />
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Tela"
            value={newVariant.fabric}
            onChange={(e) => setNewVariant({ ...newVariant, fabric: e.target.value })}
          />
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Diseño"
            value={newVariant.design}
            onChange={(e) => setNewVariant({ ...newVariant, design: e.target.value })}
          />
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Precio"
            type="number"
            value={newVariant.price}
            onChange={(e) => setNewVariant({ ...newVariant, price: e.target.value })}
          />
          <input
            className="w-24 rounded border px-2 py-1"
            placeholder="Stock"
            type="number"
            value={newVariant.stock}
            onChange={(e) => setNewVariant({ ...newVariant, stock: e.target.value })}
          />
          <button onClick={handleAddVariant} className="rounded bg-yellow px-4 py-1 font-semibold">
            + Agregar variante
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Verify manually**

Create a product, add two variants with different sizes/prices/stock, upload an image for one, confirm it renders as a thumbnail-accessible URL (open the returned URL directly), delete one variant and confirm it disappears.

- [ ] **Step 6: Commit**

```bash
git add app/admin/products/[id]/page.tsx app/api/admin/variants app/api/admin/upload
git commit -m "Add variant CRUD with image upload to Supabase Storage"
```

---

## Task 7: Admin — shipping zones CRUD

**Files:**
- Create: `app/admin/shipping-zones/page.tsx`
- Create: `app/api/admin/shipping-zones/route.ts`
- Create: `app/api/admin/shipping-zones/[id]/route.ts`

**Interfaces:**
- Consumes: `ShippingZone` type (Task 1), `supabaseServer()` (Task 1).
- Produces: `shipping_zones` rows read directly by the storefront checkout (Task 10) via the public Supabase client (read-only, no admin auth needed for that read).

- [ ] **Step 1: Write the shipping zones API routes**

Create `app/api/admin/shipping-zones/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  const { data, error } = await supabaseServer()
    .from("shipping_zones")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ zones: data });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { error } = await supabaseServer().from("shipping_zones").insert({
    name: body.name,
    postal_codes: body.postalCodes ?? [],
    is_fallback: body.isFallback ?? false,
    cost: body.cost,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
```

Create `app/api/admin/shipping-zones/[id]/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const { error } = await supabaseServer()
    .from("shipping_zones")
    .update({
      name: body.name,
      postal_codes: body.postalCodes ?? [],
      is_fallback: body.isFallback ?? false,
      cost: body.cost,
    })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { error } = await supabaseServer().from("shipping_zones").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
```

**Next.js 16 note:** route handler `params` is a `Promise` in this Next.js version — always `const { id } = await params;` before use.

- [ ] **Step 2: Write the shipping zones admin page**

Create `app/admin/shipping-zones/page.tsx`:
```tsx
"use client";

import { useEffect, useState } from "react";

type Zone = {
  id: string;
  name: string;
  postal_codes: string[];
  is_fallback: boolean;
  cost: number;
};

export default function ShippingZonesPage() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [form, setForm] = useState({ name: "", postalCodes: "", isFallback: false, cost: "" });

  function load() {
    fetch("/api/admin/shipping-zones")
      .then((r) => r.json())
      .then((data) => setZones(data.zones ?? []));
  }

  useEffect(load, []);

  async function handleCreate() {
    await fetch("/api/admin/shipping-zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        postalCodes: form.postalCodes.split(",").map((s) => s.trim()).filter(Boolean),
        isFallback: form.isFallback,
        cost: Number(form.cost),
      }),
    });
    setForm({ name: "", postalCodes: "", isFallback: false, cost: "" });
    load();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/admin/shipping-zones/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Zonas de envío</h1>
      <table className="w-full rounded-lg bg-white shadow">
        <thead>
          <tr className="border-b text-left">
            <th className="p-3">Zona</th>
            <th className="p-3">CPs</th>
            <th className="p-3">Fallback</th>
            <th className="p-3">Costo</th>
            <th className="p-3"></th>
          </tr>
        </thead>
        <tbody>
          {zones.map((z) => (
            <tr key={z.id} className="border-b last:border-0">
              <td className="p-3">{z.name}</td>
              <td className="p-3">{z.postal_codes.join(", ")}</td>
              <td className="p-3">{z.is_fallback ? "Sí" : "No"}</td>
              <td className="p-3">${z.cost}</td>
              <td className="p-3">
                <button onClick={() => handleDelete(z.id)} className="text-red-700">
                  Eliminar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="mb-3 text-lg font-bold">Nueva zona</h2>
        <input
          className="mb-2 w-full rounded border px-3 py-2"
          placeholder="Nombre (ej. CABA)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="mb-2 w-full rounded border px-3 py-2"
          placeholder="Códigos postales separados por coma"
          value={form.postalCodes}
          onChange={(e) => setForm({ ...form, postalCodes: e.target.value })}
        />
        <input
          className="mb-2 w-full rounded border px-3 py-2"
          placeholder="Costo"
          type="number"
          value={form.cost}
          onChange={(e) => setForm({ ...form, cost: e.target.value })}
        />
        <label className="mb-2 flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.isFallback}
            onChange={(e) => setForm({ ...form, isFallback: e.target.checked })}
          />
          Usar como zona por defecto (fallback) si el CP no matchea ninguna otra
        </label>
        <button onClick={handleCreate} className="rounded bg-yellow px-4 py-2 font-semibold">
          Crear zona
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify manually**

Create a zone "CABA" with a couple of postal codes and a cost, create a second zone "Interior" marked as fallback, confirm both list correctly, delete one and confirm it disappears.

- [ ] **Step 4: Commit**

```bash
git add app/admin/shipping-zones app/api/admin/shipping-zones
git commit -m "Add shipping zones CRUD"
```

---

## Task 8: Storefront — product catalog and detail page

**Files:**
- Modify: `app/page.tsx`
- Create: `app/products/[id]/page.tsx`
- Create: `lib/catalog.ts`

**Interfaces:**
- Consumes: `supabaseBrowser()` (Task 1), `Product`/`Variant` types (Task 1).
- Produces: `getActiveProducts()`, `getProductWithVariants(id)` — consumed by the catalog and detail pages; product/variant shape consumed by Task 9's cart.

- [ ] **Step 1: Write the catalog data-fetch helpers**

Create `lib/catalog.ts`:
```ts
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Product, Variant } from "@/lib/types";

export async function getActiveProducts(): Promise<Product[]> {
  const { data, error } = await supabaseBrowser()
    .from("products")
    .select("id, name, description, category, status, images, created_at, updated_at")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    category: p.category,
    status: p.status,
    images: p.images,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));
}

export async function getProductWithVariants(
  id: string
): Promise<{ product: Product; variants: Variant[] }> {
  const db = supabaseBrowser();
  const { data: product, error } = await db.from("products").select("*").eq("id", id).single();
  if (error) throw error;

  const { data: variants } = await db
    .from("variants")
    .select("*")
    .eq("product_id", id)
    .order("created_at", { ascending: true });

  return {
    product: {
      id: product.id,
      name: product.name,
      description: product.description,
      category: product.category,
      status: product.status,
      images: product.images,
      createdAt: product.created_at,
      updatedAt: product.updated_at,
    },
    variants: (variants ?? []).map((v) => ({
      id: v.id,
      productId: v.product_id,
      size: v.size,
      fabric: v.fabric,
      design: v.design,
      sku: v.sku,
      price: Number(v.price),
      stock: v.stock,
      imageUrl: v.image_url,
    })),
  };
}
```

- [ ] **Step 2: Write the catalog home page**

Edit `app/page.tsx`:
```tsx
import Link from "next/link";
import { getActiveProducts } from "@/lib/catalog";

export default async function HomePage() {
  const products = await getActiveProducts();

  return (
    <main className="min-h-screen bg-mint px-6 py-10">
      <h1 className="text-4xl font-bold text-ink">Gluck Shop</h1>
      <p className="mt-2 text-ink/80">Happy Shopping 🛋️</p>

      <div className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
        {products.map((p) => (
          <Link
            key={p.id}
            href={`/products/${p.id}`}
            className="rounded-2xl bg-white p-4 shadow hover:shadow-lg"
          >
            {p.images[0] && (
              <img src={p.images[0]} alt={p.name} className="mb-3 aspect-square w-full rounded-xl object-cover" />
            )}
            <h2 className="font-semibold text-ink">{p.name}</h2>
            {p.category && <p className="text-sm text-ink/60">{p.category}</p>}
          </Link>
        ))}
      </div>

      {products.length === 0 && <p className="mt-8 text-ink/70">Todavía no hay productos publicados.</p>}
    </main>
  );
}
```

- [ ] **Step 3: Write the product detail page with variant picker**

Create `app/products/[id]/page.tsx`:
```tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getProductWithVariants } from "@/lib/catalog";
import { addToCart } from "@/lib/cart/cart-storage";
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

  if (!product) return <p className="p-10">Cargando…</p>;

  const selected = variants.find((v) => v.id === selectedId);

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
    <main className="min-h-screen bg-mint px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-ink">{product.name}</h1>
        {product.description && <p className="mt-2 text-ink/80">{product.description}</p>}

        <div className="mt-6">
          <label className="mb-2 block font-semibold text-ink">Elegí una opción</label>
          <select
            className="w-full rounded border px-3 py-2"
            value={selectedId ?? ""}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id} disabled={v.stock === 0}>
                {[v.size, v.fabric, v.design].filter(Boolean).join(" / ")} — ${v.price}
                {v.stock === 0 ? " (sin stock)" : ""}
              </option>
            ))}
          </select>
        </div>

        {selected && (
          <button
            onClick={handleAdd}
            disabled={selected.stock === 0}
            className="mt-6 rounded-lg bg-yellow px-6 py-3 font-semibold text-ink disabled:opacity-50"
          >
            {added ? "¡Agregado!" : "Agregar al carrito"}
          </button>
        )}
      </div>
    </main>
  );
}
```
(This references `lib/cart/cart-storage.ts`, written in Task 9 — the page will not compile until then; that's expected since Task 9 depends on this task's `addToCart` call shape.)

- [ ] **Step 4: Commit**

```bash
git add app/page.tsx app/products lib/catalog.ts
git commit -m "Add storefront catalog and product detail pages"
```

---

## Task 9: Cart (localStorage)

**Files:**
- Create: `lib/cart/cart-storage.ts`
- Create: `tests/cart/cart-storage.test.ts`
- Create: `app/cart/page.tsx`

**Interfaces:**
- Consumes: `CartLine` type (Task 1); called from Task 8's product detail page (`addToCart`).
- Produces: `getCart()`, `addToCart(line)`, `updateQuantity(variantId, quantity)`, `removeFromCart(variantId)`, `clearCart()`, `cartTotal(cart)` — consumed by Task 10's checkout page.

- [ ] **Step 1: Write the failing tests**

Create `tests/cart/cart-storage.test.ts`:
```ts
// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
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
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/cart/cart-storage.test.ts`
Expected: FAIL — `Cannot find module '@/lib/cart/cart-storage'`.

- [ ] **Step 3: Add jsdom to Vitest**

Run: `npm install -D jsdom`

- [ ] **Step 4: Implement the module**

Create `lib/cart/cart-storage.ts`:
```ts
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
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- tests/cart/cart-storage.test.ts`
Expected: 6 passed.

- [ ] **Step 6: Write the cart page**

Create `app/cart/page.tsx`:
```tsx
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
```

- [ ] **Step 7: Verify manually**

Run `npm run dev`, add a couple of variants to the cart from the storefront (Task 8), open `/cart`, change quantities, remove a line, confirm the total updates correctly.

- [ ] **Step 8: Commit**

```bash
git add lib/cart tests/cart app/cart
git commit -m "Add localStorage cart with tests"
```

---

## Task 10: Shipping zone matching + checkout page (shipping step)

**Files:**
- Create: `lib/shipping/match-zone.ts`
- Create: `tests/shipping/match-zone.test.ts`
- Create: `app/checkout/page.tsx`

**Interfaces:**
- Consumes: `ShippingZone` type (Task 1), cart helpers (Task 9).
- Produces: `matchZone(postalCode, zones): ShippingZone | null` — consumed by this same checkout page and reused server-side in Task 11 (`app/api/checkout/route.ts` re-validates the shipping cost).

- [ ] **Step 1: Write the failing tests**

Create `tests/shipping/match-zone.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { matchZone } from "@/lib/shipping/match-zone";
import type { ShippingZone } from "@/lib/types";

const zones: ShippingZone[] = [
  { id: "1", name: "CABA", postalCodes: ["1000", "1001"], isFallback: false, cost: 2000 },
  { id: "2", name: "Interior", postalCodes: [], isFallback: true, cost: 4000 },
];

describe("matchZone", () => {
  it("matches an exact postal code", () => {
    expect(matchZone("1000", zones)?.name).toBe("CABA");
  });

  it("falls back to the fallback zone when no postal code matches", () => {
    expect(matchZone("9999", zones)?.name).toBe("Interior");
  });

  it("returns null when there is no match and no fallback zone", () => {
    const noFallback = zones.filter((z) => !z.isFallback);
    expect(matchZone("9999", noFallback)).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/shipping/match-zone.test.ts`
Expected: FAIL — `Cannot find module '@/lib/shipping/match-zone'`.

- [ ] **Step 3: Implement the module**

Create `lib/shipping/match-zone.ts`:
```ts
import type { ShippingZone } from "@/lib/types";

export function matchZone(postalCode: string, zones: ShippingZone[]): ShippingZone | null {
  const exact = zones.find((z) => z.postalCodes.includes(postalCode));
  if (exact) return exact;
  const fallback = zones.find((z) => z.isFallback);
  return fallback ?? null;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/shipping/match-zone.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Write the checkout page**

Create `app/checkout/page.tsx`:
```tsx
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
```
(This posts to `/api/checkout`, written in Task 11 — expected to 404 until then.)

- [ ] **Step 6: Commit**

```bash
git add lib/shipping tests/shipping app/checkout/page.tsx
git commit -m "Add shipping zone matching and checkout page"
```

---

## Task 11: Order creation endpoint (atomic stock decrement + transfer path)

**Files:**
- Create: `app/api/checkout/route.ts`
- Create: `tests/orders/create-order.test.ts`

**Interfaces:**
- Consumes: `create_order` Postgres function (Task 2), `matchZone` (Task 10), `supabaseServer()` (Task 1).
- Produces: `POST /api/checkout` returning `{ orderId, redirectUrl? , whatsappUrl? }`. In this task the `mercadopago` path returns `redirectUrl: null`; Task 12 replaces that block with real Mercado Pago preference creation.

- [ ] **Step 1: Re-validate shipping cost server-side and write the route**

Create `app/api/checkout/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { matchZone } from "@/lib/shipping/match-zone";
import type { ShippingZone } from "@/lib/types";

function buildWhatsappUrl(orderId: string, total: number) {
  const phone = process.env.NEXT_PUBLIC_STORE_WHATSAPP ?? "";
  const text = encodeURIComponent(
    `Hola! Hice el pedido ${orderId} por $${total} y quiero coordinar el pago por transferencia.`
  );
  return `https://wa.me/${phone}?text=${text}`;
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const db = supabaseServer();

  let shippingCost = 0;
  let shippingZoneId: string | null = null;

  if (body.shippingMethod === "courier") {
    const { data: zoneRows } = await db.from("shipping_zones").select("*");
    const zones: ShippingZone[] = (zoneRows ?? []).map((z: any) => ({
      id: z.id,
      name: z.name,
      postalCodes: z.postal_codes,
      isFallback: z.is_fallback,
      cost: Number(z.cost),
    }));
    const zone = matchZone(body.postalCode, zones);
    if (!zone) {
      return NextResponse.json({ error: "No pudimos calcular el envío para ese código postal." }, { status: 400 });
    }
    shippingCost = zone.cost;
    shippingZoneId = zone.id;
  }

  const status = body.paymentMethod === "transfer" ? "pendiente_transferencia" : "pendiente";

  // The RPC's JSON items expect snake_case keys (variant_id) to match the
  // `v_item->>'variant_id'` lookup inside create_order — the cart sends camelCase.
  const items = (body.items as { variantId: string; quantity: number }[]).map((i) => ({
    variant_id: i.variantId,
    quantity: i.quantity,
  }));

  const { data: orderId, error } = await db.rpc("create_order", {
    p_customer_name: body.customerName,
    p_customer_email: body.customerEmail,
    p_customer_phone: body.customerPhone,
    p_shipping_method: body.shippingMethod,
    p_shipping_address: body.shippingAddress,
    p_postal_code: body.postalCode,
    p_pickup_note: body.pickupNote,
    p_shipping_zone_id: shippingZoneId,
    p_shipping_cost: shippingCost,
    p_payment_method: body.paymentMethod,
    p_status: status,
    p_items: items,
  });

  if (error) {
    if (error.message.startsWith("INSUFFICIENT_STOCK")) {
      return NextResponse.json(
        { error: "Uno de los productos ya no tiene stock suficiente." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (body.paymentMethod === "transfer") {
    const { data: order } = await db.from("orders").select("total").eq("id", orderId).single();
    return NextResponse.json({
      orderId,
      whatsappUrl: buildWhatsappUrl(orderId, order?.total ?? 0),
    });
  }

  // Mercado Pago preference creation is added in Task 12.
  return NextResponse.json({ orderId, redirectUrl: null });
}
```

- [ ] **Step 2: Write an integration test against the real `create_order` RPC**

Create `tests/orders/create-order.test.ts`:
```ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { supabaseServer } from "@/lib/supabase/server";

describe("create_order RPC (integration)", () => {
  let productId: string;
  let variantId: string;

  beforeAll(async () => {
    const db = supabaseServer();
    const { data: product } = await db
      .from("products")
      .insert({ name: "Test Cushion", status: "active" })
      .select("id")
      .single();
    productId = product!.id;

    const { data: variant } = await db
      .from("variants")
      .insert({ product_id: productId, price: 1000, stock: 1 })
      .select("id")
      .single();
    variantId = variant!.id;
  });

  afterAll(async () => {
    const db = supabaseServer();
    await db.from("products").delete().eq("id", productId);
  });

  it("creates an order and decrements stock", async () => {
    const db = supabaseServer();
    const { data: orderId, error } = await db.rpc("create_order", {
      p_customer_name: "Test",
      p_customer_email: "t@t.com",
      p_customer_phone: "111",
      p_shipping_method: "pickup",
      p_shipping_address: null,
      p_postal_code: null,
      p_pickup_note: "hoy",
      p_shipping_zone_id: null,
      p_shipping_cost: 0,
      p_payment_method: "transfer",
      p_status: "pendiente_transferencia",
      p_items: [{ variant_id: variantId, quantity: 1 }],
    });

    expect(error).toBeNull();
    expect(orderId).toBeTruthy();

    const { data: variant } = await db.from("variants").select("stock").eq("id", variantId).single();
    expect(variant?.stock).toBe(0);
  });

  it("rejects an order when stock is insufficient", async () => {
    const db = supabaseServer();
    const { error } = await db.rpc("create_order", {
      p_customer_name: "Test2",
      p_customer_email: "t2@t.com",
      p_customer_phone: "222",
      p_shipping_method: "pickup",
      p_shipping_address: null,
      p_postal_code: null,
      p_pickup_note: "hoy",
      p_shipping_zone_id: null,
      p_shipping_cost: 0,
      p_payment_method: "transfer",
      p_status: "pendiente_transferencia",
      p_items: [{ variant_id: variantId, quantity: 1 }],
    });

    expect(error?.message).toContain("INSUFFICIENT_STOCK");
  });
});
```
Note: this test runs against the real Supabase project configured in `.env.local` (there is no local Postgres in this setup, per the spec's YAGNI stance on test infra) — it creates and cleans up its own throwaway product/variant.

- [ ] **Step 3: Run the integration test**

Run: `npm test -- tests/orders/create-order.test.ts`
Expected: 2 passed.

- [ ] **Step 4: Write the checkout pending page (transfer path)**

Create `app/checkout/pending/page.tsx`:
```tsx
"use client";

import { useSearchParams } from "next/navigation";

export default function CheckoutPendingPage() {
  const params = useSearchParams();
  const orderId = params.get("orderId");
  const whatsapp = params.get("whatsapp");

  return (
    <main className="min-h-screen bg-mint px-6 py-10">
      <div className="mx-auto max-w-lg rounded-2xl bg-white p-6 text-center shadow">
        <h1 className="text-2xl font-bold text-ink">¡Pedido recibido!</h1>
        <p className="mt-2 text-ink/80">
          Tu pedido <strong>{orderId}</strong> está pendiente de pago por transferencia.
        </p>
        {whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-block rounded-lg bg-yellow px-6 py-3 font-semibold text-ink"
          >
            Coordinar por WhatsApp
          </a>
        )}
      </div>
    </main>
  );
}
```

- [ ] **Step 5: Verify manually**

Run `npm run dev`, add a variant with stock 1 to cart, check out with "Transferencia / WhatsApp", confirm redirect to `/checkout/pending` with a working WhatsApp link, and confirm the variant's stock is now 0 in `/admin/products/[id]`. Try buying it again — confirm you get the "sin stock" disabled option on the product page.

- [ ] **Step 6: Commit**

```bash
git add app/api/checkout tests/orders app/checkout/pending
git commit -m "Add atomic order creation endpoint and transfer checkout path"
```

---

## Task 12: Mercado Pago preference creation

**Files:**
- Create: `lib/mercadopago/client.ts`
- Modify: `app/api/checkout/route.ts`
- Create: `app/checkout/success/page.tsx`
- Create: `app/checkout/failure/page.tsx`

**Interfaces:**
- Consumes: `mercadopago` SDK, order data from Task 11.
- Produces: `createPreference(order, items)` — used only by `app/api/checkout/route.ts`. Extends the `redirectUrl` field already returned by that route.

- [ ] **Step 1: Write the Mercado Pago client wrapper**

Create `lib/mercadopago/client.ts`:
```ts
import { MercadoPagoConfig, Preference } from "mercadopago";

const client = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN! });

export async function createPreference(params: {
  orderId: string;
  items: { title: string; unitPrice: number; quantity: number }[];
  shippingCost: number;
}) {
  const preference = new Preference(client);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;

  const result = await preference.create({
    body: {
      items: [
        ...params.items.map((i) => ({
          id: i.title,
          title: i.title,
          unit_price: i.unitPrice,
          quantity: i.quantity,
          currency_id: "ARS",
        })),
        ...(params.shippingCost > 0
          ? [
              {
                id: "shipping",
                title: "Envío",
                unit_price: params.shippingCost,
                quantity: 1,
                currency_id: "ARS",
              },
            ]
          : []),
      ],
      external_reference: params.orderId,
      back_urls: {
        success: `${siteUrl}/checkout/success`,
        failure: `${siteUrl}/checkout/failure`,
        pending: `${siteUrl}/checkout/pending`,
      },
      auto_return: "approved",
      notification_url: `${siteUrl}/api/mercadopago/webhook`,
    },
  });

  return result.init_point!;
}
```

- [ ] **Step 2: Wire it into the checkout route**

Edit `app/api/checkout/route.ts` — replace the final block:
```ts
  // Mercado Pago preference creation is added in Task 12.
  return NextResponse.json({ orderId, redirectUrl: null });
```
with:
```ts
  if (body.paymentMethod === "mercadopago") {
    const { data: items } = await db
      .from("order_items")
      .select("variant_id, quantity, unit_price")
      .eq("order_id", orderId);

    const { createPreference } = await import("@/lib/mercadopago/client");
    const redirectUrl = await createPreference({
      orderId,
      items: (items ?? []).map((i) => ({
        title: `Variante ${i.variant_id}`,
        unitPrice: Number(i.unit_price),
        quantity: i.quantity,
      })),
      shippingCost,
    });

    return NextResponse.json({ orderId, redirectUrl });
  }

  return NextResponse.json({ orderId });
```

- [ ] **Step 3: Write the success and failure pages**

Create `app/checkout/success/page.tsx`:
```tsx
export default function CheckoutSuccessPage() {
  return (
    <main className="min-h-screen bg-mint px-6 py-10 text-center">
      <div className="mx-auto max-w-lg rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-ink">¡Gracias por tu compra!</h1>
        <p className="mt-2 text-ink/80">Tu pago fue aprobado. Te vamos a contactar para coordinar la entrega.</p>
      </div>
    </main>
  );
}
```

Create `app/checkout/failure/page.tsx`:
```tsx
import Link from "next/link";

export default function CheckoutFailurePage() {
  return (
    <main className="min-h-screen bg-mint px-6 py-10 text-center">
      <div className="mx-auto max-w-lg rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-ink">El pago no se pudo procesar</h1>
        <p className="mt-2 text-ink/80">Podés intentar de nuevo desde tu carrito.</p>
        <Link href="/cart" className="mt-4 inline-block text-blue-600 underline">
          Volver al carrito
        </Link>
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Verify manually with Mercado Pago sandbox credentials**

Set `MERCADOPAGO_ACCESS_TOKEN` to a **test** access token from the Mercado Pago developer dashboard. Run `npm run dev`, check out with "Mercado Pago", confirm redirect to the MP Checkout Pro sandbox, complete a test payment with an MP test card, confirm redirect to `/checkout/success`.

- [ ] **Step 5: Commit**

```bash
git add lib/mercadopago app/api/checkout/route.ts app/checkout/success app/checkout/failure
git commit -m "Add Mercado Pago preference creation and redirect flow"
```

---

## Task 13: Mercado Pago webhook (idempotent payment confirmation)

**Files:**
- Create: `app/api/mercadopago/webhook/route.ts`
- Create: `tests/orders/idempotency.test.ts`

**Interfaces:**
- Consumes: `webhook_events` table (Task 2), `orders` table.
- Produces: nothing consumed by later tasks — this is a terminal endpoint hit only by Mercado Pago's servers.

- [ ] **Step 1: Write the failing idempotency test**

Create `tests/orders/idempotency.test.ts`:
```ts
import { describe, it, expect, afterEach } from "vitest";
import { supabaseServer } from "@/lib/supabase/server";
import { markWebhookProcessed } from "@/lib/mercadopago/idempotency";

describe("webhook idempotency", () => {
  const eventId = "test-event-123";

  afterEach(async () => {
    await supabaseServer().from("webhook_events").delete().eq("id", eventId);
  });

  it("returns true the first time an event is processed", async () => {
    expect(await markWebhookProcessed(eventId)).toBe(true);
  });

  it("returns false on a duplicate event", async () => {
    await markWebhookProcessed(eventId);
    expect(await markWebhookProcessed(eventId)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/orders/idempotency.test.ts`
Expected: FAIL — `Cannot find module '@/lib/mercadopago/idempotency'`.

- [ ] **Step 3: Implement the idempotency helper**

Create `lib/mercadopago/idempotency.ts`:
```ts
import { supabaseServer } from "@/lib/supabase/server";

export async function markWebhookProcessed(eventId: string): Promise<boolean> {
  const { data, error } = await supabaseServer()
    .from("webhook_events")
    .insert({ id: eventId })
    .select("id");

  if (error) {
    if (error.code === "23505") return false; // unique_violation = already processed
    throw error;
  }
  return (data?.length ?? 0) > 0;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/orders/idempotency.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Write the webhook route**

Create `app/api/mercadopago/webhook/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { MercadoPagoConfig, Payment } from "mercadopago";
import { supabaseServer } from "@/lib/supabase/server";
import { markWebhookProcessed } from "@/lib/mercadopago/idempotency";

const client = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN! });

export async function POST(request: NextRequest) {
  const body = await request.json();

  if (body.type !== "payment") {
    return NextResponse.json({ ok: true });
  }

  const paymentId = String(body.data.id);
  const isNew = await markWebhookProcessed(paymentId);
  if (!isNew) {
    return NextResponse.json({ ok: true, deduped: true });
  }

  const payment = new Payment(client);
  const paymentData = await payment.get({ id: paymentId });

  if (paymentData.status === "approved") {
    const orderId = paymentData.external_reference;
    await supabaseServer()
      .from("orders")
      .update({ status: "pagado", mp_payment_id: paymentId, updated_at: new Date().toISOString() })
      .eq("id", orderId);
  }

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 6: Verify manually end-to-end**

Repeat the sandbox purchase from Task 12 with the webhook URL reachable (use a tunnel like `ngrok http 3000` and set that URL as `NEXT_PUBLIC_SITE_URL` temporarily, since Mercado Pago must reach `notification_url` from the public internet). After completing the test payment, confirm the corresponding order's `status` becomes `pagado` in `/admin/orders` (built in Task 14) or directly via SQL, and confirm hitting the same webhook payload twice does not error or double-process.

- [ ] **Step 7: Commit**

```bash
git add app/api/mercadopago/webhook lib/mercadopago/idempotency.ts tests/orders/idempotency.test.ts
git commit -m "Add idempotent Mercado Pago webhook handler"
```

---

## Task 14: Admin — orders list, filter, and status update

**Files:**
- Create: `app/admin/orders/page.tsx`
- Create: `app/api/admin/orders/route.ts`
- Create: `app/api/admin/orders/[id]/route.ts`

**Interfaces:**
- Consumes: `Order`/`OrderStatus` types (Task 1), `supabaseServer()` (Task 1).
- Produces: none consumed elsewhere — this is the last task in the plan.

- [ ] **Step 1: Write the orders API routes**

Create `app/api/admin/orders/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const status = request.nextUrl.searchParams.get("status");
  let query = supabaseServer().from("orders").select("*").order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ orders: data });
}
```

Create `app/api/admin/orders/[id]/route.ts`:
```ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

const VALID_STATUSES = [
  "pendiente",
  "pendiente_transferencia",
  "pagado",
  "en_preparacion",
  "enviado",
  "entregado",
  "cancelado",
];

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  if (!VALID_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
  }
  const { error } = await supabaseServer()
    .from("orders")
    .update({ status: body.status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
```

**Next.js 16 note:** route handler `params` is a `Promise` in this Next.js version — always `const { id } = await params;` before use.

- [ ] **Step 2: Write the orders admin page**

Create `app/admin/orders/page.tsx`:
```tsx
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

      <table className="w-full rounded-lg bg-white shadow">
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
  );
}
```

- [ ] **Step 3: Verify manually**

Place one order via each payment path (transfer and Mercado Pago sandbox, from Tasks 11/12), confirm both appear in `/admin/orders`, filter by `pendiente_transferencia` and confirm only that order shows, manually change a transfer order's status to `pagado` and confirm it persists on reload.

- [ ] **Step 4: Commit**

```bash
git add app/admin/orders app/api/admin/orders
git commit -m "Add admin orders list, filtering, and status updates"
```

---

## Post-plan (not part of this implementation pass)

- Deploy to Vercel and set all env vars from `.env.local.example` (including production `MERCADOPAGO_ACCESS_TOKEN` and the real `notification_url` reachable at the production domain) — do this once the plan above is fully executed and manually verified locally, and show the user the Vercel preview per their earlier request.
- Visual polish of the storefront/admin beyond functional Tailwind styling (frontend-design skill) is a separate, explicitly later step — this plan only guarantees a working, on-brand-colored, functional app.
