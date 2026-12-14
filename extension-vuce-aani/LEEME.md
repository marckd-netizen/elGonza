# VUCE · trámites · extensión de Chrome

Carga trámites en VUCE (portal.vuce.gub.uy), con tu sesión ya abierta, uno por cada fila de una tabla, y al final
baja una planilla:

| Operación | Producto | Cliente | Trámite | Registro | Monto CIF | Kg bruto | Kg neto | Ingreso | Observación |
|---|---|---|---|---|---|---|---|---|---|
| 6584227 | BIOACTIVE | EQ-INTERNACIONAL | AANI | 185359 | 900 | 15 | 10 | Carrasco | |

La columna Observación solo se llena cuando algo no salió bien. Viene configurada con el trámite **AANI**
(DGSA · Certificado provisorio para importación de alimento para animales) y el cliente **EQ-INTERNACIONAL**.

## Instalar (una sola vez)

1. Descomprimir `vuce-aani.zip` en una carpeta fija (por ejemplo `C:\elGonza\vuce-aani`).
2. En Chrome abrir `chrome://extensions`, activar **Modo de desarrollador** (arriba a la derecha).
3. **Cargar extensión sin empaquetar** y elegir esa carpeta.

Para actualizarla: reemplazar los archivos de la carpeta y apretar ↻ en la extensión en `chrome://extensions`.
La configuración (clientes y trámites) se conserva al actualizar.

## Usar

1. Entrar a VUCE como siempre y quedarse en la página de inicio (la del botón INICIAR TRAMITE).
2. Abajo a la derecha aparece **VUCE · trámites**. Elegir arriba el **Trámite** y el **Cliente**.
3. Pegar la tabla desde Excel (el panel dice qué columnas lleva el trámite elegido) y **Cargar lo pegado**,
   o **Elegir planilla…**.
4. **Iniciar**. Por cada fila: INICIAR TRAMITE → Inicio Operación (RUT del cliente, régimen, entidad, trámite)
   → CONFIRMAR → "…" en la línea del trámite → Ejecutar → completa el formulario → ENVIAR.
5. Con **Parar antes de ENVIAR** marcado (viene marcado) se detiene con el formulario completo para revisarlo:
   **Continuar (ENVIAR)** o **Saltear esta**. Si falta algún campo o VUCE no mostró el producto, para igual y avisa.
6. Al terminar, **Descargar planilla** (o **Copiar** y pegar en Excel).

### La tabla (AANI)

| Cliente | Registro | Monto CIF | Kg bruto | Kg neto | Ingreso |
|---|---|---|---|---|---|
| | 185359 | 900 | 15 | 10 | Carrasco |
| 211111110019 | 185360 | 1.234,50 | 20,5 | 18 | Montevideo |

- **Cliente** es opcional: si está vacía (o no está la columna) se usa el cliente elegido arriba. Se puede poner el
  nombre del cliente o su RUT. Igual con una columna **Trámite**.
- **Ingreso**: `Carrasco` (o `Aéreo`) pone *CARRASCO / Aéreo*; `Montevideo` (o `Marítimo`, `Puerto`) pone
  *Puerto de Montevideo / Marítimo*.
- Los números pueden venir con coma; VUCE usa el punto como decimal y la extensión los convierte.
- Una columna extra cuyo título es un campo del formulario (por ejemplo `Destino de la Mercadería / Depósito`)
  pisa el valor precargado solo para esa fila.

## Configurar clientes y trámites

**Configurar** abre un editor con tres tipos de ficha. Cada una es texto, un campo por línea:
`Sección / Campo = valor` (la sección es el recuadro del formulario, como *Datos del Beneficiario*). Las líneas que
empiezan con `#` son notas.

- **Común (despachante)**: lo que va igual en todos los trámites y clientes.
- **Cliente**: `[Inicio]` con su Tipo y Nro de Documento; `[Formulario]` con lo que va en cualquier trámite de ese
  cliente (teléfono, email; si un trámite no tiene ese campo, se ignora); y `[Formulario AANI]`,
  `[Formulario PFAA]`… con lo propio de cada trámite (origen, NCM, depósito…).
- **Trámite**:
  - `[Inicio]`: Código de régimen, Entidad y Trámite (alcanza con el comienzo del texto de la opción).
  - `[Opciones]`: `Línea` (el código de la línea en *Trámites pendientes* donde se aprieta "…" → Ejecutar),
    `Producto` (el texto que VUCE muestra y va a la planilla) y `Sugerencias` (campos donde hay que elegir de la
    lista que aparece al escribir, como el NCM).
  - `[Columnas]`: lo que cambia en cada fila → campo del formulario. `@ingreso` es la combinación Punto de
    ingreso / Transporte. La primera columna se completa antes que todo (en AANI, el registro trae el producto).
  - `[Formulario]`: valores fijos del trámite.

Qué gana cuando un campo está en varios lados: trámite < común < cliente < cliente para ese trámite < columna de la tabla.

**+ Cliente** y **+ Trámite** crean una ficha nueva con la plantilla para completar; **Guardar** la guarda.
**Exportar configuración** baja un `.json` con todo (sirve de respaldo o para pasarlo a otra PC) e **Importar…** lo
vuelve a cargar, reemplazando o sumando.

- Cada fila crea una operación en VUCE al apretar CONFIRMAR. Si después algo falla, la planilla dice qué operación
  quedó creada para completarla o anularla a mano.
- Si la página se recarga en el medio, sigue sola.
- **Diagnóstico** baja un `diagnostico_vuce.html` con la página tal como la ve la extensión. Si algo falla en un
  paso, mandar ese archivo para ajustarla.

## Cómo está hecha

`content.js` corre solo en `*.vuce.gub.uy`. Encuentra cada campo por su etiqueta (y su sección), los botones por su
texto, y guarda el avance y la configuración en el almacenamiento local de la extensión. No manda datos a ningún otro
lado. `lib/xlsx.mini.min.js` es SheetJS (licencia Apache 2.0) para leer y escribir planillas.
