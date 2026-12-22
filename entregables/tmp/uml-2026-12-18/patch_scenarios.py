"""Pone al día los escenarios de los RF que cambiaron desde el modelo anterior."""
import json
from pathlib import Path
T=Path(__file__).resolve().parent
f=T/'scenarios-update.json'
P=json.loads(f.read_text(encoding='utf-8'));by={x['code']:x for x in P}
old={x['code']:x for x in json.loads((T.parent/'uml/spec.json').read_text(encoding='utf-8'))}
def rf(c):
    if c not in by:
        by[c]={'code':c,'scenarios':json.loads(json.dumps(old[c]['scenarios']))};P.append(by[c])
    return by[c]['scenarios']
def st(refs,text,**k):return {'refs':refs,'text':text,**k}
def esc(name,actor,request,check,guard,fail,*steps):return dict(name=name,actor=actor,request=request,check=check,guard=guard,fail=fail,steps=list(steps))
S='Socio / Cliente';G='Gestor de contenidos';A='Administrador';E='Evento del sistema'
by.pop('RF-01',None)
P[:]=[x for x in P if x['code'] not in('RF-01','RF-31','RF-48','RF-50','RF-11')]
def nuevo(c,*e):
    by[c]={'code':c,'scenarios':list(e)};P.append(by[c])
nuevo('RF-01',esc('Registrar cuenta','Prospecto','Completar datos, cédula y contraseña','Validar datos, dígito verificador, unicidad, contraseña y aceptación vigente','datos válidos y aceptación expresa','Indicar los campos a corregir; no crear la cuenta',
 st(['RF-01-1','RF-01-2'],'Validar nombres y apellidos, cédula, correo, celular y provincia; rechazar si ya pertenecen a otra cuenta'),
 st(['RF-01-3'],'Explicar que la cuenta de la Cooperativa se reconoce por la cédula, sin pedir el número'),
 st(['RF-01-5'],'Llenar el código de referido desde el enlace o QR, o aceptarlo escrito o vacío'),
 st(['RF-01-4'],'Crear cuenta con contraseña de 8 caracteres, mayúscula, número y confirmación'),
 st(['RF-01-6'],'Conservar datos al retroceder y mostrar paso 1 a 3 y porcentaje'),
 st(['RF-01'],'Iniciar confirmación de correo RF-02 y la relación de referido RF-11',when='registro creado')))
nuevo('RF-11',esc('Validar referido automáticamente',E,'Recibir registro, confirmación de correo o turno de verificación','Validar código, socio habilitado, ausencia de autorreferencia y relación única','relación válida y única','Guardar Rechazado con causa; no acreditar puntos',
  st(['RF-11-1'],'Guardar la relación única en estado Inicial'),
  st(['RF-11-4'],'Pasar a En revisión de cuenta cuando la persona se registra'),
  st(['RF-11-4'],'Pasar a Exitoso en máximo 2 s',when='la Cooperativa confirma por cédula una cuenta activa nueva (RF-50)',otherwise='Rechazar si ya era cliente o venció el plazo; ante falla técnica conservar En revisión de cuenta'),
  st(['RF-11'],'Notificar RF-39 y acreditar RF-12 a ambas partes una sola vez',when='referido Exitoso sin acreditación previa')),
 esc('Consultar referidos',S,'Solicitar mis referidos','Comprobar identidad del socio','socio autenticado','Denegar consulta',
  st(['RF-11-2'],'Mostrar solo propios: nombre de pila, fecha, estado y etapas; 10 por página y sin editar')),
 esc('Consultar y exportar global',A,'Elegir listado o exportación','Verificar permisos administrativos','consulta autorizada','Denegar acceso',
  st(['RF-11-3'],'Listar 20 por página con filtros; mostrar causa y último intento sin dictaminar'),
  st(['RF-11-7'],'Exportar CSV de referidos sin cuenta en 10 s como máximo',when='operación = exportar')),
 *[x for x in old['RF-11']['scenarios'] if x['name']=='Asociar usuario sin código'],
 esc('Corregir u ocultar referido',A,'Solicitar corrección o baja lógica del referido','Verificar permisos, existencia y que aún no tenga cuenta','operación autorizada','Denegar el cambio',
  st(['RF-11-6'],'Corregir los datos u ocultar del listado conservando el historial')))
