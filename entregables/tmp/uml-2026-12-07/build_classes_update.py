"""Read-only source audit. Emits a payload for the separate EA copy builder."""
import json,re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[3]
OUT=Path(__file__).parent
old=json.loads((ROOT/'entregables/diagramas/Revision-auditoria-1/modelo-clases-unificado.json').read_text(encoding='utf-8'))
by_name={c['name']:c for c in old['classes']}

def attr(name,typ='string',static=False,scope='Public',derived=False):
    return dict(name=name,type=typ,scope=scope,static=static,derived=derived)
def op(name,static=True,typ='Resultado',scope='Public'):
    return dict(name=name,type=typ,scope=scope,static=static)

rfmap={
 'Campania':'RF-13','Insignia':'RF-17, RF-55','Reto':'RF-18, RF-55',
 'Capacitacion':'RF-21, RF-22, RF-57','Taller':'RF-23, RF-24, RF-25, RF-57',
 'PreguntaTrivia':'RF-19, RF-57','PartidaTrivia':'RF-20',
 'ResultadoValidacion':'RF-05, RF-11, RF-50','FuenteInstitucional':'RF-50, RNF-24',
 'AcreditacionPuntos':'RF-12, RF-51, RF-55','MovimientoPuntos':'RF-12, RF-51',
 'TemporadaPuntos':'RF-51','EscalaNiveles':'RF-16, RF-51','AjustePuntos':'RF-15',
 'SolicitudContacto':'RF-52, RF-53','Juego':'RF-55, RF-56, RF-57',
 'ClienteIA':'RF-57, RNF-27, RNF-28','Evaluacion':'RF-22','Certificado':'RF-22',
 'Valoracion':'RF-44','SaldoPuntos':'RF-12, RF-51','ReglaCuentaInstitucional':'RF-05, RF-50',
 'ReglaReferido':'RF-11, RF-50','ValidacionAutomatica':'RF-05, RF-11, RF-12, RF-39, RF-42, RF-50',
 'ReplicaInstitucional':'RF-50, RNF-24','FuenteNoConfigurada':'RF-50, RNF-24',
 'FiltroContenido':'RF-26, RF-27, RF-30 (moderación previa de la spec, sin RF nuevo)',
}
notes={
 'TemporadaPuntos':'Reglas implementadas de campaña de premios de 1 a 12 meses (3 por defecto). Distinta de Campania de referidos. Al cerrar se abre la siguiente; disponible vuelve a cero y acumulado/nivel histórico se conservan. Entidad persistente homónima en sprint4-gamificacion.sql.',
 'EscalaNiveles':'2 a 10 umbrales enteros únicos y crecientes; primero cero. El nivel y ranking se calculan sobre acumulado histórico, nunca sobre el disponible de la campaña.',
 'AjustePuntos':'Validador estático implementado: entero no cero ±10000, motivo 10 a 200, sin dejar saldo negativo. Persistencia/auditoría en sprint4.mjs.',
 'Insignia':'Seis tipos de logro: REFERIDO, CAPACITACION, RETO, TRIVIA, JUEGO y TALLER. Regla estática real; los atributos de entidad se respaldan en la tabla Insignia.',
 'Reto':'Actividades incluyen JUEGO; progreso acotado al 100 %. Regla estática real y tabla Reto.',
 'Capacitacion':'Clase de reglas estáticas real. Cursos por módulos; cada módulo requiere lección y pregunta calificable, y prueba final al menos 5 preguntas. Intentos ilimitados; crédito/certificado únicos en primera aprobación. La estructura de datos es persistente, no propiedades de una instancia JS.',
 'Taller':'Clase de reglas estáticas real: presencial/virtual, agenda, portada y facilitador; cancelar con más de 24 h y marcar asistencia hasta 48 h. RF-23-5 añade borrador IA revisado antes de publicar; no confundir con crédito único por asistencia de RF-25.',
 'SolicitudContacto':'Reglas reales para canal, horario, consentimiento comercial y cambio de estado. Tabla: duplicado abierto por socio/producto prohibido; estados NUEVA, CONTACTADA, EN_TRAMITE, CERRADA y NO_INTERESADO. Nota obligatoria al cerrar/no interesado. Asesor nunca aprueba ni precalifica créditos.',
 'Juego':'Reglas reales: CLASIFICA, PAREJAS y SIMULADOR; BORRADOR/PUBLICADO/INACTIVO; revisión de borrador IA obligatoria; corregir en servidor y puntos una sola vez por socio/juego. Los datos de entidad se respaldan en tabla Juego.',
 'ClienteIA':'Cliente de infraestructura real con proveedores/modelos ordenados y fallback. Espera 90 s por defecto; segunda oportunidad solo cuando recibió respuesta y JSON inválido. Nunca recibe datos de socios; genera borrador, no publicación. No guarda claves en el UML.',
 'ResultadoValidacion':'Clase real implementada. Cuenta: APROBADO/PENDIENTE/RECHAZADO; referido: INICIAL/EN_REVISION/EXITOSO además de RECHAZADO. Causa técnica conserva estado abierto y permite reintento.',
 'FuenteInstitucional':'Contrato abstracto representado como interfaz UML, implementado por clase base JS. Consulta huellas y condición; nunca saldos/movimientos. Réplica autorizada implementada; conexión institucional real pendiente de contrato (HU-062).',
 'ValidacionAutomatica':'Orquestador real transaccional e idempotente. Usa ReglaCuentaInstitucional, ReglaReferido, fuente y base de clientes; confirma estados, puntos, avisos y bitácora. ValidadorCuenta/ValidadorReferido previos se conservan como propuestas de diseño, sin duplicar implementación.',
 'FiltroContenido':'Clase implementada adelantada desde S5: rechaza contenido ofensivo, spam y datos personales antes de publicar. No se crea un RF-30-4 oficial: la spec solo lo recomienda.',
 'SaldoPuntos':'Valor real con disponible y acumulado. Disponible limitado a campaña de premios vigente; acumulado histórico para nivel/ranking.',
}

