# Reemplazo de Mercado Pago por Webpay Plus (Transbank) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar Mercado Pago Checkout Pro por Webpay Plus (Transbank) como medio de pago online de la tienda, migrando la moneda de ARS a CLP, y eliminar toda referencia a Mercado Pago del código.

**Architecture:** El backend crea la transacción de Webpay al confirmar el pedido y guarda el token en `orders.payment_reference`; una página puente propia (`/api/webpay/redirect`) hace el POST auto-submit hacia Transbank (Webpay Plus no soporta un simple link `GET` como Mercado Pago); Transbank redirige de vuelta con `POST` a `/api/webpay/return`, que distingue el flujo normal (`token_ws`) del flujo abortado por el usuario (`TBK_TOKEN`), confirma la transacción cuando corresponde, actualiza el pedido, y redirige a `/checkout/success` o `/checkout/failure`.

**Tech Stack:** Next.js 16 (App Router), TypeScript, `transbank-sdk` (SDK oficial de Transbank, confirmado en `dist/es6/transbank/webpay/webpay_plus/transaction.d.ts` de la v6.1.1: `WebpayPlus.Transaction` construido con `Options(commerceCode, apiKey, environment)`, métodos `create(buyOrder, sessionId, amount, returnUrl)` y `commit(token)`), Supabase Postgres, Vitest.

## Global Constraints

- `buyOrder` máximo 26 caracteres, `sessionId` máximo 61 caracteres, `returnUrl` máximo 255 caracteres (límites de la API de Transbank, confirmados en `api_constants.js` del SDK).
- CLP no tiene decimales: todo monto enviado a Webpay debe ser un entero (`Math.round`).
- Sin credenciales propias configuradas, se usan las credenciales públicas de integración del SDK (`IntegrationCommerceCodes.WEBPAY_PLUS`, `IntegrationApiKeys.WEBPAY`) — nunca hardcodear estas credenciales fuera de ese fallback, siempre vía las constantes que exporta `transbank-sdk`.
- No queda ninguna referencia a `mercadopago` / "Mercado Pago" en código, tests, `.env.local.example` o `README.md` al terminar.
- Todos los imports usan el alias `@/` ya configurado (`tsconfig.json` / `vitest.config.ts`).

---

## Task 1: `lib/webpay/client.ts` — cliente de Webpay con sus funciones puras

**Files:**
- Create: `lib/webpay/client.ts`
- Test: `tests/webpay/client.test.ts`
- Modify: `package.json` (quitar `mercadopago`, agregar `transbank-sdk`)

**Interfaces:**
- Produces: `buildBuyOrder(orderId: string): string`, `isApprovedResponse(response: { response_code: number; status: string }): boolean`, `createTransaction(params: { orderId: string; amount: number }): Promise<{ token: string; url: string }>`, `commitTransaction(token: string): Promise<{ approved: boolean; raw: unknown }>` — todas exportadas desde `@/lib/webpay/client`. Tasks 6 y 7 consumen `createTransaction` y `commitTransaction`.

- [ ] **Step 1: Reemplazar la dependencia del SDK**

```bash
npm uninstall mercadopago
npm install transbank-sdk
```

- [ ] **Step 2: Escribir los tests de las funciones puras (van a fallar, el archivo no existe)**

Crear `tests/webpay/client.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { buildBuyOrder, isApprovedResponse } from "@/lib/webpay/client";

describe("buildBuyOrder", () => {
  it("strips dashes from the order UUID and truncates to 26 characters", () => {
    const orderId = "5f2e1a3b-4c5d-6e7f-8a9b-0c1d2e3f4a5b";
    const buyOrder = buildBuyOrder(orderId);

    expect(buyOrder).toBe(orderId.replace(/-/g, "").slice(0, 26));
    expect(buyOrder.length).toBeLessThanOrEqual(26);
    expect(buyOrder).not.toContain("-");
  });
});

describe("isApprovedResponse", () => {
  it("returns true when response_code is 0 and status is AUTHORIZED", () => {
    expect(isApprovedResponse({ response_code: 0, status: "AUTHORIZED" })).toBe(true);
  });

  it("returns false when response_code is non-zero", () => {
    expect(isApprovedResponse({ response_code: -1, status: "AUTHORIZED" })).toBe(false);
  });

  it("returns false when status is not AUTHORIZED", () => {
    expect(isApprovedResponse({ response_code: 0, status: "FAILED" })).toBe(false);
  });
});
```

