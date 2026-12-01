"""Genera entregables/SUMA-Trazabilidad-Sprints-1-3.xlsx a partir de las specs y del backlog.

Fuentes: entregables/Backlog_del_producto (3).xlsx (hoja BKL-G1), specs/TRAZABILIDAD.md,
specs/sprint-{1,2,3}/README.md y las especificacion.md / tareas.md de cada funcionalidad.

Uso (desde cualquier carpeta):  python scripts/generar-trazabilidad.py
Requiere: pip install openpyxl
"""
import datetime
import re, pathlib, openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

BASE = pathlib.Path(__file__).resolve().parent.parent
SPECS = BASE / "specs"
OUT = BASE / "entregables" / "SUMA-Trazabilidad-Sprints-1-3.xlsx"
HU_RE = re.compile(r"HU-\d{3}")

def cells(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]

def clean(s):
    s = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", s)
    return s.replace("**", "").replace("`", "").replace("*", "").strip()

# ---------- 1. Backlog Excel (BKL-G1)
ws = openpyxl.load_workbook(BASE / "entregables/Backlog_del_producto (3).xlsx", data_only=True)["BKL-G1"]
bk, epicas = {}, {}
for r in ws.iter_rows(values_only=True):
    r = [c for c in r if c is not None]
    if len(r) >= 10 and str(r[4]).startswith("HU-"):
        bk[r[4]] = dict(epica=r[0], rol=r[5], deseo=r[6], para=r[7], criterio=r[8], sprint=int(str(r[9]).strip()))
        epicas[r[0]] = f"{r[2]}"

# ---------- 2. TRAZABILIDAD.md (UR, RF, CU oficiales)
tz = {}
for line in (SPECS / "TRAZABILIDAD.md").read_text(encoding="utf-8").splitlines():
    if re.match(r"\|\s*HU-\d{3}\s*\|", line):
        c = cells(line)
        tz[c[0]] = dict(ur=c[3], rf=c[4], cu=c[5], spec=clean(c[6]))

# ---------- 3. READMEs de sprint (funcionalidades, estado, RNF, criterios, pruebas)
func_of, estado_of, readme = {}, {}, {}
semanas = {}
for s in (1, 2, 3):
    txt = (SPECS / f"sprint-{s}/README.md").read_text(encoding="utf-8")
    m = re.search(r"\| Semanas \| ([^|]+) \|", txt); semanas[s] = m.group(1).strip()
    sec = None
    for line in txt.splitlines():
        if line.startswith("## "): sec = line
        if not line.startswith("| "): continue
        c = cells(line)
        if sec and "Funcionalidades" in sec and re.match(r"\d\d$", c[0]):
            for hu in HU_RE.findall(c[2]):
                func_of[hu] = f"sprint-{s}/{re.search(r'\(([^/]+)/', c[4]).group(1)}" if "(" in c[4] else ""
                estado_of[hu] = clean(c[-1])
        if sec and "Matriz" in sec and HU_RE.match(c[0]):
            hu = HU_RE.match(c[0]).group(0)
            rfr = c[3]
            rnf = rfr.split("·", 1)[1].strip() if "·" in rfr else ""
            if s < 3:
                readme[hu] = dict(rnf=rnf, ca=clean(c[5]), prueba=clean(c[6]))
            else:
                readme[hu] = dict(rnf=rnf, ca="", prueba=clean(c[5]))
func_of["HU-055"] = "sprint-3/03-configuracion-perfil"
estado_of["HU-055"] = "Duplicada de HU-023 (sin entrega adicional)"

# ---------- 4. Specs: criterios CA y tareas pendientes
crit_rows, pend, titulo, ca_por_hu = [], {}, {}, {}
for s in (1, 2, 3):
    for d in sorted((SPECS / f"sprint-{s}").iterdir()):
        if not d.is_dir(): continue
        rel = f"sprint-{s}/{d.name}"
        sp = (d / "especificacion.md").read_text(encoding="utf-8")
        titulo[rel] = sp.splitlines()[0].replace("# Especificación · ", "").strip()
        hus_spec = HU_RE.findall(re.search(r"\| Historias?[^|]*\| ([^\n]+)", sp).group(1)) if re.search(r"\| Historias?[^|]*\| ([^\n]+)", sp) else []
        for line in sp.splitlines():
            if re.match(r"\|\s*CA-\d+", line):
                c = cells(line)
                req = c[1] if len(c) == 5 else ""
                hus = HU_RE.findall(req) or hus_spec
                crit_rows.append([s, rel, titulo[rel], c[0], ", ".join(hus), clean(req), clean(c[-3]), clean(c[-2]), clean(c[-1])])
                for h in hus: ca_por_hu.setdefault(h, set()).add(f"{d.name[:2]}·{c[0]}")
        t = (d / "tareas.md").read_text(encoding="utf-8") if (d / "tareas.md").exists() else ""
        pend[rel] = [clean(re.sub(r"^- \[ \] ", "", l)).split(" *Avance")[0] for l in t.splitlines() if l.startswith("- [ ]")]