sources={}
for file in sorted((ROOT/'backend/src/dominio').glob('*.mjs'))+[ROOT/'backend/src/infraestructura/ia.mjs',ROOT/'backend/src/infraestructura/fuente-institucional.mjs']:
    text=file.read_text(encoding='utf-8')
    starts=list(re.finditer(r'^export class (\w+)(?: extends (\w+))?\s*\{',text,re.M))
    for i,m in enumerate(starts):
        name=m[1]; body=text[m.end():starts[i+1].start() if i+1<len(starts) else len(text)]
        methods=[]
        for mm in re.finditer(r'^  (static )?(async )?(get )?([\w#]+)\s*\(',body,re.M):
            if mm[3] or mm[4] in {'if','for','while','switch','catch','with','return'}:continue
            methods.append(op(mm[4].lstrip('#'),bool(mm[1]),'' if mm[4]=='constructor' else 'Resultado','Private' if mm[4].startswith('#') else 'Public'))
        constants=[]
        for cc in re.finditer(r'^  static (\w+)\s*=\s*([^;\n]+)',body,re.M):
            v=cc[2]; typ='number' if re.fullmatch(r'[\d_]+',v.strip()) else 'object'
            constants.append(attr(cc[1],typ,True))
        line=text.count('\n',0,m.start())+1
        sources[name]=dict(file=str(file.relative_to(ROOT)).replace('\\','/'),line=line,methods=methods,constants=constants,extends=m[2])

updates=[];new=[]
for name,src in sources.items():
    if name not in rfmap:continue
    base=by_name.get(name)
    c=dict(name=name,kind='Interface' if name=='FuenteInstitucional' else 'Class',status='Código confirmado',rf=rfmap[name],source={'file':src['file'],'line':src['line']},attrs=src['constants'],ops=src['methods'],notes=notes.get(name,'Clase declarada en el código; operaciones contrastadas con la fuente vigente.'))
    if base:
        c['oid']=base['oid'];c['crc']=base['crc'];c['original_attributes']=base['attrs']
        if name not in ['ResultadoValidacion','MovimientoPuntos','AcreditacionPuntos']:
            c['attrs']=base['attrs']+src['constants']
            if base['attrs']:c['notes']+=' Los atributos conservados del diseño no implican propiedades de instancia de esta clase de reglas.'
        updates.append(c)
    else:new.append(c)

# Actual instance data for value objects/services; no invented JS instance fields.
actual={
 'ResultadoValidacion':[attr('estado'),attr('tipoCausa','string?'),attr('causa','string?'),attr('esFinal','boolean',derived=True),attr('reintentar','boolean',derived=True)],
 'SaldoPuntos':[attr('disponible','number'),attr('acumulado','number')],
 'AcreditacionPuntos':[attr('db','Database'),attr('notificar','Function'),attr('temporadaDe','Function?')],
 'MovimientoPuntos':[attr('clave'),attr('usuarioId','number'),attr('actividad'),attr('cantidad','number'),attr('fecha'),attr('referidoId','number?')],
 'ClienteIA':[attr('proveedores','Proveedor[]'),attr('espera','number'),attr('buscar','Function'),attr('registrar','Function'),attr('disponible','boolean',derived=True)],
 'ReplicaInstitucional':[attr('db','Database')],
 'FiltroContenido':[attr('exactas','Set<string>',scope='Private'),attr('raices','string[]',scope='Private')],
}
for c in updates+new:
    if c['name'] in actual:c['attrs']=actual[c['name']]+sources[c['name']]['constants']