- [ ] **Step 2b: Correr los tests y verificar que fallan**

Run: `npx vitest run tests/webpay/client.test.ts`
Expected: FAIL — `Cannot find module '@/lib/webpay/client'`

- [ ] **Step 3: Implementar `lib/webpay/client.ts`**

```typescript
import "server-only";
import { WebpayPlus, Options, Environment, IntegrationCommerceCodes, IntegrationApiKeys } from "transbank-sdk";

const RETURN_PATH = "/api/webpay/return";

export function buildBuyOrder(orderId: string): string {
  return orderId.replace(/-/g, "").slice(0, 26);
}

export function isApprovedResponse(response: { response_code: number; status: string }): boolean {
  return response.response_code === 0 && response.status === "AUTHORIZED";
}

function buildTransaction() {
  const isProduction = process.env.WEBPAY_ENVIRONMENT === "production";
  const commerceCode = process.env.WEBPAY_COMMERCE_CODE || IntegrationCommerceCodes.WEBPAY_PLUS;
  const apiKey = process.env.WEBPAY_API_KEY || IntegrationApiKeys.WEBPAY;
  const environment = isProduction ? Environment.Production : Environment.Integration;

  return new WebpayPlus.Transaction(new Options(commerceCode, apiKey, environment));
}

export async function createTransaction(params: {
  orderId: string;
  amount: number;
}): Promise<{ token: string; url: string }> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;
  const buyOrder = buildBuyOrder(params.orderId);
  const sessionId = params.orderId;
  const amount = Math.round(params.amount);
  const returnUrl = `${siteUrl}${RETURN_PATH}`;

  const response = await buildTransaction().create(buyOrder, sessionId, amount, returnUrl);
  return { token: response.token, url: response.url };
}

export async function commitTransaction(token: string): Promise<{ approved: boolean; raw: unknown }> {
  const response = await buildTransaction().commit(token);
  return { approved: isApprovedResponse(response), raw: response };
}
```

- [ ] **Step 4: Correr los tests y verificar que pasan**

Run: `npx vitest run tests/webpay/client.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json lib/webpay/client.ts tests/webpay/client.test.ts
git commit -m "feat: add Webpay Plus client (transbank-sdk), drop mercadopago dependency"
```

---

## Task 2: `lib/payments/idempotency.ts` — generalizar el helper de idempotencia

**Files:**
- Create: `lib/payments/idempotency.ts`
- Modify: `tests/orders/idempotency.test.ts:3` (import path y nombre de función)
- Delete: `lib/mercadopago/idempotency.ts`

**Interfaces:**
- Consumes: nada nuevo (usa `supabaseServer()` de `@/lib/supabase/server`, ya existente).
- Produces: `markPaymentEventProcessed(eventId: string): Promise<boolean>` — Task 6 (`/api/webpay/return`) consume esta función.

- [ ] **Step 1: Crear el archivo generalizado**

Crear `lib/payments/idempotency.ts` (mismo contenido que `lib/mercadopago/idempotency.ts`, función renombrada):