# ---------- 5. Filas de la matriz
hus = sorted([h for h, v in bk.items() if v["sprint"] <= 3])
rows = []
for h in hus:
    b, t, r = bk[h], tz.get(h, {}), readme.get(h, {})
    f = func_of.get(h, "")
    ca = r.get("ca") or (" · ".join(sorted(ca_por_hu.get(h, []))) if h in ca_por_hu else "")
    rows.append([b["sprint"], semanas[b["sprint"]], b["epica"], epicas[b["epica"]], h, b["rol"], b["deseo"], b["para"],
                 b["criterio"], t.get("ur", ""), t.get("rf", ""), r.get("rnf", ""), t.get("cu", ""),
                 titulo.get(f, ""), f"specs/{f}/especificacion.md" if f else "", ca, r.get("prueba", ""),
                 estado_of.get(h, ""), "\n".join(pend.get(f, [])) or "—"])
# Transversal RNF-05
rows.append([1, semanas[1], "—", "Requisito no funcional transversal", "RNF-05 (transversal)", "—", "proteger los datos personales en reposo",
             "cumplir la protección de datos", "Correo, celular y número de cuenta cifrados en la base", "UR-51", "—", "RNF-05", "—",
             titulo["sprint-1/03-proteccion-datos"], "specs/sprint-1/03-proteccion-datos/especificacion.md",
             readme.get("Transversal", {}).get("ca", "03 · CA-01 a CA-07"), "RNF-05: migra datos personales… · RNF-05: producción no arranca sin SUMA_DATA_KEY",
             "Verificada", "\n".join(pend["sprint-1/03-proteccion-datos"]) or "—"])
# Transversal correo
rows.append([2, semanas[2], "EPI-01 · EPI-02 · EPI-06", "Ampliación transversal", "Correo transaccional (HU-001, HU-003, HU-004, HU-014, HU-023)", "—",
             "enviar correos transaccionales por cualquier proveedor SMTP", "que 2FA, recuperación y confirmación lleguen al usuario", "—",
             "—", "RF-08-2, RF-07, RF-02, RF-03", "RNF-06, RNF-12, RNF-14", "—", titulo["sprint-2/08-correo-transaccional"],
             "specs/sprint-2/08-correo-transaccional/especificacion.md", "08 · CA-01 a CA-08", "backend/test/correo.test.mjs · correo-integracion.test.mjs",
             "Implementada; medición RNF-14 diferida", "\n".join(pend["sprint-2/08-correo-transaccional"]) or "—"])
rows.sort(key=lambda x: (x[0], x[4]))
for row in rows:
    if row[4] == "HU-055":
        row[15] = row[16] = "Véase HU-023"
    for i, v in enumerate(row):
        if v in (None, ""): row[i] = "—"

# ---------- 6. Escribir libro
wb = openpyxl.Workbook()
F = "Arial"
hdr_font = Font(name=F, bold=True, color="FFFFFF", size=10)
hdr_fill = PatternFill("solid", start_color="1F4E78")
body = Font(name=F, size=9)
thin = Side(style="thin", color="BFBFBF")
border = Border(left=thin, right=thin, top=thin, bottom=thin)
sprint_fill = {1: "DDEBF7", 2: "E2EFDA", 3: "FFF2CC"}

def sheet(ws, title, headers, data, widths, sprint_col=0, table_name=None, subtitle=None):
    ws.title = title
    ws["A1"] = f"SUMA · {title}"; ws["A1"].font = Font(name=F, bold=True, size=14, color="1F4E78")
    ws["A2"] = subtitle or ""; ws["A2"].font = Font(name=F, italic=True, size=9, color="595959")
    hr = 4
    for i, h in enumerate(headers, 1):
        c = ws.cell(hr, i, h); c.font = hdr_font; c.fill = hdr_fill; c.border = border
        c.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
    for ri, row in enumerate(data, hr + 1):
        for ci, v in enumerate(row, 1):
            c = ws.cell(ri, ci, v); c.font = body; c.border = border
            c.alignment = Alignment(wrap_text=True, vertical="top")
            if sprint_col is not None and isinstance(row[sprint_col], int):
                c.fill = PatternFill("solid", start_color=sprint_fill[row[sprint_col]])
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[hr].height = 32
    ws.freeze_panes = ws.cell(hr + 1, 6 if len(headers) > 10 else 2)
    ref = f"A{hr}:{get_column_letter(len(headers))}{hr + len(data)}"
    ws.auto_filter.ref = ref
    return hr, hr + len(data)

H1 = ["Sprint", "Semanas", "Épica", "Descripción de la épica", "Historia (HU)", "Como (rol)", "Deseo", "Para",
      "Criterio de aceptación (backlog)", "UR", "RF", "RNF", "Casos de uso (EA)", "Funcionalidad", "Especificación",
      "Criterios CA de la spec", "Prueba automatizada", "Estado", "Tareas pendientes de la funcionalidad"]
