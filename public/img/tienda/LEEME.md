# Tienda virtual: cómo poner tus productos reales

La tienda está en `public/tienda.html` (se abre en `/tienda`). Todo lo que ves en ella
(productos, precios, banners, envíos y referidos) se edita en **un solo archivo**:

    public/js/tienda-datos.js

Hoy todo es **de ejemplo** (marcas "Ejemplo", precios inventados).

## 1. Fotos de productos

- Guarda las fotos en `public/img/tienda/productos/`.
- Formato recomendado: JPG, WebP o PNG **cuadrado** (800 × 800 px), fondo blanco o transparente, menos de 200 KB.
- Nombres sin espacios ni tildes, por ejemplo `acetaminofen-500.jpg`.
- Si una foto no existe, la tienda muestra el logo de MarketFarma en su lugar (no se rompe).
- Borra los `.svg` de ejemplo que ya no uses.

## 2. Productos (`PRODUCTOS` en tienda-datos.js)

Copia una línea existente y cambia sus datos:

```js
{ id: 'acetaminofen-500', nombre: 'Acetaminofén 500 mg', marca: 'Nombre del laboratorio', presentacion: 'Caja x 100 tabletas',
  linea: 'comerciales', precio: 12900, precioAntes: 15900, imagen: 'acetaminofen-500.jpg', estrella: true,
  descripcion: 'Texto corto del producto.', detalles: ['Venta libre', 'Tabletas'] },
```

| Campo | Qué es |
|---|---|
| `id` | Único, sin espacios ni tildes |
| `linea` | `comerciales`, `institucionales`, `nutricionales`, `dermocosmeticos`, `cuidado-personal` o `insumos` |
| `precio` | En pesos, sin puntos. `null` = "Precio a cotizar" |
| `precioAntes` | Opcional. Si es mayor que `precio`, muestra la oferta y el % de descuento |
| `estrella: true` | Aparece en "Productos estrella" |
| `formula: true` | Muestra "Fórmula médica" y lo avisa en el pedido |
| `agotado: true` | Se ve como agotado y no se puede agregar |

Los filtros de categoría y marca se generan solos a partir de los productos.

## 3. Banners del carrusel (`BANNERS`)

Cada anuncio tiene etiqueta, título, texto, botón, colores del degradado e imagen
(en `public/img/tienda/banners/`, idealmente PNG o SVG transparente de 520 × 380 px).
El botón puede filtrar el catálogo (`{ filtro: 'ofertas' }`, `{ linea: 'insumos' }`),
bajar a una sección (`{ ir: '#referidos' }`) o abrir una página (`{ enlace: '/contacto' }`).

## 4. Configuración (`CONFIG`)

- `whatsapp`: número que recibe los pedidos.
- `envioGratisDesde`: valor para envío gratis (0 = no se muestra).
- `referidos`: activa o desactiva el programa y su texto/condiciones.
- `metodosPago`: opciones que el cliente elige al finalizar.

## Cómo funciona el pedido

El cliente agrega productos al carrito, llena sus datos y al pulsar
**Enviar pedido por WhatsApp** se abre WhatsApp con el resumen completo hacia tu número.
No se cobra nada en línea: confirmas disponibilidad, total y pago por chat.
El carrito se guarda en el navegador del cliente aunque cierre la pestaña.

Después de cambiar `tienda-datos.js` en producción, sube el número `?v=` de ese archivo
en `public/tienda.html` para que los visitantes vean los cambios de inmediato.