```typescript
import { supabaseServer } from "@/lib/supabase/server";

export async function markPaymentEventProcessed(eventId: string): Promise<boolean> {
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

- [ ] **Step 2: Actualizar el test existente para el nuevo path/nombre**

En `tests/orders/idempotency.test.ts`, reemplazar:

```typescript
import { markWebhookProcessed } from "@/lib/mercadopago/idempotency";
```

por:

```typescript
import { markPaymentEventProcessed } from "@/lib/payments/idempotency";
```

Y reemplazar las tres llamadas `markWebhookProcessed(eventId)` por `markPaymentEventProcessed(eventId)`.

- [ ] **Step 3: Borrar el archivo viejo**

```bash
rm lib/mercadopago/idempotency.ts
```

- [ ] **Step 4: Correr el test (requiere `.env.local` con credenciales de Supabase reales, mismo requisito que ya tenía este test)**

Run: `npx vitest run tests/orders/idempotency.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/payments/idempotency.ts tests/orders/idempotency.test.ts
git rm lib/mercadopago/idempotency.ts
git commit -m "refactor: generalize webhook idempotency helper to lib/payments"
```

---

## Task 3: Migración de base de datos `0004_webpay.sql`

**Files:**
- Create: `supabase/migrations/0004_webpay.sql`

**Interfaces:**
- Produces: columna `orders.payment_reference` (antes `mp_payment_id`), constraint `payment_method in ('webpay','transfer')`. Tasks 4, 6 y 7 dependen de este nombre de columna y de que `'webpay'` sea un valor válido.

- [ ] **Step 1: Escribir la migración**

Crear `supabase/migrations/0004_webpay.sql`:

```sql
-- Reemplazo de Mercado Pago por Webpay Plus: el proyecto de Supabase es
-- temporal/de prueba (ver README), no hay datos de producción que preservar
-- con el valor 'mercadopago' tal cual.
update orders set payment_method = 'webpay' where payment_method = 'mercadopago';

alter table orders
  drop constraint orders_payment_method_check;

alter table orders
  add constraint orders_payment_method_check
  check (payment_method in ('webpay', 'transfer'));

alter table orders rename column mp_payment_id to payment_reference;
```

- [ ] **Step 2: Aplicar la migración**

Usar el MCP de Supabase (`apply_migration` con `name: "webpay"` y el SQL de arriba), o pegarla en el SQL Editor del dashboard de Supabase del proyecto — mismo flujo que documenta el `README.md` para las migraciones existentes.

- [ ] **Step 3: Verificar**

Correr contra el proyecto de Supabase (vía MCP `execute_sql` o el SQL Editor):

```sql
select column_name from information_schema.columns where table_name = 'orders' and column_name = 'payment_reference';
select conname from pg_constraint where conname = 'orders_payment_method_check';
```

Expected: la primera consulta devuelve una fila (`payment_reference`), la segunda devuelve una fila (`orders_payment_method_check`).

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0004_webpay.sql
git commit -m "feat(db): rename mp_payment_id to payment_reference, allow webpay payment_method"
```

---

## Task 4: `lib/types.ts` — actualizar el tipo `Order`

**Files:**
- Modify: `lib/types.ts:52,54`

**Interfaces:**
- Consumes: nada (cambio de tipos únicamente).
- Produces: `Order.paymentMethod: "webpay" | "transfer"`, `Order.paymentReference: string | null` (antes `mpPaymentId`).

- [ ] **Step 1: Editar el tipo**

En `lib/types.ts`, reemplazar:

```typescript
  paymentMethod: "mercadopago" | "transfer";
  status: OrderStatus;
  mpPaymentId: string | null;
```

por:

```typescript
  paymentMethod: "webpay" | "transfer";
  status: OrderStatus;
  paymentReference: string | null;
```

- [ ] **Step 2: Verificar que compila**

Run: `npx tsc --noEmit`
Expected: sin errores nuevos relacionados a `lib/types.ts` (puede haber errores preexistentes en otros archivos que se resuelven en tasks posteriores de este plan — si los hay, anotar cuáles y seguir).

- [ ] **Step 3: Commit**

```bash
git add lib/types.ts
git commit -m "refactor: rename Order.mpPaymentId to paymentReference, payment method to webpay"
```

---

## Task 5: `/api/webpay/redirect` — página puente hacia Transbank

**Files:**
- Create: `app/api/webpay/redirect/route.ts`
- Test: `tests/webpay/redirect-route.test.ts`

**Interfaces:**
- Consumes: `Environment` de `transbank-sdk` (Task 1 ya la usa; misma constante).
- Produces: `isAllowedWebpayOrigin(url: string): boolean` (exportada, testeada); ruta `GET /api/webpay/redirect?token=...&url=...` que Task 7 referencia como `redirectUrl`.

