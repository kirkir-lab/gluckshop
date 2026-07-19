# Gluck Shop

Ecommerce de almohadones, puffs y mantas. Next.js 16 (App Router) + TypeScript + Tailwind CSS, Supabase (Postgres + Storage), Webpay Plus (Transbank), checkout 100% invitado. Panel `/admin` con auth propia (bcrypt + cookie firmada, no Supabase Auth).

Ver `docs/superpowers/specs/` y `docs/superpowers/plans/` para el detalle de diseño e implementación de cada feature.

## Stack

- Next.js 16 (App Router), TypeScript, Tailwind CSS 4
- Supabase Postgres (datos) + Supabase Storage (imágenes de producto)
- Webpay Plus (Transbank, SDK oficial `transbank-sdk`) + confirmación idempotente en `/api/webpay/return`
- Vitest para tests unitarios/integración

## Setup local

1. `npm install`
2. Copiá `.env.local.example` a `.env.local` y completá las variables (ver sección siguiente).
3. Aplicá las migraciones de `supabase/migrations/` contra tu proyecto de Supabase, **en orden** (`0001_init.sql`, `0002_rls.sql`, `0003_storage_bucket.sql`) — con el MCP de Supabase (`apply_migration`) o pegándolas en el SQL Editor del dashboard.
4. Creá el primer usuario admin: `npm run create-admin -- <usuario> <contraseña>`
5. `npm run dev` → [http://localhost:3000](http://localhost:3000) (storefront) y `/admin/login` (panel).

## Variables de entorno

Todas están documentadas en `.env.local.example`:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — del proyecto de Supabase (Project Settings → API).
- `SESSION_SECRET` — mínimo 32 caracteres, generar con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `WEBPAY_COMMERCE_CODE`, `WEBPAY_API_KEY`, `WEBPAY_ENVIRONMENT` (`integration` | `production`) — credenciales de Transbank. En `integration` sin `WEBPAY_COMMERCE_CODE`/`WEBPAY_API_KEY` seteados, se usan las credenciales públicas de prueba que trae el SDK.
- `NEXT_PUBLIC_SITE_URL` — URL pública del sitio (`http://localhost:3000` en dev; el dominio real en producción — Webpay lo usa como base de `returnUrl` en `/api/webpay/return`).
- `NEXT_PUBLIC_STORE_WHATSAPP` — número de WhatsApp de la tienda en formato internacional sin `+` ni espacios (ej. `5491122334455`), usado en el link de coordinación de pago por transferencia.

## Migrar a otro proyecto de Supabase / Vercel

El proyecto de Supabase (`gluck-shop`, temporal) y cualquier deploy de Vercel hecho durante el desarrollo son solo de prueba — no asumas que sus credenciales o URLs son las de producción. Para migrar a las cuentas definitivas:

**Supabase (proyecto nuevo):**
1. Crear el proyecto nuevo en la cuenta/organización definitiva.
2. Aplicar las 3 migraciones de `supabase/migrations/` en orden (`0001_init.sql` → `0002_rls.sql` → `0003_storage_bucket.sql`). Las tres son necesarias — la última crea el bucket público `product-images` sin el cual la subida de imágenes de producto falla.
3. Copiar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` del proyecto nuevo (Project Settings → API).
4. Correr `npm run create-admin -- <usuario> <contraseña>` apuntando al `.env.local` del proyecto nuevo para crear el primer usuario admin (la tabla `admin_users` arranca vacía).
5. Cargar productos/variantes/zonas de envío desde `/admin` — no hay datos de seed automático.

**Vercel (proyecto nuevo):**
1. Conectar este repo a un proyecto de Vercel en la cuenta definitiva.
2. Cargar todas las variables de entorno de `.env.local.example` en Vercel (Project Settings → Environment Variables), con los valores del Supabase nuevo y `NEXT_PUBLIC_SITE_URL` apuntando al dominio real de producción.
3. Si vas a usar Webpay en producción, setear `WEBPAY_COMMERCE_CODE`/`WEBPAY_API_KEY` de producción y `WEBPAY_ENVIRONMENT=production`, y confirmar que `NEXT_PUBLIC_SITE_URL` sea el dominio final antes del primer deploy — el `returnUrl` de `/api/webpay/return` se arma con esa variable.
4. Deploy. Verificar el flujo completo (catálogo → checkout → transferencia y, si corresponde, Webpay) contra el proyecto nuevo antes de considerarlo listo para uso real.

## Testing

```bash
npm test          # suite completa (Vitest)
npx tsc --noEmit  # chequeo de tipos
npm run build     # build de producción
```

Algunos tests (`tests/orders/create-order.test.ts`, `tests/orders/idempotency.test.ts`) son de integración y corren contra el Supabase real configurado en `.env.local` — crean y limpian sus propios datos de prueba.
