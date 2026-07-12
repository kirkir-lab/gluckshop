---
name: Gluck Shop — Catálogo en lista vertical
date: 2026-07-11
status: aprobado para implementación
owner: Joaco (joacocaetano@gmail.com)
---

# Catálogo en lista vertical — Design Spec

## Resumen

Feedback del usuario tras ver el storefront rediseñado: la grilla de tarjetas del catálogo (`/`) se siente vacía con pocos productos y tiene poca info por tarjeta. Reemplazo por una lista vertical estilo Mercado Libre — una fila grande por producto, ocupando el ancho completo — con tarjetas de buen tamaño (imagen 120×120, más padding, texto más grande) para que el catálogo se vea lleno y atractivo incluso con pocos productos cargados.

Validado con el usuario vía mockups (widget de comparación grilla vs. lista, y luego una segunda iteración con tarjetas más grandes). Tamaño de tarjeta final aprobado: imagen 120×120, padding 16px, nombre 18px, precio 20px, descripción 13px de una línea.

## Alcance

Solo 2 archivos, sin cambios de lógica/datos más allá de exponer un campo ya existente:

- **`components/ProductCard.tsx`**: pasa de tarjeta vertical (imagen arriba, texto abajo, pensada para grilla) a fila horizontal (imagen a la izquierda, info al medio, precio a la derecha). Gana una prop nueva `description: string | null` (el dato ya viene de `getActiveProducts()`, hoy no se mostraba en ningún lado del catálogo).
- **`app/(storefront)/page.tsx`**: el contenedor de productos pasa de grilla (`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6`) a lista vertical (`flex flex-col gap-3`), una fila por producto a ancho completo. Se agrega `description={p.description}` al pasar props a `ProductCard`.

No se toca `lib/catalog.ts` (el campo `description` ya se selecciona), ni el resto de las páginas del storefront, ni el admin, ni ninguna ruta `app/api/**`. Sin filtros ni banner/hero — decisión explícita del usuario, solo el cambio de layout.

## Detalle visual (fila individual)

Tarjeta blanca redondeada (`rounded-2xl`, mismo lenguaje visual que el resto), `padding: 16px`, `display: flex`, `gap: 18px`, `align-items: center`:

- Imagen 120×120 (`w-[120px] h-[120px]`), `rounded-xl`, `object-cover`; si no hay foto, mismo fallback ya existente (`GluckLogo variant="icon"` con opacidad reducida sobre fondo `bg-mint/40`).
- Columna central (`flex-1 min-w-0`): `Badge` de categoría (si existe) arriba, nombre en `text-lg font-semibold` (18px), debajo la descripción en `text-sm text-ink/70` (13-14px) truncada a una línea (`truncate` o `line-clamp-1`) si existe.
- Precio a la derecha, `text-xl font-semibold` (20px), `whitespace-nowrap`, alineado verticalmente al centro de la fila.

Mismo hover (`hover:shadow-lg`, zoom sutil de imagen) y foco visible (`focus-visible:ring-2 ring-ink`) ya presentes en la implementación actual — se preservan, solo cambia la disposición interna de horizontal a vertical→fila.

## Testing

Puramente presentacional, sin lógica nueva — no aplica TDD. Verificación manual: confirmar que las filas se ven bien en 1280px y en 375px (en mobile la fila se mantiene horizontal, imagen 120×120 sigue entrando cómoda con el texto al lado — no colapsa a vertical, a diferencia del patrón mobile-first de otras secciones, porque el objetivo explícito es que se vea "lleno"/denso incluso en pantallas chicas), que el foco por teclado sigue visible, y que el fallback sin imagen y la descripción truncada se ven bien.

## Fuera de alcance

- Filtros por categoría, banner/hero, o cualquier otro contenido nuevo en la página principal — descartado explícitamente por el usuario, solo el cambio de layout.
- Cambios al panel admin (se maneja aparte).
- Cualquier cambio a `lib/catalog.ts`, rutas API, o lógica de negocio.
