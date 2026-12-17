"""Base de antecedentes de NCM armada con los despachos ya hechos.

Dos fuentes, guardadas en %LOCALAPPDATA%\\elGonza\\antecedentes.sqlite:

1. Los borradores de Mega6 (Permiso6\\respaldo\\Borrador*.pdf): importador, proveedor, descripción y NCM de cada
   ítem. Se leen una vez; después solo los nuevos o cambiados.
2. Lo aprendido al revisar un despacho: cada ítem del borrador dice qué líneas de qué factura agrupa
   («It:1 al 3/Fac. 976»), así que el código de producto de esas líneas queda unido al NCM declarado.

Para sugerir: primero el mismo código de producto (del mismo proveedor si se puede); si no, la descripción más
parecida (traducida del inglés con un glosario), con más peso para el mismo importador y el mismo proveedor.
"""
import os
import re
import sqlite3
import unicodedata
from collections import defaultdict
from pathlib import Path

VERSION = 1


def ruta_base():
    base = os.environ.get("LOCALAPPDATA") or os.path.join(Path.home(), ".cache")
    d = Path(base) / "elGonza"
    d.mkdir(parents=True, exist_ok=True)
    return d / "antecedentes.sqlite"


def conectar(ruta=None):
    con = sqlite3.connect(str(ruta or ruta_base()))
    con.executescript("""
        CREATE TABLE IF NOT EXISTS archivos (nombre TEXT PRIMARY KEY, firma TEXT);
        CREATE TABLE IF NOT EXISTS items (archivo TEXT, carpeta TEXT, fecha TEXT, rut TEXT, importador TEXT,
                                          proveedor TEXT, ncm TEXT, descripcion TEXT);
        CREATE INDEX IF NOT EXISTS items_archivo ON items(archivo);
        CREATE TABLE IF NOT EXISTS codigos (codigo TEXT, proveedor TEXT, importador TEXT, ncm TEXT,
                                            descripcion TEXT, carpeta TEXT, PRIMARY KEY (codigo, proveedor, carpeta));
        CREATE TABLE IF NOT EXISTS leidas (carpeta TEXT PRIMARY KEY);
    """)
    # código tal como lo escribe la factura (la columna codigo va sin guiones ni espacios, para comparar)
    if "codigo_factura" not in {c[1] for c in con.execute("PRAGMA table_info(codigos)")}:
        con.execute("ALTER TABLE codigos ADD COLUMN codigo_factura TEXT")
    return con


def existe(ruta=None):
    r = Path(ruta or ruta_base())
    if not r.exists():
        return False
    with conectar(r) as con:
        return con.execute("SELECT COUNT(*) FROM items").fetchone()[0] > 0


# --- armar la base con los borradores ---------------------------------------
def actualizar(raiz=None, avisar=None, ruta=None, limite=None):
    """Lee los borradores nuevos o cambiados de Permiso6\\respaldo. Devuelve cuántos leyó."""
    from .borrador import extraer_texto_pdf, parsear
    from .mega6 import raiz_mega6
    raiz = Path(raiz) if raiz else raiz_mega6()
    carpeta = raiz / "respaldo" if raiz else None
    if not carpeta or not carpeta.is_dir():
        return 0
    with os.scandir(carpeta) as it:
        archivos = [(e.name, f"{e.stat().st_size}-{int(e.stat().st_mtime)}", e.path) for e in it
                    if e.name.lower().startswith("borrador") and e.name.lower().endswith((".pdf", ".txt"))]
    con = conectar(ruta)
    vistos = dict(con.execute("SELECT nombre, firma FROM archivos"))
    nuevos = [a for a in archivos if vistos.get(a[0]) != a[1]]
    if limite:
        nuevos = nuevos[:limite]
    if nuevos and avisar:
        avisar(f"Base de antecedentes: leyendo {len(nuevos)} borradores de Mega6"
               + (" (la primera vez tarda unos minutos)…" if not vistos else "…"))
    for n, (nombre, firma, ruta_a) in enumerate(nuevos, 1):
        try:
            texto = Path(ruta_a).read_text(encoding="utf-8", errors="replace") if nombre.lower().endswith(".txt") \
                else extraer_texto_pdf(ruta_a)
            b = parsear(texto)
        except Exception:
            b = None
        con.execute("DELETE FROM items WHERE archivo = ?", (nombre,))
        if b:
            con.executemany("INSERT INTO items VALUES (?,?,?,?,?,?,?,?)",
                            [(nombre, b.carpeta, b.fecha, b.importador_rut, b.importador, b.proveedor, it.ncm,
                              it.descripcion.rstrip(".- ")) for it in b.items if it.ncm and it.descripcion])
        con.execute("INSERT OR REPLACE INTO archivos VALUES (?, ?)", (nombre, firma))
        if n % 200 == 0:
            con.commit()
            if avisar:
                avisar(f"  {n} de {len(nuevos)}…")
    con.commit()
    con.close()
    _cache.clear()
    return len(nuevos)