# Table-backed conceptual entities, explicitly distinguished from declared JS classes.
entities=[
 ('ProductoCooperativa','RF-52','backend/migraciones/sprint4-gamificacion.sql',196,{'clave':'string','nombre':'string','tipo':'AHORRO|INVERSION|CREDITO','resumen':'string','condiciones':'string','orden':'number','activo':'boolean'},'Catálogo implementado en persistencia y API; no existe una declaración JS de clase ProductoCooperativa.'),
 ('Convenio','RF-54, RF-58','backend/migraciones/sprint4-gamificacion.sql',224,{'id':'number','marca':'string','logo':'string?','categoria':'string','beneficio':'string','ciudad':'string','vigente':'boolean','activo':'boolean','orden':'number'},'Marcas implementadas: vigente distingue convenio real de marca etiquetada Ejemplo. Uso de cupones permanece planificado S5.'),
 ('PartidaJuego','RF-55','backend/migraciones/sprint5-juegos.sql',20,{'id':'number','juegoId':'number','usuarioId':'number','aciertos':'number','total':'number','puntos':'number','fecha':'string'},'Entidad implementada como tabla y API. Se conserva cada intento; solo el primer juego completado acredita puntos.'),
 ('FuenteIA','RF-57','backend/migraciones/sprint5-ia.sql',5,{'id':'number','nombre':'string','texto':'string','creadoPor':'number','creadoEn':'string'},'Texto educativo extraído de PDF/DOCX/TXT <=10 MB; caducidad 24 h. No almacena datos de socios; puede ser fuente de temario.'),
 ('ModuloCapacitacion','RF-21, RF-22','backend/migraciones/sprint4-modulos.sql',8,{'id':'number','capacitacionId':'number','titulo':'string','descripcion':'string','orden':'number'},'Entidad implementada. Cada módulo necesita al menos una lección y una pregunta calificable para publicar.'),
 ('MaterialCapacitacion','RF-21','backend/migraciones/sprint4-gamificacion.sql',119,{'id':'number','capacitacionId':'number','moduloId':'number?','tipo':'string','titulo':'string','url':'string?','contenido':'string?','transcripcion':'string?','minutos':'number'},'Lecciones implementadas; vídeo requiere transcripción o subtítulos. Modulo/minutos añadidos en sprint4-modulos.sql.'),
 ('InscripcionCapacitacion','RF-21, RF-22','backend/migraciones/sprint4-modulos.sql',25,{'capacitacionId':'number','usuarioId':'number','completadas':'number[]','modulosAprobados':'number[]','creadoEn':'string','actualizadoEn':'string'},'Progreso de cada socio persistido y recuperable entre sesiones.'),
]
for name,rf,file,line,fields,note in entities:
    if name in by_name:continue
    new.append(dict(name=name,kind='Class',stereotype='entity',status='Persistencia implementada; clase de diseño',rf=rf,source={'file':file,'line':line},attrs=[attr(k,v) for k,v in fields.items()],ops=[],notes=note))

# RF-60 is a real TS interface. Preserve that distinction in UML.
new.append(dict(name='Agencia',kind='Interface',status='Código confirmado (interfaz TypeScript)',rf='RF-60, RNF-29',source={'file':'frontend/src/app/shared/agencias/agencias.ts','line':2},attrs=[attr(k,v) for k,v in {'nombre':'string','direccion':'string','ciudad':'string','provincia':'string','telefono':'string?','tel':'string?','lunesViernes':'string','finDeSemana':'string','lat':'number','lng':'number'}.items()],ops=[],notes='Contrato de las 14 agencias oficiales de la lista local. Geolocalización requiere permiso y solo se usa en memoria del navegador; nunca se persiste. distanciaKm es función de módulo, no operación de Agencia.'))
new.append(dict(name='BuscadorAgencias',kind='Class',stereotype='boundary',status='Diseño sobre componente implementado',rf='RF-60, RNF-29',source={'file':'frontend/src/app/shared/agencias/agencias-cercanas.component.ts','line':263},attrs=[attr('distancias','Signal<Map<string,number>?>',scope='Protected'),attr('lista','Computed<Agencia[]>',scope='Protected'),attr('filtradas','Computed<Agencia[]?>',scope='Protected')],ops=[op('ruta',False,'string','Protected'),op('kilometros',False,'string','Protected'),op('buscar',False,'void','Protected'),op('cambiarOrden',False,'void','Protected'),op('usarUbicacion',False,'void','Private')],notes='Nombre de análisis del componente real AgenciasCercanasComponent. Búsqueda con al menos 2 letras ignorando tildes/mayúsculas; provincia del perfil primero; orden opcional por distancia con permiso; enlaces mapa y llamada. Las operaciones corresponden a métodos TS reales; lista y filtradas son propiedades computed, no operaciones.'))

