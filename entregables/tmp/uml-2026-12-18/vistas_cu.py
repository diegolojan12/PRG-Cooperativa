# Se ejecuta dentro de build_updated.py: casos de uso CU-01 a CU-47.
AZUL=15984860
def recta(d,c,off=0,via=()):
    if c in shown.setdefault(d,set()):return
    shown[d].add(c);insert('t_diagramlinks',DiagramID=d,ConnectorID=c,Hidden=False,Style=('Mode=3' if via else 'Mode=1')+';Color=0;LWidth=1;',Path=''.join(f'{int(x)}:{-int(y)};' for x,y in via),Geometry=f'SX=0;SY=0;EX=0;EY=0;EDGE=2;$LLB=;LLT=;LMT=CX=200:CY=20:OX=0:OY={off}:HDN=0:BLD=0:ITA=0:UND=0:CLR=-1:ALN=1:DIR=0:ROT=0;LMB=;LRT=;LRB=;IRHS=;ILHS=;')
cuobj={re.match(r'CU-[\d.]+',o['Name'])[0]:o['Object_ID'] for o in snap['t_object'] if o['Package_ID']==2 and o['Object_Type']=='UseCase' and re.match(r'CU-[\d.]+',o['Name'] or '')}
cudia={m[1]:d['Diagram_ID'] for d in snap['t_diagram'] if d['Package_ID']==2 and (m:=re.match(r'(CU-[\d.]+) ',d['Name']))}
gen={m[1]:d['Diagram_ID'] for d in snap['t_diagram'] if d['Package_ID']==2 and (m:=re.match(r'General (\d+) ',d['Name']))}
def nota(code,n):
    o=cuobj[code];update('t_object',f'Object_ID={o}',Note=n);objects[o]['Note']=n
def nombre(code,n):
    o=cuobj[code];update('t_object',f'Object_ID={o}',Name=n);objects[o]['Name']=n
