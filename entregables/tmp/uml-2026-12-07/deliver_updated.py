import json,csv,html,hashlib,zipfile
from pathlib import Path
from collections import Counter
from PIL import Image
T=Path(__file__).resolve().parent;ROOT=T.parents[2];E=ROOT/'entregables';OUT=E/'diagramas/Actualizados-2026-12-07'
src=json.loads((T/'sources.json').read_text(encoding='utf-8'));exp=json.loads((T/'expected.json').read_text(encoding='utf-8'));manifest=json.loads((T/'export-manifest.json').read_text(encoding='utf-8'))
verification=json.loads((T/'updated/verification.json').read_text(encoding='utf-8'))
assert verification['estado']=='VERIFICADO'
assert set(json.loads((T/'exported-all.json').read_text(encoding='utf-8-sig')))=={i['file'] for i in manifest}
assert json.loads((T/'classes-routing.json').read_text(encoding='utf-8'))['checks']['segments_crossing_boxes']==0
files=[]
for item in manifest:
    path=OUT/item['file'];assert path.exists(),str(path)
    with Image.open(path) as im:im.verify()
    files.append(item)
counts=Counter(i['group'] for i in files)
escape=lambda x:html.escape(str(x))
sections=[]
for group,title in [('generales','Generales por módulo'),('clases','Clases y entidades'),('contexto','Contexto')]:
    sections.append('<section><h2>'+title+'</h2><div class="grid">'+''.join('<a class="card" href="'+i['file']+'">'+escape(i['name'])+'</a>' for i in files if i['group']==group)+'</div></section>')
rows=[]
for r in src['rf']:
    if r['code'].count('-')!=1:continue
    c=r['code'];sequence=[i for i in files if i['group']=='secuencias' and i['file'].split('/')[-1].startswith(c+'-')]
    links='<a href="requisitos/'+c+'.png">Casos de uso</a> · <a href="actividades/'+c+'-activity.png">Actividad</a><br>'+''.join('<a href="'+i['file']+'">'+escape(i['name'].split(' - ',1)[-1])+'</a><br>' for i in sequence)
    rows.append('<tr><td><strong>'+c+'</strong><br>'+escape(r['values'][2])+'</td><td>'+escape(r['values'][1])+'</td><td>'+links+'</td></tr>')
style='body{font:16px/1.55 system-ui,sans-serif;color:#163143;background:#f4f7f9;margin:0}main{max-width:1180px;margin:auto;padding:38px}h1{font-size:36px;margin:0}h2{margin-top:32px}p{max-width:85ch}section{background:white;padding:22px;margin:22px 0;border:1px solid #d8e2e8;border-radius:12px}a{color:#075d90}table{width:100%;border-collapse:collapse}th,td{padding:14px;border-bottom:1px solid #d8e2e8;text-align:left;vertical-align:top}th{background:#e8f0f4}td:first-child{width:28%}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px}.card{padding:14px;background:#edf4f7;border-radius:8px;text-decoration:none}.meta{color:#526b79}input{font:inherit;padding:10px;width:min(600px,90%);border:1px solid #9bb1bf;border-radius:6px}.stats{font-size:19px;font-weight:650}small{font-size:13px}'
text='<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SUMA · Diagramas actualizados 2026-12-07</title><style>'+style+'</style><main><h1>SUMA · Diagramas actualizados</h1><p class="meta">Corte documental: 7 de diciembre de 2026</p><p class="stats">20 módulos · 60 RF · 222 subrequisitos · 60 actividades · 143 secuencias</p><p>Modelo editable: <a href="../../SUMA-Diagramas_Actualizados_2026-12-07.eapx">abrir archivo de Enterprise Architect</a>. Las imágenes se exportaron directamente desde ese modelo. La versión conserva las identidades originales y la navegación compuesta entre RF y detalle.</p><p><a href="../../LEEME-Diagramas_Actualizados_2026-12-07.txt">Guía y decisiones del corte</a> · <a href="cobertura.csv">Cobertura y filas de origen</a> · <a href="cambios.csv">Cambios respecto al modelo anterior</a></p>'+''.join(sections)+'<section><h2>Casos de uso, actividades y secuencias</h2><p><input id="q" aria-label="Filtrar diagramas" placeholder="Buscar por RF, nombre o módulo…"></p><table><thead><tr><th>Requisito</th><th>Módulo</th><th>Diagramas nativos</th></tr></thead><tbody>'+''.join(rows)+'</tbody></table></section><p class="meta">Los requisitos del Sprint 5 y las propuestas de diseño conservan su estado. Este modelo no acredita aceptación del PO ni integración con la fuente institucional real.</p></main><script>document.getElementById("q").addEventListener("input",function(){const q=this.value.toLocaleLowerCase();document.querySelectorAll("tbody tr").forEach(r=>r.hidden=!r.textContent.toLocaleLowerCase().includes(q))})</script></html>'
(OUT/'index.html').write_text(text,encoding='utf-8')
with (OUT/'cobertura.csv').open('w',newline='',encoding='utf-8-sig') as f:
    w=csv.writer(f);w.writerow(['Código','Módulo','Nombre exacto','Hoja fuente','Fila','Object_ID','Diagrama detalle','Diagrama general','Imagen detalle','Imagen actividad'])
    for r in src['rf']:
        c=r['code'];parent=c if c.count('-')==1 else c.rsplit('-',1)[0];e=exp['rf'][c]
        w.writerow([c,r['values'][1],r['values'][2],'Req. Funcionales',r['row'],e['id'],e['diagram'],e['moduleDiagram'],'requisitos/'+parent+'.png','actividades/'+parent+'-activity.png'])
