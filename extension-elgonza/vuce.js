/*
 * elGonza · VUCE trámites
 *
 * Carga trámites en VUCE (portal.vuce.gub.uy), con la sesión ya abierta del usuario,
 * uno por cada fila de una tabla, y arma una planilla con
 * "operación | producto | cliente | trámite | datos de la fila".
 *
 * Qué se completa sale de la configuración (editable en el panel, "Configurar"):
 *   - Común: lo que va en todos (datos del despachante).
 *   - Clientes: [Inicio] (RUT), [Formulario] general y [Formulario <TRÁMITE>] propio de cada trámite.
 *   - Trámites: [Inicio] (régimen, entidad, trámite), [Opciones] (línea, producto, sugerencias),
 *     [Columnas] (lo que cambia por fila → campo del formulario) y [Formulario] (fijos del trámite).
 *
 * El flujo (igual que a mano):
 *   INICIAR TRAMITE → Inicio Operación → CONFIRMAR → "…" en la línea del trámite → Ejecutar →
 *   formulario → ENVIAR.
 *
 * Todo el estado queda en chrome.storage.local, así si la página se recarga
 * en el medio el proceso sigue desde donde estaba.
 */
(() => {
  'use strict';
  if (window.top !== window || window.__vaCargado) return;
  window.__vaCargado = true;

  const CLAVE = 'va_estado';
  const CLAVE_LOCK = 'va_lock';
  const URL_INICIO = 'https://portal.vuce.gub.uy/VUCE/servlet/com.vuce.landingdespachanteperformance';
  const YO = Math.random().toString(36).slice(2);

  // ---- configuración por defecto: datos comunes, clientes y trámites (cada uno es un texto "Sección / Campo = valor")
  const COMUN_POR_DEFECTO = `# Lo que va igual en todos los trámites y clientes (datos del despachante).
[Formulario]
Datos Despachante / Nombre = MICHELINI Y GAMBAROTTA SRL
Datos Despachante / Dirección = MISIONES 1486 PISO 7
Datos Despachante / Teléfono = 29155646
Datos Despachante / Email = import@michelini.com.uy
Datos Despachante / RUT = 217901210010
Datos Despachante / Nº de Despachante = 0723`;

  const CLIENTES_POR_DEFECTO = {

    'EQ-INTERNACIONAL': `# [Inicio]: pantalla "Inicio Operación".
# [Formulario]: campos que van en cualquier trámite de este cliente (si un trámite no tiene el campo, se ignora).
# [Formulario AANI]: solo para ese trámite (el nombre después de "Formulario" es el del trámite).
[Inicio]
Tipo de documento = RUT
Nro Documento = 216456390013

[Formulario]
Datos del Beneficiario / Teléfono = 095764038
Datos del Beneficiario / Email = isidorilaura@gmail.com

[Formulario AANI]
Datos / País de Origen = IRLANDA (EIRE)
Datos / Provincia o Estado de Origen = NEWBRIDGE
Datos / País de Procedencia = IRLANDA (EIRE)
Datos / Provincia o Estado de Procedencia = NEWBRIDGE
Identificación de la Partida / NCM = 2309909090
Destino de la Mercadería / Depósito = Agropecuaria Rio Negro
Destino de la Mercadería / Dirección = República de Corea 3499
Destino de la Mercadería / Departamento = Montevideo
Destino de la Mercadería / Seccional = 13
Destino de la Mercadería / Email = isidorilaura@gmail.com
Destino de la Mercadería / Teléfono de Contacto = 094453550`,
    'BADESUR': `[Inicio]
Tipo de documento = RUT
Nro Documento = 214771440017

[Formulario INCH]
Nº de registro de empresa CJPPU = 5622`,
    'CLAY': `[Inicio]
Tipo de documento = RUT
Nro Documento = 210247330019

[Formulario INCH]
Nº de registro de empresa CJPPU = 5923`,
    'GLOBAL MED': `[Inicio]
Tipo de documento = RUT
Nro Documento = 218906140019

[Formulario INCH]
Nº de registro de empresa CJPPU = 7989`,
    'KEY MEDICAL': `[Inicio]
Tipo de documento = RUT
Nro Documento = 214804920012

[Formulario INCH]
Nº de registro de empresa CJPPU = 5684`,
    'NELSON ARCOS': `[Inicio]
Tipo de documento = RUT
Nro Documento = 210969130015

[Formulario INCH]
Nº de registro de empresa CJPPU = 70`,
    'SUAL': `[Inicio]
Tipo de documento = RUT
Nro Documento = 211444010015

[Formulario INCH]
Nº de registro de empresa CJPPU = 6651`,
    'OSAN': `# [Valores ICAR]: lo que aparece ya puesto al agregar un ICAR de este cliente (se puede cambiar cada vez).
[Inicio]
Tipo de documento = RUT
Nro Documento = 211565160018

[Valores ICAR]
Frontera = Fray Bentos`,
    'FRIGORIFICO LAS PIEDRAS BRASIL': `# Carne desde Brasil. Para Paraguay está FRIGORIFICO LAS PIEDRAS PARAGUAY (mismo RUT).
# [Formulario ICAR] y las [Grilla …] de acá reemplazan a las del trámite ICAR para este cliente.
# Productos: "Fila = registro ; dirección del establecimiento".
[Inicio]
Tipo de documento = RUT
Nro Documento = 210745160018

[Valores ICAR]
Frontera = Chuy

[Formulario ICAR]
Datos del importador / Teléfono = 23672020
Datos del importador / E-Mail = MBRITOS@FLP.UY
País de origen = BRASIL
Especie = Bovina
Cantidad total en Kg. = 28000
Autoridad sanitaria oficial emisora = Brasil-MAPA
Detalle del proceso = INGRESAN LOS ANIMALES A PLANTA, SE SACRIFICAN, SE REALIZAN LOS PROCESOS DE PRODUCCION Y DE DESOSADO PARA LUEGO SER ENFRIADOS

[Grilla Datos de la mercadería]
Campos = N° de registro de producto ; Dirección Establecimiento
Espera = Denominación
Tipo de envase = Caja de cartón
Fila = M1523 ; Rod Assis Chateaubriand, km 476 - Zona Rural CEP: 19.200-000 Pirapozinho-SP-BRASIL
Fila = M1521 ; Rodovia MT 247 S/N km 06 - Zona Rural CEP: 78.390-000 Barra do Bugres - MT - Brasil
Fila = M1525 ; Rodovia MS 080 S/N, km 71 Bairro Periférico CEP: 79450-000 Rochedo - MS - Brasil
Fila = 3699 ; Rua Onofre Gonçalves Lopes S/N Bairro Umburacá – Cep: 79750-000. Nova Andradina-MS
Fila = 3729 ; BR-392 s/n, Santa Maria - RS, 97070-160, Brasil
Fila = 3836 ; ROD BR 010, S/N, KM 260 - LAGOA CERCADA
Fila = 11403 ; ROD RO 135, KM 06, SN, SALA 02 SETOR 06 LOTE 210-B ZONA RURAL - JI-PARANA - RONDONIA - CEP 76.900-970
Fila = 11534 ; RODOVIA BR 16, KM 1025 SN, SETOR INDUSTRIAL - MATUPÁ - MATO GROSSO

[Grilla Establecimientos en UY]
Campos = N° Deposito habilitado
Espera = Deposito habilitado
Filas = 379`,
    'FRIGORIFICO LAS PIEDRAS PARAGUAY': `# Carne desde Paraguay. Para Brasil está FRIGORIFICO LAS PIEDRAS BRASIL (mismo RUT).
# [Formulario ICAR] y las [Grilla …] de acá reemplazan a las del trámite ICAR para este cliente.
# Productos: "Fila = registro ; dirección del establecimiento".
[Inicio]
Tipo de documento = RUT
Nro Documento = 210745160018

[Valores ICAR]
Frontera = Paysandú

[Formulario ICAR]
Datos del importador / Teléfono = 23672020
Datos del importador / E-Mail = MBRITOS@FLP.UY
País de origen = PARAGUAY
Especie = Bovina
Cantidad total en Kg. = 28000
Autoridad sanitaria oficial emisora = Paraguay-SENACSA
Detalle del proceso = INGRESAN LOS ANIMALES A PLANTA, SE SACRIFICAN, SE REALIZAN LOS PROCESOS DE PRODUCCION Y DE DESOSADO PARA LUEGO SER ENFRIADOS

[Grilla Datos de la mercadería]
Campos = N° de registro de producto ; Dirección Establecimiento
Espera = Denominación
Tipo de envase = Bolsa de polietileno
Fila = 7170 ; RUTA 9 "CARLOS ANTONIO LOPEZ" KM 26.5 1331 Villa Hayes

[Grilla Establecimientos en UY]
Campos = N° Deposito habilitado
Espera = Deposito habilitado
Filas = 379`,
    'TRESUL': `[Inicio]
Tipo de documento = RUT
Nro Documento = 211423960014

[Formulario INCH]
Nº de registro de empresa CJPPU = 3063`,
  };

  /** Textos de fábrica de versiones anteriores, para actualizarlos si el usuario no los cambió. */
  const FABRICA_ANTERIOR = {
    'FRIGORIFICO LAS PIEDRAS': [`# Falta el RUT: ponelo en "Nro Documento" y Guardar.
[Inicio]
Tipo de documento = RUT
Nro Documento = 

[Valores ICAR]
Frontera = `],
  };

  const TRAMITES_POR_DEFECTO = {

    AANI: `# [Inicio]: lo que se elige en "Inicio Operación" para este trámite.
# [Opciones]
#   Línea = el código de la línea en "Trámites pendientes" donde se aprieta "…" → Ejecutar
#   Producto = el texto que VUCE muestra y se guarda en la planilla
#   Sugerencias = campos donde hay que elegir de la lista que aparece al escribir (separados por coma)
# [Columnas]: lo que cambia en cada fila de la tabla → campo del formulario.
#   "@ingreso" = Montevideo/Marítimo o Carrasco/Aéreo (Punto de ingreso al País + Identificación del Transporte)
# [Formulario]: valores fijos del trámite (los del cliente los pisan).
[Inicio]
Código de régimen = Registro/Especiales
Entidad = MGAP
Trámite = AANI

[Opciones]
Línea = AANI
Producto = Datos / Denominación comercial del alimento
Sugerencias = Identificación de la Partida / NCM

[Columnas]
Registro = Datos / Número de Registro
Monto CIF = Datos / Monto CIFF (U$S)
Kg bruto = Datos / Kilogramos Bruto
Kg neto = Datos / Kilogramos Neto
Ingreso = @ingreso

[Formulario]
Datos / La partida ingresará en forma = Total`,
    INCH: `# Pago de tasa instrumental médica (CJPPU). Los ítems salen del borrador del DUA (PDF).
# [Opciones] Entrada = borrador: se eligen uno o más borradores; cada borrador es una operación.
#   Certificado = los ítems que tienen ese "Cert:" en el borrador vienen marcados para cargar.
#   Formulario = un campo que solo está en el formulario del trámite (para saber que ya abrió).
# [Ítems]: el formulario de la ventana "Item" (botón + Agregar): dato del borrador = campo.
#   Datos del borrador: NCM, Descripción, Cantidad, Unidad, CIF.
# [Formulario ítem]: valores fijos de la ventana "Item".
# [Unidades]: unidad del borrador = opción de "Unidad comercial" en VUCE.
[Inicio]
Código de régimen = Registro/Especiales
Entidad = CJPPU
Trámite = INCH

[Opciones]
Entrada = borrador
Línea = INCH
Certificado = INCH
Formulario = Nº de registro de empresa CJPPU

[Formulario]
RUT del despachante = 217901210010
Razón Social despachante = MICHELINI Y GAMBAROTTA SRL
Giro = Instrumental Médico

[Ítems]
NCM = NCM
Descripción = Descripción
Cantidad = Cantidad
Unidad = Unidad comercial
CIF = Valor CIF

[Formulario ítem]
Tipo de insumo = Importación instrumental médico

[Unidades]
UNIDAD = UNIDAD (C/U)
KILOGRAMO = KIEI
KILOGRAMOS = KIEI`,
    ICAR: `# Comité de importaciones (MGAP): al confirmar se crean varias líneas; se ejecuta la de COMI.
# [Opciones] Entrada = simple: se elige el cliente y la frontera en el panel, sin tabla.
# [Columnas] Frontera = @frontera: no es un campo, se usa en la grilla "Punto de ingreso al país".
# [Grilla <título>]: la tabla con "+ Agregar". Campos = los campos de la ventana que cambian por fila;
#   Filas = un valor por fila (separados por coma); Espera = lo que VUCE completa solo con el primer campo;
#   las demás líneas van iguales en todas las filas. Un cliente puede tener su propia [Grilla …] y reemplaza esta.
# Las preguntas largas se pueden escribir solo con el principio.
[Inicio]
Código de régimen = Registro/Especiales
Entidad = MGAP
Trámite = ICAR

[Opciones]
Entrada = simple
Línea = COMI
Formulario = País de origen

[Columnas]
Frontera = @frontera

[Formulario]
Datos del importador / Teléfono = 29155646
Datos del importador / E-Mail = import@michelini.com.uy
Datos del importador / RUT Despachante = 217901210010
Datos del importador / Razón Social despachante = MICHELINI Y GAMBAROTTA SRL
¿Usted quiere gestionar un NEGATIVO? = No
Realizara importación de huevos? = No
Realizara importación de productos apícolas? = No
Solicitara importación de productos sin requisito de registro? = No
Solicita importación de muestras? = No
País de origen = ARGENTINA
Especie = Aves
Cantidad total en Kg. = 28000
Autoridad sanitaria oficial emisora = Argentina-SENASA
Detalle del proceso = La carne de pollo se coloca en la mezcladora junto a especias y aditivos, la mezcla obtenida pasa a la linea de produccion continua para su formado, empanado y prefritafo durante un minuto a 180°c, luego se coloca en el tunel de congelado, los productos no estan aptos para su consumo inmediato.
Medio de transporte = Terrestre
Destino final (uso del producto) = Venta directa al consumidor
¿La mercadería ingreso como tránsito = No
La mercadería va a deposito de frío = Sí

[Grilla Datos de la mercadería]
Campos = N° de registro de producto
Espera = Denominación
Filas = M13, M14, M6, 3563, M1, M5, M1875, m53
Dirección Establecimiento = GUANAHANI 3449
Tipo de envase = Caja de cartón

[Grilla Punto de ingreso al país]
Campos = Punto de ingreso al país
Filas = @frontera

[Grilla Establecimientos en UY]
Campos = N° Deposito habilitado
Espera = Deposito habilitado
Filas = 362, 323, 20`,
  };

  // Las dos combinaciones de ingreso. Se prueban los textos en orden contra las opciones de la lista.
  const INGRESOS = {
    maritimo: { punto: ['Puerto de Montevideo', 'Montevideo'], transporte: ['Marítimo', 'Maritimo'], nombre: 'Puerto de Montevideo / Marítimo' },
    aereo: { punto: ['Carrasco', 'Aeropuerto de Carrasco'], transporte: ['Aéreo', 'Aereo'], nombre: 'Carrasco / Aéreo' },
  };

  // ---------------------------------------------------------------- estado

  let estado = {
    filas: [],          // {cliente, tramite, valores:{columna:valor}, ingreso, extra:{campo:valor}, estado, operacion, producto, detalle}
    corriendo: false,
    actual: -1,
    paso: '',
    intentos: 0,
    pausarAntes: true,
    pausa: null,
    urlInicio: '',
    config: null,       // {comun, clientes:{nombre:texto}, tramites:{nombre:texto}}
    cliente: '',
    tramite: '',
    log: [],
  };
  let detener = false;
  let ejecutando = false;
  let saliendo = false; // la página se está yendo (navegación)
  window.addEventListener('beforeunload', () => { saliendo = true; });
  let cedido = false; // otra pestaña siguió con el trabajo: esta no toca más el estado
  let respuestaPausa = null;

  const guardar = () => (cedido ? Promise.resolve() : chrome.storage.local.set({ [CLAVE]: estado }));
  const cargar = async () => {
    const r = await chrome.storage.local.get(CLAVE);
    if (r[CLAVE]) estado = Object.assign(estado, r[CLAVE]);
    if (!estado.config) {
      estado.config = { comun: COMUN_POR_DEFECTO, clientes: { ...CLIENTES_POR_DEFECTO }, tramites: { ...TRAMITES_POR_DEFECTO } };
    }
    delete estado.fijos;
    // clientes de fábrica que cambiaron: si el guardado es igual al de fábrica anterior (no lo tocó nadie), se actualiza
    for (const [k, viejos] of Object.entries(FABRICA_ANTERIOR)) {
      if (!viejos.includes(estado.config.clientes[k])) continue;
      if (CLIENTES_POR_DEFECTO[k]) { estado.config.clientes[k] = CLIENTES_POR_DEFECTO[k]; marcarCambio('c:' + k); } else { delete estado.config.clientes[k]; marcarCambio('c:' + k, true); }
    }
    // clientes y trámites de fábrica nuevos (los que el usuario borró no vuelven)
    const vistos = estado.config.vistos || (estado.config.vistos = [...Object.keys(estado.config.clientes).map((k) => 'c:' + k),
      ...Object.keys(estado.config.tramites).map((k) => 't:' + k)]);
    for (const [k, v] of Object.entries(CLIENTES_POR_DEFECTO)) {
      if (!vistos.includes('c:' + k)) { vistos.push('c:' + k); if (!Object.keys(estado.config.clientes).some((c) => norm(c) === norm(k))) estado.config.clientes[k] = v; }
    }
    for (const [k, v] of Object.entries(TRAMITES_POR_DEFECTO)) {
      if (!vistos.includes('t:' + k)) { vistos.push('t:' + k); if (estado.config.tramites[k] == null) estado.config.tramites[k] = v; }
    }
    if (!estado.config.clientes[estado.cliente]) estado.cliente = Object.keys(estado.config.clientes)[0] || '';
    if (!estado.config.tramites[estado.tramite]) estado.tramite = Object.keys(estado.config.tramites)[0] || '';
    // filas cargadas con la versión anterior (AANI con columnas fijas)
    for (const f of estado.filas) {
      if (!f.valores) {
        f.valores = { Registro: f.registro, 'Monto CIF': f.cif, 'Kg bruto': f.bruto, 'Kg neto': f.neto };
        f.tramite = f.tramite || 'AANI';
      }
    }
  };

  function log(msg) {
    const h = new Date().toLocaleTimeString('es-UY', { hour12: false });
    estado.log.push(`${h}  ${msg}`);
    if (estado.log.length > 300) estado.log = estado.log.slice(-300);
    guardar();
    render();
  }

  // Un solo "trabajador" a la vez, aunque haya varias pestañas de VUCE abiertas.
  let latido = null;
  /** Late cada 2 s. Si otra pestaña se quedó con el trabajo (el formulario se abrió allá), esta se retira. */
  function empezarLatido(robe) {
    clearInterval(latido);
    latido = setInterval(async () => {
      try {
        if (!robe) {
          const r = (await chrome.storage.local.get(CLAVE_LOCK))[CLAVE_LOCK];
          if (r && r.id !== YO && Date.now() - r.t < 6000) { ceder(); return; }
        }
        await chrome.storage.local.set({ [CLAVE_LOCK]: { id: YO, t: Date.now() } });
      } catch (e) {
        // la extensión se actualizó o recargó: esta copia vieja de la página ya no sirve
        clearInterval(latido); latido = null;
        detener = true;
      }
    }, 2000);
  }

  function ceder() {
    clearInterval(latido); latido = null;
    cedido = true;
    detener = true;
    estado.log.push(`${new Date().toLocaleTimeString('es-UY', { hour12: false })}  El formulario se abrió en otra pestaña: sigo allá.`);
    render();
  }

  /** `robar`: esta pestaña tiene el formulario abierto y se queda con el trabajo aunque otra lo tenga. */
  async function tomarLock(esperarMs, robar) {
    const fin = Date.now() + esperarMs;
    if (robar) {
      await chrome.storage.local.set({ [CLAVE_LOCK]: { id: YO, t: Date.now() } });
      empezarLatido(true);
      return true;
    }
    for (;;) {
      const r = (await chrome.storage.local.get(CLAVE_LOCK))[CLAVE_LOCK];
      if (!r || r.id === YO || Date.now() - r.t > 6000) {
        await chrome.storage.local.set({ [CLAVE_LOCK]: { id: YO, t: Date.now() } });
        await sleep(300);
        const r2 = (await chrome.storage.local.get(CLAVE_LOCK))[CLAVE_LOCK];
        if (r2 && r2.id === YO) {
          empezarLatido(false);
          return true;
        }
      }
      if (Date.now() > fin) return false;
      await sleep(1000);
    }
  }
  async function soltarLock() {
    clearInterval(latido); latido = null;
    const r = (await chrome.storage.local.get(CLAVE_LOCK))[CLAVE_LOCK];
    if (r && r.id === YO) await chrome.storage.local.remove(CLAVE_LOCK);
  }
  window.addEventListener('pagehide', () => { if (latido) { clearInterval(latido); chrome.storage.local.remove(CLAVE_LOCK); } });

  // ---------------------------------------------------------------- DOM

  const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[º°]/g, 'o').replace(/\s+/g, ' ').trim().toLowerCase();
  /** Texto de una etiqueta sin el "*" de obligatorio ni los dos puntos. */
  const etiq = (s) => norm(s).replace(/[\s*:]+$/g, '').replace(/\s*\*\s*/g, ' ').trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function documentos() {
    const res = [];
    const visitar = (doc) => {
      if (!doc || res.includes(doc)) return;
      res.push(doc);
      for (const f of doc.querySelectorAll('iframe, frame')) {
        try { visitar(f.contentDocument); } catch (e) { /* otro origen */ }
      }
    };
    visitar(document);
    return res;
  }

  function visible(el) {
    if (!el || !el.isConnected) return false;
    if (panelHost && panelHost.contains(el)) return false;
    if (!el.getClientRects().length) return false;
    const win = el.ownerDocument.defaultView;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = win.getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') return false;
    }
    const fe = win.frameElement;
    if (fe && !visible(fe)) return false;
    return true;
  }

  function textoDe(el) {
    if (el.tagName === 'INPUT') return el.value || '';
    return el.innerText || el.textContent || '';
  }

  const SEL_TEXTO = 'a, button, input[type=button], input[type=submit], span, div, td, th, label, li, b, strong, font, p, h1, h2, h3, h4, legend, img[alt]';
  const SEL_CONTROL = 'input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=image]), select, textarea';

  /** Elementos visibles cuyo texto es exactamente `texto` (sin tildes ni mayúsculas). Los más internos. */
  function buscarTexto(texto, raiz) {
    const t = norm(texto);
    const hallados = [];
    for (const doc of raiz ? [raiz] : documentos()) {
      for (const el of doc.querySelectorAll(SEL_TEXTO)) {
        let v = el.tagName === 'IMG' ? el.alt : textoDe(el);
        if (!v.trim() && el.title) v = el.title;
        if (v.length > texto.length + 40) continue;
        if (norm(v) === t && visible(el)) hallados.push(el);
      }
    }
    return hallados.filter((el) => !hallados.some((o) => o !== el && el.contains(o)));
  }

  function textoPagina() {
    return documentos().map((d) => (d.body ? d.body.innerText : '')).join('\n');
  }

  function clic(el) {
    try { el.scrollIntoView({ block: 'center' }); } catch (e) { /* nada */ }
    const win = el.ownerDocument.defaultView;
    const r = el.getBoundingClientRect();
    const op = { bubbles: true, cancelable: true, composed: true, view: win, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    const pt = { ...op, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    const P = win.PointerEvent || win.MouseEvent;
    el.dispatchEvent(new P('pointerover', pt));
    el.dispatchEvent(new win.MouseEvent('mouseover', op));
    el.dispatchEvent(new P('pointerdown', { ...pt, buttons: 1 }));
    el.dispatchEvent(new win.MouseEvent('mousedown', { ...op, buttons: 1 }));
    el.dispatchEvent(new P('pointerup', pt));
    el.dispatchEvent(new win.MouseEvent('mouseup', op));
    if (typeof el.click === 'function') el.click();
    else el.dispatchEvent(new win.MouseEvent('click', op));
  }

  async function esperar(fn, ms, que) {
    const fin = Date.now() + ms;
    for (;;) {
      if (detener) throw new Error('DETENIDO');
      let v = null;
      try { v = fn(); } catch (e) { v = null; }
      if (v) return v;
      if (Date.now() > fin) throw new Error(`No apareció: ${que}`);
      await sleep(300);
    }
  }

  /** El recuadro de una sección del formulario ("Datos del Beneficiario", "Datos Despachante"…). */
  function seccion(nombre) {
    const n = norm(nombre);
    for (const doc of documentos()) {
      const cands = [...doc.querySelectorAll('legend, h1, h2, h3, h4, h5, span, div, td, a, label')]
        .filter((el) => norm(textoDe(el)).replace(/^[^a-z0-9¿]+/, '') === n && visible(el));
      for (const el of cands.filter((c) => !cands.some((o) => o !== c && c.contains(o)))) {
        const fs = el.closest('fieldset');
        if (fs) return fs;
        for (let p = el.parentElement, i = 0; p && i < 6; p = p.parentElement, i++) {
          if (p.querySelector(SEL_CONTROL)) return p;
        }
      }
    }
    return null;
  }

  /** Etiquetas visibles (lo más internas posible) cuyo texto es `etiqueta`, dentro de `raiz` o de toda la página. */
  function etiquetas(etiqueta, raiz, prefijo) {
    const e = etiq(etiqueta);
    const raices = raiz ? [raiz] : documentos();
    const res = [];
    for (const r of raices) {
      const cands = [...r.querySelectorAll('label, span, td, th, div, p, b, strong, font')].filter((el) => {
        const t = etiq(el.innerText || el.textContent);
        if (t.length > e.length + 60) return false;
        return (prefijo ? t.startsWith(e) : t === e) && visible(el);
      });
      res.push(...cands.filter((c) => !cands.some((o) => o !== c && c.contains(o))));
    }
    return res;
  }

  /** El control (input / select / textarea) de la etiqueta `etiqueta` ("Sección / Campo" también vale). */
  function control(clave, dentro) {
    const { sec, campo } = partirClave(clave);
    const raiz = dentro || (sec ? seccion(sec) : null);
    if (sec && !raiz) return null;
    let labs = etiquetas(campo, raiz);
    // preguntas largas: alcanza con el principio ("¿La mercadería ingreso como tránsito…")
    if (!labs.length && etiq(campo).length >= 12) labs = etiquetas(campo, raiz, true);
    // los títulos de columna de una grilla (ESPECIE, …) van al final
    labs = labs.filter((l) => l.tagName !== 'TH').concat(labs.filter((l) => l.tagName === 'TH'));
    for (const lab of labs) {
      const doc = lab.ownerDocument;
      const f = lab.getAttribute && lab.getAttribute('for');
      if (f) {
        const c = doc.getElementById(f);
        if (c && c.matches(SEL_CONTROL) && visible(c)) return c;
      }
      const interno = lab.querySelector && lab.querySelector(SEL_CONTROL);
      if (interno && visible(interno)) return interno;
      // el primer control visible que viene después de la etiqueta (a la derecha o abajo)
      const ctrls = [...(raiz || doc).querySelectorAll(SEL_CONTROL)];
      const sig = ctrls.find((c) => (lab.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) && visible(c));
      if (sig) return sig;
    }
    // listas con buscador ("Buscar…"): el select de verdad está oculto debajo
    for (const lab of labs) {
      const ctrls = [...(raiz || lab.ownerDocument).querySelectorAll('select')];
      const sig = ctrls.find((c) => (lab.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) && c.parentElement && visible(c.parentElement));
      if (sig) return sig;
    }
    return null;
  }

  /** Texto de solo lectura que acompaña a una etiqueta (p. ej. "Nombre: EQ-INTERNACIONAL LTDA."). */
  function textoJunto(clave, dentro) {
    const { sec, campo } = partirClave(clave);
    const raiz = dentro || (sec ? seccion(sec) : null);
    const exactas = etiquetas(campo, raiz);
    for (const lab of exactas.length ? exactas : etiquetas(campo, raiz, true)) {
      const doc = lab.ownerDocument;
      const tw = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      tw.currentNode = lab;
      let n = tw.nextNode();
      while (n && lab.contains(n)) n = tw.nextNode();
      for (let i = 0; n && i < 40; n = tw.nextNode(), i++) {
        if (n.nodeType === 1) {
          if (n.matches(SEL_CONTROL)) return n.value ? n.value.trim() : '';
          continue;
        }
        const t = n.textContent.replace(/\s+/g, ' ').trim();
        if (!t || !visible(n.parentElement)) continue;
        if (/[:*]\s*$/.test(t)) return ''; // ya es la etiqueta siguiente
        // otra etiqueta con el mismo estilo (los ":" los pone el CSS): el dato está vacío
        const pe = n.parentElement;
        if (pe && lab.className && pe.tagName === lab.tagName && pe.className === lab.className) return '';
        // texto dentro de otra etiqueta ("Monto CIFF (U$S)" + "*" + ":" en piezas separadas)
        for (let p = n.parentElement, k = 0; p && k < 3; p = p.parentElement, k++) {
          if (p.contains(lab)) break;
          const pt = (p.innerText || p.textContent || '').replace(/\s+/g, ' ').trim();
          if (p.tagName === 'LABEL' || (pt.length < 120 && /:\s*$/.test(pt))) return '';
        }
        return t;
      }
    }
    return '';
  }

  function partirClave(clave) {
    const i = clave.indexOf(' / ');
    if (i < 0) return { sec: '', campo: clave.trim() };
    return { sec: clave.slice(0, i).trim(), campo: clave.slice(i + 3).trim() };
  }

  /** La opción de un select que corresponde a `quiero` (o a alguno de los textos de la lista). */
  function opcion(sel, quiero) {
    const lista = Array.isArray(quiero) ? quiero : [quiero];
    const ops = [...sel.options].filter((o) => norm(o.text) && !/^\(?seleccion/.test(norm(o.text)));
    for (const q of lista) {
      const n = norm(q);
      const exacta = ops.find((o) => norm(o.text) === n || norm(o.value) === n);
      if (exacta) return exacta;
      const empieza = ops.filter((o) => norm(o.text).startsWith(n));
      if (empieza.length) return empieza.sort((a, b) => a.text.length - b.text.length)[0];
      const contiene = ops.filter((o) => norm(o.text).includes(n));
      if (contiene.length) return contiene.sort((a, b) => a.text.length - b.text.length)[0];
    }
    return null;
  }

  function disparar(el, ...tipos) {
    const win = el.ownerDocument.defaultView;
    for (const t of tipos) {
      const ev = t === 'focus' || t === 'blur' ? new win.FocusEvent(t, { bubbles: false })
        : t === 'focusout' || t === 'focusin' ? new win.FocusEvent(t, { bubbles: true })
          : new win.Event(t, { bubbles: true });
      el.dispatchEvent(ev);
    }
  }

  function valorActual(el) {
    if (el.tagName === 'SELECT') return el.selectedIndex >= 0 ? el.options[el.selectedIndex].text : '';
    if (el.type === 'checkbox') return el.checked ? 'si' : 'no';
    return el.value;
  }

  function yaTiene(el, valor) {
    if (el.tagName === 'SELECT') {
      const op = opcion(el, valor);
      return !!op && el.value === op.value;
    }
    if (el.type === 'checkbox') return el.checked === /^(s[ií]|x|true|1)$/i.test(String(valor).trim());
    return norm(el.value) === norm(valor);
  }

  /** Pone `valor` en el control como si lo escribiera el usuario. Devuelve false si el select no tiene esa opción. */
  function poner(el, valor) {
    const win = el.ownerDocument.defaultView;
    if (el.tagName === 'SELECT') {
      const op = opcion(el, valor);
      if (!op) return false;
      if (el.value === op.value) return true;
      disparar(el, 'focus', 'focusin');
      el.value = op.value;
      disparar(el, 'input', 'change', 'blur', 'focusout');
      return true;
    }
    if (el.type === 'checkbox') {
      const quiero = /^(s[ií]|x|true|1)$/i.test(String(valor).trim());
      if (el.checked !== quiero) clic(el);
      return true;
    }
    const proto = el.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    el.focus();
    disparar(el, 'focus', 'focusin');
    setter.call(el, String(valor));
    disparar(el, 'input', 'keyup', 'change', 'blur', 'focusout');
    try { el.blur(); } catch (e) { /* nada */ }
    return true;
  }

  /** Espera el campo, pone el valor y comprueba que quedó. */
  async function completar(clave, valor, ms = 20000) {
    const el = await esperar(() => {
      const c = control(clave);
      if (!c) return null;
      if (c.tagName === 'SELECT' && !opcion(c, valor)) return null; // la lista todavía no se cargó
      return c;
    }, ms, `el campo "${clave}" con la opción "${[].concat(valor)[0]}"`);
    if (!yaTiene(el, valor)) poner(el, valor);
    await sleep(400);
    return el;
  }

  /** El recuadro rojo "Hay N errores en el formulario", si está. */
  function cajaErrores() {
    for (const doc of documentos()) {
      const cands = [...doc.querySelectorAll('span, div, p, h1, h2, h3, h4, td, b, strong')].filter((el) => {
        const t = norm(el.innerText || el.textContent);
        return t.length < 80 && /^hay \d+ error/.test(t) && visible(el);
      });
      const el = cands.filter((c) => !cands.some((o) => o !== c && c.contains(o)))[0];
      if (!el) continue;
      let caja = el;
      for (let p = el.parentElement, i = 0; p && i < 4; p = p.parentElement, i++) {
        if ((p.innerText || '').length > 1500) break;
        caja = p;
        if (p.querySelector('ol, ul')) break;
      }
      return caja;
    }
    return null;
  }

  // ---------------------------------------------------------------- tabla de entrada

  const RE_NUM = /^-?[\d.,\s]+$/;
  /** "1.234,5" → "1234.5"; "900" → "900"; "15,3" → "15.3" (VUCE usa el punto como separador de decimales). */
  function numero(v) {
    if (typeof v === 'number') return String(Math.round(v * 1000) / 1000);
    let s = String(v || '').replace(/\s|US\$|U\$S|\$|kg/gi, '').trim();
    if (!s) return '';
    const c = s.lastIndexOf(','); const p = s.lastIndexOf('.');
    if (c >= 0 && p >= 0) {
      s = c > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (c >= 0) {
      s = s.replace(',', '.');
    } else if ((s.match(/\./g) || []).length > 1) {
      s = s.replace(/\./g, '');
    }
    return s;
  }

  function tipoIngreso(v) {
    const n = norm(v);
    if (!n) return '';
    if (/aere|carrasco|avion|^a$/.test(n)) return 'aereo';
    if (/marit|puerto|montevideo|mvd|barco|buque|^m$/.test(n)) return 'maritimo';
    return '';
  }

  // ---------------------------------------------------------------- configuración

  /** "[Sección]\nclave = valor" → {secciones: {'inicio': [[clave, valor]], 'formulario aani': [...]}, nombres: {...}} */
  function leerIni(texto) {
    const sec = {};
    let parte = 'formulario';
    for (const linea of String(texto || '').split('\n')) {
      const l = linea.trim();
      if (!l || l.startsWith('#')) continue;
      const m = /^\[(.+)\]$/.exec(l);
      if (m) { parte = norm(m[1]); sec[parte] = sec[parte] || []; continue; }
      const i = l.indexOf('=');
      if (i < 0) continue;
      (sec[parte] = sec[parte] || []).push([l.slice(0, i).trim(), l.slice(i + 1).trim()]);
    }
    return sec;
  }

  /** Busca un nombre en un objeto {nombre: texto}, sin tildes ni mayúsculas. */
  function buscarNombre(obj, nombre) {
    const n = norm(nombre);
    if (!n) return '';
    const ks = Object.keys(obj || {});
    return ks.find((k) => norm(k) === n) || ks.find((k) => norm(k).startsWith(n) || n.startsWith(norm(k))) || '';
  }

  /** Un cliente por su nombre o por el número de documento (RUT) de su [Inicio]. */
  function buscarCliente(texto) {
    const k = buscarNombre(estado.config.clientes, texto);
    if (k) return k;
    const dig = String(texto || '').replace(/\D/g, '');
    if (dig.length < 6) return '';
    return Object.keys(estado.config.clientes).find((c) => (leerIni(estado.config.clientes[c]).inicio || [])
      .some(([cl, v]) => etiq(cl) === 'nro documento' && v.replace(/\D/g, '') === dig)) || '';
  }

  const clienteDe = (f) => (f && f.cliente) || estado.cliente;
  const tramiteDe = (f) => (f && f.tramite) || estado.tramite;

  /** La definición de un trámite ya leída: {nombre, inicio, opciones:{}, columnas:[[nombre, campo]], formulario}. */
  function defTramite(nombre) {
    const texto = estado.config.tramites[nombre];
    if (texto == null) throw new Error(`El trámite "${nombre}" no está configurado`);
    const s = leerIni(texto);
    const opciones = {};
    for (const [k, v] of s.opciones || []) opciones[etiq(k)] = v;
    return {
      nombre,
      inicio: s.inicio || [],
      opciones,
      linea: opciones.linea || nombre,
      producto: opciones.producto || '',
      sugerencias: (opciones.sugerencias || '').split(',').map((x) => x.trim()).filter(Boolean),
      columnas: s.columnas || [],
      formulario: s.formulario || [],
      borrador: norm(opciones.entrada) === 'borrador',
      simple: norm(opciones.entrada) === 'simple',
      grillas: Object.keys(s).filter((k) => k.startsWith('grilla ')).map((k) => [k, s[k]]),
      certificado: opciones.certificado || '',
      marca: opciones.formulario || '',
      items: s.items || [],
      formItem: s['formulario item'] || [],
      unidades: s.unidades || [],
    };
  }

  function defCliente(nombre) {
    const texto = estado.config.clientes[nombre];
    if (texto == null) throw new Error(`El cliente "${nombre}" no está configurado`);
    return leerIni(texto);
  }

  /** Mezcla listas [[clave, valor]]: las de más adelante pisan a las anteriores (misma clave o mismo campo). */
  function mezclar(...listas) {
    const res = [];
    for (const lista of listas) {
      for (const [k, v, ...resto] of lista || []) {
        const i = res.findIndex(([c]) => etiq(c) === etiq(k)
          || (!k.includes(' / ') && etiq(partirClave(c).campo) === etiq(k)));
        if (i >= 0) res[i] = [res[i][0], v, ...resto]; else res.push([k, v, ...resto]);
      }
    }
    return res;
  }

  // ---------------------------------------------------------------- tabla de entrada

  const esIngreso = (campo) => norm(campo) === '@ingreso';

  /** ¿El título de la tabla corresponde a la columna `nombre` del trámite? */
  function tituloEs(titulo, nombre, campo) {
    const t = norm(titulo); const n = norm(nombre);
    if (!t) return false;
    if (t === n || t.includes(n) || (t.length >= 3 && n.includes(t))) return true;
    if (campo && etiq(partirClave(campo).campo) === etiq(titulo)) return true;
    return esIngreso(campo) && /ingreso|transporte|via|puerto|aereo|maritimo/.test(t);
  }

  /** Convierte las filas (arrays) en filas de trabajo. La primera puede ser de títulos. */
  function filasDeTabla(aoa) {
    const filas = aoa.map((f) => f.map((c) => (c == null ? '' : c))).filter((f) => f.some((c) => String(c).trim()));
    if (!filas.length) return [];
    const defs = {};
    const def = (t) => (defs[t] = defs[t] || defTramite(t));
    const base = def(estado.tramite);
    const cab = filas[0];
    const titulo = (c) => norm(c) && !RE_NUM.test(String(c).trim());
    const tieneTitulos = cab.some((c) => titulo(c) && (/^(cliente|tramite)$/.test(norm(c))
      || base.columnas.some(([n, campo]) => tituloEs(c, n, campo))));
    let mapa;
    if (tieneTitulos) {
      mapa = cab.map((c) => {
        const n = norm(c);
        if (!n) return null;
        if (n === 'cliente' || n === 'rut cliente') return { tipo: 'cliente' };
        if (n === 'tramite') return { tipo: 'tramite' };
        if (/producto|denominacion/.test(n)) return null; // lo lee de VUCE
        if (n === 'operacion' || n === 'observacion') return null;
        return { tipo: 'col', titulo: String(c).trim() };
      });
      filas.shift();
    } else {
      mapa = base.columnas.map(([n]) => ({ tipo: 'col', titulo: n }));
    }
    return filas.map((f) => {
      const r = { cliente: '', tramite: '', valores: {}, ingreso: '', extra: {}, estado: 'pendiente', operacion: '', producto: '', detalle: '' };
      const crudos = [];
      mapa.forEach((m, i) => {
        if (!m || f[i] === undefined) return;
        const v = f[i];
        if (m.tipo === 'cliente') { if (String(v).trim()) r.clienteTexto = String(v).trim(); return; }
        if (m.tipo === 'tramite') { if (String(v).trim()) r.tramiteTexto = String(v).trim(); return; }
        crudos.push([m.titulo, v]);
      });
      const faltan = [];
      if (r.tramiteTexto) {
        r.tramite = buscarNombre(estado.config.tramites, r.tramiteTexto);
        if (!r.tramite) faltan.push(`el trámite "${r.tramiteTexto}" no está configurado`);
      }
      if (r.clienteTexto) {
        r.cliente = buscarCliente(r.clienteTexto);
        if (!r.cliente) faltan.push(`el cliente "${r.clienteTexto}" no está configurado`);
      }
      const d = r.tramite || !r.tramiteTexto ? def(tramiteDe(r)) : base;
      const porDefecto = valoresCliente(r.cliente || estado.cliente, d.nombre);
      for (const [titulo, v] of crudos) {
        const col = d.columnas.find(([n, campo]) => tituloEs(titulo, n, campo));
        if (!col) { if (String(v).trim()) r.extra[titulo] = String(v).trim(); continue; }
        const [nombre, campo] = col;
        if (esIngreso(campo)) { r.ingreso = tipoIngreso(v); r.valores[nombre] = String(v).trim(); continue; }
        const txt = typeof v === 'number' ? numero(v) : String(v).trim();
        r.valores[nombre] = RE_NUM.test(txt) && /[.,]/.test(txt) ? numero(txt) : txt;
      }
      for (const [nombre, campo] of d.columnas) {
        if (!esIngreso(campo) && !String(r.valores[nombre] || '').trim() && porDefecto[norm(nombre)]) r.valores[nombre] = porDefecto[norm(nombre)];
        if (esIngreso(campo) ? !r.ingreso : !String(r.valores[nombre] || '').trim()) {
          faltan.push(esIngreso(campo) ? `${nombre} (Montevideo/Marítimo o Carrasco/Aéreo)` : nombre);
        }
      }
      if (faltan.length) { r.estado = 'error'; r.detalle = 'Falta en la tabla: ' + faltan.join(', '); }
      return r;
    });
  }

  /** Lo que el cliente trae por defecto para las columnas de un trámite ([Valores ICAR] → {frontera: 'Fray Bentos'}). */
  function valoresCliente(cliente, tramite) {
    const res = {};
    let c = null;
    try { c = defCliente(cliente); } catch (e) { return res; }
    for (const [k, v] of [...(c.valores || []), ...(c['valores ' + norm(tramite)] || [])]) res[norm(k)] = v;
    return res;
  }

  function leerPegado(texto) {
    const aoa = texto.replace(/\r/g, '').split('\n').map((l) => (l.includes('\t') ? l.split('\t') : l.split(/;|,(?=\s*\D)/)));
    return filasDeTabla(aoa);
  }

  async function leerArchivo(file) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return filasDeTabla(XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }));
  }

  function cargarFilas(filas) {
    if (!filas.length) { alert('No encontré filas en la tabla.'); return; }
    estado.filas = filas;
    estado.actual = -1;
    estado.paso = '';
    const malas = filas.filter((f) => f.estado === 'error').length;
    log(`Cargadas ${filas.length} fila(s)${malas ? `, ${malas} con datos incompletos (se saltean)` : ''}.`);
  }

  /** Valores de la pantalla "Inicio Operación" para una fila: trámite < cliente < columnas extra. */
  function valoresInicio(f) {
    const d = defTramite(tramiteDe(f));
    const c = defCliente(clienteDe(f));
    const extra = Object.entries(f.extra || {});
    const lista = mezclar(d.inicio, c.inicio, extra.filter(([k]) => [...(c.inicio || []), ...d.inicio].some(([x]) => etiq(x) === etiq(k))));
    // primero el documento, después lo demás en el orden de la pantalla
    const orden = ['tipo de documento', 'nro documento', 'codigo de regimen', 'entidad', 'tramite'];
    const pos = (k) => { const i = orden.indexOf(etiq(k)); return i < 0 ? 99 : i; };
    return lista.sort((a, b) => pos(a[0]) - pos(b[0]));
  }

  // ---------------------------------------------------------------- flujo

  async function irAlPaso(p) {
    estado.paso = p;
    await guardar();
    render();
  }

  const enInicioOperacion = () => !!control('Tipo de documento') && /inicio operaci/i.test(norm(textoPagina()));
  const botonIniciar = () => buscarTexto('Iniciar tramite')[0] || buscarTexto('Iniciar trámite')[0];
  const RE_OPERACION = /operaci[oó]n\s*(?:n[°ºo.]*\s*)?(\d{6,})/i;
  /** ¿Está abierto el formulario del trámite? (el campo de su primera columna) */
  function enFormulario() {
    let d = null;
    try { d = defTramite(tramiteDe(estado.filas[estado.actual])); } catch (e) { return false; }
    if (d.marca) return !!control(d.marca) && !!buscarTexto('Enviar')[0];
    const col = d.columnas.find(([, campo]) => !esIngreso(campo));
    return col ? !!control(col[1]) : (!!buscarTexto('Enviar')[0] && /n.? de operaci/i.test(norm(textoPagina())));
  }

  function numeroOperacion() {
    const t = textoJunto('N° de Operación');
    if (/^\d{6,}$/.test(t)) return t;
    const m = RE_OPERACION.exec(textoPagina());
    return m ? m[1] : '';
  }

  async function irAlInicio() {
    if (!estado.urlInicio) estado.urlInicio = URL_INICIO;
    if (estado.intentos > 3) throw new Error('No pude volver a la página de inicio de VUCE');
    estado.intentos++;
    await guardar();
    log('Voy a la página de inicio de VUCE…');
    location.href = estado.urlInicio;
    await sleep(30000);
    throw new Error('La página de inicio no cargó');
  }

  async function pasoInicio(f) {
    if (enInicioOperacion()) return;
    let b = null;
    try { b = await esperar(botonIniciar, 8000, 'el botón "INICIAR TRAMITE"'); } catch (e) {
      if (e.message === 'DETENIDO') throw e;
      await irAlInicio();
    }
    log(`Fila ${estado.actual + 1} (${tramiteDe(f)} · ${clienteDe(f)} · ${Object.values(f.valores || {})[0] || ''}): INICIAR TRAMITE`);
    clic(b);
    await esperar(enInicioOperacion, 30000, 'la pantalla "Inicio Operación"');
  }

  async function pasoOperacion(f) {
    const lista = valoresInicio(f);
    const valor = (k) => (lista.find(([c]) => etiq(c) === etiq(k)) || [])[1] || '';
    const tipoDoc = valor('Tipo de documento') || 'RUT';
    const nroDoc = valor('Nro Documento');
    if (!nroDoc) throw new Error(`Falta "Nro Documento" en el [Inicio] del cliente ${clienteDe(f)}`);
    await completar('Tipo de documento', tipoDoc);
    await sleep(800);
    await completar('Nro Documento', nroDoc);
    const nombre = await esperar(() => textoJunto('Nombre'), 20000, `el nombre del RUT ${nroDoc}`);
    log(`Beneficiario: ${nombre}`);
    for (const [k, v] of lista) {
      if (['tipo de documento', 'nro documento'].includes(etiq(k))) continue;
      await completar(k, v, 25000);
      await sleep(800);
    }
    // repaso: que no se haya borrado nada al recargarse las listas
    for (const [k, v] of lista) {
      const c = control(k);
      if (c && !yaTiene(c, v)) { poner(c, v); await sleep(1000); }
    }
  }

  async function pasoConfirmarOperacion(f) {
    const b = await esperar(() => buscarTexto('Confirmar')[0], 15000, 'el botón "CONFIRMAR"');
    await irAlPaso('confirmando');
    clic(b);
    log(`Fila ${estado.actual + 1}: CONFIRMAR (se crea la operación)`);
    await esperarOperacion(f);
  }

  async function esperarOperacion(f) {
    const op = await esperar(() => {
      if (enFormulario()) return numeroOperacion() || 'form';
      const t = textoPagina();
      const m = RE_OPERACION.exec(t);
      return m && /tr[aá]mites pendientes|agregar un tr[aá]mite/i.test(t) ? m[1] : null;
    }, 60000, 'la pantalla de la operación');
    if (op !== 'form') {
      f.operacion = op;
      log(`Fila ${estado.actual + 1}: operación ${op}`);
    }
    await irAlPaso('operacion_creada');
  }

  /** El "…" de la línea del trámite (AANI, …) en "Trámites pendientes". */
  function menuTramite(linea) {
    const tramite = norm(linea);
    const cands = [];
    for (const doc of documentos()) {
      for (const el of doc.querySelectorAll('span, div, td, b, strong, p, a, label')) {
        if (norm(textoDe(el)) === tramite && visible(el)) cands.push(el);
      }
    }
    for (const el of cands.filter((c) => !cands.some((o) => o !== c && c.contains(o)))) {
      const fila = el.closest('tr') || el.parentElement && el.parentElement.parentElement;
      if (!fila) continue;
      const ctl = [...fila.querySelectorAll('a, button, img, i, span, div, [role=button]')].filter((e) => visible(e) && !e.contains(el));
      const esPuntos = (e) => /^\(?(\.{3}|…|•••|⋯|···)\)?$/.test((textoDe(e) || '').trim());
      const puntos = ctl.find((e) => esPuntos(e) && !ctl.some((o) => o !== e && e.contains(o) && esPuntos(o)))
        || ctl.find((e) => /accion|opcion|menu|more|mas/i.test(`${e.title || ''} ${e.getAttribute('aria-label') || ''} ${e.className || ''}`));
      if (puntos) return puntos;
      const ult = ctl.filter((e) => e.matches('a, button, img, [role=button]'));
      if (ult.length) return ult[ult.length - 1];
    }
    return null;
  }

  async function pasoEjecutar(f) {
    if (enFormulario()) return;
    if (!f.operacion) { const op = numeroOperacion(); if (op) f.operacion = op; }
    const d = defTramite(tramiteDe(f));
    const m = await esperar(() => menuTramite(d.linea), 30000, `el "…" de la línea ${d.linea}`);
    // el panel tapa la columna del "(...)": lo achico mientras tanto, y paso el mouse por la fila como una persona
    achicado = true; render();
    try {
      const fila = m.closest('tr') || m.parentElement;
      try { fila.scrollIntoView({ block: 'center' }); } catch (e) { /* nada */ }
      await sleep(600);
      const win = m.ownerDocument.defaultView;
      for (const t of ['mouseover', 'mouseenter', 'mousemove']) fila.dispatchEvent(new win.MouseEvent(t, { bubbles: t !== 'mouseenter', view: win }));
      await sleep(300);
      clic(m);
      await sleep(500);
      await ejecutarDelMenu(d);
    } finally {
      achicado = false; render();
    }
    await esperar(enFormulario, 60000, `el formulario de ${d.nombre}`);
  }

  async function ejecutarDelMenu(d) {
    const ej = await esperar(() => buscarTexto('Ejecutar')[0], 10000, 'la opción "Ejecutar"');
    const link = ej.closest('a');
    if (link) link.removeAttribute('target'); // que abra en esta misma pestaña
    // el menú "(...)" de VUCE es una copia: la acción de verdad es una imagen oculta de la fila
    const conId = ej.closest('[data-k2btools-originalid]');
    const original = conId ? ej.ownerDocument.getElementById(conId.getAttribute('data-k2btools-originalid')) : null;
    await irAlPaso('formulario');
    // que VUCE abra el formulario en esta pestaña y no en una ventana nueva (Chrome la bloquearía)
    for (const doc of documentos()) doc.documentElement.setAttribute('data-elgonza-misma', '1');
    log(`Fila ${estado.actual + 1}: Ejecutar ${d.linea}`);
    clic(link || ej);
    const avanzo = () => saliendo || cedido || enFormulario();
    try { await esperar(avanzo, 8000, 'el formulario'); } catch (e) {
      if (e.message === 'DETENIDO') throw e;
      if (original) {
        log('El menú no respondió: aprieto la acción Ejecutar de la fila directamente');
        clic(original);
        try { await esperar(avanzo, 8000, 'el formulario'); } catch (e2) {
          if (e2.message === 'DETENIDO') throw e2;
          // última: que la página dispare la acción ella misma
          ej.ownerDocument.dispatchEvent(new CustomEvent('elgonza-clic', { detail: original.id }));
        }
      }
      // a veces VUCE sigue recién cuando se mueve la página
      for (let i = 0; i < 4 && !avanzo(); i++) {
        window.scrollBy(0, i % 2 ? -120 : 120);
        window.dispatchEvent(new Event('scroll'));
        await sleep(1500);
      }
    }
    if (!avanzo()) {
      // último recurso: que lo apriete una persona; la extensión sigue sola cuando aparece el formulario
      estado.aviso = `VUCE no reacciona a mi clic: apretá vos (...) → Ejecutar en la línea ${d.linea}. Sigo yo cuando se abra el formulario (en esta pestaña o en otra).`;
      log(estado.aviso);
      achicado = false; render();
      try { await esperar(avanzo, 300000, 'que se abra el formulario'); } finally { estado.aviso = ''; await guardar(); render(); }
    }
  }

  /**
   * Valores del formulario para una fila, en orden: columnas de la tabla primero, después
   * trámite < común < cliente < cliente del trámite < columnas extra. Cada uno: [clave, valor, opcional].
   * "opcional" = viene de la parte general del cliente o de lo común: si el trámite no tiene el campo, no es error.
   */
  function valoresFormulario(f) {
    const d = defTramite(tramiteDe(f));
    const c = defCliente(clienteDe(f));
    const comun = leerIni(estado.config.comun).formulario || [];
    const propio = c['formulario ' + norm(d.nombre)] || [];
    const columnas = [];
    for (const [nombre, campo] of d.columnas) {
      if (campo.trim().startsWith('@')) continue; // @ingreso, o un dato que se usa en una grilla (@frontera)
      columnas.push([campo, f.valores[nombre]]);
    }
    const ing = INGRESOS[f.ingreso];
    const tieneIngreso = d.columnas.some(([, campo]) => esIngreso(campo));
    const resto = mezclar(
      d.formulario.map(([k, v]) => [k, v]),
      comun.map(([k, v]) => [k, v, true]),
      (c.formulario || []).map(([k, v]) => [k, v, true]),
      propio,
    );
    const opcional = new Set(resto.filter((x) => x[2]).map((x) => etiq(x[0])));
    for (const [k] of [...d.formulario, ...propio]) opcional.delete(etiq(k));
    let lista = columnas.concat(resto.map(([k, v]) => [k, v]));
    if (tieneIngreso && ing) {
      lista = lista.filter(([k]) => !/punto de ingreso|identificacion del transporte/.test(etiq(k)));
      lista.push(['Punto de ingreso al País', ing.punto], ['Identificación del Transporte', ing.transporte]);
    }
    lista = mezclar(lista, Object.entries(f.extra || {}));
    return lista.map(([k, v]) => [k, v, opcional.has(etiq(k))]);
  }

  /** "Monto CIFF (U$S)" puede llamarse distinto: probar variantes. */
  function controlFlexible(clave) {
    const c = control(clave);
    if (c) return { c, clave };
    if (/^monto cif/.test(etiq(clave))) {
      for (const k of ['Monto CIF (U$S)', 'Monto CIFF', 'Monto CIF']) {
        const x = control(k); if (x) return { c: x, clave: k };
      }
      for (const lab of etiquetas('Monto CIF', null, true)) {
        const ctrls = [...lab.ownerDocument.querySelectorAll(SEL_CONTROL)];
        const sig = ctrls.find((x) => (lab.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) && visible(x));
        if (sig) return { c: sig, clave };
      }
    }
    return null;
  }


  /** La glosa que VUCE pone junto al NCM cuando se eligió de la lista (vacía si no). */
  function glosaNCM(dentro) {
    const sec = dentro || seccion('Identificación de la Partida');
    if (!sec) return '';
    const m = /glosa[ \t]*:?[ \t]*\n?[ \t]*([^\n]*)/i.exec(sec.innerText || '');
    const v = m ? m[1].trim() : '';
    return /:\s*$/.test(v) ? '' : v; // la etiqueta siguiente: la glosa está vacía
  }

  /** La sugerencia visible (debajo del campo) cuyo texto es el valor buscado. */
  function sugerencia(input, valor) {
    const doc = input.ownerDocument;
    const ri = input.getBoundingClientRect();
    const v = norm(valor);
    const cands = [...doc.querySelectorAll('li, div, span, td, tr, a, option, b, strong, p')].filter((el) => {
      if (el === input || el.contains(input) || !visible(el)) return false;
      const t = norm(el.tagName === 'OPTION' ? el.text : (el.innerText || el.textContent));
      if (!t.startsWith(v) || t.length > v.length + 80) return false;
      const r = el.getBoundingClientRect();
      return r.top >= ri.top + ri.height / 2 && r.top < ri.bottom + 300 && r.left < ri.right && r.right > ri.left;
    });
    return cands.filter((c) => !cands.some((o) => o !== c && c.contains(o)))[0] || null;
  }

  function tecla(el, key, keyCode) {
    const win = el.ownerDocument.defaultView;
    for (const t of ['keydown', 'keypress', 'keyup']) {
      el.dispatchEvent(new win.KeyboardEvent(t, { key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true }));
    }
  }

  /**
   * Campo con lista de sugerencias (como el NCM): hay que elegir de la lista, si no VUCE dice "Debe completar el campo".
   * Para el NCM se comprueba que apareció la Glosa; para otros, que la lista se cerró con el valor puesto.
   */
  async function asegurarSugerencia(clave, valor, dentro) {
    if (!valor) return true;
    const esNCM = etiq(partirClave(clave).campo) === 'ncm';
    const input = control(clave, dentro) || control(partirClave(clave).campo, dentro);
    if (!input) return false;
    const listo = esNCM ? () => glosaNCM(dentro) : () => !sugerencia(input, valor) && yaTiene(input, valor);
    if (esNCM && glosaNCM(dentro)) return true;
    for (let intento = 0; intento < 3 && (intento === 0 || !listo()); intento++) {
      if (detener) throw new Error('DETENIDO');
      const win = input.ownerDocument.defaultView;
      const setter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set;
      input.focus();
      disparar(input, 'focus', 'focusin');
      // escribirlo de nuevo como si se tipeara, para que aparezca la lista
      setter.call(input, String(valor).slice(0, -1));
      disparar(input, 'input');
      setter.call(input, String(valor));
      disparar(input, 'input');
      const ult = String(valor).slice(-1);
      tecla(input, ult, ult.charCodeAt(0));
      let sug = null;
      // a veces VUCE elige solo (una única coincidencia) y la lista ni se ve: no esperar de más
      try { sug = await esperar(() => (esNCM && listo() ? 'listo' : sugerencia(input, valor)), 4000, `la sugerencia de "${clave}"`); } catch (e) {
        if (e.message === 'DETENIDO') throw e;
      }
      if (sug === 'listo') break;
      if (sug) {
        if (sug.tagName === 'OPTION') {
          const sel = sug.parentElement.closest('select');
          if (sel) { sel.value = sug.value; disparar(sel, 'change'); }
        }
        const op = { bubbles: true, cancelable: true, view: win };
        sug.dispatchEvent(new win.MouseEvent('mouseover', op));
        sug.dispatchEvent(new win.MouseEvent('mousedown', op));
        sug.dispatchEvent(new win.MouseEvent('mouseup', op));
        sug.dispatchEvent(new win.MouseEvent('click', op));
      } else {
        // sin lista a la vista: flecha abajo + Enter
        log(`No vi la lista de sugerencias de "${partirClave(clave).campo}": pruebo con flecha abajo + Enter`);
        tecla(input, 'ArrowDown', 40);
        await sleep(400);
        tecla(input, 'Enter', 13);
      }
      try { await esperar(listo, 6000, `el valor elegido en "${clave}"`); } catch (e) {
        if (e.message === 'DETENIDO') throw e;
        disparar(input, 'change', 'blur', 'focusout');
        await sleep(1500);
      }
    }
    if (esNCM && glosaNCM(dentro)) log(`NCM ${valor}: ${glosaNCM(dentro).slice(0, 80)}`);
    return !!listo();
  }

  // ---------------------------------------------------------------- borrador del DUA (PDF)

  /** Texto de un PDF, línea por línea (en el orden de la hoja), con pdf.js. */
  async function textoPdf(buf) {
    const lib = globalThis.pdfjsLib;
    if (!lib) throw new Error('no está cargado el lector de PDF (lib/pdf.min.js)');
    const pdf = await lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    const lineas = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const pag = await pdf.getPage(p);
      const tc = await pag.getTextContent();
      const filas = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const x = it.transform[4]; const y = it.transform[5];
        let f = filas.find((r) => Math.abs(r.y - y) < 2.5);
        if (!f) { f = { y, items: [] }; filas.push(f); }
        f.items.push({ x, w: it.width || 0, s: it.str });
      }
      filas.sort((a, b) => b.y - a.y);
      for (const f of filas) {
        f.items.sort((a, b) => a.x - b.x);
        let txt = ''; let fin = null;
        for (const it of f.items) {
          if (fin !== null) txt += it.x - fin > 6 ? '   ' : (it.x - fin > 0.8 ? ' ' : '');
          txt += it.s;
          fin = it.x + it.w;
        }
        lineas.push(txt);
      }
    }
    return lineas.join('\n');
  }

  const numBorrador = (s) => {
    const n = parseFloat(numero(String(s || '').trim()));
    return Number.isFinite(n) ? String(Math.round(n * 1000) / 1000) : '';
  };

  /** Lee del texto del borrador: carpeta, RUT e importador, y cada ítem (NCM, descripción, cantidad, unidad, CIF). */
  function parsearBorrador(texto) {
    const lineas = texto.replace(/\r/g, '').split('\n')
      // fuera los encabezados de cada hoja
      .filter((l) => !/Borrador D\.U\.A\.|Ref\.Cli\.:|^\s*-{20,}\s*$/.test(l));
    const todo = lineas.join('\n');
    const r = { carpeta: '', rut: '', importador: '', items: [] };
    const mc = /Correlativo:\s*(\d+)/.exec(texto) || /Carpeta\s*:\s*(\d+)/.exec(texto);
    if (mc) r.carpeta = mc[1];
    const mi = /Importador\.?\s*:.*?R\.?U\.?T\.?\s*(\d{12})\s+(.+?)(?:\s{2,}|$)/m.exec(todo);
    if (mi) { r.rut = mi[1]; r.importador = mi[2].trim(); }
    const mt = /Totales:\s*CIF U\$S:\s*([\d.,]+)/.exec(todo);
    if (mt) r.cifTotal = numBorrador(mt[1]);
    // bloques de ítems: "  1   9018.39.10.00 ..."
    const inicios = [];
    lineas.forEach((l, i) => { if (/^\s*\d{1,3}\s+\d{4}\.\d{2}\.\d{2}\.\d{2}\b/.test(l)) inicios.push(i); });
    inicios.forEach((ini, k) => {
      const bloque = lineas.slice(ini, k + 1 < inicios.length ? inicios[k + 1] : lineas.length);
      const b = bloque.join('\n');
      const m0 = /^\s*(\d{1,3})\s+(\d{4})\.(\d{2})\.(\d{2})\.(\d{2})/.exec(bloque[0]);
      const it = { n: m0[1], ncm: m0[2] + m0[3] + m0[4] + m0[5], desc: '', cant: '', unidad: '', cif: '', inch: false, usar: true };
      const cc = /Cant\.\s*Comercial:\s*(\d{3})\s+(.+?)\s+([\d.,]+)\s*$/m.exec(b);
      if (cc) { it.unidad = cc[2].trim(); it.cant = numBorrador(cc[3]); }
      const cif = /CIF U\$S:\s*([\d.,]+)/.exec(b);
      if (cif) it.cif = numBorrador(cif[1]);
      const di = bloque.findIndex((l) => /Descripci[oó]n:/.test(l));
      if (di >= 0) {
        const partes = [bloque[di].replace(/^.*Descripci[oó]n:\s*/, '')];
        for (let j = di + 1; j < bloque.length; j++) {
          const l = bloque[j].trim();
          if (!l || /^It:/.test(l) || /^[A-Z][\w. ]{1,20}:/.test(l)) break;
          partes.push(l);
        }
        it.desc = partes.join(' ').replace(/\s+/g, ' ').replace(/[\s.\-]+$/, '').trim();
      }
      it.inch = /Cert:\s*INCH\b/.test(b);
      const certs = [...b.matchAll(/Cert:\s*([A-Z0-9]{3,5})\b/g)].map((m) => m[1]);
      it.certs = [...new Set(certs)];
      r.items.push(it);
    });
    return r;
  }

  /** Completa los campos de la lista (una o varias vueltas, porque algunas listas recargan otras). */
  async function completarLista(lista, dentro) {
    const noEncontrados = [];
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      noEncontrados.length = 0;
      let cambios = 0;
      for (const [k, v, opcional] of lista) {
        if (detener) throw new Error('DETENIDO');
        if (v === '' || v == null) continue;
        const c = dentro ? control(k, dentro) || control(partirClave(k).campo, dentro) : (controlFlexible(k) || {}).c;
        if (!c) { if (!opcional) noEncontrados.push(k); continue; }
        if (c.tagName === 'SELECT' && !opcion(c, v)) {
          try { await esperar(() => opcion(c, v), 8000, k); } catch (e) {
            if (e.message === 'DETENIDO') throw e;
            noEncontrados.push(`${k} (no hay la opción "${[].concat(v)[0]}")`); continue;
          }
        }
        if (!yaTiene(c, v)) {
          poner(c, v);
          cambios++;
          await sleep(c.tagName === 'SELECT' ? 1200 : 250);
        }
      }
      if (!cambios) break;
      await sleep(1500);
    }
    return noEncontrados;
  }

  /** La ventana "Item" abierta (la que tiene NCM, Cantidad… y Cancelar). */
  function ventanaItem(d) {
    const campos = d.items.map(([, campo]) => campo);
    for (const canc of buscarTexto('Cancelar')) {
      for (let p = canc.parentElement, i = 0; p && i < 12; p = p.parentElement, i++) {
        if (p.querySelectorAll(SEL_CONTROL).length < 3) continue;
        const ok = campos.filter((c) => etiquetas(c, p).length).length;
        if (ok >= Math.min(3, campos.length)) return p;
      }
    }
    return null;
  }

  /** Cuántas filas de la tabla de ítems ya tienen este NCM. */
  function filasConNCM(ncm) {
    let n = 0;
    for (const doc of documentos()) {
      for (const tr of doc.querySelectorAll('tr')) {
        if (!visible(tr)) continue;
        if ([...tr.children].some((td) => (td.innerText || td.textContent || '').trim() === ncm)) n++;
      }
    }
    return n;
  }

  function totalCIF() {
    const t = textoJunto('Total valor CIF');
    const n = parseFloat(String(t).replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  async function pasoFormularioBorrador(f, d, lista) {
    // 1) los datos de arriba (cliente, despachante, giro…)
    const noEncontrados = await completarLista(lista);
    // 2) los ítems, uno por uno con "+ Agregar"
    const usar = (f.items || []).filter((it) => it.usar);
    const vistos = {};
    for (const it of usar) {
      if (detener) throw new Error('DETENIDO');
      vistos[it.ncm] = (vistos[it.ncm] || 0) + 1;
      if (filasConNCM(it.ncm) >= vistos[it.ncm]) { log(`Ítem ${it.n} (${it.ncm}) ya está cargado.`); continue; }
      const ag = await esperar(() => buscarTexto('+ Agregar')[0] || buscarTexto('Agregar')[0], 15000, 'el "+ Agregar" de los ítems');
      clic(ag);
      const v = await esperar(() => ventanaItem(d), 20000, 'la ventana "Item"');
      await sleep(600);
      const dato = { ncm: it.ncm, descripcion: it.desc, cantidad: it.cant, unidad: unidadVUCE(d, it.unidad), cif: it.cif };
      const valores = d.items.map(([k, campo]) => [campo, dato[etiq(k).replace(/\s/g, '')] != null ? dato[etiq(k).replace(/\s/g, '')] : '']);
      const campoNCM = (d.items.find(([k]) => etiq(k) === 'ncm') || [])[1];
      // el NCM primero, eligiéndolo de la lista
      if (campoNCM && !(await asegurarSugerencia(campoNCM, it.ncm, v))) {
        noEncontrados.push(`ítem ${it.n}: NCM ${it.ncm} (elegilo de la lista)`);
      }
      const faltan = await completarLista(valores.filter(([c]) => c !== campoNCM).concat(d.formItem), v);
      faltan.forEach((x) => noEncontrados.push(`ítem ${it.n}: ${x}`));
      const g = await esperar(() => buscarTexto('Guardar').filter((e) => v.contains(e))[0], 10000, 'el "Guardar" de la ventana "Item"');
      clic(g.closest('a, button') || g);
      try {
        await esperar(() => !ventanaItem(d), 15000, 'que se cierre la ventana "Item"');
      } catch (e) {
        if (e.message === 'DETENIDO') throw e;
        const resp = await preguntar(`La ventana "Item" del ítem ${it.n} (${it.ncm} · ${it.desc}) no se cerró: revisala, `
          + 'apretá GUARDAR en la ventana y después Continuar (o Saltear esta para no enviar).');
        if (resp === 'detener') throw new Error('DETENIDO');
        if (resp !== 'continuar') throw new Error('SALTEADO');
        estado.pausa = null;
      }
      log(`Ítem ${it.n}: ${it.ncm} · ${it.desc} · ${it.cant} ${it.unidad} · CIF ${it.cif}`);
      await sleep(1000);
    }
    // 3) el total CIF tiene que dar la suma de los ítems
    const suma = Math.round(usar.reduce((a, it) => a + (parseFloat(it.cif) || 0), 0) * 100) / 100;
    const tot = totalCIF();
    if (tot !== null && Math.abs(tot - suma) > 0.011) noEncontrados.push(`el Total valor CIF de VUCE (${tot}) no da la suma de los ítems (${suma})`);
    return { producto: f.producto, conProducto: false, noEncontrados };
  }

  // ---------------------------------------------------------------- grillas con "+ Agregar" (ICAR…)

  /**
   * [Grilla <título>] del trámite (o del cliente, que la reemplaza entera):
   *   Campos = los campos de la ventana que cambian en cada fila (separados por ;)
   *   Filas = M13, M14, …   (o una línea "Fila = valor ; valor" por fila). "@columna" = el dato de la tabla.
   *   Espera = un dato que VUCE completa solo después del primer campo (p. ej. Denominación)
   *   el resto = valores fijos para todas las filas.
   */
  function grillasDe(f, d) {
    const c = defCliente(clienteDe(f));
    const variable = (v) => {
      const t = String(v).trim();
      if (!t.startsWith('@')) return t;
      const col = d.columnas.find(([n, campo]) => norm(campo) === norm(t) || norm('@' + n) === norm(t));
      return col ? String(f.valores[col[0]] || '') : '';
    };
    return d.grillas.map(([k, lista]) => {
      const propia = c[k] || lista;
      const t = k.replace(/^grilla /, '');
      const g = { titulo: t.charAt(0).toUpperCase() + t.slice(1), campos: [], filas: [], espera: '', fijos: [] };
      for (const [kk, v] of propia) {
        const n = etiq(kk);
        if (n === 'campos' || n === 'campo') g.campos = v.split(/;|,/).map((x) => x.trim()).filter(Boolean);
        else if (n === 'filas') g.filas.push(...v.split(',').map((x) => [x.trim()]).filter((x) => x[0]));
        else if (n === 'fila') g.filas.push(v.split(';').map((x) => x.trim()));
        else if (n === 'espera') g.espera = v;
        else g.fijos.push([kk, v]);
      }
      g.filas = g.filas.map((fila) => fila.map(variable)).filter((fila) => fila[0]);
      return g;
    });
  }

  /** El título de la grilla y su "+ Agregar" (el primero que viene después del título). */
  function agregarDe(titulo, campo) {
    const n = norm(titulo);
    const nc = campo ? etiq(campo) : '';
    for (const doc of documentos()) {
      const cands = [...doc.querySelectorAll('legend, h1, h2, h3, h4, h5, h6, p, span, div, td, a, label, b, strong, font, caption, button')]
        .filter((el) => !el.closest('.modal, [role=dialog]') || visible(el));
      const limpio = (el) => norm(el.textContent).replace(/^[^a-z0-9¿]+/, '').replace(/[^a-z0-9?)]+$/, '');
      const tit = cands.find((el) => limpio(el) === n && visible(el))
        || cands.find((el) => { const t = limpio(el); return t.includes(n) && t.length <= n.length + 12 && visible(el); })
        // o por el título de la columna (PUNTO DE INGRESO AL PAÍS, N° DEPOSITO HABILITADO)
        || (nc && [...doc.querySelectorAll('th')].find((el) => etiq(el.textContent) === nc && visible(el)));
      if (!tit) continue;
      const ag = [...doc.querySelectorAll('a, button, span, input[type=button]')].find((el) => /^\+?\s*agregar$/.test(norm(textoDe(el)))
        && visible(el) && (tit.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && !el.querySelector('a, button'));
      if (ag) return { tit, ag };
    }
    return null;
  }

  /** ¿La grilla ya tiene una fila con este valor? (texto de celda, valor de un campo u opción elegida) */
  function filaEnGrilla(titulo, valor, campo) {
    const g = agregarDe(titulo, campo);
    if (!g) return false;
    const entre = (el) => (g.tit.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
      && (el.compareDocumentPosition(g.ag) & Node.DOCUMENT_POSITION_FOLLOWING);
    const v = norm(valor);
    for (const el of g.tit.ownerDocument.querySelectorAll('td, input, select')) {
      if (!entre(el) || !visible(el)) continue;
      const t = el.tagName === 'TD' ? (el.querySelector(SEL_CONTROL) ? '' : el.innerText) : valorActual(el);
      if (norm(t) === v) return true;
    }
    return false;
  }

  /** La ventana abierta que tiene la etiqueta `campo` y un botón Cancelar. */
  function ventanaCon(campo) {
    for (const canc of buscarTexto('Cancelar')) {
      for (let p = canc.parentElement, i = 0; p && i < 12; p = p.parentElement, i++) {
        if ([...p.querySelectorAll('a, button, input[type=button], input[type=submit]')].some((b) => norm(textoDe(b)) === 'enviar')) break; // ya es la página
        if (etiquetas(campo, p).length) return p;
      }
    }
    return null;
  }

  /** El texto que VUCE muestra junto a una etiqueta dentro de una ventana ("Denominación: FORMADOS DE…"). */
  function textoEnVentana(dentro, etiqueta) {
    const porDom = textoJunto(etiqueta, dentro);
    if (porDom) return porDom;
    const sin = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const t = sin(dentro.innerText || '');
    const e = sin(etiqueta).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(`(?:^|\\n)[ \\t]*${e}[ \\t]*\\*?[ \\t]*:?[ \\t]*\\n*[ \\t]*([^\\n]*)`, 'i').exec(t);
    const v = m ? m[1].trim() : '';
    return /:\s*$/.test(v) ? '' : v;
  }

  async function cargarGrilla(g, noEncontrados) {
    for (const fila of g.filas) {
      if (detener) throw new Error('DETENIDO');
      const nombre = `${g.titulo} ${fila[0]}`;
      if (filaEnGrilla(g.titulo, fila[0], g.campos[0])) { log(`${nombre}: ya está.`); continue; }
      const a = agregarDe(g.titulo, g.campos[0]);
      if (!a) { noEncontrados.push(`la grilla "${g.titulo}"`); return; }
      clic(a.ag);
      let v;
      try { v = await esperar(() => ventanaCon(g.campos[0]), 20000, `la ventana de ${g.titulo}`); } catch (e) {
        if (e.message === 'DETENIDO') throw e;
        noEncontrados.push(`${nombre} (no se abrió la ventana)`); continue;
      }
      await sleep(600);
      // el primer campo solo: VUCE trae los datos con él
      const primero = await completarLista([[g.campos[0], fila[0]]], v);
      let bien = !primero.length;
      if (bien && g.espera) {
        try { await esperar(() => textoEnVentana(v, g.espera), 8000, g.espera); } catch (e) {
          if (e.message === 'DETENIDO') throw e;
          const c = control(g.campos[0], v);
          const sug = c && sugerencia(c, fila[0]);
          if (sug) clic(sug);
          else if (c) { c.focus(); tecla(c, 'Tab', 9); disparar(c, 'change', 'blur', 'focusout'); }
          try { await esperar(() => textoEnVentana(v, g.espera), 8000, g.espera); } catch (e2) {
            if (e2.message === 'DETENIDO') throw e2;
            log(`${nombre}: no vi "${g.espera}" en la ventana; sigo igual`);
          }
        }
      }
      if (bien) {
        const resto = g.campos.slice(1).map((c, i) => [c, fila[i + 1] || '']).filter(([, x]) => x).concat(g.fijos);
        const faltan = await completarLista(resto, v);
        if (faltan.length) { bien = false; faltan.forEach((x) => noEncontrados.push(`${nombre}: ${x}`)); }
      }
      const visto = g.espera ? textoEnVentana(v, g.espera) : '';
      if (bien) {
        const gu = buscarTexto('Guardar').filter((e) => v.contains(e))[0];
        if (gu) clic(gu.closest('a, button') || gu);
        try { await esperar(() => !ventanaCon(g.campos[0]), 10000, 'que se cierre la ventana'); } catch (e) {
          if (e.message === 'DETENIDO') throw e;
          bien = false;
        }
      }
      if (!bien) {
        const resp = await preguntar(`La ventana de ${g.titulo} para "${fila[0]}" no quedó bien`
          + `${g.espera ? ` (VUCE tiene que mostrar ${g.espera})` : ''}: completala vos, apretá GUARDAR en la ventana `
          + 'y después Continuar (o Saltear esta para no enviar).');
        if (resp === 'detener') throw new Error('DETENIDO');
        if (resp !== 'continuar') throw new Error('SALTEADO');
        estado.pausa = null;
      }
      log(`${nombre}${visto ? ': ' + visto.slice(0, 60) : ''}`);
      await sleep(800);
    }
  }

  async function pasoFormularioGrillas(f, d, lista) {
    await completarLista(lista);
    const noEncontrados = [];
    for (const g of grillasDe(f, d)) await cargarGrilla(g, noEncontrados);
    // de nuevo los campos sueltos: algunos aparecen recién después de las grillas
    noEncontrados.unshift(...(await completarLista(lista)));
    return { producto: f.producto, conProducto: false, noEncontrados };
  }

  /** La opción de "Unidad comercial" para la unidad del borrador, según [Unidades] del trámite. */
  function unidadVUCE(d, unidad) {
    const u = (d.unidades.find(([k]) => norm(k) === norm(unidad)) || [])[1];
    return u ? [u, unidad] : unidad;
  }

  /** Arma las filas de trabajo (una por borrador) a partir de los PDF elegidos. */
  async function leerBorradores(files) {
    const d = defTramite(estado.tramite);
    const filas = [];
    for (const file of files) {
      const r = { cliente: '', tramite: d.nombre, valores: {}, ingreso: '', extra: {}, items: [], estado: 'pendiente', operacion: '', producto: '', detalle: '' };
      try {
        const b = parsearBorrador(await textoPdf(await file.arrayBuffer()));
        if (!b.items.length) throw new Error('no encontré ítems en el PDF');
        const conCert = d.certificado ? b.items.filter((it) => (it.certs || []).includes(d.certificado.toUpperCase())) : [];
        for (const it of b.items) it.usar = conCert.length ? conCert.includes(it) : true;
        r.items = b.items;
        r.valores = { Carpeta: b.carpeta || file.name, RUT: b.rut, Importador: b.importador };
        r.cifTotal = b.cifTotal;
        r.cliente = buscarCliente(b.rut);
        if (!r.cliente) {
          r.estado = 'error';
          r.detalle = `El cliente RUT ${b.rut} (${b.importador}) no está configurado: agregalo con Configurar → + Cliente`;
        }
      } catch (e) {
        r.valores = { Carpeta: file.name };
        r.estado = 'error';
        r.detalle = 'No pude leer el borrador: ' + e.message;
      }
      actualizarResumen(r);
      filas.push(r);
    }
    return filas;
  }

  /** Lo que va a la planilla para una fila de borrador: ítems elegidos y CIF. */
  function actualizarResumen(f) {
    if (!f.items) return;
    const usar = f.items.filter((it) => it.usar);
    f.valores['Ítems'] = usar.map((it) => it.n).join(', ');
    f.valores['NCM'] = usar.map((it) => it.ncm).join(', ');
    f.valores['CIF'] = String(Math.round(usar.reduce((a, it) => a + (parseFloat(it.cif) || 0), 0) * 100) / 100);
    f.producto = usar.map((it) => it.desc).join(' / ');
    if (f.estado === 'pendiente' && !usar.length) { f.estado = 'error'; f.detalle = 'No hay ítems marcados para cargar'; }
    if (f.estado === 'error' && usar.length && f.detalle === 'No hay ítems marcados para cargar') { f.estado = 'pendiente'; f.detalle = ''; }
  }

  async function pasoFormulario(f) {
    const d = defTramite(tramiteDe(f));
    await esperar(enFormulario, 60000, `el formulario de ${d.nombre}`);
    if (!f.operacion) f.operacion = numeroOperacion();
    await sleep(1000);
    const lista = valoresFormulario(f);
    if (d.borrador) return pasoFormularioBorrador(f, d, lista);
    if (d.grillas.length) return pasoFormularioGrillas(f, d, lista);
    // 1) la primera columna sola (p. ej. el registro: VUCE busca el producto con él)
    const primera = lista[0];
    if (primera) {
      const c1 = await esperar(() => controlFlexible(primera[0]), 20000, `el campo "${primera[0]}"`);
      if (!yaTiene(c1.c, primera[1])) poner(c1.c, primera[1]);
    }
    let producto = '';
    if (d.producto) {
      try {
        producto = await esperar(() => {
          const t = textoJunto(d.producto) || textoJunto(partirClave(d.producto).campo);
          return t && !/^\(|^recuerde/i.test(t) ? t : null;
        }, 25000, `"${d.producto}"`);
      } catch (e) {
        if (e.message === 'DETENIDO') throw e;
      }
      log(`Fila ${estado.actual + 1}: ${primera ? primera[1] : ''} → ${producto || '(VUCE no mostró ' + partirClave(d.producto).campo + ')'}`);
    }
    f.producto = producto;
    await guardar();

    const noEncontrados = [];
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      noEncontrados.length = 0;
      let cambios = 0;
      for (const [k, v, opcional] of lista) {
        if (detener) throw new Error('DETENIDO');
        if (v === '' || v == null) continue;
        const r = controlFlexible(k);
        if (!r) { if (!opcional) noEncontrados.push(k); continue; }
        if (r.c.tagName === 'SELECT' && !opcion(r.c, v)) {
          // puede que la lista se esté cargando
          try { await esperar(() => opcion(r.c, v), 8000, k); } catch (e) {
            if (e.message === 'DETENIDO') throw e;
            noEncontrados.push(`${k} (no hay la opción "${[].concat(v)[0]}")`); continue;
          }
        }
        if (!yaTiene(r.c, v)) {
          poner(r.c, v);
          cambios++;
          await sleep(r.c.tagName === 'SELECT' ? 1200 : 250);
        }
      }
      if (!cambios) break;
      await sleep(1500);
    }
    for (const s of d.sugerencias) {
      const item = lista.find(([k]) => etiq(k) === etiq(s) || etiq(partirClave(k).campo) === etiq(partirClave(s).campo));
      if (item && item[1] && controlFlexible(item[0]) && !(await asegurarSugerencia(item[0], item[1]))) {
        noEncontrados.push(`${partirClave(item[0]).campo} (elegí el valor de la lista que aparece debajo del campo)`);
      }
    }
    return { producto, conProducto: !!d.producto, noEncontrados };
  }

  function preguntar(texto) {
    estado.pausa = texto;
    guardar();
    render();
    return new Promise((res) => { respuestaPausa = res; });
  }

  async function pasoEnviar(f) {
    const b = await esperar(() => buscarTexto('Enviar')[0], 15000, 'el botón "ENVIAR"');
    const vieja = cajaErrores();
    if (vieja) vieja.setAttribute('data-elgonza-vista', norm(vieja.innerText));
    await irAlPaso('enviado');
    clic(b.closest('a, button') || b);
    log(`Fila ${estado.actual + 1}: ENVIAR`);
    return esperarResultado(f);
  }

  /** Después de ENVIAR: 'ok' si el formulario se fue, o el texto de los errores si VUCE lo rechazó. */
  async function esperarResultado(f, recargada) {
    const fin = Date.now() + 120000;
    let sinCambio = 0;
    for (;;) {
      if (detener) throw new Error('DETENIDO');
      await sleep(700);
      const caja = cajaErrores();
      const nueva = caja && (recargada || caja.getAttribute('data-elgonza-vista') !== norm(caja.innerText));
      if (nueva && enFormulario()) return { errores: caja.innerText.replace(/\n+/g, ' · ').replace(/\s+/g, ' ').trim() };
      if (!enFormulario()) {
        await sleep(1500);
        if (!enFormulario()) return { ok: true };
      }
      if (recargada && enFormulario() && ++sinCambio > 20) return { errores: 'VUCE volvió a mostrar el formulario sin decir por qué' };
      if (Date.now() > fin) throw new Error('VUCE no respondió al ENVIAR');
    }
  }

  async function procesar(i) {
    const f = estado.filas[i];
    if (estado.paso === 'inicio') {
      await pasoInicio(f);
      await irAlPaso('datos_operacion');
    }
    if (estado.paso === 'datos_operacion') {
      if (!enInicioOperacion()) { await irAlPaso('inicio'); return procesar(i); }
      await pasoOperacion(f);
      await pasoConfirmarOperacion(f);
    }
    if (estado.paso === 'confirmando') await esperarOperacion(f);
    if (estado.paso === 'operacion_creada') await pasoEjecutar(f);
    if (estado.paso === 'formulario') {
      const r = await pasoFormulario(f);
      await irAlPaso('pausa');
      const avisos = [];
      if (r.conProducto && !r.producto) avisos.push('VUCE no mostró el producto: revisá el primer dato de la fila.');
      if (r.noEncontrados.length) avisos.push('No encontré: ' + r.noEncontrados.join(', ') + '.');
      if (avisos.length || estado.pausarAntes) {
        const resp = await preguntar(`Operación ${f.operacion || '?'} · ${tramiteDe(f)} · ${clienteDe(f)} · ${r.producto || Object.values(f.valores)[0] || ''}: `
          + (avisos.length ? avisos.join(' ') + ' Completalo a mano si hace falta y ' : 'revisá el formulario y ')
          + 'apretá Continuar para ENVIAR.');
        if (resp === 'detener') throw new Error('DETENIDO');
        if (resp !== 'continuar') throw new Error('SALTEADO');
      }
    }
    if (estado.paso === 'pausa') {
      estado.pausa = null;
      for (;;) {
        const r = await pasoEnviar(f);
        if (r.ok) break;
        await irAlPaso('pausa');
        log(`Fila ${i + 1}: VUCE rechazó el envío: ${r.errores}`);
        const resp = await preguntar(`VUCE no aceptó el formulario: ${r.errores}. Corregilo en la pantalla y apretá Continuar para volver a ENVIAR.`);
        if (resp === 'detener') throw new Error('DETENIDO');
        if (resp !== 'continuar') throw new Error('SALTEADO');
        estado.pausa = null;
      }
      await terminarFila(f);
    }
    if (estado.paso === 'enviado') {
      const r = await esperarResultado(f, true);
      if (r.errores) {
        await irAlPaso('pausa');
        const resp = await preguntar(`VUCE no aceptó el formulario: ${r.errores}. Corregilo y apretá Continuar para volver a ENVIAR.`);
        if (resp === 'detener') throw new Error('DETENIDO');
        if (resp !== 'continuar') throw new Error('SALTEADO');
        estado.pausa = null;
        return procesar(i);
      }
      await terminarFila(f);
    }
  }

  async function terminarFila(f) {
    f.estado = 'ok';
    f.detalle = '';
    log(`Fila ${estado.actual + 1}: enviada · operación ${f.operacion} · ${f.producto}`);
    await irAlPaso('hecho');
  }

  async function correr(robar) {
    if (ejecutando || cedido) return;
    ejecutando = true;
    detener = false;
    try {
      if (!(await tomarLock(15000, robar))) { log('Hay otra pestaña de VUCE trabajando; sigo ahí.'); return; }
      while (estado.corriendo) {
        let i = estado.actual;
        if (i < 0 || !estado.filas[i] || estado.filas[i].estado !== 'pendiente') {
          i = estado.filas.findIndex((x) => x.estado === 'pendiente');
          if (i < 0) break;
          estado.actual = i;
          estado.paso = 'inicio';
          estado.intentos = 0;
          await guardar();
        }
        const f = estado.filas[i];
        try {
          await procesar(i);
        } catch (e) {
          if (e.message === 'DETENIDO') break;
          const conOp = f.operacion ? `La operación ${f.operacion} quedó creada: completala o anulala en VUCE. ` : '';
          if (e.message === 'SALTEADO') {
            f.estado = 'error'; f.detalle = conOp + 'Salteada por el usuario (no se envió)';
          } else if (estado.paso === 'enviado') {
            f.estado = 'revisar'; f.detalle = 'Se apretó ENVIAR pero no pude confirmar el resultado: ' + e.message;
          } else {
            f.estado = 'error'; f.detalle = conOp + 'No se envió. ' + e.message;
          }
          log(`Fila ${i + 1}: ${f.detalle}`);
        }
        estado.pausa = null;
        estado.actual = -1;
        await guardar();
        render();
        if (!estado.corriendo || !estado.filas.some((x) => x.estado === 'pendiente')) break;
        // a la página de inicio para la siguiente fila
        await sleep(1000);
        if (!botonIniciar()) {
          estado.intentos = 0;
          await guardar();
          location.href = estado.urlInicio || URL_INICIO;
          await sleep(30000);
        }
      }
    } finally {
      ejecutando = false;
      if (cedido) return; // eslint-disable-line no-unsafe-finally
      if (!detener && estado.corriendo && !estado.filas.some((x) => x.estado === 'pendiente')) {
        const ok = estado.filas.filter((x) => x.estado === 'ok').length;
        log(`Terminado: ${ok} de ${estado.filas.length} enviada(s).`);
        estado.corriendo = false;
      }
      if (detener) estado.corriendo = false;
      estado.pausa = null;
      await guardar();
      await soltarLock();
      render();
    }
  }

  /** Al cargar la página: si había un proceso en marcha, seguirlo. */
  async function reanudar() {
    estado.aviso = '';
    if (!estado.corriendo) return;
    const f = estado.filas[estado.actual];
    if (f && f.estado === 'pendiente' && estado.paso === 'datos_operacion' && !enInicioOperacion()) estado.paso = 'inicio';
    if (f && f.estado === 'pendiente' && estado.paso === 'pausa') estado.paso = enFormulario() ? 'formulario' : 'operacion_creada';
    estado.pausa = null;
    // "Ejecutar" puede abrir el formulario en una pestaña nueva: si es esta, se queda con el trabajo
    let robar = false;
    if (f && f.estado === 'pendiente' && estado.paso === 'formulario') {
      try { robar = !!(await esperar(enFormulario, 20000, 'el formulario')); } catch (e) { robar = false; }
    }
    await guardar();
    log(robar ? 'Se abrió el formulario en esta pestaña: sigo acá…' : 'Sigo con el proceso…');
    await sleep(1500);
    correr(robar);
  }

  // ---------------------------------------------------------------- resultados

  /** Nombres de las columnas de datos de todas las filas, en orden. */
  function columnasDatos() {
    const res = [];
    for (const f of estado.filas) for (const k of Object.keys(f.valores || {})) if (!res.includes(k)) res.push(k);
    return res;
  }

  function filasResultado() {
    const cols = columnasDatos();
    const cab = ['Operación', 'Producto', 'Cliente', 'Trámite', ...cols, 'Observación'];
    return [cab].concat(estado.filas.map((f) => [
      f.operacion || '', f.producto || '', clienteDe(f), tramiteDe(f),
      ...cols.map((k) => (f.valores[k] == null ? '' : f.valores[k])),
      f.estado === 'ok' ? '' : f.estado === 'pendiente' ? 'Pendiente' : f.detalle,
    ]));
  }

  function descargarPlanilla() {
    if (!estado.filas.length) return;
    const n = columnasDatos().length;
    const aoa = filasResultado().map((r, i) => (i ? r.map((c, j) => (j >= 4 && j < 4 + n && c !== '' && /^-?\d+(\.\d+)?$/.test(String(c)) && String(c).length < 12 ? +c : c)) : r));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 12 }, { wch: 34 }, { wch: 18 }, { wch: 8 }, ...Array(n).fill({ wch: 12 }), { wch: 60 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'VUCE');
    const d = new Date();
    const p = (x) => String(x).padStart(2, '0');
    const t = [...new Set(estado.filas.map(tramiteDe))].join('_').replace(/[^\w-]+/g, '');
    const nombre = `vuce_${t || 'tramites'}_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.xlsx`;
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    bajar(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nombre);
  }

  function bajar(blob, nombre) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function copiar() {
    const txt = filasResultado().map((f) => f.join('\t')).join('\n');
    try { await navigator.clipboard.writeText(txt); log('Copiado: pegalo en Excel.'); } catch (e) { alert(txt); }
  }

  function diagnostico() {
    const partes = documentos().map((doc, i) => {
      let url = '';
      try { url = doc.location.href; } catch (e) { /* nada */ }
      return `<!-- ===== documento ${i}: ${url} ===== -->\n${doc.documentElement.outerHTML}`;
    });
    partes.unshift(`<!-- log:\n${estado.log.join('\n').replace(/--/g, '- -')}\n-->`);
    bajar(new Blob([partes.join('\n\n')], { type: 'text/html' }), 'diagnostico_vuce.html');
  }

  // ---------------------------------------------------------------- panel

  let panelHost = null;
  let raiz = null;
  let abierto = false;
  let achicado = false; // panel escondido un momento para no tapar VUCE
  let verFijos = false;
  let simples = {}; // lo escrito en la carga simple, por columna

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: Segoe UI, Arial, sans-serif; }
    .fab { position: fixed; right: 18px; bottom: 18px; z-index: 2147483647; background: #1b4f8a; color: #fff;
      border: 0; border-radius: 22px; padding: 10px 16px; font-size: 14px; font-weight: 600; cursor: pointer;
      box-shadow: 0 3px 10px rgba(0,0,0,.3); }
    .panel { position: fixed; right: 18px; bottom: 70px; z-index: 2147483647; width: 560px; max-height: 82vh;
      display: flex; flex-direction: column; background: #fff; color: #222; border: 1px solid #b8c4d4; border-radius: 8px;
      box-shadow: 0 6px 24px rgba(0,0,0,.25); font-size: 13px; }
    .cab { background: #1b4f8a; color: #fff; padding: 8px 12px; font-weight: 600; display: flex; justify-content: space-between;
      border-radius: 8px 8px 0 0; }
    .cab button { background: none; border: 0; color: #fff; font-size: 16px; cursor: pointer; }
    .cuerpo { padding: 10px 12px; overflow: auto; }
    .fila { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0; align-items: center; }
    button.b { border: 1px solid #1b4f8a; background: #fff; color: #1b4f8a; border-radius: 4px; padding: 5px 10px;
      font-size: 13px; cursor: pointer; }
    button.b.p { background: #1b4f8a; color: #fff; }
    button.b:disabled { opacity: .45; cursor: default; }
    textarea { width: 100%; font-family: Consolas, monospace; font-size: 12px; border: 1px solid #b8c4d4; border-radius: 4px; padding: 5px; }
    table { width: 100%; border-collapse: collapse; margin: 6px 0; }
    th, td { text-align: left; padding: 3px 4px; border-bottom: 1px solid #e3e8ef; vertical-align: top; }
    th { font-size: 12px; color: #555; }
    .ok { color: #17803d; font-weight: 600; } .error { color: #b42318; } .revisar { color: #b54708; font-weight: 600; }
    .act { background: #eef4fb; }
    .det { font-size: 11px; color: #666; }
    .pausa { background: #fff6e0; border: 1px solid #f0c36d; border-radius: 6px; padding: 8px; margin: 6px 0; }
    .log { font-family: Consolas, monospace; font-size: 11px; background: #f6f8fa; padding: 6px; height: 100px;
      overflow: auto; white-space: pre-wrap; border-radius: 4px; }
    .nota { font-size: 11px; color: #666; margin: 4px 0; }
    label.it { display: block; font-size: 12px; margin: 2px 0; }
    .conf { border: 1px solid #d6dee8; border-radius: 6px; padding: 6px 8px; margin: 6px 0; background: #fafcff; }
    select { font-size: 13px; padding: 2px 4px; }
    label.chk { display: flex; gap: 6px; align-items: center; margin: 6px 0; }
    input[type=file] { display: none; }
  `;

  function crearPanel() {
    panelHost = document.createElement('div');
    panelHost.id = 'elgonza-vuce';
    raiz = panelHost.attachShadow({ mode: 'open' });
    raiz.innerHTML = `<style>${CSS}</style><button class="fab" id="fab">VUCE · trámites</button><div id="pan"></div>`;
    document.documentElement.appendChild(panelHost);
    raiz.getElementById('fab').addEventListener('click', () => {
      abierto = !abierto; render();
      if (abierto && archivoCompartido && !estado.corriendo) sincronizar(true);
    });
  }

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /** Lo que se está editando en "Configurar": 'comun', 'c:Nombre' o 't:Nombre'. */
  let editando = 'comun';

  function textoEditado() {
    const c = estado.config;
    if (editando.startsWith('c:')) return c.clientes[editando.slice(2)];
    if (editando.startsWith('t:')) return c.tramites[editando.slice(2)];
    return c.comun;
  }

  function guardarEditado(texto) {
    const c = estado.config;
    if (editando.startsWith('t:')) {
      const s = leerIni(texto);
      if (!(s.columnas || []).length) { alert('El trámite necesita una sección [Columnas] con al menos una columna.'); return false; }
      if (!(s.inicio || []).some(([k]) => etiq(k) === 'tramite')) { alert('Falta "Trámite = …" en [Inicio] (la opción de la lista Trámite).'); return false; }
      c.tramites[editando.slice(2)] = texto;
      marcarCambio(editando);
    } else if (editando.startsWith('c:')) {
      if (!(leerIni(texto).inicio || []).some(([k]) => etiq(k) === 'nro documento')) { alert('Falta "Nro Documento = …" en [Inicio].'); return false; }
      c.clientes[editando.slice(2)] = texto;
      marcarCambio(editando);
    } else {
      c.comun = texto;
      marcarCambio('comun');
    }
    sincronizar(true);
    return true;
  }

  function plantillaCliente() {
    return `# El cliente aparece en los trámites que tienen su sección [Formulario …] (o [Valores …]). Para sumarlo a otro\n`
      + `# trámite agregá, aunque sea vacía, la sección de ese trámite (por ejemplo [Formulario INCH]).\n`
      + `[Inicio]\nTipo de documento = RUT\nNro Documento = \n\n[Formulario]\nDatos del Beneficiario / Teléfono = \nDatos del Beneficiario / Email = \n`
      + `\n[Formulario ${estado.tramite}]\n`;
  }

  function exportarConfig() {
    const txt = JSON.stringify({ elgonza_vuce: 1, ...estado.config }, null, 2);
    const d = new Date(); const p = (n) => String(n).padStart(2, '0');
    bajar(new Blob([txt], { type: 'application/json' }), `vuce_configuracion_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.json`);
  }

  async function importarConfig(file) {
    const j = JSON.parse(await file.text());
    if (!j || typeof j.clientes !== 'object' || typeof j.tramites !== 'object') throw new Error('no es una configuración de esta extensión');
    const reemplazar = confirm('Aceptar: reemplazar toda la configuración por la del archivo.\nCancelar: sumar los clientes y trámites del archivo a los que ya hay.');
    const viejos = [...Object.keys(estado.config.clientes).map((k) => 'c:' + k), ...Object.keys(estado.config.tramites).map((k) => 't:' + k)];
    if (reemplazar) {
      estado.config = { comun: j.comun || '', clientes: j.clientes, tramites: j.tramites, mod: {}, borrados: {}, vistos: estado.config.vistos };
      for (const k of viejos) if (!(k.startsWith('c:') ? j.clientes : j.tramites)[k.slice(2)]) marcarCambio(k, true);
      marcarCambio('comun');
    } else {
      Object.assign(estado.config.clientes, j.clientes);
      Object.assign(estado.config.tramites, j.tramites);
      if (j.comun && !estado.config.comun.trim()) { estado.config.comun = j.comun; marcarCambio('comun'); }
    }
    Object.keys(j.clientes).forEach((k) => marcarCambio('c:' + k));
    Object.keys(j.tramites).forEach((k) => marcarCambio('t:' + k));
    sincronizar(true);
    // clientes de fábrica que cambiaron: si el guardado es igual al de fábrica anterior (no lo tocó nadie), se actualiza
    for (const [k, viejos] of Object.entries(FABRICA_ANTERIOR)) {
      if (!viejos.includes(estado.config.clientes[k])) continue;
      if (CLIENTES_POR_DEFECTO[k]) { estado.config.clientes[k] = CLIENTES_POR_DEFECTO[k]; marcarCambio('c:' + k); } else { delete estado.config.clientes[k]; marcarCambio('c:' + k, true); }
    }
    if (!estado.config.clientes[estado.cliente]) estado.cliente = Object.keys(estado.config.clientes)[0] || '';
    if (!estado.config.tramites[estado.tramite]) estado.tramite = Object.keys(estado.config.tramites)[0] || '';
    editando = 'comun';
    log(`Configuración importada: ${Object.keys(j.clientes).length} cliente(s), ${Object.keys(j.tramites).length} trámite(s).`);
  }


  // ---------------------------------------------------------------- archivo compartido

  /*
   * La configuración se puede vincular a un archivo .json en una carpeta compartida (red, Drive…).
   * Cada ficha (común, cada cliente, cada trámite) lleva la hora de su último cambio, y los borrados
   * quedan anotados: al sincronizar se queda, ficha por ficha, con la versión más nueva de las dos.
   */
  let archivoCompartido = null;
  let compartido = { estado: 'no', nombre: '', hora: '', error: '' }; // no | ok | permiso | error

  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('elgonza_vuce', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('archivos');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idbGuardar(clave, valor) {
    const db = await idb();
    await new Promise((res, rej) => {
      const tx = db.transaction('archivos', 'readwrite');
      if (valor == null) tx.objectStore('archivos').delete(clave); else tx.objectStore('archivos').put(valor, clave);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  }
  async function idbLeer(clave) {
    const db = await idb();
    return new Promise((res, rej) => {
      const r = db.transaction('archivos').objectStore('archivos').get(clave);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }

  /** Anota que una ficha ('comun', 'c:Nombre', 't:Nombre') cambió o se borró. */
  function marcarCambio(clave, borrada) {
    const c = estado.config;
    c.mod = c.mod || {}; c.borrados = c.borrados || {};
    if (borrada) { c.borrados[clave] = Date.now(); delete c.mod[clave]; } else { c.mod[clave] = Date.now(); delete c.borrados[clave]; }
  }

  /** Une dos configuraciones, ficha por ficha, quedándose con la más nueva. */
  function unirConfig(a, b) {
    const res = { comun: '', clientes: {}, tramites: {}, mod: {}, borrados: {}, vistos: [...new Set([...(a.vistos || []), ...(b.vistos || [])])] };
    const ficha = (cfg, k) => {
      const ts = (cfg.mod || {})[k] || 0; const bo = (cfg.borrados || {})[k] || 0;
      const texto = k === 'comun' ? cfg.comun : k.startsWith('c:') ? (cfg.clientes || {})[k.slice(2)] : (cfg.tramites || {})[k.slice(2)];
      const borrada = bo > ts;
      return { ts: borrada ? bo : (texto != null ? ts : -1), borrada, existe: texto != null && !borrada, texto, bo };
    };
    const claves = new Set(['comun']);
    for (const cfg of [a, b]) {
      Object.keys(cfg.clientes || {}).forEach((k) => claves.add('c:' + k));
      Object.keys(cfg.tramites || {}).forEach((k) => claves.add('t:' + k));
      Object.keys(cfg.borrados || {}).forEach((k) => claves.add(k));
    }
    for (const k of claves) {
      const fa = ficha(a, k); const fb = ficha(b, k);
      const g = fb.ts > fa.ts || (fb.ts === fa.ts && !fa.existe && fb.existe) ? fb : fa;
      if (g.borrada && g.bo) { res.borrados[k] = g.bo; continue; }
      if (!g.existe) continue;
      if (g.ts) res.mod[k] = g.ts;
      if (k === 'comun') res.comun = g.texto;
      else if (k.startsWith('c:')) res.clientes[k.slice(2)] = g.texto;
      else res.tramites[k.slice(2)] = g.texto;
    }
    return res;
  }

  const ordenado = (o) => Object.keys(o || {}).sort().map((k) => [k, o[k]]);
  const huella = (cfg) => JSON.stringify([cfg.comun, ordenado(cfg.clientes), ordenado(cfg.tramites), ordenado(cfg.mod), ordenado(cfg.borrados)]);

  /** Lee el archivo compartido, une con lo local y, si hay algo nuevo de este lado, lo escribe. */
  async function sincronizar(pedirPermiso) {
    if (!archivoCompartido) return false;
    try {
      let perm = await archivoCompartido.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted' && pedirPermiso) perm = await archivoCompartido.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') { compartido = { ...compartido, estado: 'permiso' }; render(); return false; }
      const texto = await (await archivoCompartido.getFile()).text();
      let remoto = null;
      if (texto.trim()) {
        remoto = JSON.parse(texto);
        if (!remoto || typeof remoto.clientes !== 'object' || typeof remoto.tramites !== 'object') throw new Error('el archivo no es una configuración de esta extensión');
      }
      const antes = huella(estado.config);
      const unida = remoto ? unirConfig(estado.config, remoto) : estado.config;
      if (!remoto || huella(unida) !== huella(remoto)) {
        const w = await archivoCompartido.createWritable();
        await w.write(JSON.stringify({ elgonza_vuce: 1, ...unida }, null, 2));
        await w.close();
      }
      estado.config = unida;
      // clientes de fábrica que cambiaron: si el guardado es igual al de fábrica anterior (no lo tocó nadie), se actualiza
    for (const [k, viejos] of Object.entries(FABRICA_ANTERIOR)) {
      if (!viejos.includes(estado.config.clientes[k])) continue;
      if (CLIENTES_POR_DEFECTO[k]) { estado.config.clientes[k] = CLIENTES_POR_DEFECTO[k]; marcarCambio('c:' + k); } else { delete estado.config.clientes[k]; marcarCambio('c:' + k, true); }
    }
    if (!estado.config.clientes[estado.cliente]) estado.cliente = Object.keys(estado.config.clientes)[0] || '';
      if (!estado.config.tramites[estado.tramite]) estado.tramite = Object.keys(estado.config.tramites)[0] || '';
      if (huella(unida) !== antes) log(`Configuración actualizada desde ${archivoCompartido.name}.`);
      compartido = { estado: 'ok', nombre: archivoCompartido.name, hora: new Date().toLocaleTimeString('es-UY', { hour12: false }), error: '' };
      await guardar();
      render();
      return true;
    } catch (e) {
      compartido = { ...compartido, estado: 'error', error: e.message };
      render();
      return false;
    }
  }

  async function vincularArchivo(crear) {
    const tipos = [{ description: 'Configuración VUCE', accept: { 'application/json': ['.json'] } }];
    let h;
    try {
      h = crear
        ? await window.showSaveFilePicker({ suggestedName: 'vuce_configuracion.json', types: tipos })
        : (await window.showOpenFilePicker({ types: tipos, multiple: false }))[0];
    } catch (e) {
      if (e.name === 'AbortError') return;
      alert('No pude abrir el selector de archivos: ' + e.message); return;
    }
    archivoCompartido = h;
    compartido = { estado: 'no', nombre: h.name, hora: '', error: '' };
    await idbGuardar('compartido', h);
    if (await sincronizar(true)) log(`Vinculado al archivo compartido ${h.name}.`);
  }

  async function desvincularArchivo() {
    archivoCompartido = null;
    compartido = { estado: 'no', nombre: '', hora: '', error: '' };
    await idbGuardar('compartido', null);
    log('Archivo compartido desvinculado (la configuración queda solo en esta computadora).');
  }

  async function cargarArchivoCompartido() {
    try {
      archivoCompartido = (await idbLeer('compartido')) || null;
      if (archivoCompartido) { compartido.nombre = archivoCompartido.name; await sincronizar(false); }
    } catch (e) { /* sin IndexedDB: nada */ }
  }

  function htmlCompartido(dis) {
    const c = compartido;
    const est = c.estado === 'ok' ? `<span class="ok">sincronizado ${esc(c.hora)}</span>`
      : c.estado === 'permiso' ? '<span class="revisar">falta permiso</span>'
        : c.estado === 'error' ? `<span class="error">error: ${esc(c.error)}</span>` : '';
    return `<div class="fila"><span class="nota">Archivo compartido: ${archivoCompartido ? `<b>${esc(c.nombre)}</b> ${est}` : 'ninguno (la configuración queda solo en esta computadora)'}</span></div>
      <div class="fila">
        ${archivoCompartido ? `<button class="b" id="bSync" ${dis}>${c.estado === 'permiso' ? 'Dar permiso' : 'Sincronizar'}</button>
          <button class="b" id="bDesvincular" ${dis}>Desvincular</button>`
        : `<button class="b" id="bVincular" ${dis}>Usar archivo compartido…</button>
          <button class="b" id="bCrearArchivo" ${dis}>Crear archivo compartido…</button>`}
      </div>`;
  }

  const ordenar = (lista) => [...lista].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

  /** Los trámites que nombra un cliente en sus secciones ([Formulario AANI], [Valores ICAR]…). Vacío = sirve para todos. */
  function tramitesDelCliente(nombre) {
    const s = leerIni(estado.config.clientes[nombre]);
    const ts = Object.keys(estado.config.tramites).map((t) => norm(t));
    const res = new Set();
    for (const k of Object.keys(s)) {
      const m = /^(formulario|valores|tramites?) (.+)$/.exec(k);
      if (m && ts.includes(m[2])) res.add(m[2]);
    }
    for (const [k, v] of s.cliente || []) if (/^tramites?$/.test(etiq(k))) v.split(',').forEach((t) => t.trim() && res.add(norm(t)));
    return res;
  }

  /** Clientes para el trámite elegido, en orden alfabético: los que lo nombran y los que no nombran ninguno. */
  function clientesDelTramite(tramite) {
    const t = norm(tramite);
    return ordenar(Object.keys(estado.config.clientes).filter((c) => {
      const ts = tramitesDelCliente(c);
      return !ts.size || ts.has(t);
    }));
  }

  function render() {
    if (!raiz) return;
    const pan = raiz.getElementById('pan');
    if (estado.corriendo || estado.pausa) abierto = true;
    if (!abierto || achicado) { pan.innerHTML = ''; return; }
    // no pisar lo que el usuario está escribiendo
    const act = raiz.activeElement;
    if (act && (act.tagName === 'TEXTAREA' || (act.dataset && act.dataset.col)) && !estado.corriendo) return;
    const cfg = estado.config;
    const ok = estado.filas.filter((f) => f.estado === 'ok').length;
    const pend = estado.filas.filter((f) => f.estado === 'pendiente').length;
    const dis = estado.corriendo ? 'disabled' : '';
    let cols = []; let conBorrador = false; let simple = false;
    try { const dt = defTramite(estado.tramite); cols = dt.columnas.map(([n]) => n); conBorrador = dt.borrador; simple = dt.simple; } catch (e) { /* nada */ }
    const defCols = simple ? valoresCliente(estado.cliente, estado.tramite) : {};
    const valSimple = (n) => (simples[estado.cliente + '|' + n] != null ? simples[estado.cliente + '|' + n] : defCols[norm(n)] || '');
    const filas = estado.filas.map((f, i) => `
      <tr class="${i === estado.actual ? 'act' : ''}">
        <td>${i + 1}</td>
        <td>${esc(tramiteDe(f))}<div class="det">${esc(clienteDe(f))}</div></td>
        <td>${f.items ? `<b>${esc(f.valores.Carpeta)}</b> · ${esc(f.valores.Importador || '')}${f.items.map((it, j) => `
            <label class="it"><input type="checkbox" data-f="${i}" data-it="${j}" ${it.usar ? 'checked' : ''} ${f.estado === 'pendiente' || f.detalle === 'No hay ítems marcados para cargar' ? '' : 'disabled'}>
            ${esc(it.n)} · ${esc(it.ncm)} · ${esc(it.desc)} · ${esc(it.cant)} ${esc(it.unidad)} · CIF ${esc(it.cif)}</label>`).join('')}`
          : Object.entries(f.valores || {}).map(([k, v]) => `<span title="${esc(k)}">${esc(v)}</span>`).join(' · ')}</td>
        <td class="${f.estado}">${f.estado === 'ok' ? esc(f.operacion) : f.estado === 'pendiente'
          ? (i === estado.actual ? (estado.pausa ? 'Esperando' : 'Trabajando…') : '—') : f.estado === 'revisar' ? 'Revisar' : 'Error'}
          ${f.producto ? `<div class="det">${esc(f.producto)}</div>` : ''}${f.detalle ? `<div class="det">${esc(f.detalle)}</div>` : ''}</td>
      </tr>`).join('');
    const opts = (lista, sel) => lista.map((k) => `<option ${k === sel ? 'selected' : ''}>${esc(k)}</option>`).join('');
    const tramitesOrd = ordenar(Object.keys(cfg.tramites));
    const clientesVer = clientesDelTramite(estado.tramite);
    if (!estado.corriendo && clientesVer.length && !clientesVer.includes(estado.cliente)) { estado.cliente = clientesVer[0]; guardar(); }
    const optsEditar = `<option value="comun" ${editando === 'comun' ? 'selected' : ''}>Común (despachante)</option>`
      + ordenar(Object.keys(cfg.clientes)).map((k) => `<option value="c:${esc(k)}" ${editando === 'c:' + k ? 'selected' : ''}>Cliente: ${esc(k)}</option>`).join('')
      + tramitesOrd.map((k) => `<option value="t:${esc(k)}" ${editando === 't:' + k ? 'selected' : ''}>Trámite: ${esc(k)}</option>`).join('');
    pan.innerHTML = `
      <div class="panel">
        <div class="cab"><span>VUCE · trámites</span><button id="cerrarPanel" title="Ocultar">×</button></div>
        <div class="cuerpo">
          <div class="fila">
            <label>Trámite <select id="sTramite" ${dis}>${opts(tramitesOrd, estado.tramite)}</select></label>
            <label>Cliente <select id="sCliente" ${dis}>${opts(clientesVer.includes(estado.cliente) || !estado.cliente ? clientesVer : [estado.cliente, ...clientesVer], estado.cliente)}</select></label>
            <button class="b" id="bConfig">${verFijos ? 'Cerrar configuración' : 'Configurar'}</button>
          </div>
          ${verFijos ? `<div class="conf">
            <div class="fila"><select id="sEditar">${optsEditar}</select>
              <button class="b" id="bNuevoCliente" ${dis}>+ Cliente</button>
              <button class="b" id="bNuevoTramite" ${dis}>+ Trámite</button>
              <button class="b" id="bBorrar" ${dis || (editando === 'comun' ? 'disabled' : '')}>Borrar</button></div>
            <div class="nota">Un campo por línea: <b>Sección / Campo = valor</b>. Las líneas que empiezan con # son notas.</div>
            <textarea id="tFijos" rows="16" ${dis}>${esc(textoEditado())}</textarea>
            <div class="fila"><button class="b p" id="bGuardarFijos" ${dis}>Guardar</button>
              <button class="b" id="bExportar">Exportar configuración</button>
              <button class="b" id="bImportar" ${dis}>Importar…</button>
              <input type="file" id="iConfig" accept=".json"></div>
            ${htmlCompartido(dis)}
          </div>` : ''}
          ${!verFijos && archivoCompartido && compartido.estado !== 'ok' ? `<div class="pausa">El archivo compartido
            <b>${esc(compartido.nombre)}</b> ${compartido.estado === 'permiso' ? 'necesita permiso para leerlo' : 'no se pudo leer: ' + esc(compartido.error)}.
            <div class="fila"><button class="b" id="bSync" ${dis}>${compartido.estado === 'permiso' ? 'Dar permiso' : 'Reintentar'}</button></div></div>` : ''}
          ${conBorrador ? `<div class="nota">Elegí uno o más borradores del DUA (PDF). Cada borrador es una operación;
            el cliente sale del RUT del importador. Después marcá qué ítems cargar.</div>
          <div class="fila">
            <button class="b" id="bBorrador" ${dis}>Elegir borrador(es)…</button>
            <input type="file" id="iBorrador" multiple accept=".pdf">
          </div>` : simple ? `<div class="nota">Elegí el cliente${cols.length ? ', completá ' + esc(cols.join(', ')) : ''}
            y apretá Agregar. Cada una que agregues es una operación.</div>
          <div class="fila">${cols.map((n) => `<label>${esc(n)} <input data-col="${esc(n)}" value="${esc(valSimple(n))}" ${dis}></label>`).join('')}
            <button class="b" id="bAgregarSimple" ${dis}>Agregar a la lista</button></div>` : `<div class="nota">Pegá las filas desde Excel con las columnas <b>${esc(cols.join(', '))}</b>
            (opcional: <b>Cliente</b> y <b>Trámite</b> por fila) o elegí un archivo.</div>
          <textarea id="tPegar" rows="4" placeholder="${esc(cols.join('\t'))}" ${dis}></textarea>
          <div class="fila">
            <button class="b" id="bPegar" ${dis}>Cargar lo pegado</button>
            <button class="b" id="bArchivo" ${dis}>Elegir planilla…</button>
            <input type="file" id="iArchivo" accept=".xlsx,.xls,.xlsm,.csv,.ods">
          </div>`}
          ${estado.filas.length ? `<table><tr><th>#</th><th>Trámite</th><th>Datos</th><th>Operación</th></tr>${filas}</table>
            <div class="nota">${ok} enviada(s) · ${pend} pendiente(s) · ${estado.filas.length} en total</div>` : ''}
          ${estado.aviso ? `<div class="pausa">${esc(estado.aviso)}</div>` : ''}
          ${estado.pausa ? `<div class="pausa">${esc(estado.pausa)}
            <div class="fila"><button class="b p" id="bSeguir">Continuar (ENVIAR)</button>
            <button class="b" id="bSaltear">Saltear esta</button></div></div>` : ''}
          <label class="chk"><input type="checkbox" id="cPausa" ${estado.pausarAntes ? 'checked' : ''}>
            Parar antes de ENVIAR cada una, para revisar el formulario</label>
          <div class="fila">
            <button class="b p" id="bIniciar" ${estado.corriendo || !pend ? 'disabled' : ''}>Iniciar</button>
            <button class="b" id="bDetener" ${estado.corriendo ? '' : 'disabled'}>Detener</button>
            <button class="b" id="bBajar" ${estado.filas.length ? '' : 'disabled'}>Descargar planilla</button>
            <button class="b" id="bCopiar" ${estado.filas.length ? '' : 'disabled'}>Copiar</button>
          </div>
          <div class="nota">Cada fila crea una operación en VUCE. Dejá esta pestaña abierta mientras trabaja.</div>
          <div class="log" id="log">${esc(estado.log.slice(-60).join('\n'))}</div>
          <div class="fila">
            <button class="b" id="bLimpiar" ${dis}>Vaciar lista</button>
            <button class="b" id="bDiag">Diagnóstico</button>
          </div>
        </div>
      </div>`;
    const $ = (id) => raiz.getElementById(id);
    const lg = $('log'); lg.scrollTop = lg.scrollHeight;
    $('cerrarPanel').onclick = () => { abierto = false; render(); };
    $('sTramite').onchange = (e) => { estado.tramite = e.target.value; guardar(); render(); };
    $('sCliente').onchange = (e) => { estado.cliente = e.target.value; guardar(); render(); };
    $('bConfig').onclick = () => { verFijos = !verFijos; render(); if (verFijos) sincronizar(true); };
    if ($('bSync')) $('bSync').onclick = () => sincronizar(true);
    if ($('bDesvincular')) $('bDesvincular').onclick = () => { if (confirm('¿Dejar de usar el archivo compartido en esta computadora? (el archivo no se borra)')) desvincularArchivo(); };
    if ($('bVincular')) $('bVincular').onclick = () => vincularArchivo(false);
    if ($('bCrearArchivo')) $('bCrearArchivo').onclick = () => vincularArchivo(true);
    if ($('sEditar')) {
      $('sEditar').onchange = (e) => { editando = e.target.value; render(); };
      $('bGuardarFijos').onclick = () => {
        const t = $('tFijos').value;
        if (!guardarEditado(t)) return;
        $('tFijos').blur();
        log(`Guardado: ${editando === 'comun' ? 'datos comunes' : editando.replace(/^c:/, 'cliente ').replace(/^t:/, 'trámite ')}.`);
      };
      $('bNuevoCliente').onclick = () => {
        const n = (prompt('Nombre del cliente nuevo (por ejemplo la razón social):') || '').trim();
        if (!n) return;
        if (buscarNombre(cfg.clientes, n) && norm(buscarNombre(cfg.clientes, n)) === norm(n)) { alert('Ya hay un cliente con ese nombre.'); return; }
        cfg.clientes[n] = plantillaCliente(); marcarCambio('c:' + n); editando = 'c:' + n; estado.cliente = n; $('tFijos').blur(); log(`Cliente nuevo: ${n}. Completá sus datos y Guardar.`);
      };
      $('bNuevoTramite').onclick = () => {
        const n = (prompt('Código del trámite nuevo (como aparece en la línea de "Trámites pendientes", por ejemplo PFAA):') || '').trim();
        if (!n) return;
        if (cfg.tramites[n] != null) { alert('Ya hay un trámite con ese nombre.'); return; }
        cfg.tramites[n] = `[Inicio]\nCódigo de régimen = \nEntidad = \nTrámite = ${n}\n\n[Opciones]\nLínea = ${n}\nProducto = \nSugerencias = \n\n[Columnas]\n\n[Formulario]\n`;
        marcarCambio('t:' + n);
        editando = 't:' + n; estado.tramite = n; $('tFijos').blur(); log(`Trámite nuevo: ${n}. Completá su definición y Guardar.`);
      };
      $('bBorrar').onclick = () => {
        const tipo = editando.startsWith('c:') ? 'clientes' : 'tramites';
        const n = editando.slice(2);
        if (Object.keys(cfg[tipo]).length < 2) { alert('Tiene que quedar al menos uno.'); return; }
        if (!confirm(`¿Borrar ${tipo === 'clientes' ? 'el cliente' : 'el trámite'} "${n}"?`)) return;
        delete cfg[tipo][n];
        marcarCambio(editando, true);
        sincronizar(true);
        if (estado.cliente === n) estado.cliente = Object.keys(cfg.clientes)[0];
        if (estado.tramite === n) estado.tramite = Object.keys(cfg.tramites)[0];
        editando = 'comun'; $('tFijos').blur(); log(`Borrado: ${n}.`);
      };
      $('bExportar').onclick = exportarConfig;
      $('bImportar').onclick = () => $('iConfig').click();
      $('iConfig').onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try { await importarConfig(file); } catch (err) { alert('No pude importar: ' + err.message); }
      };
    }
    if ($('bPegar')) {
      $('bPegar').onclick = () => {
        const t = $('tPegar').value; $('tPegar').blur();
        try { cargarFilas(leerPegado(t)); } catch (err) { alert(err.message); }
      };
      $('bArchivo').onclick = () => $('iArchivo').click();
      $('iArchivo').onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try { cargarFilas(await leerArchivo(file)); } catch (err) { alert('No pude leer la planilla: ' + err.message); }
      };
    }
    for (const inp of raiz.querySelectorAll('input[data-col]')) {
      inp.oninput = () => { simples[estado.cliente + '|' + inp.dataset.col] = inp.value; };
    }
    if ($('bAgregarSimple')) {
      $('bAgregarSimple').onclick = () => {
        const ins = [...raiz.querySelectorAll('input[data-col]')];
        const nuevas = filasDeTabla([['Cliente', ...ins.map((x) => x.dataset.col)], [estado.cliente, ...ins.map((x) => x.value.trim())]]);
        for (const r of nuevas) {
          if (r.estado === 'error') { alert(r.detalle); return; }
          r.cliente = estado.cliente; r.tramite = estado.tramite;
        }
        estado.filas = estado.filas.concat(nuevas);
        log(`Agregada: ${estado.tramite} de ${estado.cliente}${nuevas[0] && Object.keys(nuevas[0].valores).length ? ' · ' + Object.values(nuevas[0].valores).join(' · ') : ''}.`);
        guardar(); render();
      };
    }
    if ($('bBorrador')) {
      $('bBorrador').onclick = () => $('iBorrador').click();
      $('iBorrador').onchange = async (e) => {
        const files = [...e.target.files];
        if (!files.length) return;
        try { cargarFilas(await leerBorradores(files)); } catch (err) { alert('No pude leer el borrador: ' + err.message); }
      };
    }
    for (const chk of raiz.querySelectorAll('input[data-it]')) {
      chk.onchange = () => {
        const f = estado.filas[+chk.dataset.f];
        f.items[+chk.dataset.it].usar = chk.checked;
        actualizarResumen(f);
        guardar(); render();
      };
    }
    $('cPausa').onchange = (e) => { estado.pausarAntes = e.target.checked; guardar(); };
    $('bIniciar').onclick = async () => {
      if (archivoCompartido) await sincronizar(true);
      const pendientes = estado.filas.filter((f) => f.estado === 'pendiente');
      const resumen = [...new Set(pendientes.map((f) => `${tramiteDe(f)} de ${clienteDe(f)}`))].join(', ');
      if (!confirm(`Se van a crear y enviar ${pendientes.length} solicitud(es) en VUCE (${resumen}). ¿Seguimos?`)) return;
      // las filas sin cliente/trámite propio quedan con los elegidos ahora
      for (const f of pendientes) { f.cliente = clienteDe(f); f.tramite = tramiteDe(f); }
      estado.corriendo = true;
      estado.actual = -1;
      if (botonIniciar()) estado.urlInicio = location.href;
      log('Inicio.');
      correr();
    };
    $('bDetener').onclick = () => {
      detener = true;
      estado.corriendo = false;
      if (respuestaPausa) { respuestaPausa('detener'); respuestaPausa = null; }
      log('Detenido por el usuario.');
    };
    if ($('bSeguir')) {
      $('bSeguir').onclick = () => { estado.pausa = null; render(); if (respuestaPausa) respuestaPausa('continuar'); respuestaPausa = null; };
      $('bSaltear').onclick = () => { estado.pausa = null; render(); if (respuestaPausa) respuestaPausa('saltear'); respuestaPausa = null; };
    }
    $('bBajar').onclick = descargarPlanilla;
    $('bCopiar').onclick = copiar;
    $('bLimpiar').onclick = async () => {
      if (estado.filas.length && !confirm('¿Vaciar la lista y los resultados?')) return;
      estado.filas = []; estado.log = []; estado.actual = -1; await guardar(); render();
    };
    $('bDiag').onclick = diagnostico;
  }

  // para las pruebas
  window.__vaPruebas = { filaEnGrilla, filasDeTabla, leerPegado, numero, tipoIngreso, opcion, control, textoJunto, asegurarSugerencia, glosaNCM, valoresFormulario, valoresInicio, defTramite, parsearBorrador, textoPdf, estado: () => estado, unirConfig, sincronizar, marcarCambio,
    usarArchivo: (h) => { archivoCompartido = h; } };

  // ---------------------------------------------------------------- arranque

  (async () => {
    await cargar();
    crearPanel();
    render();
    if (!estado.corriendo) await cargarArchivoCompartido();
    reanudar();
  })();
})();
