'use strict';

/* ==========================================================
   CAPA DE DATOS DE LA ADMINISTRACIÓN

   HOY (sin backend):
   - Los pedidos, cambios de productos e inventario se guardan en el NAVEGADOR de
     quien administra (localStorage). Usa siempre el mismo computador y navegador,
     y descarga copias de seguridad en Configuración.
   - Al abrir por primera vez se crean PEDIDOS DE EJEMPLO (marcados "Ejemplo")
     para ver los reportes funcionando. Se pueden borrar en Configuración.
   - Los pedidos que llegan por WhatsApp se registran a mano en "Pedidos → Nuevo pedido".

   CUANDO EXISTA EL BACKEND (pendiente de definir):
   - Cambia FUENTE a 'api' e implementa en el servidor las rutas descritas en
     README.md → "Administración: backend pendiente". Todas las pantallas usan
     solo las funciones de MFDB, así que no hay que cambiar nada más.
   ========================================================== */
const MFDB_CONFIG = {
  fuente: 'local',   // 'local' hoy · 'api' cuando exista el backend
  stockBajo: 10,     // unidades a partir de las cuales se avisa "stock bajo"
  diasEjemplo: 90,   // días de pedidos de ejemplo
};

const ESTADOS = {
  nuevo: { nombre: 'Nuevo', icono: '●' },
  confirmado: { nombre: 'Confirmado', icono: '✓' },
  despachado: { nombre: 'Despachado', icono: '➜' },
  entregado: { nombre: 'Entregado', icono: '✔' },
  cancelado: { nombre: 'Cancelado', icono: '✕' },
};
const CANALES = ['Tienda virtual', 'WhatsApp', 'Institucional', 'Teléfono', 'Punto de venta'];