# --- aprender en la revisión -------------------------------------------------
def aprender(borrador, docs, ruta=None):
    """Une los códigos de producto de las facturas con el NCM de cada ítem del borrador. Devuelve cuántos guardó."""
    from .planilla import leer_items, paginas_de
    por_factura = []   # (número o "", texto, líneas)
    for d in docs:
        if d.tipo != "factura" or not Path(d.ruta).is_file() or Path(d.ruta).suffix.lower() != ".pdf":
            continue
        try:
            renglones = [r for p in paginas_de(d.ruta, usar_ocr=False) for r in p]
            lineas = leer_items(renglones)
        except Exception:
            continue
        if lineas:
            por_factura.append(("", d.texto or "", lineas))
    return _guardar_codigos(borrador, por_factura, ruta)


def _guardar_codigos(borrador, por_factura, ruta=None):
    """por_factura: [(número, texto, líneas)]. Cada ítem del borrador dice qué líneas de qué factura agrupa."""
    from .borrador import referencias_por_factura
    from .planilla import _norm
    if not por_factura:
        return 0
    filas = []
    for it in borrador.items:
        for fac, nros in referencias_por_factura(it).items():
            f = _norm(fac)
            lineas = next((ls for num, _, ls in por_factura if f and num and _norm(num) == f), None) or \
                next((ls for _, texto, ls in por_factura if f and f in _norm(texto)), None)
            if not lineas and len(por_factura) == 1 and borrador.cant_fac <= 1:
                lineas = por_factura[0][2]   # una sola factura: no hace falta encontrar su número
            if not lineas:
                continue
            numeradas = {int(l.nro): l for l in lineas if str(l.nro).isdigit()}
            if len(numeradas) != len(lineas):
                numeradas = dict(enumerate(lineas, 1))
            for n in nros:
                l = numeradas.get(n)
                if l and l.codigo and _norm(l.codigo):
                    filas.append((_norm(l.codigo), _clave_nombre(borrador.proveedor), borrador.importador,
                                  it.ncm, it.descripcion.rstrip(".- "), borrador.carpeta, l.codigo.strip()))
    if filas:
        with conectar(ruta) as con:
            con.executemany("INSERT OR REPLACE INTO codigos (codigo, proveedor, importador, ncm, descripcion, carpeta, "
                            "codigo_factura) VALUES (?,?,?,?,?,?,?)", filas)
        _cache.clear()
    return len(filas)


def aprender_de_mega6(borrador, raiz=None, avisar=None, usar_ocr=True, ruta=None):
    """Lee las facturas de la carpeta en Mega6 (imágenes RADE) y guarda sus códigos con el NCM del borrador."""
    import shutil
    import tempfile
    from .documentos import configurar_tesseract
    from .mega6 import documentos_de_carpeta
    from .planilla import leer_carpeta
    docs = [(d, r) for d, r in documentos_de_carpeta(borrador.carpeta, raiz=raiz) if d.tipo == "factura"]
    if not docs:
        return 0
    with tempfile.TemporaryDirectory() as tmp:
        for i, (d, r) in enumerate(docs, 1):
            shutil.copyfile(r, Path(tmp) / f"factura {i}{Path(r).suffix.lower()}")
        facturas = leer_carpeta(tmp, usar_ocr=usar_ocr and configurar_tesseract())
    return _guardar_codigos(borrador, [(f.numero, getattr(f, "texto", ""), f.lineas) for f in facturas], ruta)


