# Se ejecuta dentro de build_updated.py: componentes hexagonales (leídos del código) y despliegue.
import math
M=json.loads((T/'modulos.json').read_text(encoding='utf-8'))
TIT={'accesos':'Accesos','administracion':'Administración','aprendizaje':'Aprendizaje','comunidad':'Comunidad','puntos':'Puntos','referidos':'Referidos','sistema':'Sistema'}
hexroot=pkg(16,'Arquitectura hexagonal','Vista de desarrollo: cómo se divide el código. Se leyó de backend/src; cada módulo tiene rutas, casos de uso, dominio, puertos y repositorios.')
def comp(p,name,st,parent=0,notes='',ops=(),typ='Component'):
    o=obj(p,name,typ,parent,notes,Stereotype=st)
    for j,n in enumerate(ops):insert('t_operation',OperationID=nxt('op'),Object_ID=o,Name=n[:250],Type='',Scope='Public',IsStatic='0',Concurrency='Sequential',Abstract='0',Pos=j,ea_guid=uid())
    return o
def caja(d,o,x,y,w,h,color,z=0):
    positions.setdefault(d,set()).add(o)
    insert('t_diagramobjects',Diagram_ID=d,Object_ID=o,RectLeft=x,RectRight=x+w,RectTop=-y,RectBottom=-y-h,Sequence=z,ObjectStyle=f'DUID={uuid.uuid4().hex[:8].upper()};BCol={color};LCol=8482120;BFol=0;LWth=1;FType=Arial;FSize=10;RzO=1;')
rgb=lambda h:int(h[4:6]+h[2:4]+h[0:2],16)
C_IN,C_APP,C_DOM,C_PTO,C_OUT,C_CAPA=map(rgb,['FFF4CC','DBEAFE','DCFCE7','FFFFFF','E8ECF1','FAFBFC'])
# puerto: (nombre, adaptador que lo cumple)
CONTRATO={'personas':('Personas','Módulo Accesos'),'saldo':('Saldo','Módulo Puntos'),'acreditar':('Acreditar','Módulo Puntos'),'acreditarReferido':('AcreditarReferido','Módulo Puntos'),'puntos':('Puntos','Módulo Puntos'),
 'imagenPropia':('ImagenPropia','Módulo Sistema'),'guardarArchivo':('GuardarArchivo','Módulo Sistema'),'fuentes':('Fuentes de cifras','Reportes de los demás módulos'),'ia':('ServicioIA','ClienteIA'),'leerArchivo':('LeerArchivo','texto-de-archivo'),
 'certificadoPdf':('CertificadoPdf','certificado-pdf'),'codigoQr':('CodigoQr','Librería qrcode'),'cooperativa':('Cooperativa','CooperativaApi'),'baseClientes':('BaseClientes','CooperativaApi'),'fuente':('FuenteCuentas','ReplicaInstitucional'),
 'almacenamiento':('Almacenamiento','almacenamiento (disco)'),'bandeja':('Bandeja','BandejaCorreo'),'correo':('Correo','BandejaCorreo'),'guardarCorreo':('GuardarCorreo','BandejaCorreo'),'cifrado':('Cifrado','ProteccionDatos'),
 'validacion':('Validacion','Módulo Referidos'),'invitaciones':('Invitaciones','Módulo Referidos'),'referidos':('Referidos','Módulo Referidos')}