nuevo('RF-31',esc('Publicar contenido de salud',G,'Enviar artículo o beneficio de salud','Validar categoría o condiciones del beneficio','categoría válida, o beneficio con qué cubre, para quién, cómo se activa y fuente','Indicar los campos a corregir; no publicar',
  st(['RF-31-1'],'Guardar el artículo con 1 de 4 categorías',when='contenido = artículo'),
  st(['RF-31-4'],'Guardar el beneficio con vigencia y etiqueta Por confirmar hasta que la Cooperativa lo valide',when='contenido = beneficio de salud')),
 esc('Consultar salud',S,'Abrir Salud y bienestar','Consultar contenido publicado y vigente','módulo permitido para el rol','Denegar consulta',
  st(['RF-31-2'],'Mostrar beneficios, convenios y artículos en 3 secciones, en máximo 2 pasos desde Inicio'),
  st(['RF-31-4'],'Mostrar condiciones del beneficio con la leyenda de confirmarlas con la Cooperativa'),
  st(['RF-31-5'],'Mostrar convenios de salud: primero los vigentes y los demás con etiqueta Ejemplo')),
 esc('Pedir contacto por un beneficio',S,'Elegir beneficio, canal y horario y aceptar el contacto','Validar consentimiento y que no exista otra solicitud abierta','consentimiento expreso y sin solicitud abierta del mismo beneficio','Informar la solicitud abierta o el dato que falta',
  st(['RF-31-6'],'Guardar la solicitud sin datos médicos y enviarla a la bandeja del asesor (RF-53)')),
 esc('Avanzar reto de bienestar',S,'Terminar de leer un artículo','Comprobar si el usuario ya leyó este artículo','primera lectura del artículo por el usuario','Conservar el avance sin sumarlo otra vez',
  st(['RF-31-7'],'Guardar la lectura y sumar 1 al avance de los retos de bienestar'),
  st(['RF-31-7','RF-12'],'Acreditar los puntos del reto',when='el avance alcanza la meta del reto')),
 esc('Despublicar',G,'Seleccionar contenido','Comprobar permiso y existencia','operación autorizada','Denegar operación',st(['RF-31-3'],'Cambiar a Borrador y ocultar a usuarios')))
nuevo('RF-48',esc('Cargar inicio',S,'Completar inicio de sesión','Verificar sesión activa','sesión válida','Solicitar autenticación',
  st(['RF-48-1'],'Reunir el resumen del inicio y el número de avisos sin leer del menú',parallel=['Consultar saldo y vencimiento de campaña (RF-12, RF-51)','Consultar nivel y faltantes (RF-16)','Consultar notificaciones no leídas (RF-37)']),
  st(['RF-48-2'],'Habilitar Nuevo referido en el menú',when='cuenta verificada',otherwise='Mostrar el aviso para abrir la cuenta en una agencia con el mismo correo'),
  st(['RF-48-3'],'Mostrar en el menú los módulos del rol, en máximo 3 s')))
nuevo('RF-50',*json.loads(json.dumps(old['RF-50']['scenarios'])),
 esc('Verificar cuenta por cédula',E,'Llegar un turno (8, 12, 16 y 20 h) o pedir Volver a consultar (1 vez por minuto)','Consultar la API de la Cooperativa por la cédula','API disponible','Conservar el estado con su causa y repetir en el siguiente turno',
  st(['RF-50-3'],'Comparar correo confirmado o celular con los del cliente encontrado'),
  st(['RF-50-3'],'Vincular la cuenta activa y reevaluar al referido RF-11',when='cuenta activa y coincide el correo confirmado o el celular',otherwise='Mantener la cuenta sin vincular e indicar la causa')))
for e in rf('RF-22'):
    for s in e['steps']:
        if s.get('when')=='al menos 70 % de respuestas correctas':s['when']='alcanza el puntaje mínimo de la capacitación (50 a 100 %; 70 % por defecto)'
f.write_text(json.dumps(P,ensure_ascii=False,indent=2),encoding='utf-8')
print(len(P),[len(by[c]['scenarios']) for c in('RF-01','RF-11','RF-31','RF-48','RF-50')])
