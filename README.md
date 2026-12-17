# elGonza · revisión de borradores de DUA

Programa para Windows que toma la carpeta de un despacho (borrador de DUA, facturas, flete, seguro,
conocimiento / guía, packing), lee los documentos escaneados con OCR y avisa posibles errores del borrador
según el [libro de criterios](docs/libro_de_criterios.md).

No modifica nada en la carpeta del despacho. Los informes quedan en `Documentos\elGonza\informes`.

## Uso

1. Abrir `elGonza.cmd` (o `programa\elGonza.exe`).
2. **Elegir carpeta y revisar…**: la carpeta de un despacho, o una carpeta que tenga varias carpetas de despacho adentro.
3. Se abre el informe en el navegador con errores, advertencias, puntos a revisar y los controles que dieron bien.
4. En cada observación se puede marcar **Es correcto** o **Falsa alarma** y dejar un comentario.
   **Exportar mis comentarios** baja un `.json` que sirve para ajustar las reglas.

La carpeta tiene que tener un archivo cuyo nombre empiece con `Borrador` (el PDF del borrador con texto).
El tipo de los demás documentos se deduce del nombre (`fact`, `inv`, `flete`, `seguro`, `cese`, `conc`, `bl`,
`awb`, `guia`, `pack`, `thc`, `gastos`) y, si no alcanza, del contenido.

## Factura a planilla (antes del borrador)

Paso previo a la revisión: arma la planilla de ítems para cargar el DUA a partir de las facturas.

1. Guardar en una carpeta las facturas en PDF, Excel (.xlsx o .xls viejo) o Word (.docx), con o sin packing list adentro, o el packing en
   otro archivo. Las de Excel se leen directo de las celdas (sin OCR): la fila de encabezado se reconoce por los
   nombres de columna (Description, Pcs/Qty, Price, Amount, HSN, Total Nt Wt, Total Gr Wt, No. of Box…) y un ítem
   puede ocupar varias filas (también con un segundo encabezado: STYLE NO. | STYLE NAME | COLOUR). En un packing
   con varios productos en la misma caja, el peso de la caja se reparte por la suma de los talles de cada renglón;
   si el packing trae solo el bruto, el neto es el 91 %. Si la misma factura está en Excel y en PDF, vale la de
   Excel. Las de Word se leen de las celdas de la tabla (también cuando cada columna está en una sola celda alta).
   Los certificados de origen y las carpetas de FOTOS se saltean. Si en la carpeta hay un **cuadro de
   clasificación** del cliente (Excel con «clasificacion» en el nombre y columnas Style/Artículo y P.A./NCM), el
   NCM de cada código sale de ahí.
2. **Factura a planilla…** y elegir la carpeta (busca también dentro de sus subcarpetas; las que se llaman «planilla», «flete», «seguro», «BL»… se saltean como los archivos). Desde la línea de comandos: `elgonza --planilla "C:\ruta\carpeta"`.
3. Se guarda `Planilla <carpeta>.xlsx` en la misma carpeta y se abre. Al lado del botón se elige el formato:
   Excel (.xlsx), OpenOffice (.ods) o los dos; queda guardado para la próxima vez. Por línea de comandos:
   `--formato xlsx|ods|ambos`.

Columnas: ITEM, CANTIDAD, VALOR, NCM (vacía, para el NCM definitivo), DESCRIPCION (en español), NETO, BRUTO,
UNIDAD MEDIDA, CODIGO FACTURA, DESCRIPCION FACTURA, **NCM SUGERIDO** a 10 dígitos y **ORIGEN**. El origen se toma
de la línea si la factura lo discrimina (columna de país u «made in …»); si no, del origen dicho para toda la factura
o el packing list («COUNTRY OF ORIGIN», «PAÍS DE ORIGEN»; el puerto de origen no cuenta) y, si no, es el país del
proveedor (el de su dirección). La hoja Notas dice de dónde salió. Si en la carpeta hay varias
facturas, después de ITEM (correlativo de todas) van FACTURA (número), FECHA (dd/mm/aaaa) e ITEM FACTURA (el número de ítem dentro de su factura), y el resto se corre.

- Los ítems son los renglones donde cantidad × precio da el importe; código y descripción se juntan aunque estén
  partidos en dos renglones. También lee facturas sin numerar con la cantidad en un renglón aparte, arriba
  («60 (Sesenta)»), y la unidad al principio de la descripción («UN»). La revisión de borradores (regla 9) usa la
  misma lectura para sumar las cantidades.
