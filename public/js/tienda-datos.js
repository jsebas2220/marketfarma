'use strict';

/* ==========================================================
   DATOS DE LA TIENDA VIRTUAL (public/tienda.html → /tienda)

   Este es el ÚNICO archivo que debes editar para manejar la tienda.
   HOY TODO ES DE EJEMPLO: productos, precios, marcas, banners y condiciones.
   Guía paso a paso: public/img/tienda/LEEME.md

   - CONFIG:    WhatsApp que recibe los pedidos, envíos y referidos.
   - BANNERS:   anuncios del carrusel principal.
   - LINEAS:    categorías (filtros) de la tienda.
   - PRODUCTOS: catálogo. Fotos en public/img/tienda/productos/
   ========================================================== */

const CONFIG = {
  whatsapp: '+57 313 864 8530', // número que recibe los pedidos
  // Envíos (valores de ejemplo: ajústalos a tus condiciones reales)
  envioGratisDesde: 150000,      // pon 0 si no ofreces envío gratis
  textoEnvio: 'El costo del envío se confirma por WhatsApp según tu ciudad.',
  // Programa de referidos (condiciones de ejemplo)
  referidos: {
    activo: true,
    descuento: '10 %',
    texto: 'Comparte MarketFarma con un amigo. Cuando haga su primer pedido y escriba tu nombre o celular como código de referido, ambos reciben 10 % de descuento en el siguiente pedido.',
  },
  metodosPago: ['Transferencia bancaria', 'Nequi / Daviplata', 'Pago contra entrega', 'Tarjeta (link de pago)'],
};

/* Anuncios del carrusel. "accion" puede ser:
   - { filtro: 'ofertas' } | { filtro: 'estrella' } | { linea: 'insumos' }  → filtra el catálogo
   - { ir: '#referidos' }                                                    → baja a una sección
   - { enlace: '/contacto?asunto=...' }                                      → abre una página
   "colores": degradado de fondo. "imagen": archivo en public/img/tienda/banners/ */
const BANNERS = [
  {
    etiqueta: 'Promoción del mes',
    titulo: 'Hasta 20 % de descuento en vitaminas y suplementos',
    texto: 'Multivitamínicos, omega 3, colágeno y más para cuidar tu bienestar todos los días.',
    boton: 'Ver ofertas',
    accion: { filtro: 'ofertas' },
    colores: ['#f97316', '#f59e0b'],
    imagen: 'promocion.svg',
  },
  {
    etiqueta: 'Productos estrella',
    titulo: 'Los favoritos de nuestros clientes',
    texto: 'Descubre los productos más pedidos: calidad y respaldo de laboratorios reconocidos.',
    boton: 'Ver productos estrella',
    accion: { filtro: 'estrella' },
    colores: ['#104fb6', '#1c94d1'],
    imagen: 'estrella.svg',
  },
  {
    etiqueta: 'Programa de referidos',
    titulo: 'Refiere a un amigo y ambos ganan 10 %',
    texto: 'Comparte MarketFarma y recibe un descuento en tu próximo pedido.',
    boton: 'Conoce cómo funciona',
    accion: { ir: '#referidos' },
    colores: ['#15803d', '#22c55e'],
    imagen: 'referidos.svg',
  },
  {
    etiqueta: 'Clínicas, IPS y droguerías',
    titulo: 'Compras institucionales y al por mayor',
    texto: 'Medicamentos institucionales e insumos médicos con abastecimiento planificado.',
    boton: 'Ver insumos médicos',
    accion: { linea: 'insumos' },
    colores: ['#0f766e', '#14b8a6'],
    imagen: 'instituciones.svg',
  },
];

// Categorías. La clave (ej. 'comerciales') es la que usa cada producto en "linea".
const LINEAS = {
  comerciales: 'Medicamentos comerciales',
  institucionales: 'Medicamentos institucionales',
  nutricionales: 'Nutricionales',
  dermocosmeticos: 'Belleza y dermocosmética',
  'cuidado-personal': 'Cuidado personal',
  insumos: 'Insumos médicos',
};

/* Cada producto:
   id           texto único, sin espacios ni tildes
   nombre, marca, presentacion
   linea        una clave de LINEAS
   precio       en pesos, sin puntos (ej. 12900). Pon null para "Precio a cotizar"
   precioAntes  precio anterior para mostrar la oferta (o quítalo)
   imagen       archivo en public/img/tienda/productos/ (JPG, PNG, WebP o SVG; cuadrada, 800×800 px)
   estrella     true = aparece en "Productos estrella"
   formula      true = requiere fórmula médica
   agotado      true = se muestra como agotado
   descripcion  texto corto
   detalles     lista de datos (opcional) */
