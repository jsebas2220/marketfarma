# MarketFarma – Sitio web informativo

HTML + CSS + JS (frontend) y Node.js con Express (servidor).

## Ejecutar en tu computador
Requiere Node.js 22 o superior (https://nodejs.org, versión LTS).

    npm install      # solo la primera vez
    npm run dev      # http://localhost:3000

`npm run dev` reinicia el servidor al guardar `server.js`, desactiva la caché (basta con recargar
la página para ver cambios de HTML, CSS y JS) y lee las variables de un archivo `.env` si existe.
Para probar el envío real del formulario, crea `.env` en la raíz con:

    RESEND_API_KEY=re_xxxxxxxx
    RESEND_FROM=MarketFarma <contacto@tudominio.com>

`npm start` es el comando de producción (el que usa Render).

## Publicar en GitHub y desplegar en Render
1. Sube el proyecto a un repositorio de GitHub y, en Render, crea un **Web Service** conectado a ese repositorio.
2. Usa `npm ci` como **Build Command** y `npm start` como **Start Command**.
3. En **Environment** de Render, configura `RESEND_API_KEY` con la clave secreta de Resend y `RESEND_FROM` con un remitente de un dominio verificado en Resend (por ejemplo, `MarketFarma <contacto@tudominio.com>`). No guardes estas credenciales en GitHub.
4. Los mensajes se envían por la API HTTPS de Resend a `mf.medicamentoseinsumos@gmail.com`.

Para producción, agrega y verifica en Resend el dominio que usarás como remitente y configura sus registros DNS. El formulario no confirmará el envío si faltan las variables o si Resend rechaza el mensaje.

## Pendiente por completar (busca el texto resaltado en amarillo)
- Historia de la empresa (nosotros.html)
- Registros sanitarios y certificaciones reales (calidad.html)
- Productos reales de cada línea (productos.html) y sus fotos: hoy son ilustraciones provisionales, ver public/img/productos/LEEME.md
- Logos reales de marcas y aliados: hoy son ficticios, ver public/img/marcas/LEEME.md y public/img/aliados/LEEME.md
- Tienda virtual (/tienda): productos, precios, banners y condiciones reales en public/js/tienda-datos.js (guía: public/img/tienda/LEEME.md)

## Estructura
    server.js            servidor Express + endpoint /api/contacto
    public/              páginas, css, js e imágenes
    public/css/styles.css  colores de marca (variables --blue y --sky)

## Portal y administración (/portal → /admin)
Se entra desde el pie de página del sitio o la tienda («Portal administrativo»), o directamente en `/portal`.

- **Usuario genérico:** `admin` · **Contraseña:** `MarketFarma2026`. Cámbiala en Administración → Configuración.
- **Secciones:** Resumen (ventas, pedidos, ticket promedio, gráficas por día, línea, producto, canal, ciudad y medio de pago), Pedidos (registrar, cambiar estado, buscar y exportar), Productos e inventario (precios, stock, agotados y exportar a la tienda), Clientes, Reportes (Excel/CSV e impresión a PDF) y Configuración.
- Al abrirla por primera vez crea **pedidos de ejemplo** para ver los reportes. Se quitan en Configuración.
- Archivos: `public/portal.html`, `public/admin.html`, `public/css/admin.css`, `public/js/admin-auth.js` (usuario y contraseña), `public/js/admin-datos.js` (datos) y `public/js/admin.js` (pantallas).

### Administración: backend pendiente
Mientras no haya backend, **los datos se guardan solo en el navegador de quien administra** (descarga copias de seguridad en Configuración) y el inicio de sesión **no es una protección real** (se valida en el navegador). Para el backend se necesita:

1. **Inicio de sesión en el servidor** con contraseñas cifradas y sesión segura (cookie `HttpOnly`), y proteger `/admin` y `/api/admin/*`.
2. **Base de datos** (por ejemplo PostgreSQL) con tablas de pedidos, clientes, productos e inventario.
3. **Rutas sugeridas** (las pantallas solo usan las funciones de `MFDB` en `admin-datos.js`, así que basta con que esas funciones llamen a estas rutas y cambiar `fuente: 'api'`):
   - `GET /api/admin/pedidos?desde&hasta` · `POST /api/admin/pedidos` · `PATCH /api/admin/pedidos/:id` · `DELETE /api/admin/pedidos/:id`
   - `GET /api/admin/productos` · `PATCH /api/admin/productos/:id`
   - `POST /api/pedidos` (público): lo llamaría la tienda al enviar el pedido por WhatsApp, para que llegue solo al panel.
   - `GET /api/productos` (público): la tienda leería precios y stock de aquí en lugar de `tienda-datos.js`.