- [ ] **Step 1: Escribir el test de la función de validación (va a fallar, el archivo no existe)**

Crear `tests/webpay/redirect-route.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { isAllowedWebpayOrigin } from "@/app/api/webpay/redirect/route";

describe("isAllowedWebpayOrigin", () => {
  it("accepts Transbank's integration URL", () => {
    expect(isAllowedWebpayOrigin("https://webpay3gint.transbank.cl/webpayserver/initTransaction")).toBe(true);
  });

  it("accepts Transbank's production URL", () => {
    expect(isAllowedWebpayOrigin("https://webpay3g.transbank.cl/webpayserver/initTransaction")).toBe(true);
  });

  it("rejects an unrelated origin", () => {
    expect(isAllowedWebpayOrigin("https://evil.example.com/steal-token")).toBe(false);
  });

  it("rejects a malformed URL", () => {
    expect(isAllowedWebpayOrigin("not-a-url")).toBe(false);
  });
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run: `npx vitest run tests/webpay/redirect-route.test.ts`
Expected: FAIL — `Cannot find module '@/app/api/webpay/redirect/route'`

- [ ] **Step 3: Implementar la ruta**

Esta página puente existe porque Webpay Plus exige un `POST` con el token a la URL que devuelve Transbank — no acepta un link `GET` simple como Mercado Pago. La validación de origen evita que alguien arme un link a este endpoint propio apuntando `url` a un dominio ajeno (el token viajaría por un auto-submit de nuestro dominio hacia un sitio de terceros).

Crear `app/api/webpay/redirect/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { Environment } from "transbank-sdk";

const ALLOWED_ORIGINS = new Set([Environment.Integration, Environment.Production]);

export function isAllowedWebpayOrigin(url: string): boolean {
  try {
    return ALLOWED_ORIGINS.has(new URL(url).origin);
  } catch {
    return false;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const url = request.nextUrl.searchParams.get("url");

  if (!token || !url || !isAllowedWebpayOrigin(url)) {
    return NextResponse.redirect(new URL("/checkout/failure", request.url));
  }

  const html = `<!doctype html>
<html>
  <body onload="document.forms[0].submit()">
    <form method="POST" action="${escapeHtml(url)}">
      <input type="hidden" name="token_ws" value="${escapeHtml(token)}" />
    </form>
  </body>
</html>`;

  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
```

- [ ] **Step 4: Correr el test y verificar que pasa**

Run: `npx vitest run tests/webpay/redirect-route.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add app/api/webpay/redirect/route.ts tests/webpay/redirect-route.test.ts
git commit -m "feat: add Webpay redirect bridge page (POST auto-submit to Transbank)"
```

---

## Task 6: `/api/webpay/return` — confirmación del pago

**Files:**
- Create: `app/api/webpay/return/route.ts`
- Test: `tests/webpay/return-route.test.ts`

**Interfaces:**
- Consumes: `commitTransaction` de `@/lib/webpay/client` (Task 1), `markPaymentEventProcessed` de `@/lib/payments/idempotency` (Task 2), `supabaseServer` de `@/lib/supabase/server`, columna `orders.payment_reference` (Task 3).
- Produces: ruta `POST /api/webpay/return`, usada como `returnUrl` por `createTransaction` (Task 1) y referenciada desde Transbank, no directamente por otro código nuestro.

- [ ] **Step 1: Escribir los tests con mocks (van a fallar, el archivo no existe)**

Crear `tests/webpay/return-route.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";

const updateMock = vi.fn();
const selectSingleMock = vi.fn();
const commitTransactionMock = vi.fn();
const markPaymentEventProcessedMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  supabaseServer: () => ({
    from: () => ({
      update: (values: Record<string, unknown>) => ({
        eq: (_column: string, value: string) => {
          updateMock(values, value);
          return Promise.resolve({ error: null });
        },
      }),
      select: () => ({
        eq: () => ({
          single: () => selectSingleMock(),
        }),
      }),
    }),
  }),
}));

vi.mock("@/lib/webpay/client", () => ({
  commitTransaction: (token: string) => commitTransactionMock(token),
}));

