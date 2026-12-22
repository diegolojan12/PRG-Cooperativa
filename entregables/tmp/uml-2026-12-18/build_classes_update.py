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
 'Premio':'RF-32','Canje':'RF-33','TurnosVerificacion':'RF-50','CooperativaApi':'RF-50, RNF-24','BaseClientes':'RF-50, RNF-24','BaseClientesMemoria':'RF-50 (pruebas)',
 'AvisosEnVivo':'RF-38, RF-39','BandejaCorreo':'RF-02, RF-07, RNF-14','PerfilPublico':'RF-46','Rol':'RF-08','Modulo':'RF-08','Sesion':'RF-04','Usuario':'RF-01, RF-03',
 'CodigoVerificacion':'RF-02, RF-04, RF-07','CuentaCooperativa':'RF-05','AvisoPrivacidad':'RF-47','AceptacionTerminos':'RF-47','ParametroGlobal':'RF-14','RegistroAuditoria':'RF-42',
 'Notificacion':'RF-37','CodigoReferido':'RF-09','Referido':'RF-11','ProteccionDatos':'RNF-05, RNF-23','Database':'RNF-13, RNF-20',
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
 'Premio':'Regla real: nombre de 3 a 80 caracteres, costo mayor a 0 y existencias. Tabla Premio.',
 'Canje':'Regla real: comprueba saldo y existencias y solo avanza en orden Pendiente, Listo para retiro y Entregado. Tabla Canje.',
 'TurnosVerificacion':'Horas de Ecuador en que SUMA consulta por cédula si la persona ya abrió su cuenta: 8, 12, 16 y 20 por defecto.',
 'CooperativaApi':'Adaptador de salida hacia la API de la Cooperativa: buscar por cédula, uno o por lotes, y apertura virtual. Hoy se conecta a la API simulada; el contrato definitivo está pendiente.',
 'BaseClientes':'Contrato del puerto que responde si una persona es cliente de la Cooperativa.','BaseClientesMemoria':'Adaptador en memoria para las pruebas.',
 'AvisosEnVivo':'Entrega los avisos al navegador en vivo (SSE) cuando PostgreSQL los anuncia.','BandejaCorreo':'Guarda el correo en la misma transacción; el worker lo entrega desde la cola.',
 'CuentaCooperativa':'La administración no dictamina: el estado sale de la consulta a la Cooperativa.',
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
SRC=ROOT/'backend/src'
for file in sorted(SRC.glob('comun/dominio/*.mjs'))+sorted(SRC.glob('modulos/*/dominio/*.mjs'))+[SRC/'modulos/referidos/aplicacion/validacion.mjs',SRC/'database.mjs']+sorted(SRC.glob('infraestructura/*.mjs')):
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
    c=dict(name=name,kind='Interface' if name in ('FuenteInstitucional','BaseClientes') else 'Class',status='Código confirmado',rf=rfmap[name],source={'file':src['file'],'line':src['line']},attrs=src['constants'],ops=src['methods'],notes=notes.get(name,'Clase declarada en el código; operaciones contrastadas con la fuente vigente.'))
    if base:
        c['oid']=base['oid'];c['crc']=base['crc'];c['original_attributes']=base['attrs']
        if name not in ['ResultadoValidacion','MovimientoPuntos']:
            c['attrs']=base['attrs']+src['constants']
            if base['attrs']:c['notes']+=' Los atributos conservados del diseño no implican propiedades de instancia de esta clase de reglas.'
        updates.append(c)
    else:new.append(c)

