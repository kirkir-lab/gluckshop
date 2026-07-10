---
name: Gluck Shop — Ecommerce de almohadones
date: 2026-07-10
status: aprobado para implementación
owner: Joaco (joacocaetano@gmail.com)
---

# Gluck Shop — Design Spec

## 1. Resumen ejecutivo

**Gluck Shop** es un ecommerce propio para una tienda de almohadones que recién arranca (sin catálogo previo ni ventas online existentes). El sitio permite a los clientes comprar como invitados (sin cuenta), elegir variantes de producto (tamaño, tela, estampado), pagar con Mercado Pago o coordinar transferencia/WhatsApp, y elegir entre envío por correo/cadetería (calculado por código postal) o retiro en el local. El dueño administra productos, stock y pedidos desde un panel `/admin` propio, con login simplificado (usuario/contraseña propios, sin depender de Supabase Auth).

Identidad de marca ya definida: logo "Gluck" con smiley amarillo sobre fondo verde menta, tipografía redondeada, tagline "Happy Shopping" — estética juvenil y amigable.

## 2. Arquitectura

- **Next.js (App Router) + TypeScript**, desplegado en Vercel.
- **Supabase Postgres** como base de datos (productos, variantes, pedidos, zonas de envío, usuarios admin).
- **Supabase Storage** para imágenes de producto.
- **Mercado Pago Checkout Pro** (redirección) + webhook para confirmación automática de pago.
- Carrito del cliente en `localStorage` del navegador; no persiste en base hasta confirmar el pedido.
- Login de admin **no usa Supabase Auth**: tabla propia `admin_users` con contraseña hasheada (bcrypt) y sesión vía cookie httpOnly firmada, validada por middleware de Next.js sobre `/admin/*`.
- Un solo repo, un solo deploy en Vercel. Variables de entorno para claves de Supabase, Mercado Pago y el secreto de firma de sesión.

## 3. Modelo de datos

- **`products`**: id, nombre, descripción, categoría, estado (activo/borrador), imágenes generales.
- **`variants`**: id, `product_id`, combinación (tamaño / tela / estampado), precio, stock, SKU, imagen propia opcional. Es la unidad real que se agrega al carrito.
- **`orders`**: id, datos de contacto/envío del cliente, método de pago (Mercado Pago / transferencia), método de envío (correo-cadetería / retiro), costo de envío, estado (`pendiente`, `pendiente_transferencia`, `pagado`, `en_preparacion`, `enviado`, `entregado`, `cancelado`), total.
- **`order_items`**: id, `order_id`, `variant_id`, cantidad, precio unitario al momento de la compra (histórico inmutable aunque después cambien precios).
- **`shipping_zones`**: nombre de zona, rango/listado de códigos postales, costo.
- **`admin_users`**: usuario, contraseña hasheada (bcrypt).

## 4. Flujo de checkout y pagos

1. El cliente arma el carrito (localStorage) y pasa a checkout.
2. Completa datos de contacto y elige envío: **retiro en local** (costo $0, campo libre para día/horario aproximado) o **envío** (ingresa CP, se calcula el costo contra `shipping_zones`; si el CP no matchea ninguna zona, aplica un fallback tipo "Interior" definido por el admin, para no bloquear la compra).
3. Elige forma de pago:
   - **Mercado Pago**: se crea el `order` en estado `pendiente`, se genera una preferencia de Checkout Pro y se redirige. Un webhook actualiza el pedido a `pagado` de forma **idempotente** (webhooks duplicados no generan efectos dobles).
   - **Transferencia/WhatsApp**: se crea el `order` en estado `pendiente_transferencia`, se muestra alias/CBU y un link a WhatsApp con los datos del pedido precargados. El admin confirma manualmente el pago desde el panel.
4. Al confirmarse el pedido (por cualquiera de los dos caminos) se descuenta el stock de las variantes compradas mediante una operación atómica en base de datos (evita sobreventa si dos clientes compran la última unidad en simultáneo). Si el stock ya no alcanza al momento de confirmar, se avisa antes de cobrar.

No hay umbral de envío gratis en esta versión (queda descartado explícitamente).

## 5. Envíos

- El admin carga **zonas de envío** (ej. CABA, GBA, Interior) con su costo desde el panel.
- El checkout matchea el CP ingresado contra las zonas cargadas para mostrar el costo antes de pagar.
- No hay integración con API de Correo Argentino/Andreani para cotización en tiempo real ni generación de etiquetas — es carga manual del admin. Posible mejora futura, fuera de alcance ahora.

## 6. Panel de administración (`/admin`)

- **Acceso**: login propio (usuario/contraseña) contra la tabla `admin_users`, sesión por cookie httpOnly firmada con expiración (~7 días), validada por middleware. Un solo usuario admin para arrancar; si se necesita sumar otro más adelante, alcanza con otra fila en `admin_users`.
- **Productos**: alta/edición/baja de productos y sus variantes (tamaño, tela, estampado, precio, stock), con subida de imágenes a Supabase Storage. Un producto no queda a medio guardar si falla la subida de una imagen.
- **Pedidos**: listado filtrable por estado, con posibilidad de cambiar el estado manualmente (clave para confirmar transferencias y marcar envíos/entregas).
- **Zonas de envío**: alta/edición de zonas y costos.
- Sin roles/permisos granulares ni reportes/analytics — es CRUD simple sobre lo anterior.

## 7. Manejo de errores y casos borde

- **Stock concurrente**: descuento atómico en base, nunca se vende de más.
- **Webhook de Mercado Pago**: procesamiento idempotente ante duplicados o reintentos.
- **CP sin zona cargada**: fallback "Interior", nunca bloquea la compra.
- **Login admin**: mensajes de error genéricos (no revelan si el usuario existe), con límite de intentos para evitar fuerza bruta.
- **Carga de imágenes**: si falla, se avisa en el panel sin dejar el producto en estado inconsistente.

## 8. Testing

- Tests automáticos sobre la lógica crítica: cálculo de envío por CP/zona, descuento de stock atómico, procesamiento del webhook de Mercado Pago (incluyendo duplicados), hash/verificación del login admin.
- Verificación manual en preview de Vercel para flujos visuales (carrito, checkout, panel admin) antes de cerrar cada etapa.
- Sin suite E2E exhaustiva (Cypress/Playwright) por ahora — se evalúa sumarla si el proyecto crece.

## 9. Fuera de alcance (explícitamente descartado)

- Cuentas de cliente / login de clientes (checkout es 100% invitado).
- Umbral de envío gratis.
- Integración de cotización/etiquetas con Correo Argentino/Andreani.
- Reportes o analytics en el panel admin.
- Roles y permisos múltiples de administrador.