- Neto y bruto salen del packing list. Si trae un renglón por producto con su neto y bruto, se toman directo; si
  trae pesos por bulto, el peso de cada bulto se reparte por cantidad entre sus renglones, se suma por código y se
  reparte entre los ítems de la factura con ese código. Si no hay packing list, toma el peso bruto del conocimiento
  o la guía (una hoja del mismo PDF o un archivo «BL», «AWB», «guía», «conoc…» o «CRT» en la carpeta), lo reparte
  por valor entre todas las líneas y el neto es el 91 % del bruto, con dos decimales.
- Si la factura trae el NCM («NCM: 94036000»), se sugiere su apertura nacional a 10 dígitos (y si hay varias, se
  listan en Notas). Si no, el NCM sugerido sale primero de `Documentos\elGonza\antecedentes_ncm.txt` (botón **Antecedentes NCM…**, una línea
  por producto: `código o texto | NCM | descripción`) y si no, de reglas por tipo de mercadería (por ahora papel y
  plástico autoadhesivos: 4811.41 y 3919, según ancho y material). Se verifica contra el Arancel Nacional
  (febrero 2025, en `elgonza/datos/arancel.tsv`) y la hoja **Notas** muestra el motivo y las tasas AEC, E/Z e I/Z.
- **Base de antecedentes (Mega6)**: el botón lee todos los borradores de `Permiso6\respaldo` (la primera vez tarda
  unos minutos; después solo los nuevos) y guarda importador, proveedor, descripción y NCM de cada ítem en
  `%LOCALAPPDATA%\elGonza\antecedentes.sqlite` (también `elgonza --antecedentes`). Al armar una planilla se busca
  la descripción más parecida (las facturas en inglés se traducen con un glosario), con más peso si es del mismo
  importador o proveedor. Además, cada revisión de un despacho aprende el **código de producto** de las facturas con
  el NCM declarado (por las referencias «It:1 al 3/Fac. 976» del borrador), y ese código se sugiere directo la
  próxima vez. Orden: antecedentes_ncm.txt → código ya declarado → NCM de la factura → descripción parecida de
  Mega6 → reglas → parecido débil (marcado «verificar»).
- La hoja **Notas** también avisa descuentos o comisiones restados en la factura, totales que no cierran y
  diferencias entre factura y packing list.

Las facturas escaneadas se leen con OCR, pero funciona mejor con PDF que tengan texto. Si con un escaneo malo (fax,
baja resolución) la suma de los ítems no da el total, se vuelve a leer con varias pasadas de OCR, borrando antes las
líneas de la tabla, y se juntan los ítems que cada pasada leyó bien. Si no hay packing list pero la factura (o otra
hoja del mismo PDF) dice el peso neto y bruto, se reparten por valor entre las líneas.

## Planilla de antecedentes por cliente

**Planilla de antecedentes…** muestra los clientes de la base de antecedentes (con buscador) y, para el elegido, crea
una planilla por cada proveedor en `Documentos\elGonza\antecedentes\<cliente>`: columna A el código de producto,
B la descripción declarada y C el NCM.

- Los códigos salen de las facturas de cada despacho en Mega6: el borrador dice qué líneas de la factura van en cada
  ítem («It:1 al 3/Fac. 976»), así que el código de esas líneas queda con el NCM y la descripción de ese ítem. Si un
  código se despachó más de una vez, vale el despacho más reciente.
- Las facturas escaneadas pasan por OCR: la primera vez puede tardar. Lo leído queda guardado y la próxima vez solo
  se leen los despachos nuevos.
- Abajo de los códigos van las descripciones declaradas que no se pudieron unir a un código, sin la columna A.
- Nunca pisa una planilla anterior: la nueva sale como «Antecedentes X (2)».

## Documentos desde Mega6

Con **Carpeta de Mega6…** alcanza con el número de carpeta: elGonza toma el borrador que Mega6 deja al
generarlo (`Permiso6\respaldo\Borrador149461.pdf`, propone el último generado) y los documentos de la carpeta.
Desde la línea de comandos: `elgonza --carpeta 149461`.

Con **Borrador + Mega6…** se elige solo el PDF del borrador y elGonza trae los documentos RADE de esa carpeta
desde Mega6 (facturas, conocimiento, packing, flete, seguro, certificados), sin copiarlos a mano. También pasa
si la carpeta elegida tiene solo el borrador. Desde la línea de comandos: `elgonza Borrador145475.pdf` o
`elgonza carpeta --mega6`.

El programa busca la base en `F:\Permiso6`, `D:\Permiso6` o `C:\Permiso6` (o en la variable `ELGONZA_MEGA6`).
Solo lee: el índice `A2137081` une cada documento con su número RADE y su imagen
`IMGRADE\NNNN\M00xxxxxx.tif`. La primera vez arma el índice (unos segundos) y lo guarda en la caché.
No se leen los poderes (AURI).