ws1 = wb.active
f1, l1 = sheet(ws1, "Matriz HU", H1, rows, [7, 9, 11, 22, 14, 13, 30, 26, 40, 13, 24, 18, 20, 24, 30, 22, 36, 26, 44],
               subtitle="Trazabilidad de las historias de los Sprints 1 a 3: backlog → requisitos → casos de uso → spec → criterios → pruebas → estado")

H2 = ["Sprint", "Carpeta de la funcionalidad", "Funcionalidad", "ID", "Historias", "Requisito", "Dado", "Cuando", "Entonces"]
ws2 = wb.create_sheet()
f2, l2 = sheet(ws2, "Criterios CA", H2, crit_rows, [7, 30, 30, 8, 16, 26, 34, 34, 50],
               subtitle="Criterios de aceptación (Dado / Cuando / Entonces) de cada especificación; los CA trasladados conservan su número original")

# Resumen con fórmulas
ws3 = wb.create_sheet("Resumen")
ws3["A1"] = "SUMA · Resumen por sprint"; ws3["A1"].font = Font(name=F, bold=True, size=14, color="1F4E78")
ws3["A2"] = "Conteos calculados con fórmulas sobre las hojas «Matriz HU» y «Criterios CA»"; ws3["A2"].font = Font(name=F, italic=True, size=9, color="595959")
hdr = ["Sprint", "Semanas", "Filas en la matriz (HU + transversales)", "Historias HU del backlog", "Criterios CA", "Funcionalidades especificadas"]
for i, h in enumerate(hdr, 1):
    c = ws3.cell(4, i, h); c.font = hdr_font; c.fill = hdr_fill; c.border = border
    c.alignment = Alignment(wrap_text=True, horizontal="center", vertical="center")
nfunc = {s: len([d for d in (SPECS / f"sprint-{s}").iterdir() if d.is_dir()]) for s in (1, 2, 3)}
M, C = f"'Matriz HU'!$A${f1+1}:$A${l1}", f"'Criterios CA'!$A${f2+1}:$A${l2}"
HUcol = f"'Matriz HU'!$E${f1+1}:$E${l1}"
for i, s in enumerate((1, 2, 3), 5):
    vals = [s, semanas[s], f"=COUNTIF({M},A{i})", f'=COUNTIFS({M},A{i},{HUcol},"HU-*")', f"=COUNTIF({C},A{i})", nfunc[s]]
    for j, v in enumerate(vals, 1):
        c = ws3.cell(i, j, v); c.font = body; c.border = border; c.alignment = Alignment(horizontal="center")
        c.fill = PatternFill("solid", start_color=sprint_fill[s])
    ws3.cell(i, 6).font = Font(name=F, size=9, color="0000FF")
ws3.cell(8, 1, "Total").font = Font(name=F, bold=True, size=10)
for j in (3, 4, 5, 6):
    col = get_column_letter(j)
    c = ws3.cell(8, j, f"=SUM({col}5:{col}7)"); c.font = Font(name=F, bold=True, size=10); c.border = border
    c.alignment = Alignment(horizontal="center")
ws3["A10"] = "La columna «Funcionalidades especificadas» (azul) es un dato fijo: el número de carpetas sprint-N/NN-* en specs/."
ws3["A11"] = "HU-055 cuenta como fila del backlog pero es duplicada de HU-023 y no suma una entrega adicional."
for a in ("A10", "A11"): ws3[a].font = Font(name=F, size=9, italic=True)
for i, w in enumerate([10, 12, 22, 18, 14, 18], 1): ws3.column_dimensions[get_column_letter(i)].width = w

ws4 = wb.create_sheet("Fuentes")
fuentes = [
    ("Planificación (sprint, épica, rol, deseo, criterio)", "entregables/Backlog_del_producto (3).xlsx · hoja BKL-G1"),
    ("UR, RF y CU oficiales", "specs/TRAZABILIDAD.md"),
    ("RNF, criterios por HU, pruebas y estado", "specs/sprint-1/README.md · sprint-2/README.md · sprint-3/README.md"),
    ("Criterios CA y tareas pendientes", "specs/sprint-N/NN-*/especificacion.md y tareas.md"),
    ("Casos de uso", "entregables/SUMA-Diagramas_Vistas.eapx (etiquetas guardadas en EA)"),
    ("Pruebas", "backend/test/sprint.test.mjs · sprint3.test.mjs · correo.test.mjs · frontend features.spec.ts / auth.spec.ts · e2e/smoke.cjs"),
    ("Generado", f"{datetime.date.today().isoformat()} con scripts/generar-trazabilidad.py"),
]
ws4["A1"] = "SUMA · Fuentes de la trazabilidad"; ws4["A1"].font = Font(name=F, bold=True, size=14, color="1F4E78")
for i, (a, b) in enumerate(fuentes, 3):
    ws4.cell(i, 1, a).font = Font(name=F, bold=True, size=10); ws4.cell(i, 2, b).font = Font(name=F, size=10)
ws4.column_dimensions["A"].width = 48; ws4.column_dimensions["B"].width = 100

wb.move_sheet("Resumen", offset=-2)
wb.active = 0
wb.save(OUT)
print(OUT, len(rows), "filas;", len(crit_rows), "criterios")