PROPIO={('puntos','saldo'),('aprendizaje','fuentes'),('referidos','validacion'),('referidos','referidos')}
SUELTOS={'crearTemporadasPg':['crearTemporadas'],'crearValoracionesPg':['crearValoraciones']}
expected['componentes']={}
for mod,x in M.items():
    base=ROOT/'backend/src/modulos'/mod;mt=(base/'modulo.mjs').read_text(encoding='utf-8');mt=mt[mt.index('export function'):]
    p=pkg(hexroot,'Módulo '+TIT[mod],'backend/src/modulos/'+mod)
    d=dia(p,'Módulo '+TIT[mod]+' - Puertos y adaptadores','Component',0,'Leído del código el 2026-12-18. Rutas (entrada), casos de uso, puertos y adaptadores (salida). Los puertos comunes los conecta backend/src/comun.')
    expected['componentes'][mod]=d
    repo=dict(re.findall(r'(\w+): (crear\w+Pg)\(db',mt))
    casos=[c for c in x['aplicacion'] if c['clase'] or c['nombre'].startswith('crear')]
    var={v_:f for v_,f in re.findall(r'(?:const |puertos\.)(\w+) = (?:new )?(\w+)\(',mt) if any(c['nombre']==f for c in casos)}
    puertos={};interno=[]
    for c in casos:
        if c['clase']:
            t=(base/'aplicacion'/c['archivo']).read_text(encoding='utf-8');c['entradas']=list(dict.fromkeys(re.findall(r'this\.(\w+)',t)))
        for e in dict.fromkeys(c['entradas']):
            if e in repo and not(e=='aviso' and c['nombre']!='crearAviso'):puertos.setdefault(('repo',repo[e]),[]).append(c['nombre'])
            elif e in CONTRATO and (mod,e) not in PROPIO:puertos.setdefault(('ext',)+CONTRATO[e],[]).append(c['nombre'])
            elif var.get(e) and var[e]!=c['nombre']:interno.append((c['nombre'],var[e]))
    for r in x['repositorios']:
        if not any(k[:2]==('repo',r['nombre']) for k in puertos):
            if r['nombre']=='crearPersonasPg':continue
            puertos[('repo',r['nombre'])]=[c for c in SUELTOS.get(r['nombre'],[]) if any(z['nombre']==c for z in casos)]
    rutas=[r for r in x['rutas'] if r['nombre'].startswith('rutas')];usa={}
    for r in rutas:
        i=mt.index(r['nombre']+'(');j=mt.index(';',i) if ';' in mt[i:] else len(mt);cuerpo=mt[i:j].split('\n')[0]
        usa[r['nombre']]=[c['nombre'] for c in casos if re.search(r'\b'+c['nombre']+r'\b',cuerpo) or any(f==c['nombre'] and re.search(r'(?<![\w.])'+v_+r'\b(?!:)|puertos\.'+v_+r'\b',cuerpo) for v_,f in var.items())]
        assert usa[r['nombre']],(mod,r['nombre'],cuerpo)
    idx={c['nombre']:i for i,c in enumerate(casos)};prom=lambda l:sum(idx[i] for i in l)/len(l) if l else 99
    rutas.sort(key=lambda r:prom(usa[r['nombre']]));orden=sorted(puertos,key=lambda k:prom(puertos[k]))
    tot=len(orden)+1;n=max(len(rutas),len(casos),tot);alto=70+n*95;cap=[]
    for t,xx,w in [('Entrada: rutas HTTP',40,340),('Aplicación: casos de uso',520,380),('Puertos',1060,360),('Salida: adaptadores',1580,420)]:
        o=comp(p,t,'capa');caja(d,o,xx,30,w,alto,C_CAPA,900);cap.append(o)
    ys=lambda i,m:95+int((i+.5)*(n/m)*95)-47
    ro={};co={};yy={}
    for i,r in enumerate(rutas):
        ro[r['nombre']]=comp(p,r['nombre'],'ruta',cap[0],'\n'.join(r['rutas']),r['rutas']);caja(d,ro[r['nombre']],65,ys(i,len(rutas)),290,66,C_IN);yy[ro[r['nombre']]]=ys(i,len(rutas))+33
    for i,c in enumerate(casos):
        co[c['nombre']]=comp(p,c['nombre'],'caso de uso',cap[1],'backend/src/modulos/'+mod+'/aplicacion/'+c['archivo'],c['operaciones']);caja(d,co[c['nombre']],550,ys(i,len(casos)),320,66,C_APP);yy[co[c['nombre']]]=ys(i,len(casos))+33
    for r,l in usa.items():
        for c in l:recta(d,connector(ro[r],co[c],'Dependency'),0,[(395,yy[ro[r]]),(505,yy[co[c]])])
    for a,b in interno:connector(co[a],co[b],'Dependency','colabora')
    adaptadores={}
    for i,k in enumerate(orden+[None]):
        if k is None:po=comp(p,'Transacción, parámetros, avisos y bitácora','puerto común',cap[2],'backend/src/comun/puertos.mjs. Los usan todos los casos de uso.',typ='Interface');ad=comp(p,'comun y Database','adaptador',cap[3],'backend/src/comun y backend/src/database.mjs')
        elif k[0]=='repo':
            r=next(z for z in x['repositorios'] if z['nombre']==k[1]);nom=re.sub('^crear|Pg$','',k[1]);po=comp(p,nom if nom.startswith('Reportes') else 'Repositorio'+nom,'puerto',cap[2],'',r['operaciones'],'Interface');ad=comp(p,k[1],'adaptador PostgreSQL',cap[3],'backend/src/modulos/'+mod+'/repositorios/'+r['archivo'],r['operaciones'])
        else:po=comp(p,k[1],'puerto',cap[2],'backend/src/modulos/'+mod+'/aplicacion/puertos.mjs',typ='Interface');ad=comp(p,k[2],'contrato' if k[2].startswith(('Módulo','Reportes')) else 'adaptador',cap[3])
        caja(d,po,1085,ys(i,tot),310,66,C_PTO);caja(d,ad,1610,ys(i,tot),360,66,C_OUT);recta(d,connector(ad,po,'Realisation'))
        for c in (dict.fromkeys(puertos[k]) if k else []):recta(d,connector(co[c],po,'Dependency'),0,[(915,yy[co[c]]),(1045,ys(i,tot)+33)])
    arch={}
    for it in x['dominio']:arch.setdefault(it['archivo'],[]).append(it)
    doms=[(a,[i['nombre'] for i in l if i['clase']]) for a,l in arch.items()];yd=30+alto+90
    if doms:
        col=min(4,len(doms));filas=(len(doms)+3)//4;dc=comp(p,'Dominio: reglas puras','capa');caja(d,dc,520,yd,max(380,col*370+20),60+filas*115,C_CAPA,900)
        for i,(a,cl) in enumerate(doms):
            o=comp(p,a.replace('.mjs','')+(': '+', '.join(cl) if cl else ''),'dominio',dc,'backend/src/modulos/'+mod+'/dominio/'+a);caja(d,o,545+(i%4)*370,yd+45+(i//4)*115,345,98,C_DOM)
        recta(d,connector(cap[1],dc,'Dependency','usa sus reglas'),-6,[(710,30+alto+25),(710,yd-20)])
    export(d,'componentes','Modulo-'+mod)
# Contratos entre módulos
p=pkg(hexroot,'Contratos entre módulos','Cada módulo solo usa lo que otro publica en su modulo.mjs.');d=dia(p,'Contratos entre los siete módulos','Component',0,'Las flechas van de quien usa a quien ofrece. Además, todos reciben de Accesos la sesión y los permisos (guardias).');expected['componentes']['contratos']=d
orden=['administracion','comunidad','sistema','puntos','referidos','accesos','aprendizaje'];mo={}
for i,m in enumerate(orden):
    an=-math.pi/2+i*2*math.pi/7;cx=820+int(620*math.cos(an));cy=470+int(370*math.sin(an));mo[m]=comp(p,TIT[m],'módulo',0,'backend/src/modulos/'+m);caja(d,mo[m],cx-120,cy-38,240,76,C_APP)
for a,b,t,off in [('accesos','referidos','validación e invitaciones',-16),('referidos','accesos','personas',16),('referidos','puntos','acreditar a ambas partes',-14),('aprendizaje','puntos','acreditar',-14),('aprendizaje','accesos','personas',-14),('puntos','sistema','imágenes',-16),('sistema','puntos','cifras del inicio',16),('sistema','referidos','cifras del inicio',-14),('comunidad','sistema','imágenes y archivos',-14),('administracion','puntos','saldo y cifras',-14),('administracion','referidos','cifras',-14),('administracion','aprendizaje','cifras',-14),('administracion','comunidad','cifras',-14),('administracion','accesos','personas',-14),('puntos','accesos','personas',-14)]:recta(d,connector(mo[a],mo[b],'Dependency',t),off)
export(d,'componentes','Contratos-entre-modulos')
# Visión general
p=pkg(hexroot,'Visión general','Las piezas que se ejecutan y la forma común de los módulos.');d=dia(p,'Arquitectura hexagonal de SUMA','Component',0,'Las dependencias apuntan hacia el dominio. Cambiar PostgreSQL, el correo o la API de la Cooperativa solo cambia un adaptador.');expected['componentes']['general']=d
def g(name,st,x,y,w,h,c,n='',typ='Component',z=0,par=0):
    o=comp(p,name,st,par,n,typ=typ);caja(d,o,x,y,w,h,c,z);return o
web=g('SUMA web (PWA Angular 22)','cliente',40,330,260,90,C_IN,'frontend/src: core, shared y features')
hexa=g('API SUMA: módulos Accesos, Administración, Aprendizaje, Comunidad, Puntos, Referidos y Sistema','Node.js 24',400,60,1130,730,C_CAPA,'backend/src/api.mjs arma los módulos y les entrega sus puertos.',z=900)
ru=g('Rutas HTTP /api/v1','adaptador de entrada',440,330,220,90,C_IN,par=hexa);ca=g('Casos de uso','aplicación',740,330,220,90,C_APP,par=hexa);do=g('Reglas del negocio','dominio',740,580,220,90,C_DOM,'Sin HTTP, SQL ni otros servicios.',par=hexa)
pu=g('Puertos','contratos',1040,130,150,630,C_PTO,par=hexa,typ='Interface')
ad=[(g(n,'adaptador de salida',1290,y,215,80,C_OUT,par=hexa),e,y+40) for n,y,e in [('Repositorios -pg',130,'pg'),('AvisosEnVivo',240,'pg'),('BandejaCorreo',350,'pg'),('ClienteIA',460,'ia'),('CooperativaApi',570,'coop'),('Almacenamiento',680,'disco')]]
ex={'pg':g('PostgreSQL 16','base de datos',1650,225,230,110,C_OUT),'ia':g('Proveedores de IA','externo',1650,460,230,80,C_OUT),'coop':g('API de la Cooperativa','externo',1650,570,230,80,C_OUT,'Hoy simulada en backend/cooperativa-api.'),'disco':g('Archivos en disco','almacén',1650,680,230,80,C_OUT)}
wk=g('Worker de correo (BullMQ)','proceso aparte',2060,225,230,110,C_APP,'backend/src/worker.mjs');sm=g('Servidor SMTP','externo',2060,460,230,80,C_OUT)
for a,b,t in [(web,ru,'HTTPS'),(ru,ca,'llama'),(ca,do,'usa'),(wk,ex['pg'],'lee la cola'),(wk,sm,'entrega')]:recta(d,connector(a,b,'Dependency',t),-14)
recta(d,connector(ca,pu,'Dependency','pide'),-14,[(1000,375),(1020,375)])
for o,e,yo in ad:recta(d,connector(o,pu,'Realisation'),0,[(1260,yo),(1230,yo)]);recta(d,connector(o,ex[e],'Dependency'))
export(d,'componentes','Arquitectura-hexagonal')
# Despliegue
p=pkg(17,'Despliegue en tres capas','Servidor web, servidor de aplicación y servidor de datos separados. Sin contenedores.');d=dia(p,'Despliegue de SUMA','Deployment',0,'Tres capas físicas: presentación, aplicación y datos. La API de la Cooperativa es simulada hasta tener su contrato definitivo.');expected['despliegue']=d
def nodo(name,st,x,y,w,h,hijos):
    o=comp(p,name,st,typ='Node');caja(d,o,x,y,w,h,C_CAPA,900)
    for i,(n,s,nt) in enumerate(hijos):caja(d,comp(p,n,s,o,nt,typ='Artifact'),x+30,y+70+i*105,w-75,84,C_OUT if s=='almacén' else C_APP)
    return o
cl=nodo('Equipo del usuario','dispositivo',40,250,330,310,[('Navegador o PWA instalada','ejecutable','Celular, tableta o computador.'),('Service worker y caché','ejecutable','Consulta sin conexión del contenido guardado.')])
we=nodo('Servidor web','capa 1: presentación',560,250,330,310,[('SUMA web (archivos estáticos)','artefacto','Compilación de Angular 22 y páginas públicas generadas.'),('Proxy inverso /api','ejecutable','Termina HTTPS y reenvía /api a la API.')])
ap=nodo('Servidor de aplicación','capa 2: aplicación',1080,200,350,410,[('API SUMA (NestJS 12, puerto 3000)','ejecutable','Node.js 24.'),('Worker de correo (BullMQ)','ejecutable','Proceso aparte; se puede ejecutar más de uno.'),('Archivos subidos','almacén','Disco local.')])
da=nodo('Servidor de datos','capa 3: datos',1640,200,350,410,[('PostgreSQL 16, base suma','ejecutable','Puerto 5432, solo desde la capa de aplicación.'),('Esquema cola (trabajos de correo)','artefacto','Lo usa BullMQ.'),('Respaldo diario','artefacto','pg_dump; programación planificada.')])
ext=[]
for (n,t),xx in zip([('API de la Cooperativa','Consulta por cédula y apertura de cuenta. Hoy simulada en el puerto 4100.'),('Servidor SMTP','Códigos, enlaces y avisos por correo.'),('Proveedores de IA','Borradores educativos; sin datos de socios.')],[740,1130,1520]):
    o=comp(p,n,'externo',0,t,typ='Node');caja(d,o,xx,800,250,100,C_OUT);ext.append(o)
for a,b,t in [(cl,we,'HTTPS 443'),(we,ap,'HTTP /api'),(ap,da,'TCP 5432'),(ap,ext[0],'HTTPS'),(ap,ext[1],'SMTP con TLS'),(ap,ext[2],'HTTPS')]:recta(d,connector(a,b,'Association',t),-14)
export(d,'despliegue','Despliegue-SUMA')
update('t_package','Package_ID=16',Notes='Vista de desarrollo del modelo 4+1: diagramas de componentes. Muestra cómo se divide el código.')
update('t_package','Package_ID=17',Notes='Vista física del modelo 4+1: diagrama de despliegue. Muestra en qué equipos se ejecuta cada parte.')
