---
name: Gluck Shop — Rediseño visual del storefront
date: 2026-07-11
status: aprobado para implementación
owner: Joaco (joacocaetano@gmail.com)
---

# Rediseño visual del storefront — Design Spec

## 1. Resumen ejecutivo

La implementación funcional de Gluck Shop (14 tareas, ver `2026-07-10-gluck-shop-design.md` y su plan) construyó un ecommerce operativo pero sin ningún componente visual reutilizable: `app/layout.tsx` no tiene header ni navegación (todavía dice "Create Next App" como título), no hay ícono de carrito visible en ningún lado, y cada página repite clases de Tailwind sueltas en vez de usar componentes compartidos. El pulido visual quedó explícitamente diferido en el plan original ("Post-plan (not part of this implementation pass)").

Este spec cubre ese rediseño: llevar el **storefront público** (catálogo, detalle de producto, carrito, checkout y sus páginas de resultado) a un sistema de componentes propio, coherente con la identidad de marca real de Gluck (logo con smiley amarillo sobre "GLUCK", tagline "Happy Shopping", fondo mint), con un estándar de UX explícito (foco de teclado, transiciones, mobile-first, estados de carga/disabled, validación de formularios).

**Fuera de alcance:** el panel `/admin` (queda funcional tal cual está — lo usa el dueño de la tienda, no necesita pulido visual todavía), cualquier cambio a la lógica de negocio/datos existente (checkout, stock, Mercado Pago, zonas de envío), y cualquier dependencia npm nueva.

## 2. Identidad de marca

El usuario proveyó el logo real de Gluck: wordmark "GLUCK" donde la segunda "U" es reemplazada por un cuadrado redondeado amarillo con dos ojos (puntos negros) y una boca curva (smiley), tagline "HAPPY SHOPPING" en mayúsculas chicas debajo, sobre fondo con degradé mint radial.

No se dispone del archivo de imagen (solo se vio pegado en el chat, sin ruta de archivo accesible ni versión con fondo transparente). En vez de depender de un archivo raster, el logo se **recrea como componente SVG en código** (`components/GluckLogo.tsx`), replicando fielmente: cuadrado redondeado amarillo (`#FFC93C`), dos círculos negros como ojos, trazo curvo negro como sonrisa, texto "GLUCK" con el smiley reemplazando la segunda U, tipografía redondeada ya usada en el proyecto (`ui-rounded` / `font-sans` del `tailwind.config.ts`).

Esto da dos ventajas sobre un archivo de imagen: queda nítido a cualquier tamaño (vector), y admite fondo transparente real y variantes de tamaño/color sin depender de asset alguno.

`GluckLogo` acepta una prop `variant`:
- `variant="full"` — logo completo (ícono + "GLUCK" + tagline), para lugares con espacio: footer, páginas de resultado de checkout (success/failure/pending).
- `variant="compact"` — solo el ícono del smiley + "Gluck" en texto, sin tagline, para el header de navegación (barra angosta).
- `variant="icon"` — solo el ícono cuadrado del smiley, para usos futuros chicos (favicon-like, loading spinner).

## 3. Arquitectura de componentes

Nuevo directorio `components/` en la raíz del proyecto (mismo nivel que `app/` y `lib/`), con estos componentes, todos client o server components según necesiten interactividad, todos usando exclusivamente los tokens ya definidos en `tailwind.config.ts` (`mint`, `mint-dark`, `yellow`, `ink`) — no se agregan colores nuevos:

| Componente | Responsabilidad | Server/Client |
|---|---|---|
| `GluckLogo` | Isotipo + wordmark, 3 variantes de tamaño | Server (SVG puro, sin estado) |
| `Header` | Barra superior fija: logo compacto + ícono de carrito con contador en vivo | Client (necesita leer `localStorage` y escuchar el evento `cart:updated`) |
| `Footer` | Pie simple: logo completo + info de contacto | Server |
| `StorefrontLayout` | Envuelve `Header` + `children` + `Footer`, fondo mint consistente | Server, compone `Header` (client) como hijo |
| `ProductCard` | Imagen, nombre, categoría (badge), precio "desde $X" | Server |
| `Button` | Variantes `primary` (amarillo) / `secondary` (outline), soporta `disabled`/estado `loading` | Server (sin lógica propia, solo estilos + slot de contenido) |
| `Badge` | Etiqueta chica (categoría, "Sin stock") | Server |
| `EmptyState` | Ilustración/emoji + texto + CTA opcional, para catálogo y carrito vacíos | Server |
| `QuantityStepper` | Botones +/− con el número en el medio, reemplaza `<input type="number">` | Client (maneja el `onChange`) |
| `VariantPicker` | Pastillas seleccionables para tamaño/tela/diseño de una variante | Client (estado de selección ya vive en la página, este componente es presentacional controlado) |
| `RadioCardGroup` | Tarjetas seleccionables tipo radio (método de envío, forma de pago en checkout) | Client (controlado, mismo patrón que `VariantPicker`) |

**Principio de límites:** cada componente es puramente presentacional y **controlado** (recibe estado y callbacks por props) — ninguno llama a `fetch`, a Supabase, ni a `lib/cart/cart-storage.ts` directamente (excepto `Header`, que sí necesita leer el carrito para el contador — ver sección 5). Esto mantiene la lógica de datos donde ya vive (en cada página) y los componentes reusables sin acoplamiento a una página en particular.