vi.mock("@/lib/payments/idempotency", () => ({
  markPaymentEventProcessed: (id: string) => markPaymentEventProcessedMock(id),
}));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/webpay/return/route";

function buildRequest(fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return new NextRequest("http://localhost:3000/api/webpay/return", { method: "POST", body: form });
}

beforeEach(() => {
  updateMock.mockClear();
  selectSingleMock.mockReset();
  commitTransactionMock.mockReset();
  markPaymentEventProcessedMock.mockReset();
  markPaymentEventProcessedMock.mockResolvedValue(true);
});

describe("POST /api/webpay/return", () => {
  it("marks the order pagado and redirects to success when Transbank approves the payment", async () => {
    commitTransactionMock.mockResolvedValue({ approved: true, raw: {} });
    selectSingleMock.mockResolvedValue({ data: { status: "pagado" } });

    const response = await POST(buildRequest({ token_ws: "tok-1" }));

    expect(commitTransactionMock).toHaveBeenCalledWith("tok-1");
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ status: "pagado" }), "tok-1");
    expect(response.headers.get("location")).toContain("/checkout/success");
  });

  it("marks the order cancelado and redirects to failure when Transbank rejects the payment", async () => {
    commitTransactionMock.mockResolvedValue({ approved: false, raw: {} });
    selectSingleMock.mockResolvedValue({ data: { status: "cancelado" } });

    const response = await POST(buildRequest({ token_ws: "tok-2" }));

    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ status: "cancelado" }), "tok-2");
    expect(response.headers.get("location")).toContain("/checkout/failure");
  });

  it("does not call commit when the user aborted on Transbank's page (TBK_TOKEN)", async () => {
    selectSingleMock.mockResolvedValue({ data: { status: "cancelado" } });

    const response = await POST(buildRequest({ TBK_TOKEN: "tok-3", TBK_ORDEN_COMPRA: "x", TBK_ID_SESION: "y" }));

    expect(commitTransactionMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ status: "cancelado" }), "tok-3");
    expect(response.headers.get("location")).toContain("/checkout/failure");
  });

  it("redirects to failure without touching the database when neither token is present", async () => {
    const response = await POST(buildRequest({}));

    expect(markPaymentEventProcessedMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toContain("/checkout/failure");
  });
});
```

- [ ] **Step 2: Correr los tests y verificar que fallan**

Run: `npx vitest run tests/webpay/return-route.test.ts`
Expected: FAIL — `Cannot find module '@/app/api/webpay/return/route'`

- [ ] **Step 3: Implementar la ruta**

Crear `app/api/webpay/return/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { commitTransaction } from "@/lib/webpay/client";
import { markPaymentEventProcessed } from "@/lib/payments/idempotency";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const tokenWs = form.get("token_ws")?.toString();
  const tbkToken = form.get("TBK_TOKEN")?.toString();
  const token = tokenWs ?? tbkToken;

  if (!token) {
    return NextResponse.redirect(new URL("/checkout/failure", request.url));
  }

  const db = supabaseServer();
  const isNew = await markPaymentEventProcessed(token);

  if (isNew) {
    if (tokenWs) {
      const { approved } = await commitTransaction(tokenWs);
      await db
        .from("orders")
        .update({ status: approved ? "pagado" : "cancelado", updated_at: new Date().toISOString() })
        .eq("payment_reference", tokenWs);
    } else {
      // Flujo abortado: el usuario canceló o hizo timeout en la página de
      // Transbank antes de terminar. No hay nada que confirmar con commit().
      await db
        .from("orders")
        .update({ status: "cancelado", updated_at: new Date().toISOString() })
        .eq("payment_reference", token);
    }
  }

  const { data: order } = await db.from("orders").select("status").eq("payment_reference", token).single();
  const success = order?.status === "pagado";

  return NextResponse.redirect(new URL(success ? "/checkout/success" : "/checkout/failure", request.url));
}
```

- [ ] **Step 4: Correr los tests y verificar que pasan**

Run: `npx vitest run tests/webpay/return-route.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add app/api/webpay/return/route.ts tests/webpay/return-route.test.ts
git commit -m "feat: add Webpay return endpoint (commit + order status update)"
```

---

## Task 7: `/api/checkout` — reemplazar la rama de Mercado Pago por Webpay

**Files:**
- Modify: `app/api/checkout/route.ts:80-105`
- Test: `tests/webpay/create-transaction.test.ts` (integración, contra el sandbox real de Transbank)

**Interfaces:**
- Consumes: `createTransaction` de `@/lib/webpay/client` (Task 1), columna `orders.payment_reference` (Task 3).
- Produces: la API `POST /api/checkout` con `paymentMethod: "webpay"` responde `{ orderId, redirectUrl }` donde `redirectUrl` apunta a `/api/webpay/redirect` (Task 5). Task 8 (frontend) consume este contrato.

- [ ] **Step 1: Escribir el test de integración de `createTransaction` (ya cubierto en Task 1 con mocks a nivel unitario; acá se agrega la verificación end-to-end contra el sandbox real, mismo espíritu que los tests de integración existentes en `tests/orders/` contra Supabase real)**

Crear `tests/webpay/create-transaction.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { createTransaction } from "@/lib/webpay/client";