# --- planilla de antecedentes de un cliente -----------------------------------
def clientes(ruta=None):
    """[(rut, nombre, despachos)] de la base, de más a menos despachos."""
    if not Path(ruta or ruta_base()).exists():
        return []
    with conectar(ruta) as con:
        filas = con.execute("SELECT rut, importador, COUNT(DISTINCT carpeta) FROM items WHERE importador != '' "
                            "GROUP BY rut, importador").fetchall()
    res = {}
    for rut, nombre, n in filas:
        clave = rut or nombre
        r, nom, tot, mejor = res.get(clave, (rut, nombre, 0, 0))
        res[clave] = (r, nombre if n > mejor else nom, tot + n, max(n, mejor))
    return sorted(((r, nom, tot) for r, nom, tot, _ in res.values()), key=lambda x: (-x[2], x[1]))


def _nombre_proveedor(nombre):
    """Nombre del proveedor sin la dirección que Mega6 le pega atrás («… SPA LAUTARO 2102-E QUILICU»)."""
    ws = nombre.split()
    corte = next((i for i, w in enumerate(ws) if i >= 2 and re.search(r"\d", w)), len(ws))
    return " ".join(ws[:corte]).strip(" ,.-") or nombre.strip()


def antecedentes_cliente(cliente, ruta=None):
    """{proveedor: [(código, descripción, NCM)]} de un cliente (RUT o nombre): primero los códigos de producto
    aprendidos de las facturas (el NCM del despacho más reciente), después las descripciones sin código."""
    with conectar(ruta) as con:
        items = con.execute("SELECT carpeta, proveedor, ncm, descripcion FROM items WHERE rut = ? OR importador = ?",
                            (cliente, cliente)).fetchall()
        carpetas = {c for c, *_ in items}
        codigos = [c for c in con.execute("SELECT codigo, proveedor, ncm, descripcion, carpeta, codigo_factura "
                                          "FROM codigos") if c[4] in carpetas]

    def reciente(c):
        return int(c) if str(c).isdigit() else 0
    nombres = defaultdict(lambda: defaultdict(int))
    for _, prov, _, _ in items:
        nombres[_clave_nombre(prov)][_nombre_proveedor(prov)] += 1
    res = {}
    for clave in sorted(nombres):
        con_codigo = {}
        for cod, prov, ncm, desc, carpeta, original in sorted((c for c in codigos if c[1] == clave),
                                                            key=lambda c: reciente(c[4])):
            con_codigo[cod] = (original or cod, desc, ncm)
        filas = sorted(con_codigo.values(), key=lambda f: f[0].upper())
        vistos = {(f[1], f[2]) for f in filas}
        sin_codigo = []
        for carpeta, prov, ncm, desc in sorted(items, key=lambda i: -reciente(i[0])):
            if _clave_nombre(prov) == clave and (desc, ncm) not in vistos:
                vistos.add((desc, ncm))
                sin_codigo.append(("", desc, ncm))
        nombre = max(nombres[clave].items(), key=lambda x: (x[1], len(x[0])))[0]
        res[nombre] = filas + sorted(sin_codigo, key=lambda f: (f[1], f[2]))
    return res


def leer_facturas_cliente(cliente, raiz=None, avisar=None, usar_ocr=True, ruta=None):
    """Lee en Mega6 las facturas de los despachos del cliente que todavía no se leyeron (los más nuevos primero).
    Lo leído queda guardado: la próxima vez solo se leen los despachos nuevos. Devuelve cuántos códigos aprendió."""
    from .borrador import extraer_texto_pdf, parsear
    from .mega6 import raiz_mega6
    raiz = Path(raiz) if raiz else raiz_mega6()
    if not raiz:
        return 0
    with conectar(ruta) as con:
        carpetas = con.execute("SELECT DISTINCT carpeta, archivo FROM items WHERE rut = ? OR importador = ?",
                               (cliente, cliente)).fetchall()
        leidas = {c for (c,) in con.execute("SELECT carpeta FROM leidas")}
    pendientes = sorted({(c, a) for c, a in carpetas if c and c not in leidas},
                        key=lambda x: -int(x[0]) if x[0].isdigit() else 0)
    if pendientes and avisar:
        avisar(f"Leyendo las facturas de {len(pendientes)} despachos en Mega6 (lo leído queda guardado; "
               "si lo cortás, la próxima vez sigue desde ahí)…")
    total = 0
    for n, (carpeta, archivo) in enumerate(pendientes, 1):
        try:
            p = raiz / "respaldo" / archivo
            texto = p.read_text(encoding="utf-8", errors="replace") if p.suffix.lower() == ".txt" \
                else extraer_texto_pdf(p)
            b = parsear(texto)
            b.carpeta = b.carpeta or carpeta
            k = aprender_de_mega6(b, raiz=raiz, usar_ocr=usar_ocr, ruta=ruta)
            total += k
            if avisar:
                avisar(f"  Carpeta {carpeta} ({n} de {len(pendientes)}): {k} códigos")
        except Exception as e:
            if avisar:
                avisar(f"  Carpeta {carpeta}: no pude leerla ({e})")
        with conectar(ruta) as con:
            con.execute("INSERT OR REPLACE INTO leidas VALUES (?)", (carpeta,))
    return total