const PRODUCTOS = [
  // ---- Medicamentos comerciales ----
  { id: 'acetaminofen-500', nombre: 'Acetaminofén 500 mg', marca: 'Laboratorio Ejemplo', presentacion: 'Caja x 100 tabletas', linea: 'comerciales', precio: 12900, precioAntes: 15900, imagen: 'acetaminofen.svg', estrella: true,
    descripcion: 'Analgésico y antipirético para el alivio del dolor leve a moderado y la fiebre.',
    detalles: ['Venta libre', 'Tabletas recubiertas', 'Leer las indicaciones del empaque'] },
  { id: 'ibuprofeno-400', nombre: 'Ibuprofeno 400 mg', marca: 'Pharma Ejemplo', presentacion: 'Caja x 30 tabletas', linea: 'comerciales', precio: 9800, imagen: 'ibuprofeno.svg',
    descripcion: 'Antiinflamatorio para el alivio del dolor, la inflamación y la fiebre.',
    detalles: ['Venta libre', 'Tomar con alimentos'] },
  { id: 'loratadina-10', nombre: 'Loratadina 10 mg', marca: 'Med Ejemplo', presentacion: 'Caja x 10 tabletas', linea: 'comerciales', precio: 6500, imagen: 'loratadina.svg',
    descripcion: 'Antihistamínico para el alivio de los síntomas de la alergia.',
    detalles: ['Venta libre', 'Una tableta al día'] },
  { id: 'jarabe-tos', nombre: 'Jarabe para la tos', marca: 'Med Ejemplo', presentacion: 'Frasco x 120 mL', linea: 'comerciales', precio: 18900, precioAntes: 21500, imagen: 'jarabe-tos.svg',
    descripcion: 'Jarabe expectorante que ayuda a aliviar la tos con flemas.',
    detalles: ['Venta libre', 'Incluye vaso dosificador'] },
  { id: 'losartan-50', nombre: 'Losartán 50 mg', marca: 'Pharma Ejemplo', presentacion: 'Caja x 30 tabletas', linea: 'comerciales', precio: 14500, imagen: 'losartan.svg', formula: true,
    descripcion: 'Medicamento para el control de la presión arterial. Úsalo solo con prescripción médica.',
    detalles: ['Requiere fórmula médica', 'Tabletas recubiertas'] },

  // ---- Medicamentos institucionales ----
  { id: 'solucion-salina', nombre: 'Solución salina 0,9 %', marca: 'Laboratorio Ejemplo', presentacion: 'Caja x 24 bolsas de 500 mL', linea: 'institucionales', precio: null, imagen: 'solucion-salina.svg', formula: true,
    descripcion: 'Cloruro de sodio 0,9 % para uso hospitalario. Venta a instituciones de salud.',
    detalles: ['Uso hospitalario', 'Precio según volumen de compra'] },
  { id: 'dipirona-1g', nombre: 'Dipirona 1 g / 2 mL inyectable', marca: 'Pharma Ejemplo', presentacion: 'Caja x 100 ampollas', linea: 'institucionales', precio: null, imagen: 'dipirona.svg', formula: true,
    descripcion: 'Analgésico inyectable de uso institucional.',
    detalles: ['Uso hospitalario', 'Precio según volumen de compra'] },
  { id: 'omeprazol-40-iv', nombre: 'Omeprazol 40 mg inyectable', marca: 'Bio Ejemplo', presentacion: 'Caja x 10 viales', linea: 'institucionales', precio: null, imagen: 'omeprazol.svg', formula: true,
    descripcion: 'Polvo liofilizado para solución inyectable de uso institucional.',
    detalles: ['Uso hospitalario', 'Precio según volumen de compra'] },
  { id: 'alcohol-70-galon', nombre: 'Alcohol antiséptico 70 %', marca: 'Bio Ejemplo', presentacion: 'Galón x 3.785 mL', linea: 'institucionales', precio: 32900, imagen: 'alcohol.svg',
    descripcion: 'Alcohol antiséptico en presentación institucional para desinfección.',
    detalles: ['Uso externo', 'Presentación galón'] },
  { id: 'clorhexidina-2', nombre: 'Clorhexidina jabón quirúrgico 2 %', marca: 'Med Ejemplo', presentacion: 'Frasco x 1.000 mL', linea: 'institucionales', precio: 45900, precioAntes: 52000, imagen: 'clorhexidina.svg',
    descripcion: 'Jabón antiséptico para lavado quirúrgico y asepsia de manos.',
    detalles: ['Uso externo', 'Con válvula dosificadora'] },

  // ---- Nutricionales ----
  { id: 'multivitaminico', nombre: 'Multivitamínico A-Z', marca: 'Vita Ejemplo', presentacion: 'Frasco x 60 tabletas', linea: 'nutricionales', precio: 39900, precioAntes: 46900, imagen: 'multivitaminico.svg', estrella: true,
    descripcion: 'Vitaminas y minerales esenciales para complementar tu alimentación diaria.',
    detalles: ['Suplemento dietario', 'Una tableta al día'] },
  { id: 'vitamina-c-1g', nombre: 'Vitamina C 1 g efervescente', marca: 'Vita Ejemplo', presentacion: 'Tubo x 10 tabletas', linea: 'nutricionales', precio: 15900, precioAntes: 18500, imagen: 'vitamina-c.svg',
    descripcion: 'Tabletas efervescentes sabor naranja que apoyan el sistema inmune.',
    detalles: ['Suplemento dietario', 'Sabor naranja'] },
  { id: 'omega-3', nombre: 'Omega 3 1000 mg', marca: 'Nutri Ejemplo', presentacion: 'Frasco x 100 cápsulas', linea: 'nutricionales', precio: 54900, precioAntes: 64900, imagen: 'omega-3.svg',
    descripcion: 'Aceite de pescado rico en EPA y DHA.',
    detalles: ['Suplemento dietario', 'Cápsulas blandas'] },
  { id: 'proteina-whey', nombre: 'Proteína whey sabor vainilla', marca: 'Sport Ejemplo', presentacion: 'Pote x 2 lb', linea: 'nutricionales', precio: 129900, precioAntes: 149900, imagen: 'proteina.svg', estrella: true,
    descripcion: 'Proteína de suero de leche para la recuperación muscular.',
    detalles: ['Suplemento dietario', '30 porciones aprox.'] },
  { id: 'colageno', nombre: 'Colágeno hidrolizado', marca: 'Natural Ejemplo', presentacion: 'Pote x 300 g', linea: 'nutricionales', precio: 69900, imagen: 'colageno.svg',
    descripcion: 'Colágeno hidrolizado en polvo con vitamina C.',
    detalles: ['Suplemento dietario', 'Sin sabor'] },

  // ---- Belleza y dermocosmética ----
  { id: 'protector-solar-50', nombre: 'Protector solar FPS 50+', marca: 'Dermo Ejemplo', presentacion: 'Tubo x 60 g', linea: 'dermocosmeticos', precio: 62900, precioAntes: 74900, imagen: 'protector-solar.svg', estrella: true,
    descripcion: 'Protección muy alta contra rayos UVA y UVB, textura ligera de rápida absorción.',
    detalles: ['Todo tipo de piel', 'Resistente al agua'] },
  { id: 'gel-limpiador', nombre: 'Gel limpiador facial', marca: 'Dermo Ejemplo', presentacion: 'Frasco x 200 mL', linea: 'dermocosmeticos', precio: 44900, imagen: 'gel-limpiador.svg',
    descripcion: 'Limpieza suave que retira impurezas sin resecar la piel.',
    detalles: ['Piel mixta a grasa', 'Uso diario'] },
  { id: 'crema-hidratante', nombre: 'Crema hidratante corporal', marca: 'Cuidado Ejemplo', presentacion: 'Pote x 400 mL', linea: 'dermocosmeticos', precio: 36900, imagen: 'crema-hidratante.svg',
    descripcion: 'Hidratación intensa por 24 horas para piel seca.',
    detalles: ['Piel seca', 'Sin fragancia'] },
  { id: 'serum-hialuronico', nombre: 'Sérum ácido hialurónico', marca: 'Dermo Ejemplo', presentacion: 'Frasco gotero x 30 mL', linea: 'dermocosmeticos', precio: 79900, imagen: 'serum.svg', estrella: true,
    descripcion: 'Sérum concentrado que hidrata y rellena líneas de expresión.',
    detalles: ['Todo tipo de piel', 'Día y noche'] },
  { id: 'contorno-ojos', nombre: 'Contorno de ojos', marca: 'Dermo Ejemplo', presentacion: 'Tubo x 15 mL', linea: 'dermocosmeticos', precio: 58900, imagen: 'contorno-ojos.svg', agotado: true,
    descripcion: 'Crema para ojeras y bolsas con cafeína.',
    detalles: ['Uso diario'] },

  // ---- Cuidado personal ----
  { id: 'shampoo-anticaspa', nombre: 'Shampoo anticaspa', marca: 'Cuidado Ejemplo', presentacion: 'Frasco x 400 mL', linea: 'cuidado-personal', precio: 24900, imagen: 'shampoo.svg',
    descripcion: 'Controla la caspa y calma el cuero cabelludo.',
    detalles: ['Uso frecuente'] },
  { id: 'crema-dental', nombre: 'Crema dental protección total', marca: 'Cuidado Ejemplo', presentacion: 'Tubo x 100 mL', linea: 'cuidado-personal', precio: 8900, precioAntes: 10500, imagen: 'crema-dental.svg',
    descripcion: 'Protección contra caries, sarro y sensibilidad.',
    detalles: ['Con flúor'] },
  { id: 'panales-etapa-3', nombre: 'Pañales etapa 3', marca: 'Cuidado Ejemplo', presentacion: 'Paquete x 30 unidades', linea: 'cuidado-personal', precio: 42900, imagen: 'panales.svg', estrella: true,
    descripcion: 'Pañales ultraabsorbentes con cintas ajustables.',
    detalles: ['Bebés de 7 a 10 kg'] },
  { id: 'panitos-humedos', nombre: 'Pañitos húmedos', marca: 'Cuidado Ejemplo', presentacion: 'Paquete x 100 unidades', linea: 'cuidado-personal', precio: 11900, imagen: 'panitos.svg',
    descripcion: 'Pañitos suaves sin alcohol para piel sensible.',
    detalles: ['Sin alcohol', 'Hipoalergénicos'] },
  { id: 'panal-adulto-m', nombre: 'Pañal para adulto talla M', marca: 'Cuidado Ejemplo', presentacion: 'Paquete x 10 unidades', linea: 'cuidado-personal', precio: 38900, precioAntes: 43900, imagen: 'panal-adulto.svg',
    descripcion: 'Máxima absorción y comodidad para el cuidado del adulto mayor.',
    detalles: ['Talla M', 'Con barreras antifugas'] },

  // ---- Insumos médicos ----
  { id: 'guantes-nitrilo-m', nombre: 'Guantes de nitrilo talla M', marca: 'Med Ejemplo', presentacion: 'Caja x 100 unidades', linea: 'insumos', precio: 29900, precioAntes: 34900, imagen: 'guantes-nitrilo.svg', estrella: true,
    descripcion: 'Guantes de examen sin látex y sin polvo.',
    detalles: ['Talla M', 'Ambidiestros'] },
  { id: 'tapabocas-quirurgico', nombre: 'Tapabocas quirúrgico', marca: 'Bio Ejemplo', presentacion: 'Caja x 50 unidades', linea: 'insumos', precio: 12900, imagen: 'tapabocas.svg',
    descripcion: 'Tapabocas desechable de tres capas con elástico.',
    detalles: ['Tres capas', 'Desechable'] },
  { id: 'gasa-esteril', nombre: 'Gasa estéril 7,5 x 7,5 cm', marca: 'Med Ejemplo', presentacion: 'Paquete x 100 sobres', linea: 'insumos', precio: 21900, imagen: 'gasas.svg',
    descripcion: 'Gasa de algodón estéril para curaciones.',
    detalles: ['Estéril', 'Sobres individuales'] },
  { id: 'jeringa-5ml', nombre: 'Jeringa desechable 5 mL', marca: 'Med Ejemplo', presentacion: 'Caja x 100 unidades', linea: 'insumos', precio: 34900, imagen: 'jeringas.svg',
    descripcion: 'Jeringa estéril con aguja 21G x 1½".',
    detalles: ['Estéril', 'Un solo uso'] },
  { id: 'termometro-digital', nombre: 'Termómetro digital', marca: 'Med Ejemplo', presentacion: 'Unidad', linea: 'insumos', precio: 19900, imagen: 'termometro.svg',
    descripcion: 'Termómetro de lectura rápida con alarma de fiebre.',
    detalles: ['Lectura en 60 s', 'Incluye batería'] },
];
