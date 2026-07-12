---
name: Gluck Shop — Mejoras de UX en el panel admin
date: 2026-07-12
status: aprobado para implementación
owner: Joaco (joacocaetano@gmail.com)
---

# Mejoras de UX en el panel admin — Design Spec

## Resumen

Durante la migración a un Supabase nuevo, el usuario cargó un producto de prueba y se encontró con dos confusiones reales: (1) el producto no aparecía en la página principal porque quedó en estado "Borrador" sin ningún indicio visual de eso, y (2) no encontraba cómo subir una imagen porque el control de carga solo aparece por variante, y la tabla de variantes vacía no explica nada. Este spec cubre arreglos puntuales de claridad en el admin — no es un rediseño visual (no se trae el sistema de componentes del storefront), son mejoras concretas y acotadas sobre las páginas y clases Tailwind que ya existen.

## Alcance

Archivos tocados, sin cambios a `app/api/**` ni a la lógica de negocio:

- `app/admin/products/[id]/page.tsx` — ya diseñado en la sesión anterior, incluido acá para trazabilidad:
  - Estado vacío en la tabla de Variantes cuando no hay ninguna cargada, explicando que hay que agregar una para poder subir fotos.
  - Miniatura de la imagen ya subida al lado del selector de archivo por variante (hoy no hay forma de ver la foto una vez subida).
  - Texto breve arriba de la tabla aclarando que las fotos se suben por variante.
- `app/admin/products/page.tsx`:
  - Estado vacío cuando `products.length === 0`.
  - Columna "Estado" como badge de color (Borrador = amarillo, Activo = verde) en vez de texto plano.
- `app/admin/products/new/page.tsx`:
  - Aviso explícito: el producto se crea como Borrador, hay que activarlo después.
  - Validación básica: no permite crear sin nombre.
  - Botón deshabilitado + texto de carga mientras se envía, para evitar doble submit.
- `app/admin/orders/page.tsx`:
  - Estado vacío cuando `orders.length === 0`.
  - Cada uno de los 7 estados (`pendiente`, `pendiente_transferencia`, `pagado`, `en_preparacion`, `enviado`, `entregado`, `cancelado`) con un color de badge distinto en la celda de estado (el `<select>` para cambiarlo se mantiene igual, el badge es solo lectura visual adicional al lado).
- `app/admin/shipping-zones/page.tsx`:
  - Estado vacío cuando `zones.length === 0`.
  - Confirmación (`window.confirm`) antes de eliminar una zona.
- `app/admin/login/page.tsx`:
  - Botón deshabilitado + texto "Ingresando…" mientras se procesa el login.
- `app/admin/layout.tsx`:
  - El link de la sección activa del nav se resalta (usando `usePathname()` de `next/navigation`), para saber en qué página estás.

## Fuera de alcance

- No se toca ninguna ruta `app/api/**` ni la lógica de creación/actualización de datos — todos los cambios son de presentación y de validación client-side.
- No se trae `Button`/`Badge`/etc. del storefront — se usan clases Tailwind directas, consistente con cómo ya está escrito el resto del admin.
- No hay rediseño visual del layout general (nav sigue siendo la barra oscura actual, solo gana el resaltado de sección activa).
- No se agregan roles/permisos, reportes, ni ninguna funcionalidad nueva — solo claridad sobre lo que ya existe.

## Testing

Puramente presentacional + validación client-side simple, sin lógica de negocio nueva — no aplica TDD. Verificación manual: confirmar que cada estado vacío se ve bien, que los badges de color son legibles, que la validación del formulario de nuevo producto bloquea el submit sin nombre, que el confirm de borrado de zona aparece, y que el nav resalta correctamente la sección activa al navegar entre las 3 páginas.