def _archivo(nombre):
    return re.sub(r'[<>:"/\\|?*]+', " ", nombre).strip(" .")[:80] or "sin nombre"


def planillas_antecedentes(cliente, salida=None, formato="xlsx", avisar=print, usar_mega6=True, ruta=None,
                           raiz=None):
    """Una planilla por proveedor del cliente (A código, B descripción, C NCM). Devuelve (carpeta, [rutas])."""
    from openpyxl import Workbook
    from openpyxl.styles import Font
    from .planilla import FORMATOS, ruta_libre
    if usar_mega6:
        leer_facturas_cliente(cliente, raiz=raiz, avisar=avisar, ruta=ruta)
    datos = antecedentes_cliente(cliente, ruta=ruta)
    nombre = next((n for r, n, _ in clientes(ruta) if cliente in (r, n)), cliente)
    salida = Path(salida) if salida else Path.home() / "Documents" / "elGonza" / "antecedentes" / _archivo(nombre)
    salida.mkdir(parents=True, exist_ok=True)
    exts = FORMATOS.get(formato, [".xlsx"])
    rutas = []
    for prov, filas in datos.items():
        wb = Workbook()
        ws = wb.active
        ws.title = "Antecedentes"
        ws.append(["CODIGO", "DESCRIPCION", "NCM"])
        for c in ws[1]:
            c.font = Font(bold=True)
        for f in filas:
            ws.append(list(f))
        ws.column_dimensions["A"].width = 22
        ws.column_dimensions["B"].width = 70
        ws.column_dimensions["C"].width = 16
        ws.freeze_panes = "A2"
        base = ruta_libre(salida / f"Antecedentes {_archivo(prov)}.xlsx", exts)
        for ext in exts:
            r = base.with_suffix(ext)
            if ext == ".ods":
                from .ods import guardar_ods
                guardar_ods(wb, r)
            else:
                wb.save(r)
            rutas.append(r)
        if avisar:
            con_cod = sum(1 for f in filas if f[0])
            avisar(f"  {prov}: {len(filas)} filas ({con_cod} con código de producto)")
    return salida, rutas


