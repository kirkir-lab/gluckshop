---
name: Reemplazo de Mercado Pago por Webpay Plus (Transbank)
date: 2026-07-18
status: aprobado para implementación
owner: Joaco (joacocaetano@gmail.com)
---

# Reemplazo de Mercado Pago por Webpay Plus — Design Spec

## 1. Resumen ejecutivo

La tienda pasa a operar para Chile: se reemplaza **Mercado Pago Checkout Pro** por **Webpay Plus (Transbank)** como medio de pago online, y la moneda de precios/totales pasa de ARS a **CLP**. Se mantiene la **transferencia/WhatsApp** como segundo medio de pago, sin cambios en su flujo. Mercado Pago se elimina por completo del código (no queda como opción ni como dependencia).

## 2. Arquitectura del flujo de pago

Webpay Plus, a diferencia de Mercado Pago, no ofrece un link de redirección simple (`GET`): exige un `POST` con un token a la URL que devuelve al crear la transacción. Para no tocar la lógica de redirección que ya tiene `checkout/page.tsx` (que hoy simplemente hace `window.location.href = data.redirectUrl`), esa particularidad queda encapsulada del lado del servidor:

1. **Creación de la orden y la transacción** (`POST /api/checkout`, rama `payment_method === "webpay"`):
   - Se crea la orden vía `create_order` RPC (sin cambios), `status = "pendiente"`.
   - Se llama a `WebpayPlus.Transaction.create(buyOrder, sessionId, amount, returnUrl)` del SDK oficial `transbank-sdk`.
     - `amount`: `Math.round(total)` — CLP no tiene decimales, Webpay rechaza montos con centavos.
     - `buyOrder`: UUID de la orden sin guiones, truncado a 26 caracteres (límite de Transbank). Es solo una referencia visual en el dashboard de Transbank — no se usa para reencontrar la orden.
     - `returnUrl`: `${siteUrl}/api/webpay/return`.
   - El `token` devuelto se guarda en `orders.payment_reference` **antes** de responder al cliente, para poder ubicar la orden en el paso de retorno sin depender de `buyOrder`.
   - La API responde `{ orderId, redirectUrl: "/api/webpay/redirect?token=<token>" }` — mismo contrato que usaba Mercado Pago.

2. **Página puente** (`GET /api/webpay/redirect`): devuelve un HTML mínimo con un `<form method="POST" action="<url de Transbank>">` con `token_ws` como campo oculto, auto-submiteado por JS al cargar. El checkout page no cambia.

3. **Retorno de Transbank** (`POST /api/webpay/return`): Transbank redirige el navegador del cliente de vuelta con `POST`. Hay dos casos, distinguibles por los campos del body:
   - **Caso normal** (el usuario completó el pago, aprobado o rechazado): body trae `token_ws`. Se busca la orden por `payment_reference = token_ws`, se llama a `Transaction.commit(token_ws)`, y según `response_code === 0 && status === "AUTHORIZED"` se actualiza `status = "pagado"` o `"cancelado"`.
   - **Caso abortado** (el usuario canceló o hizo timeout en la página de Transbank antes de terminar): body trae `TBK_TOKEN` en vez de `token_ws`. **No se llama a `commit`** — no hay transacción que confirmar. Se busca la orden por `payment_reference = TBK_TOKEN` y se marca `status = "cancelado"` directamente.
   - En ambos casos el endpoint termina con **redirect 302** a `/checkout/success` o `/checkout/failure` (páginas existentes, no necesitan `orderId` en la URL).

4. **Idempotencia**: mismo patrón que ya existe (`webhook_events`, insert + código `23505` = ya procesado), pero keyeado por el token de Webpay en vez del payment id de MP. Evita doble actualización si Transbank reintenta el POST de retorno.

## 3. Modelo de datos — migración `0004_webpay.sql`

- `orders.payment_method`: constraint `check (payment_method in ('mercadopago','transfer'))` → `check (payment_method in ('webpay','transfer'))`. Antes de aplicar el nuevo constraint, la migración actualiza cualquier fila existente con `payment_method = 'mercadopago'` a `'webpay'` (el proyecto de Supabase es temporal/de prueba, no hay datos de producción que preservar tal cual).
- `orders.mp_payment_id` → renombrada a `orders.payment_reference` (texto genérico, guarda el token de Webpay en vez del payment id de MP).
- `webhook_events` se reutiliza sin cambios de schema para la dedupe por token.

## 4. Variables de entorno

Reemplazan a `MERCADOPAGO_ACCESS_TOKEN` en `.env.local.example` y `README.md`:

- `WEBPAY_COMMERCE_CODE`
- `WEBPAY_API_KEY`
- `WEBPAY_ENVIRONMENT` (`integration` | `production`)

En `integration` sin `WEBPAY_COMMERCE_CODE`/`WEBPAY_API_KEY` seteados, se usan las credenciales públicas de prueba que trae incluidas el SDK (`IntegrationCommerceCodes.WEBPAY_PLUS` / `IntegrationApiKeys.WEBPAY`), igual que cualquier integrador usa para testear sin plata real.

## 5. Qué se elimina

- Dependencia `mercadopago` de `package.json` → se agrega `transbank-sdk`.
- `lib/mercadopago/client.ts` → se reemplaza por `lib/webpay/client.ts` (funciones `createTransaction` y `commitTransaction`).
- `lib/mercadopago/idempotency.ts` → se generaliza a `lib/payments/idempotency.ts` (misma lógica, nombre neutro).
- `app/api/mercadopago/webhook/route.ts` → se reemplaza por `app/api/webpay/redirect/route.ts` y `app/api/webpay/return/route.ts`.
- Toda referencia a `mercadopago` / "Mercado Pago" en `app/(storefront)/checkout/page.tsx` (el radio "Forma de pago" pasa a **Webpay** — label "Webpay Plus", descripción "Pago online con tarjetas chilenas" — y **Transferencia/WhatsApp**), en `tests/orders/*.test.ts`, y en `README.md`.

## 6. Testing

- Se actualizan los tests existentes que referencian `'mercadopago'` como `payment_method` para usar `'webpay'`.
- Se agrega al menos un test de integración para el flujo `create` + `commit` de Webpay usando las credenciales públicas de integración de Transbank.
- Se agrega un test para el caso "abortado" del endpoint de retorno (body con `TBK_TOKEN` en vez de `token_ws`), verificando que la orden queda `cancelado` sin llamar a `commit`.

## 7. Fuera de alcance

- Migración de precios existentes de ARS a CLP en la base (el catálogo actual es de prueba; el admin carga precios en CLP desde cero, no hay conversión automática).
- Cualquier lógica multi-moneda (la tienda pasa a operar en un solo país/moneda, no coexisten ARS y CLP).