# Actual instance data for value objects/services; no invented JS instance fields.
actual={
 'ResultadoValidacion':[attr('estado'),attr('tipoCausa','string?'),attr('causa','string?'),attr('esFinal','boolean',derived=True),attr('reintentar','boolean',derived=True)],
 'SaldoPuntos':[attr('disponible','number'),attr('acumulado','number')],
 'TurnosVerificacion':[attr('horas','number[]')],'CooperativaApi':[attr('url'),attr('clave'),attr('esperaMs','number')],
 'BaseClientesMemoria':[attr('registros','Map')],'AvisosEnVivo':[attr('db','Database'),attr('latidoMs','number'),attr('reintentoMs','number')],'BandejaCorreo':[attr('db','Database')],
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

TABLAS={'Nivel':('Nivel','sprint4-gamificacion.sql',23,'RF-16'),'ProgresoReto':('RetoCumplido','sprint4-gamificacion.sql',62,'RF-18'),'Inscripcion':('InscripcionTaller','sprint4-gamificacion.sql',175,'RF-24, RF-25'),
 'ResultadoCapacitacion':('IntentoCapacitacion','sprint4-gamificacion.sql',140,'RF-22'),'PreguntaEvaluacion':('PreguntaCapacitacion','sprint4-gamificacion.sql',130,'RF-21, RF-22'),
 'Reaccion':('Reaccion','sprint5-comunidad.sql',30,'RF-28'),'Publicacion':('Publicacion','sprint5-comunidad.sql',2,'RF-26, RF-29'),'Comentario':('Comentario','sprint5-comunidad.sql',19,'RF-27'),
 'Reporte':('ReporteContenido','sprint5-comunidad.sql',38,'RF-30'),'Favorito':('PremioFavorito','sprint5-recompensas.sql',30,'RF-34'),'MetaCanje':('MetaCanje','sprint5-recompensas.sql',37,'RF-35'),
 'RespuestaEncuesta':('Valoracion','sprint4-gamificacion.sql',185,'RF-44'),'SolicitudValidacion':('ValidacionCuenta','sprint3.sql',24,'RF-05, RF-50'),'RegistroTitularidad':('RegistroInstitucional','sprint3.sql',14,'RF-50')}
import glob
def columnas(tabla):
    for f in sorted((ROOT/'backend/migraciones').glob('*.sql')):
        m=re.search(r'CREATE TABLE IF NOT EXISTS "'+tabla+r'" \((.*?)\n\);',f.read_text(encoding='utf-8'),re.S)
        if m:
            out=[]
            for a,b,t in re.findall(r'^\s+(?:"(\w+)"|([a-z]\w*)) ([A-Z]+)',m[1],re.M):out.append(attr(a or b,{'INTEGER':'number','BIGINT':'number','SERIAL':'number','BIGSERIAL':'number','BOOLEAN':'boolean','JSONB':'json','NUMERIC':'number','REAL':'number','TIMESTAMPTZ':'fecha','DATE':'fecha'}.get(t,'string')))
            return out
    raise AssertionError(tabla)
for name,(tabla,f,line,rf) in TABLAS.items():
    b=by_name[name];assert name not in sources,name
    updates.append(dict(name=name,kind='Class',stereotype='entity',oid=b['oid'],crc=b['crc'],status='Persistencia implementada; clase de diseño',rf=rf,source={'file':'backend/migraciones/'+f,'line':line},attrs=columnas(tabla),ops=[],notes='Tabla '+tabla+'. Sus reglas están en los casos de uso del módulo; no hay una clase JavaScript con este nombre.'))
SERVICIOS={'ConfirmacionCorreo':('accesos/aplicacion/confirmacion-correo.mjs','crearConfirmacionCorreo','RF-02, RF-03'),'Campanias':('referidos/aplicacion/campanias.mjs','crearCampanias','RF-13'),
 'Gamificacion':('puntos/aplicacion/saldo.mjs','crearSaldo','RF-12, RF-16'),'AcreditacionPuntos':('puntos/aplicacion/acreditacion.mjs','crearAcreditacion','RF-12, RF-51, RF-55'),'ReportePrograma':('administracion/aplicacion/reportes.mjs','crearReportes','RF-43, RF-45')}
FAB={i['nombre']:i for m in json.loads((OUT/'modulos.json').read_text(encoding='utf-8')).values() for i in m['aplicacion']}
for name,(f,fn,rf) in SERVICIOS.items():
    p=ROOT/'backend/src/modulos'/f;t=p.read_text(encoding='utf-8');b=by_name[name]
    updates.append(dict(name=name,kind='Class',stereotype='servicio',oid=b['oid'],crc=b['crc'],status='Código confirmado (caso de uso)',rf=rf,source={'file':'backend/src/modulos/'+f,'line':t.count('\n',0,t.index('function '+fn))+1},attrs=[attr(x,'puerto',scope='Private') for x in FAB[fn]['entradas']],ops=[op(x,False) for x in FAB[fn]['operaciones']],notes='En el código es la función '+fn+'(): recibe sus puertos y devuelve las operaciones.'))
for name,en in {'ValidadorCuenta':'ValidacionAutomatica y ReglaCuentaInstitucional','ValidadorReferido':'ValidacionAutomatica y ReglaReferido','AdaptadorInstitucional':'ReplicaInstitucional y CooperativaApi','IntentoValidacion':'las columnas de intento de la tabla ValidacionCuenta','EventoNotificacion':'la clave única de la tabla Notificacion','Encuesta':'la tabla Valoracion','ContenidoComunidad':'las tablas Publicacion y Comentario','ContenidoSalud':'ContenidoBienestar (por construir en el Sprint 5)'}.items():
    b=by_name[name]
    updates.append(dict(name=name,kind=b['kind'] if b['kind'] in('Class','Interface') else 'Class',oid=b['oid'],crc=b['crc'],status='Modelo anterior; sustituida',rf=b['rf'],source={'file':'modelo CRC','line':0},attrs=b['attrs'],ops=b['ops'],notes='Idea del diseño inicial. Hoy su trabajo lo hace '+en+'.'))
# RF-60 is a real TS interface. Preserve that distinction in UML.
new.append(dict(name='Agencia',kind='Interface',status='Código confirmado (interfaz TypeScript)',rf='RF-60, RNF-29',source={'file':'frontend/src/app/shared/agencias/agencias.ts','line':2},attrs=[attr(k,v) for k,v in {'nombre':'string','direccion':'string','ciudad':'string','provincia':'string','telefono':'string?','tel':'string?','lunesViernes':'string','finDeSemana':'string','lat':'number','lng':'number'}.items()],ops=[],notes='Contrato de las 21 agencias oficiales de la lista local (página de agencias de la Cooperativa, 2026-12-20). Geolocalización requiere permiso y solo se usa en memoria del navegador; nunca se persiste. distanciaKm es función de módulo, no operación de Agencia.'))
new.append(dict(name='BuscadorAgencias',kind='Class',stereotype='boundary',status='Diseño sobre componente implementado',rf='RF-60, RNF-29',source={'file':'frontend/src/app/shared/agencias/agencias-cercanas.component.ts','line':263},attrs=[attr('distancias','Signal<Map<string,number>?>',scope='Protected'),attr('lista','Computed<Agencia[]>',scope='Protected'),attr('filtradas','Computed<Agencia[]?>',scope='Protected')],ops=[op('ruta',False,'string','Protected'),op('kilometros',False,'string','Protected'),op('buscar',False,'void','Protected'),op('cambiarOrden',False,'void','Protected'),op('usarUbicacion',False,'void','Private')],notes='Nombre de análisis del componente real AgenciasCercanasComponent. Búsqueda con al menos 2 letras ignorando tildes/mayúsculas; provincia del perfil primero; orden opcional por distancia con permiso; enlaces mapa y llamada. Las operaciones corresponden a métodos TS reales; lista y filtradas son propiedades computed, no operaciones.'))

for name,rf,fields,operations,note in [
 ('CuponConvenio','RF-58',{'id':'Identificador','convenioId':'Identificador','usuarioId':'Identificador','venceEn':'FechaHora','estado':'Disponible|Usado|Vencido'},['verificarVigencia','confirmarDeslizado','marcarUsado'],'Propuesta S5: cupón de un uso con vigencia; socio desliza frente al cajero y el comercio no usa SUMA. No implementado en el código actual.'),
 ('BeneficioFinanciero','RF-59',{'id':'Identificador','producto':'Ahorro|Inversion','condiciones':'Texto','puntosRequeridos':'Entero'},['consultarCondiciones','verificarElegibilidad'],'Propuesta S5: beneficio en ahorro o inversión sujeto a condiciones y evaluación por asesor; nunca aprobación o precalificación automática de crédito.'),
 ('SolicitudBeneficio','RF-59',{'id':'Identificador','usuarioId':'Identificador','beneficioId':'Identificador','asesorId':'Identificador?','estado':'Solicitado|Aplicado|Rechazado'},['solicitar','registrarEvaluacion','registrarAplicacion'],'Propuesta S5: el asesor aplica el beneficio sujeto a evaluación. Estados/atributos son diseño propuesto y se afinan al especificar S5.'),
 ('ContenidoBienestar','RF-31',{'id':'number','tipo':'ARTICULO|BENEFICIO','titulo':'string','resumen':'string','cuerpo':'string','categoria':'string?','cobertura':'string?','dirigidoA':'string?','comoActivar':'string?','vigenteHasta':'fecha?','fuente':'string?','verificadoEn':'fecha?','estado':'BORRADOR|PUBLICADO','producto':'string?'},['validar','estaVigente'],'Propuesta S5, especificada en specs/sprint-5/03-bienestar. Un beneficio muestra la etiqueta Por confirmar mientras la Cooperativa no lo valide.'),
 ('LecturaBienestar','RF-31-7',{'contenidoId':'number','usuarioId':'number','fecha':'fecha'},[],'Propuesta S5: una lectura por artículo y usuario; suma al reto de bienestar una sola vez.'),
]:
    backlog=(ROOT/'specs/backlog.md').read_text(encoding='utf-8').splitlines()
    line=next(i for i,s in enumerate(backlog,1) if (({'RF-58':'HU-068','RF-59':'HU-069'}.get(rf,'HU-051')) in s and '| ' in s and rf[:5] in s))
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
edge('ContenidoBienestar','ProductoCooperativa','beneficio que admite contacto',sc='0..1',dc='0..1')
edge('Usuario','LecturaBienestar','lee',sc='1',dc='0..*')
edge('LecturaBienestar','ContenidoBienestar','lectura de',sc='0..*',dc='1')
edge('LecturaBienestar','Reto','suma al reto de bienestar','Dependency')
edge('CooperativaApi','BaseClientes','implementa contrato','Realisation')
edge('BaseClientesMemoria','BaseClientes','implementa contrato','Realisation')
edge('ValidacionAutomatica','BaseClientes','busca por cédula','Dependency')
edge('ValidacionAutomatica','TurnosVerificacion','horario de consulta','Dependency')
edge('AvisosEnVivo','Notificacion','entrega en vivo','Dependency')
edge('CuponConvenio','Convenio','beneficio del convenio',sc='0..*',dc='1')
edge('Usuario','CuponConvenio','titular',sc='1',dc='0..*')
edge('SolicitudBeneficio','BeneficioFinanciero','solicita',sc='0..*',dc='1')
edge('SolicitudBeneficio','Usuario','solicitante',sc='0..*',dc='1')

groups={
 'Acceso y privacidad':['Usuario','Rol','CodigoVerificacion','ConfirmacionCorreo','CuentaCooperativa','AceptacionTerminos','AvisoPrivacidad','Modulo','Sesion','ProteccionDatos','PerfilPublico'],
 'Referidos y validación':['CodigoReferido','Referido','Campania','Campanias','ValidadorCuenta','ValidadorReferido','SolicitudValidacion','IntentoValidacion','FuenteInstitucional','AdaptadorInstitucional','RegistroTitularidad','ResultadoValidacion','ReglaCuentaInstitucional','ReglaReferido','ValidacionAutomatica','ReplicaInstitucional','FuenteNoConfigurada','TurnosVerificacion','BaseClientes','CooperativaApi','BaseClientesMemoria'],
 'Puntos y gamificación':['Nivel','Gamificacion','Insignia','MovimientoPuntos','AcreditacionPuntos','ProgresoReto','Reto','TemporadaPuntos','EscalaNiveles','AjustePuntos','SaldoPuntos'],
 'Aprendizaje y talleres':['Inscripcion','Taller','ResultadoCapacitacion','Capacitacion','PreguntaEvaluacion','PartidaTrivia','PreguntaTrivia','Evaluacion','Certificado','Valoracion','ModuloCapacitacion','MaterialCapacitacion','InscripcionCapacitacion'],
 'Juegos e IA':['Juego','PartidaJuego','ClienteIA','FuenteIA'],
 'Productos convenios y agencias':['SolicitudContacto','ProductoCooperativa','Convenio','Agencia','BuscadorAgencias','CuponConvenio','BeneficioFinanciero','SolicitudBeneficio'],
 'Comunidad y recompensas':['Canje','Premio','Reaccion','Publicacion','Comentario','Reporte','ContenidoComunidad','ContenidoSalud','ContenidoBienestar','LecturaBienestar','Favorito','MetaCanje','FiltroContenido'],
 'Administración y reportes':['Notificacion','SolicitudSoporte','RegistroAuditoria','ParametroGlobal','Database','EventoNotificacion','Encuesta','RespuestaEncuesta','ReportePrograma','AvisosEnVivo','BandejaCorreo'],
}
known=set(by_name)|{c['name'] for c in new}
assert len(new)==len({c['name'] for c in new})
assert all(e['a'] in known and e['b'] in known for e in edges)
assert len(updates)==len({u['name'] for u in updates}),[u['name'] for u in updates]
payload=dict(cutoff='2026-12-18',preserve_original_count=56,updates=updates,new_classes=new,edges=edges,layout=dict(general='Conservar el general original como mapa ampliado, organizar clases por grupos sin borrar IDs. Añadir vistas parciales legibles por grupo; no hacer pasar relaciones a través de cajas.',groups=groups),notes=['No se modifica la base EA ni el código.','Azul: declaración real; cian: entidad persistida de diseño; verde: propuesta S5; ámbar: original pendiente.','FuenteInstitucional y Agencia son interfaces UML; no confundir los objetos de datos con declaraciones JS.','Las 56 identidades originales deben conservarse; propuestas anteriores de validación se relacionan con la realización actual.'])
(OUT/'classes-update.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'updates':len(updates),'new_classes':len(new),'edges':len(edges),'total':56+len(new)},ensure_ascii=True))