# --- sugerir ------------------------------------------------------------------
GLOSARIO = {
    "VALVE": "VALVULA", "VALVES": "VALVULA", "BRASS": "LATON", "BRONZE": "BRONCE", "STEEL": "ACERO",
    "STAINLESS": "INOXIDABLE", "IRON": "HIERRO", "CAST": "FUNDIDO", "COPPER": "COBRE", "ALUMINIUM": "ALUMINIO",
    "ALUMINUM": "ALUMINIO", "PLASTIC": "PLASTICO", "RUBBER": "CAUCHO", "WOOD": "MADERA", "WOODEN": "MADERA",
    "GLASS": "VIDRIO", "PAPER": "PAPEL", "FILM": "PELICULA", "ADHESIVE": "ADHESIVO", "SELF": "AUTO",
    "CHECK": "RETENCION", "BALL": "ESFERICA", "SAFETY": "SEGURIDAD", "FOOT": "PIE", "GATE": "ESCLUSA",
    "TAP": "CANILLA", "TAPS": "CANILLA", "FAUCET": "GRIFO", "BIBCOCK": "CANILLA", "BIBCOCKS": "CANILLA",
    "PIPE": "TUBO", "PIPES": "TUBO", "TUBE": "TUBO", "HOSE": "MANGUERA", "FITTING": "ACCESORIO",
    "FITTINGS": "ACCESORIO", "ELBOW": "CODO", "TEE": "TEE", "UNION": "UNION", "NIPPLE": "NIPLE", "PUMP": "BOMBA",
    "PUMPS": "BOMBA", "MOTOR": "MOTOR", "ENGINE": "MOTOR", "CABLE": "CABLE", "WIRE": "ALAMBRE", "LAMP": "LAMPARA",
    "LIGHT": "LUZ", "BULB": "LAMPARA", "SWITCH": "INTERRUPTOR", "PLUG": "ENCHUFE", "SOCKET": "TOMACORRIENTE",
    "BATTERY": "BATERIA", "CHARGER": "CARGADOR", "SCREW": "TORNILLO", "SCREWS": "TORNILLO", "BOLT": "PERNO",
    "NUT": "TUERCA", "WASHER": "ARANDELA", "NAIL": "CLAVO", "TOOL": "HERRAMIENTA", "TOOLS": "HERRAMIENTA",
    "KNIFE": "CUCHILLO", "SCISSORS": "TIJERA", "HAMMER": "MARTILLO", "DRILL": "TALADRO", "SAW": "SIERRA",
    "TABLE": "MESA", "CHAIR": "SILLA", "CHAIRS": "SILLA", "SOFA": "SOFA", "BED": "CAMA", "WARDROBE": "ROPERO",
    "SHELF": "ESTANTE", "CABINET": "MUEBLE", "FURNITURE": "MUEBLE", "MATTRESS": "COLCHON", "PILLOW": "ALMOHADA",
    "TOWEL": "TOALLA", "SHEET": "SABANA", "BLANKET": "MANTA", "CURTAIN": "CORTINA", "CARPET": "ALFOMBRA",
    "SHIRT": "CAMISA", "SHIRTS": "CAMISA", "TROUSERS": "PANTALON", "PANTS": "PANTALON", "DRESS": "VESTIDO",
    "JACKET": "CAMPERA", "SHOES": "CALZADO", "SHOE": "CALZADO", "BOOTS": "BOTA", "SOCKS": "MEDIA", "BAG": "BOLSO",
    "BAGS": "BOLSO", "COTTON": "ALGODON", "POLYESTER": "POLIESTER", "KNITTED": "PUNTO", "WOVEN": "TEJIDO",
    "FABRIC": "TEJIDO", "YARN": "HILADO", "LEATHER": "CUERO", "TOY": "JUGUETE", "TOYS": "JUGUETE", "DOLL": "MUNECA",
    "GAME": "JUEGO", "BOOK": "LIBRO", "BOOKS": "LIBRO", "PRINTED": "IMPRESO", "LABEL": "ETIQUETA",
    "LABELS": "ETIQUETA", "BOX": "CAJA", "BOXES": "CAJA", "BOTTLE": "BOTELLA", "BOTTLES": "BOTELLA", "CAP": "TAPA",
    "CAPS": "TAPA", "LID": "TAPA", "CONTAINER": "ENVASE", "PACKAGING": "ENVASE", "COFFEE": "CAFE", "TEA": "TE",
    "SUGAR": "AZUCAR", "OIL": "ACEITE", "WINE": "VINO", "BEER": "CERVEZA", "JUICE": "JUGO", "MILK": "LECHE",
    "CHEESE": "QUESO", "MEAT": "CARNE", "BEEF": "BOVINA", "PORK": "PORCINA", "CHICKEN": "POLLO", "FISH": "PESCADO",
    "FROZEN": "CONGELADO", "FRESH": "FRESCO", "DRIED": "SECO", "RICE": "ARROZ", "FLOUR": "HARINA", "SALT": "SAL",
    "SAUCE": "SALSA", "COOKIES": "GALLETITA", "CHOCOLATE": "CHOCOLATE", "CANDY": "CARAMELO", "SOAP": "JABON",
    "SHAMPOO": "CHAMPU", "CREAM": "CREMA", "PERFUME": "PERFUME", "MEDICINE": "MEDICAMENTO", "SYRINGE": "JERINGA",
    "GLOVES": "GUANTE", "MASK": "MASCARA", "PHONE": "TELEFONO", "MOBILE": "CELULAR", "CELLULAR": "CELULAR",
    "COMPUTER": "COMPUTADORA", "LAPTOP": "COMPUTADORA", "MONITOR": "MONITOR", "PRINTER": "IMPRESORA",
    "KEYBOARD": "TECLADO", "MOUSE": "MOUSE", "CAMERA": "CAMARA", "SPEAKER": "PARLANTE", "HEADPHONES": "AURICULAR",
    "TELEVISION": "TELEVISOR", "TV": "TELEVISOR", "REFRIGERATOR": "REFRIGERADOR", "FRIDGE": "REFRIGERADOR",
    "FREEZER": "CONGELADOR", "WASHING": "LAVAR", "MACHINE": "MAQUINA", "MACHINES": "MAQUINA", "FAN": "VENTILADOR",
    "HEATER": "CALEFACTOR", "AIR": "AIRE", "CONDITIONER": "ACONDICIONADO", "OVEN": "HORNO", "STOVE": "COCINA",
    "KITCHEN": "COCINA", "BATHROOM": "BANO", "SINK": "PILETA", "TOILET": "INODORO", "SHOWER": "DUCHA",
    "MIRROR": "ESPEJO", "DOOR": "PUERTA", "WINDOW": "VENTANA", "LOCK": "CERRADURA", "KEY": "LLAVE", "HANDLE": "MANIJA",
    "SPARE": "REPUESTO", "PARTS": "PARTE", "PART": "PARTE", "ACCESSORIES": "ACCESORIO", "FILTER": "FILTRO",
    "TIRE": "NEUMATICO", "TIRES": "NEUMATICO", "TYRE": "NEUMATICO", "WHEEL": "RUEDA", "CAR": "AUTOMOVIL",
    "VEHICLE": "VEHICULO", "BICYCLE": "BICICLETA", "PAINT": "PINTURA", "INK": "TINTA", "GLUE": "COLA",
    "RESIN": "RESINA", "POLYETHYLENE": "POLIETILENO", "POLYPROPYLENE": "POLIPROPILENO", "PVC": "PVC",
    "FERTILIZER": "FERTILIZANTE", "SEEDS": "SEMILLA", "PLANT": "PLANTA", "CHEMICAL": "QUIMICO", "ACID": "ACIDO",
    "WHITE": "BLANCO", "BLACK": "NEGRO", "MATTE": "MATE", "GLOSS": "BRILLANTE", "TRANSPARENT": "TRANSPARENTE",
}
VACIAS = set("""DE DEL LA LAS LOS EL EN CON PARA POR SIN UNA UNO UN Y O A AL SU SUS LAS DEMAS LOS DEMAS QUE COMO
TIPO TIPOS MARCA MODELO CODIGO REF THE WITH AND FOR OF IN TO ON BY FROM NEW PCS SET SETS UNIT UNITS SIZE COLOR
MM CM INCH TOTAL ITEM""".split())