for name,rf,fields,operations,note in [
 ('CuponConvenio','RF-58',{'id':'Identificador','convenioId':'Identificador','usuarioId':'Identificador','venceEn':'FechaHora','estado':'Disponible|Usado|Vencido'},['verificarVigencia','confirmarDeslizado','marcarUsado'],'Propuesta S5: cupón de un uso con vigencia; socio desliza frente al cajero y el comercio no usa SUMA. No implementado en el código actual.'),
 ('BeneficioFinanciero','RF-59',{'id':'Identificador','producto':'Ahorro|Inversion','condiciones':'Texto','puntosRequeridos':'Entero'},['consultarCondiciones','verificarElegibilidad'],'Propuesta S5: beneficio en ahorro o inversión sujeto a condiciones y evaluación por asesor; nunca aprobación o precalificación automática de crédito.'),
 ('SolicitudBeneficio','RF-59',{'id':'Identificador','usuarioId':'Identificador','beneficioId':'Identificador','asesorId':'Identificador?','estado':'Solicitado|Aplicado|Rechazado'},['solicitar','registrarEvaluacion','registrarAplicacion'],'Propuesta S5: el asesor aplica el beneficio sujeto a evaluación. Estados/atributos son diseño propuesto y se afinan al especificar S5.'),
]:
    backlog=(ROOT/'specs/backlog.md').read_text(encoding='utf-8').splitlines()
    line=next(i for i,s in enumerate(backlog,1) if (('HU-068' if rf=='RF-58' else 'HU-069') in s and '| ' in s and rf in s))
    new.append(dict(name=name,kind='Class',status='Propuesta del diseño; Sprint 5 planificado',rf=rf,source={'file':'specs/backlog.md','line':line},attrs=[attr(k,v) for k,v in fields.items()],ops=[op(o,False) for o in operations],notes=note))

edges=[]
def edge(a,b,name,kind='Association',sc=None,dc=None,aggregate=0):
    edges.append(dict(a=a,b=b,name=name,kind=kind,sc=sc,dc=dc,aggregate=aggregate))
edge('MovimientoPuntos','TemporadaPuntos','pertenece a campaña de premios',sc='0..*',dc='0..1')
edge('AcreditacionPuntos','TemporadaPuntos','resuelve vigente','Dependency')
edge('EscalaNiveles','Nivel','valida umbrales y calcula nivel','Dependency')
edge('EscalaNiveles','SaldoPuntos','usa acumulado histórico','Dependency')
edge('AjustePuntos','SaldoPuntos','valida saldo no negativo','Dependency')
edge('Usuario','SolicitudContacto','solicita',sc='1',dc='0..*')
edge('SolicitudContacto','ProductoCooperativa','interés en',sc='0..*',dc='1')
edge('SolicitudContacto','Usuario','atendida por asesor',sc='0..*',dc='0..1')
edge('SolicitudContacto','AceptacionTerminos','evidencia consentimiento','Dependency')
edge('PartidaJuego','Juego','partida de',sc='0..*',dc='1')
edge('Usuario','PartidaJuego','juega',sc='1',dc='0..*')
edge('Juego','AcreditacionPuntos','primera finalización única','Dependency')
edge('Juego','Insignia','actividad JUEGO','Dependency')
edge('Juego','Reto','actualiza progreso JUEGO','Dependency')
edge('ClienteIA','FuenteIA','usa contenido educativo','Dependency')
for target in ['Juego','Capacitacion','PreguntaTrivia','Taller']:
    edge('ClienteIA',target,'genera borrador para revisión','Dependency')