describe("createTransaction (integration)", () => {
  it("creates a real transaction against Transbank's integration sandbox", async () => {
    const result = await createTransaction({
      orderId: "11111111-2222-3333-4444-555555555555",
      amount: 15000,
    });

    expect(result.token).toBeTruthy();
    expect(result.url).toContain("webpay3gint.transbank.cl");
  }, 20000);
});
```

- [ ] **Step 2: Correr el test y verificar que pasa (ya está implementado desde Task 1; esto confirma que las credenciales de integración por defecto funcionan de punta a punta)**

Run: `npx vitest run tests/webpay/create-transaction.test.ts`
Expected: PASS (requiere acceso de red al sandbox de Transbank)

- [ ] **Step 3: Reemplazar la rama de Mercado Pago en `app/api/checkout/route.ts`**

Reemplazar (líneas 80-105):

```typescript
  if (body.paymentMethod === "mercadopago") {
    const { data: items, error: itemsError } = await db
      .from("order_items")
      .select("variant_id, quantity, unit_price")
      .eq("order_id", orderId);

    if (itemsError || !items || items.length === 0) {
      return NextResponse.json(
        { error: "No pudimos generar el link de pago. Contactanos con tu número de pedido." },
        { status: 500 }
      );
    }

    const { createPreference } = await import("@/lib/mercadopago/client");
    const redirectUrl = await createPreference({
      orderId,
      items: items.map((i) => ({
        title: `Variante ${i.variant_id}`,
        unitPrice: Number(i.unit_price),
        quantity: i.quantity,
      })),
      shippingCost,
    });

    return NextResponse.json({ orderId, redirectUrl });
  }
```

por:

```typescript
  if (body.paymentMethod === "webpay") {
    const { data: order, error: orderError } = await db.from("orders").select("total").eq("id", orderId).single();

    if (orderError || !order) {
      return NextResponse.json(
        { error: "No pudimos generar el link de pago. Contactanos con tu número de pedido." },
        { status: 500 }
      );
    }

    const { createTransaction } = await import("@/lib/webpay/client");
    const { token, url } = await createTransaction({ orderId, amount: order.total });

    await db.from("orders").update({ payment_reference: token }).eq("id", orderId);

    const redirectUrl = `/api/webpay/redirect?token=${encodeURIComponent(token)}&url=${encodeURIComponent(url)}`;
    return NextResponse.json({ orderId, redirectUrl });
  }
```

- [ ] **Step 4: Verificar que compila**

Run: `npx tsc --noEmit`
Expected: sin errores en `app/api/checkout/route.ts`

- [ ] **Step 5: Commit**

```bash
git add app/api/checkout/route.ts tests/webpay/create-transaction.test.ts
git commit -m "feat: create Webpay transaction from /api/checkout instead of Mercado Pago preference"
```

---

## Task 8: Frontend del checkout — reemplazar la opción de Mercado Pago

**Files:**
- Modify: `app/(storefront)/checkout/page.tsx:27,253-257`

**Interfaces:**
- Consumes: `POST /api/checkout` con `paymentMethod: "webpay" | "transfer"` (Task 7).

- [ ] **Step 1: Cambiar el estado y el tipo**

En `app/(storefront)/checkout/page.tsx`, reemplazar:

```typescript
  const [paymentMethod, setPaymentMethod] = useState<"mercadopago" | "transfer">("mercadopago");