def _sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn")


def palabras(texto):
    """Raíces (5 letras) de las palabras significativas, traducidas al español."""
    t = _sin_tildes(texto).upper()
    res = set()
    for w in re.findall(r"[A-Z]{3,}", t):
        w = GLOSARIO.get(w, w)
        if w in VACIAS:
            continue
        for x in w.split():
            res.add(x[:5])
    return res


def _clave_nombre(nombre):
    """Primeras dos palabras significativas del nombre de una empresa, para comparar proveedores."""
    ws = [w for w in re.findall(r"[A-Z0-9]{3,}", _sin_tildes(nombre).upper())
          if w not in {"CO", "LTD", "LTDA", "SA", "S.A", "INC", "LLC", "GMBH", "SRL", "CORP", "COMPANY", "LIMITED",
                       "INDUSTRIAL", "TRADING", "IMPORT", "EXPORT", "INTERNATIONAL"}]
    return " ".join(ws[:2])


_cache = {}


def _datos(ruta=None):
    r = str(ruta or ruta_base())
    if r in _cache:
        return _cache[r]
    if not Path(r).exists():
        _cache[r] = None
        return None
    with conectar(r) as con:
        items = con.execute("SELECT carpeta, importador, proveedor, ncm, descripcion FROM items").fetchall()
        codigos = con.execute("SELECT codigo, proveedor, importador, ncm, descripcion, carpeta FROM codigos").fetchall()
    # se agrupan descripciones iguales: (importador, proveedor, ncm, descripcion) -> carpetas
    grupos = defaultdict(list)
    for carpeta, imp, prov, ncm, desc in items:
        grupos[(imp, _clave_nombre(prov), ncm, desc)].append(carpeta)
    filas = [(k, palabras(k[3]), v) for k, v in grupos.items()]
    indice = defaultdict(list)
    for i, (_, ws, _) in enumerate(filas):
        for w in ws:
            indice[w].append(i)
    _cache[r] = (filas, indice, len(filas) or 1, codigos)
    return _cache[r]