edge('Capacitacion','ModuloCapacitacion','contiene',sc='1',dc='1..*',aggregate=2)
edge('ModuloCapacitacion','MaterialCapacitacion','lecciones',sc='1',dc='1..*',aggregate=2)
edge('Usuario','InscripcionCapacitacion','progreso',sc='1',dc='0..*')
edge('InscripcionCapacitacion','Capacitacion','inscripción en',sc='0..*',dc='1')
edge('Evaluacion','Capacitacion','califica prueba','Dependency')
edge('Evaluacion','Certificado','primera aprobación','Dependency')
edge('Valoracion','Usuario','por participante','Dependency')
edge('FuenteNoConfigurada','FuenteInstitucional','implementa contrato','Realisation')
edge('ReplicaInstitucional','FuenteInstitucional','implementa contrato','Realisation')
edge('ValidacionAutomatica','FuenteInstitucional','consulta autorizada','Dependency')
for target in ['ReglaCuentaInstitucional','ReglaReferido','AcreditacionPuntos','RegistroAuditoria','Notificacion']:
    edge('ValidacionAutomatica',target,'coordina','Dependency')
edge('ReglaCuentaInstitucional','ResultadoValidacion','produce','Dependency')
edge('ReglaReferido','ResultadoValidacion','produce','Dependency')
edge('FiltroContenido','Publicacion','valida antes de publicar','Dependency')
edge('FiltroContenido','Comentario','valida antes de publicar','Dependency')
edge('BuscadorAgencias','Agencia','consulta lista oficial','Dependency')
edge('CuponConvenio','Convenio','beneficio del convenio',sc='0..*',dc='1')
edge('Usuario','CuponConvenio','titular',sc='1',dc='0..*')
edge('SolicitudBeneficio','BeneficioFinanciero','solicita',sc='0..*',dc='1')
edge('SolicitudBeneficio','Usuario','solicitante',sc='0..*',dc='1')

groups={
 'Acceso y privacidad':['Usuario','Rol','CodigoVerificacion','ConfirmacionCorreo','CuentaCooperativa','AceptacionTerminos','AvisoPrivacidad','Modulo','Sesion','ProteccionDatos','PerfilPublico'],
 'Referidos y validación':['CodigoReferido','Referido','Campania','Campanias','ValidadorCuenta','ValidadorReferido','SolicitudValidacion','IntentoValidacion','FuenteInstitucional','AdaptadorInstitucional','RegistroTitularidad','ResultadoValidacion','ReglaCuentaInstitucional','ReglaReferido','ValidacionAutomatica','ReplicaInstitucional','FuenteNoConfigurada'],
 'Puntos y gamificación':['Nivel','Gamificacion','Insignia','MovimientoPuntos','AcreditacionPuntos','ProgresoReto','Reto','TemporadaPuntos','EscalaNiveles','AjustePuntos','SaldoPuntos'],
 'Aprendizaje y talleres':['Inscripcion','Taller','ResultadoCapacitacion','Capacitacion','PreguntaEvaluacion','PartidaTrivia','PreguntaTrivia','Evaluacion','Certificado','Valoracion','ModuloCapacitacion','MaterialCapacitacion','InscripcionCapacitacion'],
 'Juegos e IA':['Juego','PartidaJuego','ClienteIA','FuenteIA'],
 'Productos convenios y agencias':['SolicitudContacto','ProductoCooperativa','Convenio','Agencia','BuscadorAgencias','CuponConvenio','BeneficioFinanciero','SolicitudBeneficio'],
 'Comunidad y recompensas':['Canje','Premio','Reaccion','Publicacion','Comentario','Reporte','ContenidoComunidad','ContenidoSalud','Favorito','MetaCanje','FiltroContenido'],
 'Administración y reportes':['Notificacion','SolicitudSoporte','RegistroAuditoria','ParametroGlobal','Database','EventoNotificacion','Encuesta','RespuestaEncuesta','ReportePrograma'],
}
known=set(by_name)|{c['name'] for c in new}
assert len(new)==len({c['name'] for c in new})
assert all(e['a'] in known and e['b'] in known for e in edges)
payload=dict(cutoff='2026-12-07',preserve_original_count=56,updates=updates,new_classes=new,edges=edges,layout=dict(general='Conservar el general original como mapa ampliado, organizar clases por grupos sin borrar IDs. Añadir vistas parciales legibles por grupo; no hacer pasar relaciones a través de cajas.',groups=groups),notes=['No se modifica la base EA ni el código.','Azul: declaración real; cian: entidad persistida de diseño; verde: propuesta S5; ámbar: original pendiente.','FuenteInstitucional y Agencia son interfaces UML; no confundir los objetos de datos con declaraciones JS.','Las 56 identidades originales deben conservarse; propuestas anteriores de validación se relacionan con la realización actual.'])
(OUT/'classes-update.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'updates':len(updates),'new_classes':len(new),'edges':len(edges),'total':56+len(new)},ensure_ascii=True))