nombre('CU-01.4','CU-01.4 Validar que la cédula, el correo y el celular no estén registrados')
nombre('CU-30.2','CU-30.2 Registrar un beneficio de salud con sus condiciones')
nombre('CU-31.2','CU-31.2 Consultar el detalle del artículo o beneficio')
for c,n in {
'CU-01.4':'Se rechaza el registro si la cédula, el correo o el celular ya pertenecen a otra cuenta, sin decir de quién.',
'CU-04':'SUMA reconoce la cuenta por la cédula del titular y consulta a la Cooperativa; no pide el número. La administración no decide resultados.',
'CU-04.1':'Se comprueba que la cédula sea válida y que la cuenta no esté vinculada a otro usuario.',
'CU-06':'El socio consulta el avance de sus referidos; el administrador ve el listado global. Estados: Inicial, En revisión de cuenta, Exitoso y Rechazado.',
'CU-06.2':'SUMA comprueba registro, cuenta nueva confirmada por cédula, socio habilitado y relación única. Pasa a Exitoso o Rechazado por evidencia; una falla técnica conserva En revisión de cuenta. Sin dictamen administrativo.',
'CU-06.2.1':'Mientras la persona no abra su cuenta, el referido sigue En revisión de cuenta. Si vence el plazo queda Rechazado.',
'CU-06.4':'Condición: referido Exitoso. Estado, créditos y avisos se confirman en una transacción, con claves únicas por evento y destinatario.',
'CU-06.5':'Solo el administrador corrige los datos de un referido sin cuenta o lo da de baja (baja lógica). El socio solo consulta.',
'CU-10':'El socio rinde las evaluaciones de módulo en orden y la prueba final, con intentos ilimitados. Los puntos se acreditan una sola vez.',
'CU-18':'Consultar a la Cooperativa por la cédula a las 8, 12, 16 y 20 horas, o cuando el titular o el administrador lo pidan. Se confirma solo si coincide el correo confirmado o el celular. Sin saldos ni movimientos.',
'CU-18.4':'Condición de extensión: la Cooperativa no responde o su respuesta está incompleta. Se conserva el estado y se reintenta sin revisión manual.',
'CU-25':'El gestor publica una capacitación por módulos: cada uno con lección y pregunta calificable, y una prueba final de al menos 5 preguntas. El puntaje mínimo va de 50 a 100 % (70 % por defecto).',
'CU-25.1':'Al menos una lección por módulo: video, archivo o texto.',
'CU-25.2':'Preguntas por módulo y prueba final de al menos 5 preguntas.',
'CU-30':'El gestor publica artículos de bienestar y los beneficios de salud de la Cooperativa. Por construir en el Sprint 5.',
'CU-30.2':'Exige qué cubre, para quién, cómo se activa y su fuente. Muestra la etiqueta Por confirmar hasta que la Cooperativa lo valide.',
'CU-31':'El socio consulta beneficios, convenios y artículos en máximo 2 pasos, y pide que un asesor lo contacte. Por construir en el Sprint 5.',
'CU-31.1':'Tres secciones: beneficios de la Cooperativa, convenios de salud y artículos.'}.items():nota(c,n)
VISIT=actors['Visitante'];ASESOR=actors['Asesor comercial'];IA=actors['Proveedor de IA'];SOC=3;GES=4;ADM=5
NUEVOS={
'CU-39':('Gestionar campañas de premios','RF-51','El administrador define cuánto dura la campaña en que se usan los puntos. Al cerrar, el saldo disponible vuelve a cero y el acumulado se conserva.',[ADM],[('CU-39.1','Definir la duración de la campaña','include','De 1 a 12 meses; 3 por defecto.'),('CU-39.2','Cerrar la campaña y abrir la siguiente','include','Cierre automático al vencer.'),('CU-39.3','Avisar a quien tiene puntos por vencer','extend','Faltan 7 días o menos y hay saldo.')]),
'CU-40':('Consultar productos y pedir contacto','RF-52','El socio conoce los productos de la Cooperativa y pide que un asesor lo contacte.',[SOC],[('CU-40.1','Consultar el detalle y las condiciones de un producto','include','Incluye la nota de condiciones sujetas a cambio.'),('CU-40.2','Registrar la solicitud de contacto','extend','El socio elige canal y horario y acepta el contacto. Máximo una solicitud abierta por producto.')]),
'CU-41':('Atender solicitudes de contacto','RF-53','El asesor atiende la bandeja. Nunca aprueba ni precalifica créditos.',[ASESOR,ADM],[('CU-41.1','Consultar la bandeja por prioridad','include','Socios con atención preferente primero.'),('CU-41.2','Cambiar el estado y anotar el resultado','extend','La nota es obligatoria al cerrar o marcar No interesado.')]),
'CU-42':('Consultar marcas aliadas','RF-54','Cualquier persona ve las marcas aliadas y su beneficio. Las que no tienen convenio llevan la etiqueta Ejemplo.',[VISIT,SOC],[]),
'CU-43':('Generar contenido con asistencia de IA','RF-57','El gestor pide un borrador de capacitación, juego, trivia o taller y lo revisa antes de publicar.',[GES,IA],[('CU-43.1','Generar el borrador desde un tema o documento','include','Sin datos de socios. Si un proveedor falla se prueba el siguiente.'),('CU-43.2','Revisar y guardar el borrador','include','Nada se publica sin revisión del gestor.')]),
'CU-44':('Gestionar juegos interactivos','RF-56','El gestor crea juegos Clasifica, Parejas y Simulador del mes.',[GES],[('CU-44.1','Crear o editar un juego','include','Valida el contenido según el tipo de juego.'),('CU-44.2','Publicar, probar o desactivar un juego','extend','El gestor elige una de estas acciones.')]),
'CU-45':('Usar cupón de convenio','RF-58','El socio saca un cupón de una marca con convenio y lo usa una sola vez en caja. Planificado para el Sprint 5.',[SOC],[('CU-45.1','Confirmar el uso frente al cajero','include','Deslizar para usar; el comercio no necesita SUMA.')]),
'CU-46':('Solicitar beneficio financiero','RF-59','El socio pide un beneficio en ahorro o inversión y el asesor lo aplica sujeto a evaluación. Planificado para el Sprint 5.',[SOC,ASESOR],[('CU-46.1','Aplicar o rechazar el beneficio','include','Lo resuelve el asesor; sin aprobación automática.')]),
'CU-47':('Encontrar agencias cercanas','RF-60','La persona busca una agencia por provincia, ciudad o cercanía.',[VISIT,SOC],[('CU-47.1','Ordenar por cercanía con mi ubicación','extend','La persona da permiso. La ubicación no sale del navegador.'),('CU-47.2','Abrir la ruta o llamar a la agencia','extend','La persona elige una agencia.')]),
}
tipo={}
def enlazar(d,a,b,typ='Association',st=''):
    rel=[c for c in oldcon+newconnectors if {c['Start_Object_ID'],c['End_Object_ID']}=={a,b} and c['Connector_Type']==typ]
    recta(d,rel[0]['Connector_ID'] if rel else connector(a,b,typ,**({'Stereotype':st} if st else {})))
def nuevo_cu(code,texto,n,padre=0,rf=''):
    o=obj(2,code+' '+texto+(('\n'+rf) if rf else ''),'UseCase',padre,n,Alias=code);cuobj[code]=o;return o