def importador_en_texto(texto, ruta=None):
    """Importador de la base cuyo nombre aparece en el texto de la factura ("TO: EFUSION S.A.")."""
    d = _datos(ruta)
    if not d:
        return ""
    t = " " + re.sub(r"[^A-Z0-9]+", " ", _sin_tildes(texto).upper()) + " "
    mejor = ""
    for imp in {k[0] for k, _, _ in d[0]}:
        clave = _clave_nombre(imp)
        if clave and f" {clave} " in t and len(clave) > len(mejor):
            mejor = imp
    return mejor


def proveedor_en_texto(texto, ruta=None):
    """Proveedor de la base cuyo nombre aparece en el texto de la factura."""
    d = _datos(ruta)
    if not d:
        return ""
    t = " " + re.sub(r"[^A-Z0-9]+", " ", _sin_tildes(texto).upper()) + " "
    claves = {k[1] for k, _, _ in d[0]} | {c[1] for c in d[3]}
    return max((c for c in claves if c and f" {c} " in t), key=len, default="")


def buscar(codigo, descripcion, importador="", proveedor="", ruta=None):
    """(ncm, descripción del despacho, motivo, puntaje) del mejor antecedente, o None."""
    import math
    from .planilla import _norm
    d = _datos(ruta)
    if not d:
        return None
    filas, indice, total, codigos = d
    prov = _clave_nombre(proveedor)
    c = _norm(codigo)
    if c:
        mismos = [x for x in codigos if x[0] == c]
        if prov:
            mismos = [x for x in mismos if x[1] == prov] or mismos
        if mismos:
            votos = defaultdict(list)
            for x in mismos:
                votos[x[3]].append(x[5])
            ncm, carpetas = max(votos.items(), key=lambda kv: len(kv[1]))
            otros = f" (también se declaró en {', '.join(k for k in votos if k != ncm)})" if len(votos) > 1 else ""
            desc_es = next(x[4] for x in mismos if x[3] == ncm)
            return ncm, desc_es, (f"Antecedente: el código {codigo} se declaró en {ncm} en "
                          f"{len(carpetas)} despacho{'s' if len(carpetas) > 1 else ''} "
                          f"(carpeta {', '.join(sorted(set(carpetas))[-3:])}){otros}."), 1.0
    ws = palabras(descripcion)
    if not ws:
        return None
    idf = {w: math.log(1 + total / (1 + len(indice.get(w, ())))) for w in ws}
    peso_total = sum(idf.values()) or 1
    por_ncm = defaultdict(lambda: [0.0, None, 0])
    candidatas = {i for w in ws for i in indice.get(w, ())}
    for i in candidatas:
        (imp, p, ncm, desc), dws, carpetas = filas[i]
        comunes = ws & dws
        # una sola palabra en común no alcanza («ANATOMIA VETERINARIA» no es una vacuna veterinaria)
        if len(comunes) < min(2, len(ws), len(dws)):
            continue
        s = sum(idf[w] for w in comunes) / peso_total
        s *= min(1.0, 0.5 + len(comunes) / (len(dws) or 1))   # castiga descripciones largas que coinciden poco
        if importador and imp == importador:
            s *= 1.4
        if prov and p == prov:
            s *= 1.3
        acc = por_ncm[ncm]
        if s > acc[0]:
            acc[0], acc[1] = s, (desc, imp, carpetas)
        acc[2] += len(carpetas)
    if not por_ncm:
        return None
    ncm, (s, (desc, imp, carpetas), veces) = max(por_ncm.items(), key=lambda kv: (round(kv[1][0], 3), kv[1][2]))
    otros = sorted(((v[0], k) for k, v in por_ncm.items() if k != ncm and v[0] >= s * 0.8), reverse=True)[:2]
    motivo = (f"Antecedente de Mega6: «{desc}» de {imp} (carpeta {carpetas[-1]}) se declaró en {ncm}"
              f"{'; ' + str(veces) + ' ítems con ese NCM' if veces > 1 else ''}.")
    if otros:
        motivo += " Otros parecidos: " + ", ".join(k for _, k in otros) + "."
    return ncm, desc, motivo, min(s, 1.0)