with (OUT/'cambios.csv').open('w',newline='',encoding='utf-8-sig') as f:
    w=csv.writer(f);w.writerow(['Código','Tipo','Fila','Antes','Después'])
    for r in src['changed']:w.writerow([r['code'],'Nuevo' if r['before'] is None else 'Actualizado',r['row'],json.dumps(r['before'],ensure_ascii=False),json.dumps(r['after'],ensure_ascii=False)])
with (OUT/'clases-fuentes.csv').open('w',newline='',encoding='utf-8-sig') as f:
    w=csv.writer(f);w.writerow(['Clase','Cambio','Estado','RF','Fuente','Notas'])
    cp=json.loads((T/'classes-update.json').read_text(encoding='utf-8'))
    for kind in ['updates','new_classes']:
        for c in cp[kind]:w.writerow([c['name'],kind,c['status'],c['rf'],str(c['source']),c['notes']])
report=f'''SUMA — DIAGRAMAS ACTUALIZADOS
Corte: 7 de diciembre de 2026

ARCHIVO PRINCIPAL
SUMA-Diagramas_Actualizados_2026-12-07.eapx
Abrir con Enterprise Architect. Se creó desde SUMA-Diagramas_Vistas_Final.eapx sin sobrescribir los modelos anteriores.

NAVEGACIÓN EN ENTERPRISE ARCHITECT
SUMA > Vista de Escenarios > 00 General RF y subrequisitos > 00 Generales por módulo.
Cada RF principal es compuesto: doble clic abre el diagrama con sus subrequisitos.
SUMA > Vista de Procesos > Diagramas de actividades / Diagramas de secuencia.
SUMA > Vista Lógica > Diagrama Clases > 00 Clases general del sistema y ocho vistas por grupo.
SUMA > Vista de Escenarios > 01 Trazabilidad documental vigente: las 74 HU, 62 UR y 29 RNF con filas de origen y dependencias.

COBERTURA DEL CORTE
20 módulos oficiales; 60 RF principales y 222 subrequisitos exactos de Excel.
60 actividades y 143 secuencias por operación. Se conserva la separación entre interfaz, coordinación, persistencia y servicios externos; las firmas/mensajes de análisis no afirman implementación de clases.
84 clases/interfaces/entidades en el general: 56 identidades anteriores conservadas y 28 elementos añadidos. Se actualizaron atributos, operaciones, estados y fuentes de 11 clases anteriores.
293 exportaciones vigentes: 20 generales, 60 detalles RF, 60 actividades, 143 secuencias, 9 clases y 1 contexto.
El modelo conserva además 65 vistas complementarias anteriores, identificadas como complementarias; el alcance de este corte se consulta por RF.

CAMBIOS PRINCIPALES
RF-51..60: campañas de premios; productos y contacto comercial; bandeja del asesor; marcas aliadas; juegos interactivos; gestión de juegos; borradores con IA; cupones; beneficios financieros; agencias.
RF-17: seis tipos de logro. RF-21: módulos y prueba final. RF-22: intentos ilimitados y puntos una sola vez. RF-23-5: borrador de taller con IA revisado antes de publicar. RF-47-5: términos de puntos, canjes y contacto.
Separación saldo canjeable por campaña/acumulado histórico; moderación previa sin inventar RF-30-4; validación institucional automática e idempotente; ubicación de agencias solo local con permiso.

CRITERIO DE FUENTES Y DIFERENCIAS DOCUMENTALES
Los nombres, responsables, dependencias y descripciones RF se copiaron de DocumentacionResumenRequisitos (1) (1).xlsx; se incluyen todas las líneas de continuación y su fila. Las HU y sprints proceden del backlog actualizado. Las reglas se contrastaron con specs y las clases con el código disponible.
RF-22-1 fija aprobación en 70 %, mientras una especificación permite parametrizar el porcentaje: el modelo conserva 70 % de la matriz oficial y deja registrada aquí esa diferencia, sin modificar la especificación.
La especificación de talleres contiene dos CA-10: se cubren tanto generación con IA como puntos por asistencia; se conserva el archivo fuente del usuario.
Los conteos antiguos y referencias a aprobación manual de documentación histórica no definen este corte. La validación sigue automática; la integración con la fuente institucional real conserva pendiente el contrato de la Cooperativa.
Los elementos del Sprint 5 expresan diseño/planificación. Dibujarlos no acredita aceptación del PO ni cierre integral de esos sprints. HU-074 conserva el sprint que indica el backlog aunque existe código del buscador.

VALIDACIÓN
Enterprise Architect abrió la nueva copia y exportó sus 293 diagramas vigentes.
Verificación estructural: {verification['comprobaciones']} comprobaciones; sin errores. Se contrastaron nombres/notas con Excel, identidades, jerarquías, enlaces compuestos, trazabilidad, nodos alcanzables y orden de mensajes.
Se revisaron visualmente muestras de generales, detalles RF, clases, contexto, actividades y secuencias; se verificó la integridad de todas las imágenes PNG.
El archivo original y los dos Excel permanecen intactos respecto al inicio de este trabajo.

CONSULTA SIN ENTERPRISE ARCHITECT
diagramas/Actualizados-2026-12-07/index.html
Cobertura, cambios y fuentes de clases se entregan como CSV junto al índice.
'''
(E/'LEEME-Diagramas_Actualizados_2026-12-07.txt').write_text(report,encoding='utf-8')
# Reconcile source hashes after the complete build.
for name,meta in src['sources'].items():assert hashlib.sha256((E/name).read_bytes()).hexdigest()==meta['sha256'],name+' fue modificado'
base=json.loads((T/'inventory.json').read_text(encoding='utf-8'));assert hashlib.sha256((E/'SUMA-Diagramas_Vistas_Final.eapx').read_bytes()).hexdigest().upper()==base['sha256']
bundle=E/'SUMA-Diagramas_Actualizados_2026-12-07.zip'
with zipfile.ZipFile(bundle,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for p in [E/'SUMA-Diagramas_Actualizados_2026-12-07.eapx',E/'LEEME-Diagramas_Actualizados_2026-12-07.txt',*sorted(OUT.rglob('*'))]:
        if p.is_file():z.write(p,p.relative_to(E).as_posix())
    z.write(T/'updated/verification.json','verificacion-estructural.json')
print(json.dumps({'png':len(files),'groups':dict(counts),'bundle_bytes':bundle.stat().st_size,'originals_unchanged':True},ensure_ascii=False))