## 4. Tratamiento por página

Todas las páginas del storefront (`app/page.tsx`, `app/products/[id]/page.tsx`, `app/cart/page.tsx`, `app/checkout/page.tsx`, `app/checkout/success|failure|pending/page.tsx`) se re-escriben para usar `StorefrontLayout` (vía `app/layout.tsx` o un layout anidado en un route group) en vez de su `<main>` suelto actual. Ningún archivo de `lib/` ni ninguna ruta `app/api/**` ni `app/admin/**` se toca.

- **Catálogo (`/`)**: grilla de `ProductCard` (2 columnas en mobile, 3 en tablet, 4 en desktop — mismo breakpoint que ya existía). Estado vacío con `EmptyState`.
- **Detalle de producto (`/products/[id]`)**: dos columnas en desktop (imagen / info), una columna en mobile. `VariantPicker` reemplaza el `<select>` de tamaño/tela. Precio, stock y estado disabled del botón "Agregar al carrito" reaccionan a la variante elegida (misma lógica ya existente, solo cambia la presentación).
- **Carrito (`/cart`)**: cada línea con miniatura, `QuantityStepper`, botón quitar. Resumen de total en tarjeta destacada. `EmptyState` si no hay items.
- **Checkout (`/checkout`)**: `RadioCardGroup` para método de envío y forma de pago (reemplaza los dos `<select>`). Resumen del pedido siempre visible (columna lateral en desktop, bloque fijo abajo en mobile). Mensajes de validación por campo en vez de un solo error genérico al fondo del formulario.
- **Success / Failure / Pending**: se envuelven en `StorefrontLayout`, usan `GluckLogo` `variant="full"` y `Button` en vez de estilos sueltos. Sin cambios de contenido/copy.

## 5. Contador de carrito en vivo (único cambio de lógica)

`Header` necesita saber cuántos items hay en el carrito y actualizarse cuando cambian, sin recargar la página. Como el carrito vive en `localStorage`, un cambio hecho en la misma pestaña **no** dispara el evento nativo `storage` (ese solo dispara entre pestañas distintas).

Solución mínima: `lib/cart/cart-storage.ts` dispara un evento custom del navegador (`window.dispatchEvent(new Event("cart:updated"))`) al final de `addToCart`, `updateQuantity`, `removeFromCart` y `clearCart` (después de `saveCart`). `Header` se suscribe a `cart:updated` en un `useEffect` y recalcula la cantidad total de items (`cart.reduce((n, l) => n + l.quantity, 0)`) para el badge.

Esto es el único archivo de `lib/` que se toca en todo este rediseño, y es aditivo (no cambia ninguna firma ni comportamiento existente) — los 6 tests ya existentes en `tests/cart/cart-storage.test.ts` siguen pasando sin modificación. Se agrega un test nuevo que confirma que `addToCart` dispara el evento (usando `jsdom`, ya configurado).

## 6. Estándar de UX transversal

Aplica a las 8 páginas del storefront por igual:

- Foco visible por teclado (`focus-visible:ring-2 ring-ink` o similar) en todo elemento interactivo — botones, links, inputs, `VariantPicker`, `RadioCardGroup`.
- Transiciones de 150–200ms (`transition-colors`, `transition-transform`) en hovers, selección de variante, apertura del contador de carrito.
- Mobile-first verificado en 375px de ancho real (no solo "no se rompe en desktop achicado") — se prueba explícitamente en ese viewport durante la verificación.
- Estados `disabled`/`loading` de `Button` visualmente distintos (opacidad reducida + cursor `not-allowed`, no solo cambio de texto).
- Contraste de texto verificado sobre `mint` y `yellow` (texto `ink` sobre ambos ya cumple, se mantiene esa combinación).
- Validación de formulario en `/checkout` con mensaje por campo (nombre, email, teléfono, dirección, código postal según corresponda) en vez de un único mensaje de error genérico al final.

## 7. Testing y verificación

- Se extiende `tests/cart/cart-storage.test.ts` con un caso que confirma el evento `cart:updated` (único cambio de lógica de este rediseño).
- El resto es puramente presentacional — no aplica TDD. Verificación manual real en el navegador (dev server), recorriendo el flujo completo: catálogo → detalle → variante → carrito → checkout, en desktop (1280px) y mobile (375px), confirmando que el contador del carrito se actualiza en vivo sin recargar.
- No se agregan tests de snapshot ni de accesibilidad automatizados (fuera de alcance, sería sobre-ingeniería para este tamaño de proyecto).

## 8. Fuera de alcance (explícitamente descartado)

- Panel `/admin` — sigue funcional tal cual está, sin este rediseño.
- Cualquier dependencia npm nueva (íconos, librería de componentes, animaciones) — todo se construye con Tailwind + SVG inline.
- Cambios a la lógica de checkout, stock, Mercado Pago, zonas de envío, o cualquier ruta `app/api/**`.
- Archivo de imagen del logo real — se recrea en SVG (ver sección 2); si más adelante aparece el archivo, es un cambio trivial de reemplazo.
- Carrito tipo panel lateral (drawer) que se abre sin navegar — el ícono de carrito sigue llevando a `/cart` como página completa, un drawer es una mejora futura fuera de este alcance.
- Galería de imágenes múltiples por producto en el detalle — se mantiene una imagen principal por variante, como ya está.