const MFDB = (function () {
  const KEY = 'mf_admin_db';
  const empty = () => ({ version: 1, pedidos: [], productos: {}, seq: 1000 });
  let db;

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch { return false; }
  };
  const load = () => {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
    if (!db || !Array.isArray(db.pedidos)) {
      db = empty();
      generarEjemplo();
      save();
    }
  };

  // ---------- Pedidos de ejemplo (deterministas) ----------
  function generarEjemplo() {
    let seed = 20261203;
    const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const weighted = (pairs) => { const total = pairs.reduce((s, p) => s + p[1], 0); let r = rnd() * total; for (const [v, w] of pairs) { if ((r -= w) <= 0) return v; } return pairs[0][0]; };

    const nombres = ['Ana', 'Carlos', 'Laura', 'Andrés', 'María', 'Juan', 'Valentina', 'Santiago', 'Camila', 'Daniel', 'Paula', 'Felipe', 'Natalia', 'Sebastián', 'Luisa', 'Mateo', 'Sara', 'Alejandro', 'Diana', 'Julián', 'Manuela', 'David', 'Isabel', 'Esteban', 'Gloria', 'Jorge', 'Marta', 'Ricardo', 'Claudia', 'Óscar'];
    const apellidos = ['Gómez', 'Restrepo', 'Ramírez', 'Zapata', 'Londoño', 'Vélez', 'Cardona', 'Montoya', 'Ospina', 'Arango', 'Henao', 'Toro', 'Correa', 'Muñoz', 'Giraldo', 'Duque', 'Mejía', 'Salazar', 'Uribe', 'Echeverri'];
    const ciudades = [['Medellín', 55], ['Envigado', 10], ['Bello', 9], ['Itagüí', 8], ['Sabaneta', 6], ['Rionegro', 5], ['Bogotá', 4], ['Cali', 3]];
    const instituciones = ['Clínica Ejemplo del Valle', 'IPS Ejemplo Salud', 'Droguería Ejemplo Central', 'Centro Médico Ejemplo', 'Hospital Ejemplo San José'];
    const preciosCotizados = { 'solucion-salina': 98000, 'dipirona-1g': 145000, 'omeprazol-40-iv': 120000 };

    const clientes = Array.from({ length: 150 }, () => ({
      nombre: `${pick(nombres)} ${pick(apellidos)} ${pick(apellidos)}`,
      telefono: `3${Math.floor(rnd() * 3) + 0}${String(Math.floor(rnd() * 1e8)).padStart(8, '0')}`,
      ciudad: weighted(ciudades),
      direccion: `Calle ${Math.floor(rnd() * 90) + 1} # ${Math.floor(rnd() * 80) + 1}-${Math.floor(rnd() * 99) + 1}`,
    }));
    const clientesInst = instituciones.map((n) => ({ nombre: n, telefono: `604${String(Math.floor(rnd() * 1e7)).padStart(7, '0')}`, ciudad: 'Medellín', direccion: `Carrera ${Math.floor(rnd() * 80) + 1} # ${Math.floor(rnd() * 60) + 1}-${Math.floor(rnd() * 99) + 1}` }));

    const vendibles = PRODUCTOS.filter((p) => !p.agotado);
    const pesoProducto = vendibles.map((p) => [p, p.estrella ? 4 : discountOf(p) ? 2 : 1]);
    const institucionales = vendibles.filter((p) => p.linea === 'institucionales' || p.linea === 'insumos');
    const precioDe = (p) => (typeof p.precio === 'number' ? p.precio : preciosCotizados[p.id] || 100000);

    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const pedidos = [];
    for (let d = MFDB_CONFIG.diasEjemplo - 1; d >= 0; d--) {
      const dia = new Date(hoy); dia.setDate(hoy.getDate() - d);
      const semana = dia.getDay();
      const factor = semana === 0 ? 0.45 : semana === 6 ? 0.8 : 1;
      const crecimiento = 4 + (MFDB_CONFIG.diasEjemplo - d) * 0.06;
      const n = Math.max(1, Math.round(crecimiento * factor * (0.7 + rnd() * 0.6)));
      for (let i = 0; i < n; i++) {
        const fecha = new Date(dia); fecha.setHours(7 + Math.floor(rnd() * 14), Math.floor(rnd() * 60));
        if (d === 0 && fecha > new Date()) fecha.setTime(Date.now() - Math.floor(rnd() * 3600000));
        const canal = weighted([['Tienda virtual', 58], ['WhatsApp', 30], ['Institucional', 5], ['Teléfono', 4]]);
        const inst = canal === 'Institucional';
        const cliente = inst ? pick(clientesInst) : clientes[Math.floor(Math.pow(rnd(), 1.6) * clientes.length)];
        const nItems = inst ? 1 + Math.floor(rnd() * 3) : weighted([[1, 45], [2, 30], [3, 17], [4, 8]]);
        const items = [];
        for (let k = 0; k < nItems; k++) {
          const p = inst ? pick(institucionales) : weighted(pesoProducto);
          const existing = items.find((it) => it.id === p.id);
          const qty = inst ? 2 + Math.floor(rnd() * 7) : weighted([[1, 70], [2, 22], [3, 8]]);
          if (existing) existing.cantidad += qty;
          else items.push({ id: p.id, nombre: p.nombre, presentacion: p.presentacion, linea: p.linea, precio: precioDe(p), cantidad: qty });
        }
        const subtotal = items.reduce((s, it) => s + it.precio * it.cantidad, 0);
        const envio = subtotal >= 150000 ? 0 : ['Medellín', 'Envigado', 'Bello', 'Itagüí', 'Sabaneta'].includes(cliente.ciudad) ? 8000 : 15000;
        let estado = 'entregado';
        if (d >= 3) estado = rnd() < 0.06 ? 'cancelado' : 'entregado';
        else if (d === 2) estado = weighted([['entregado', 70], ['despachado', 25], ['cancelado', 5]]);
        else if (d === 1) estado = weighted([['despachado', 45], ['confirmado', 35], ['entregado', 20]]);
        else estado = weighted([['nuevo', 55], ['confirmado', 35], ['despachado', 10]]);
        pedidos.push({
          id: `MF-${++db.seq}`,
          fecha: fecha.toISOString(),
          canal,
          estado,
          cliente: { ...cliente },
          items,
          subtotal,
          envio,
          total: subtotal + envio,
          pago: inst ? 'Transferencia bancaria' : weighted([['Transferencia bancaria', 35], ['Nequi / Daviplata', 30], ['Pago contra entrega', 25], ['Tarjeta (link de pago)', 10]]),
          referido: !inst && rnd() < 0.1 ? `${pick(nombres)} ${pick(apellidos)}` : '',
          notas: '',
          ejemplo: true,
        });
      }
    }
    db.pedidos.push(...pedidos);
  }
  function discountOf(p) { return typeof p.precio === 'number' && p.precioAntes > p.precio; }

  load();

  // ---------- Interfaz pública (todas las pantallas usan solo esto) ----------
  return {
    fuente: MFDB_CONFIG.fuente,

    pedidos: () => db.pedidos.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)),
    pedido: (id) => db.pedidos.find((p) => p.id === id),
    nuevoId: () => `MF-${db.seq + 1}`,
    agregarPedido(pedido) {
      db.seq += 1;
      const p = { ...pedido, id: `MF-${db.seq}`, ejemplo: false };
      db.pedidos.push(p);
      // Descuenta inventario si el producto lo maneja
      if (p.estado !== 'cancelado') p.items.forEach((it) => this.moverStock(it.id, -it.cantidad, false));
      save();
      return p;
    },
    actualizarPedido(id, cambios) {
      const p = db.pedidos.find((x) => x.id === id);
      if (!p) return null;
      if (!p.ejemplo && cambios.estado && cambios.estado !== p.estado) {
        // Si se cancela, devuelve el inventario; si se reactiva, lo vuelve a descontar
        if (cambios.estado === 'cancelado') p.items.forEach((it) => this.moverStock(it.id, it.cantidad, false));
        if (p.estado === 'cancelado') p.items.forEach((it) => this.moverStock(it.id, -it.cantidad, false));
      }
      Object.assign(p, cambios, { actualizado: new Date().toISOString() });
      save();
      return p;
    },
    eliminarPedido(id) {
      const p = db.pedidos.find((x) => x.id === id);
      if (p && !p.ejemplo && p.estado !== 'cancelado') p.items.forEach((it) => this.moverStock(it.id, it.cantidad, false));
      db.pedidos = db.pedidos.filter((x) => x.id !== id);
      save();
    },

    // Productos = catálogo de la tienda (tienda-datos.js) + cambios hechos aquí
    productos: () => PRODUCTOS.map((p) => ({ ...p, stock: null, ...(db.productos[p.id] || {}) })),
    producto(id) { return this.productos().find((p) => p.id === id); },
    actualizarProducto(id, cambios) {
      db.productos[id] = { ...(db.productos[id] || {}), ...cambios };
      save();
    },
    moverStock(id, delta, guardar = true) {
      const actual = (db.productos[id] || {}).stock;
      if (typeof actual !== 'number') return; // el producto no maneja inventario
      db.productos[id] = { ...db.productos[id], stock: Math.max(0, actual + delta) };
      if (guardar) save();
    },
    hayCambiosProductos: () => Object.keys(db.productos).length > 0,

    // Datos de ejemplo
    cantidadEjemplo: () => db.pedidos.filter((p) => p.ejemplo).length,
    quitarEjemplo() { db.pedidos = db.pedidos.filter((p) => !p.ejemplo); save(); },
    regenerarEjemplo() { db.pedidos = db.pedidos.filter((p) => !p.ejemplo); generarEjemplo(); save(); },

    // Copias de seguridad
    exportar: () => JSON.stringify({ ...db, exportado: new Date().toISOString() }, null, 2),
    importar(texto) {
      const data = JSON.parse(texto);
      if (!data || !Array.isArray(data.pedidos)) throw new Error('El archivo no es una copia de seguridad válida.');
      db = { ...empty(), ...data };
      save();
    },
    borrarTodo() { db = empty(); save(); },
    tamanoKB: () => Math.round((localStorage.getItem(KEY) || '').length / 1024),
  };
})();