def pintar(code,acts):
    o=cuobj[code];sub=sorted(x for x in cuobj if x.startswith(code+'.') and x.count('.')==1);d=cudia.get(code)
    if d:clear_diagram(d);update('t_diagram',f'Diagram_ID={d}',Notes=objects[o].get('Note') or '')
    else:d=cudia[code]=dia(2,code+' Detalle - '+NUEVOS[code][0],'Use Case',o,NUEVOS[code][2])
    alto=max(400,90+len(sub)*112,130+len(acts)*160);b=obj(2,'Sistema SUMA','Boundary');place(d,b,290,25,1150 if sub else 520,alto,999)
    place(d,o,360,alto//2-25,360,98,0,AZUL)
    for j,a in enumerate(acts):place(d,a,35,max(60,alto//2-25-(len(acts)-1)*80)+j*160,210,90);enlazar(d,a,o)
    for j,s in enumerate(sub):
        place(d,cuobj[s],1000,90+j*112,400,78);ext=tipo.get(s)=='extend'
        a,b=(cuobj[s],o) if ext else (o,cuobj[s]);enlazar(d,a,b,'UseCase','extend' if ext else 'include')
for c,(t,rf,n,acts,subs) in NUEVOS.items():
    o=nuevo_cu(c,t,n,0,rf);trace(o,rfid[rf])
    for s,tt,k,nn in subs:nuevo_cu(s,tt,nn,o);tipo[s]=k
    pintar(c,acts)
for s,t,n,k in [('CU-09.3','Jugar un juego interactivo','El socio elige Clasifica, Parejas o Simulador del mes (RF-55). Solo la primera partida de cada juego acredita puntos.','extend'),
 ('CU-30.4','Despublicar contenido de salud','El gestor vuelve el contenido a Borrador y deja de mostrarse.','extend'),
 ('CU-31.3','Pedir contacto por un beneficio','El socio elige canal y horario y acepta el contacto; llega a la bandeja del asesor. Sin datos médicos.','extend'),
 ('CU-31.4','Consultar convenios de salud','Primero los vigentes; los demás con la etiqueta Ejemplo.','include'),
 ('CU-31.5','Avanzar el reto de bienestar al leer','Primera lectura del artículo por el usuario.','extend')]:
    nuevo_cu(s,t,n,cuobj[s.rsplit('.',1)[0]]);tipo[s]=k
for c,a in {'CU-09':[SOC],'CU-30':[GES],'CU-31':[SOC]}.items():pintar(c,a)
def general(d,codigos,acts):
    clear_diagram(d);b=obj(2,'Sistema SUMA','Boundary');place(d,b,440,25,720,75+len(codigos)*115,999)
    for j,c in enumerate(codigos):place(d,cuobj[c],620,85+j*115,510,82,0,AZUL)
    paso=max(130,(len(codigos)*115)//len(acts))
    for j,a in enumerate(acts):place(d,a,40,95+j*paso,230,85)
    visibles={cuobj[c] for c in codigos}
    for c in oldcon+newconnectors:
        if c['Connector_Type']=='Association' and c['Start_Object_ID'] in acts and c['End_Object_ID'] in visibles:recta(d,c['Connector_ID'])
general(gen['03'],['CU-08','CU-12','CU-34','CU-32','CU-33','CU-37','CU-39'],[SOC,ADM])
gen['08']=dia(2,'General 08 Productos, convenios y agencias','Use Case',0,'Productos y contacto comercial, marcas aliadas, cupones, beneficios y agencias.');general(gen['08'],['CU-42','CU-47','CU-40','CU-45','CU-46','CU-41'],[VISIT,SOC,ASESOR,ADM])
gen['09']=dia(2,'General 09 Juegos y contenido con IA','Use Case',0,'Juegos interactivos y borradores asistidos por IA.');general(gen['09'],['CU-09','CU-44','CU-43'],[SOC,GES,IA])
for k in sorted(gen):export(gen[k],'casos-uso','General-'+k)
for d in sorted([x for x in diagrams.values() if x['Package_ID']==2 and str(x['Name']).startswith('CU-')],key=lambda x:x['Name']):export(d['Diagram_ID'],'casos-uso',re.match(r'CU-[\d.]+',d['Name'])[0])
update('t_package','Package_ID=2',Name='Casos de uso CU-01 a CU-47',Notes='Casos de uso con nombre CU, vigentes al 2026-12-18. Son los que citan las especificaciones de specs/. Los requisitos RF y sus subrequisitos están en 00 General RF y subrequisitos.')