## Libro de clientes

Los criterios propios de cada cliente se anotan en `Documentos\elGonza\clientes.txt` (botón **Libro de clientes…** en la ventana). Una regla por línea:

```
DECIRAL | vinculacion = si | Deciral: hay que declarar vinculación en el precio
DECIRAL | gastos = 10,28% fob | Deciral: sumar a mano un 10,28% del FOB/FCA al valor en aduana (va en los gastos)
MADINOR | forma de pago iva = 2 | Madinor siempre paga el IVA con certificados de crédito (DGI)
210297450018 | recordar | Devoto: confirmar el stock del depósito
```

El cliente puede ser parte del nombre o el RUT. Condiciones: `ajuste > 0`, `ajuste = N`, `gastos = N% fob` (los Gastos/Aj del borrador tienen que ser ese % del FOB/FCA de las facturas comerciales), `forma de pago aduana = N`, `forma de pago iva = N` (o `contiene TEXTO`; si el despacho no paga IVA ni IRAE queda como advertencia), `vinculacion = si` y `recordar` (solo muestra la nota). Si no se cumple, el informe lo marca como error.

## Descarga

Cada cambio en el repositorio arma el paquete en GitHub Actions (flujo **Windows**). El artefacto
`elGonza-windows` trae `elGonza.cmd` y la carpeta `programa` (el programa con `Tesseract-OCR` en español).

**En la red (F:) para todas las computadoras:** copiar `elGonza.cmd` y `programa` a una carpeta de F: y hacer un
acceso directo a `elGonza.cmd` en cada equipo. Al abrirlo, copia el programa a
`%LOCALAPPDATA%\elGonza\programa` solo si cambió (la primera vez tarda un poco, después es casi inmediato) y lo
abre desde la computadora.

**Para actualizar:** cada compilado deja también el artefacto `elGonza-actualizacion`, con solo lo que cambia entre
versiones (`elGonza.exe` y los datos, unos pocos archivos en vez de ~1400). Descomprimirlo en la computadora, abrir
`actualizar.cmd` e indicar la carpeta de F:. Antes de copiar compara `programa\dependencias.txt` (versiones de Python,
librerías y Tesseract): si la versión nueva trae otras librerías avisa y hay que copiar el paquete completo
`elGonza-windows` esa vez. Como en F: cambian solo esos archivos, cada computadora también copia solo eso al abrir.

## Desde Python

```
pip install -r requirements.txt
python -m elgonza                      # ventana
python -m elgonza "C:\ruta\147317"     # una carpeta, por línea de comandos
```

Para el OCR hace falta [Tesseract](https://github.com/UB-Mannheim/tesseract/wiki) con el idioma español.
El programa lo busca en el PATH, en `C:\Program Files\Tesseract-OCR` o junto al `.exe`.
El texto leído por OCR se guarda en `%LOCALAPPDATA%\elGonza\ocr` para no repetirlo.

## Pruebas

```
python -m pytest -q tests
set ELGONZA_EJEMPLOS=C:\ruta\carpetas_de_ejemplo   # opcional: prueba contra carpetas reales
python -m pytest -q tests
```

Las pruebas con carpetas reales verifican que el programa encuentre lo que encontró la revisión manual.
Los documentos de clientes no se suben al repositorio.

## Cómo se agrega una regla

Cada regla es un método `r_NN_nombre` de `Revision` en `elgonza/reglas.py`, donde `NN` es el número del
libro de criterios. Usa `self.b` (el borrador ya leído) y `self.docs` (los documentos con su texto) y llama a
`self.agregar(regla, tema, resultado, título, detalle)`.

## Licencias textiles DNI (extensión de Chrome)

En `extension-licencias-textiles/` hay una extensión de Chrome que sube varias planillas de licencia textil al sitio de DNI
con la sesión abierta del usuario y devuelve una planilla con el VU de cada archivo. Instalación y uso en
[extension-licencias-textiles/LEEME.md](extension-licencias-textiles/LEEME.md).

## Trámites en VUCE (extensión de Chrome)

En `extension-vuce-aani/` hay una extensión de Chrome que carga trámites en VUCE (viene con AANI, alimento para
animales, desde una tabla, e INCH, tasa de instrumental médico, desde el borrador del DUA en PDF) uno por fila o por borrador, con datos precargados por cliente y por trámite, y devuelve una planilla con
el número de operación y el producto de cada uno. Se pueden sumar clientes y trámites desde el panel. Instalación y uso en
[extension-vuce-aani/LEEME.md](extension-vuce-aani/LEEME.md).