```

por:

```typescript
  const [paymentMethod, setPaymentMethod] = useState<"webpay" | "transfer">("webpay");
```

- [ ] **Step 2: Cambiar el radio group de forma de pago**

Reemplazar:

```typescript
            <RadioCardGroup
              name="Forma de pago"
              value={paymentMethod}
              onChange={(v) => setPaymentMethod(v as "mercadopago" | "transfer")}
              options={[
                { value: "mercadopago", label: "Mercado Pago", description: "Pago online" },
                { value: "transfer", label: "Transferencia / WhatsApp", description: "Coordinás por WhatsApp" },
              ]}
            />
```

por:

```typescript
            <RadioCardGroup
              name="Forma de pago"
              value={paymentMethod}
              onChange={(v) => setPaymentMethod(v as "webpay" | "transfer")}
              options={[
                { value: "webpay", label: "Webpay Plus", description: "Pago online con tarjetas chilenas" },
                { value: "transfer", label: "Transferencia / WhatsApp", description: "Coordinás por WhatsApp" },
              ]}
            />
```

- [ ] **Step 3: Verificar que compila**

Run: `npx tsc --noEmit`
Expected: sin errores en `app/(storefront)/checkout/page.tsx`

- [ ] **Step 4: Verificación manual en el navegador**

Levantar el server: `npm run dev`. Ir a `http://localhost:3000/cart` con al menos un producto agregado (o agregar uno desde el catálogo), pasar a `/checkout`, completar los datos, elegir **Webpay Plus**, confirmar el pedido. Verificar que redirige a la página de Transbank (`webpay3gint.transbank.cl`) — no hace falta completar el pago con tarjeta de prueba para validar este paso, alcanza con confirmar que la redirección ocurre.

- [ ] **Step 5: Commit**

```bash
git add "app/(storefront)/checkout/page.tsx"
git commit -m "feat(checkout): replace Mercado Pago payment option with Webpay Plus"
```

---

## Task 9: Limpieza final de Mercado Pago y documentación

**Files:**
- Delete: `lib/mercadopago/client.ts`, `app/api/mercadopago/webhook/route.ts`
- Modify: `.env.local.example`
- Modify: `README.md`

**Interfaces:**
- Consumes: nada nuevo.
- Produces: nada que otras tasks consuman (es la última limpieza).

- [ ] **Step 1: Borrar los archivos de Mercado Pago que quedan**

```bash
rm lib/mercadopago/client.ts
rm app/api/mercadopago/webhook/route.ts
```

Si `lib/mercadopago/` y `app/api/mercadopago/` quedan vacíos, borrarlos también.

- [ ] **Step 2: Actualizar `.env.local.example`**

Reemplazar:

```
MERCADOPAGO_ACCESS_TOKEN=
```

por:

```
WEBPAY_COMMERCE_CODE= # vacío en integración: usa las credenciales públicas de prueba del SDK
WEBPAY_API_KEY= # vacío en integración: usa las credenciales públicas de prueba del SDK
WEBPAY_ENVIRONMENT=integration # "integration" o "production"
```

- [ ] **Step 3: Actualizar `README.md`**

Reemplazar la mención en el resumen inicial:

```
Next.js 16 (App Router) + TypeScript + Tailwind CSS, Supabase (Postgres + Storage), Mercado Pago Checkout Pro, checkout 100% invitado.
```

por:

```
Next.js 16 (App Router) + TypeScript + Tailwind CSS, Supabase (Postgres + Storage), Webpay Plus (Transbank), checkout 100% invitado.
```

Reemplazar en la sección "Stack":

```
- Mercado Pago Checkout Pro (SDK oficial) + webhook idempotente
```

por:

```
- Webpay Plus (Transbank, SDK oficial `transbank-sdk`) + confirmación idempotente en `/api/webpay/return`
```

Reemplazar en "Variables de entorno":

```
- `MERCADOPAGO_ACCESS_TOKEN` — access token de Mercado Pago (test o producción según el entorno).
```

por:

```
- `WEBPAY_COMMERCE_CODE`, `WEBPAY_API_KEY`, `WEBPAY_ENVIRONMENT` (`integration` | `production`) — credenciales de Transbank. En `integration` sin `WEBPAY_COMMERCE_CODE`/`WEBPAY_API_KEY` seteados, se usan las credenciales públicas de prueba que trae el SDK.
```

Y en la nota de `NEXT_PUBLIC_SITE_URL`, reemplazar:

```
el dominio real en producción — Mercado Pago lo usa para `back_urls` y `notification_url` del webhook).
```

por:

```
el dominio real en producción — Webpay lo usa como base de `returnUrl` en `/api/webpay/return`).
```

En la sección "Migrar a otro proyecto de Supabase / Vercel", reemplazar:

```
3. Si vas a usar Mercado Pago en producción, usar el `MERCADOPAGO_ACCESS_TOKEN` de producción (no el de test) y confirmar que `NEXT_PUBLIC_SITE_URL` sea el dominio final antes del primer deploy — el webhook (`notification_url`) y los `back_urls` de Checkout Pro se arman con esa variable.
4. Deploy. Verificar el flujo completo (catálogo → checkout → transferencia y, si corresponde, Mercado Pago) contra el proyecto nuevo antes de considerarlo listo para uso real.
```

por:

```
3. Si vas a usar Webpay en producción, setear `WEBPAY_COMMERCE_CODE`/`WEBPAY_API_KEY` de producción y `WEBPAY_ENVIRONMENT=production`, y confirmar que `NEXT_PUBLIC_SITE_URL` sea el dominio final antes del primer deploy — el `returnUrl` de `/api/webpay/return` se arma con esa variable.
4. Deploy. Verificar el flujo completo (catálogo → checkout → transferencia y, si corresponde, Webpay) contra el proyecto nuevo antes de considerarlo listo para uso real.
```

- [ ] **Step 4: Verificar que no queda ninguna referencia**

Run: `grep -ril "mercadopago\|mercado pago" --include="*.ts" --include="*.tsx" --include="*.md" .`
Expected: sin resultados (o vacío)

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: remove Mercado Pago files and update docs/env for Webpay"
```

---

## Task 10: Verificación completa

**Files:** ninguno (solo verificación)

**Interfaces:** ninguna.

- [ ] **Step 1: Suite completa de tests**

Run: `npm test`
Expected: todos los tests pasan, incluyendo `tests/webpay/*` y `tests/orders/*`

- [ ] **Step 2: Chequeo de tipos**

Run: `npx tsc --noEmit`
Expected: sin errores

- [ ] **Step 3: Build de producción**

Run: `npm run build`
Expected: build exitoso, sin warnings de imports rotos

- [ ] **Step 4: Verificación manual del flujo completo en el navegador**

Con `npm run dev` corriendo: agregar un producto al carrito, ir a checkout, elegir **Webpay Plus**, confirmar. En la página de Transbank (sandbox de integración), usar la tarjeta de prueba pública que documenta Transbank (VISA `4051 8856 0044 6623`, cualquier fecha de vencimiento futura y CVV, RUT `11.111.111-1`, clave `123`). Confirmar que:
- El pago aprobado redirige a `/checkout/success`.
- El pedido en `/admin/orders` queda con `payment_method = webpay` y `status = pagado`.
- Repetir el flujo cancelando desde la página de Transbank (botón "Anular compra" o similar) y confirmar que redirige a `/checkout/failure` y el pedido queda `status = cancelado`, sin haber llamado a `commit` (no hay forma de verificar esto último desde el navegador, pero si el pedido no queda en un estado raro, es señal de que la rama `TBK_TOKEN` funcionó).

- [ ] **Step 5: Confirmar con el usuario**

Reportar el resultado de los cuatro pasos anteriores antes de dar la tarea por terminada.
