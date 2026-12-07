"""Rebuild the current EA views in a new copy; never writes the source model."""
import json,re,uuid,textwrap,hashlib,csv
from pathlib import Path
T=Path(__file__).resolve().parent
ROOT=T.parents[2]; E=ROOT/'entregables'; OLD=T.parent/'uml'
snap=json.loads((T/'snapshot.json').read_text(encoding='utf-8-sig'))
src=json.loads((T/'sources.json').read_text(encoding='utf-8'))
objects={o['Object_ID']:o for o in snap['t_object']}; packages={o['Package_ID']:o for o in snap['t_package']}
diagrams={o['Diagram_ID']:o for o in snap['t_diagram']}
sql=[]; ids={k:max(r[col] for r in snap[table]) for k,table,col in [('obj','t_object','Object_ID'),('pkg','t_package','Package_ID'),('dia','t_diagram','Diagram_ID'),('con','t_connector','Connector_ID'),('att','t_attribute','ID'),('op','t_operation','OperationID')]}
expected={'rf':{},'activities':{},'sequences':[],'classes':{},'modules':{},'sources':src['sources']}
exports=[];newconnectors=[];positions={};shown={}
def uid():return '{'+str(uuid.uuid4()).upper()+'}'
def nxt(k):ids[k]+=1;return ids[k]
def v(x):
    if x is None or x=='':return 'NULL'
    if isinstance(x,bool):return '-1' if x else '0'
    if isinstance(x,(int,float)):return str(x)
    return "'"+str(x).replace("'","''")+"'"
def insert(t,**d):sql.append('INSERT INTO ['+t+'] ('+','.join('['+k+']' for k in d)+') VALUES ('+','.join(v(x) for x in d.values())+')')
def update(t,where,**d):sql.append('UPDATE ['+t+'] SET '+','.join('['+k+']='+v(x) for k,x in d.items())+' WHERE '+where)
def obj(p,name,typ,parent=0,notes='',**extra):
    i=nxt('obj');d=dict(Object_ID=i,Object_Type=typ,Name=name,Package_ID=p,ParentID=parent,Note=notes,NType=0,ea_guid=uid(),Version='2.0',Author='Equipo SUMA',Status='Proposed',Scope='Public',GenType='<none>',Complexity=1,Backcolor=16777215,Bordercolor=0,Fontcolor=0,BorderWidth=1,Abstract='0',IsRoot=False,IsLeaf=False,IsSpec=False,IsActive=False)
    d.update(extra);insert('t_object',**d);objects[i]=d;return i
def pkg(parent,name,notes=''):
    i=nxt('pkg');g=uid();insert('t_package',Package_ID=i,Name=name,Parent_ID=parent,ea_guid=g,Notes=notes,IsControlled=False,Protected=False,Version='2.0');obj(parent,name,'Package',notes=notes,PDATA1=str(i),ea_guid=g);return i
def dia(p,name,typ,parent=0,notes='',features=False):
    i=nxt('dia');g=uid();d=dict(Diagram_ID=i,Package_ID=p,ParentID=parent,Diagram_Type=typ,Name=name,ea_guid=g,Author='Equipo SUMA',Version='2.0',Notes=notes,ShowDetails=0,AttPub=True,AttPri=True,AttPro=True,Orientation='L',cx=1169,cy=826,Scale=100,ShowForeign=False,ShowBorder=False,ShowPackageContents=False,Locked=False,PDATA='HideRel=0;ShowTags=0;ShowReqs=0;ShowCons=0;OpParams=0;ShowSN=1;ShowIcons=1;HideAtts='+('0' if features else '1')+';HideOps='+('0' if features else '1')+';HideStereo=0;',StyleEx='ShowNotes=0;SuppressBrackets=1;SuppConnectorLabels=0;Theme=:0;')
    if typ=='Sequence':d['PDATA']=d['PDATA'].replace('ShowSN=1','ShowSN=0').replace('OpParams=0','OpParams=3');d['StyleEx']=d['StyleEx'].replace('SuppressBrackets=1','SuppressBrackets=0')
    insert('t_diagram',**d);diagrams[i]=d
    if parent:composite(parent,i)
    return i
def composite(o,d):
    g=objects[o]['ea_guid'];sql.append('DELETE FROM t_xref WHERE Name=\'DefaultDiagram\' AND Client='+v(g))
    insert('t_xref',XrefID=uid(),Name='DefaultDiagram',Type='element property',Visibility='Public',Client=g,Supplier=diagrams[d]['ea_guid'])
    update('t_object',f'Object_ID={o}',NType=8)
def place(d,o,x,y,w,h,z=0,color=16777215):
    positions.setdefault(d,set()).add(o)
    insert('t_diagramobjects',Diagram_ID=d,Object_ID=o,RectLeft=x,RectRight=x+w,RectTop=-y,RectBottom=-y-h,Sequence=z,ObjectStyle=f'DUID={uuid.uuid4().hex[:8].upper()};BCol={color};LCol=0;BFol=0;LWth=1;FType=Arial;FSize=10;')
def connector(a,b,typ='Dependency',name='',notes='',**extra):
    i=nxt('con');d=dict(Connector_ID=i,Start_Object_ID=a,End_Object_ID=b,Connector_Type=typ,Name=name,Notes=notes,Direction='Source -> Destination',ea_guid=uid(),SourceIsNavigable=False,DestIsNavigable=True,SourceIsAggregate=0,DestIsAggregate=0,SourceIsOrdered=0,DestIsOrdered=0,LineColor=0,IsBold=0,RouteStyle=3,DiagramID=0,SeqNo=0,IsRoot=False,IsLeaf=False,IsSpec=False,IsSignal=False,IsStimulus=False)
    d.update(extra)
    if typ=='UseCase':d['SubType']='Extends' if d.get('Stereotype')=='extend' else 'Includes'
    insert('t_connector',**d);newconnectors.append(d);return i
def link(d,c,path='',geometry=None):
    if c in shown.setdefault(d,set()):return
    shown[d].add(c);insert('t_diagramlinks',DiagramID=d,ConnectorID=c,Hidden=False,Style='Mode=3;Color=0;LWidth=1;',Path=path,Geometry=geometry)
def trace(o,r):connector(o,r,Stereotype='trace')
def tag(o,key,value,notes=''):insert('t_objectproperties',Object_ID=o,Property=key,Value=str(value),Notes=notes,ea_guid=uid())
def clear_diagram(d):
    positions[d]=set();shown[d]=set()
    sql.extend([f'DELETE FROM t_diagramobjects WHERE Diagram_ID={d}',f'DELETE FROM t_diagramlinks WHERE DiagramID={d}'])
def export(d,group,code):exports.append({'diagram':d,'name':diagrams[d]['Name'],'group':group,'file':group+'/'+code+'.png'})
def note(r):
    a=r['values'];return '\n'.join([r['code']+' | '+str(a[1] or ''),str(a[3] or ''),*[str(x['values'][3]) for x in r['continuation'] if x['values'][3]],'Responsable en la matriz: '+str(a[4] or ''),'Prioridad: '+str(a[5] or ''),'Dep.: '+str(a[6] or ''),'Fuente: DocumentacionResumenRequisitos (1) (1).xlsx / Req. Funcionales / fila '+str(r['row']),'Actualización del modelo: 2026-12-07'])
rfby={r['code']:r for r in src['rf']}; parents=[r for r in src['rf'] if r['code'].count('-')==1]
rfid={o['Alias']:o['Object_ID'] for o in objects.values() if o['Package_ID']==83 and o['Object_Type']=='UseCase' and o['Alias']}
module_names=list(dict.fromkeys(r['values'][1] for r in parents))
actors={'Socio / Cliente':3,'Prospecto':2,'Administrador':5,'Gestor de contenidos':4,'Usuario de la plataforma':1166,'Fuente institucional':1167,'Servicio de correo':1168}
for name in ['Asesor comercial','Visitante','Proveedor de IA']:
    actors[name]=obj(83,name,'Actor',notes='Actor de los requisitos vigentes al 2026-12-07.')
def role_ids(r):
    text=str(r['values'][4] or '');out=[]
    for token in ['Socio / Cliente','Prospecto','Gestor de contenidos','Administrador','Asesor comercial','Visitante']:
        if token.lower() in text.lower():out.append(actors[token])
    if not out:out=[actors['Usuario de la plataforma']]
    if r['code'].split('-')[1] in ['02','06','07','12','37','38','39','40'] and out==[actors['Usuario de la plataforma']]:out=[actors['Prospecto'] if r['code'].split('-')[1]=='02' else actors['Socio / Cliente']]
    if r['code'].split('-')[1]=='50':out=[actors['Fuente institucional']]
    if r['code'].split('-')[1]=='54':out.append(actors['Visitante'])
    if r['code'].split('-')[1]=='57':out.append(actors['Proveedor de IA'])
    return list(dict.fromkeys(out))
for r in src['rf']:
    c=r['code'];name=c+' '+str(r['values'][2]);nt=note(r)
    if c in rfid:
        o=rfid[c];update('t_object',f'Object_ID={o}',Name=name,Note=nt,Alias=c)
        update('t_objectproperties',f'Object_ID={o} AND Property=\'Requisito funcional\'',Notes=nt)
    else:
        o=obj(83,name,'UseCase',rfid.get(c.rsplit('-',1)[0],0),nt,Alias=c);rfid[c]=o;tag(o,'Requisito funcional',c,nt)
    objects[o].update(Name=name,Note=nt)
    tag(o,'Corte documental','2026-12-07',f"Hoja Req. Funcionales; fila {r['row']}")
for r in src['rf']:
    if r['code'].count('-')==2:update('t_object',f'Object_ID={rfid[r["code"]]}',ParentID=rfid[r['code'].rsplit('-',1)[0]])
# Current general diagrams keep their original identities.
moddia={d['Name'].split(' - ',1)[1]:d['Diagram_ID'] for d in diagrams.values() if d['Package_ID']==84 and ' - ' in d['Name']}
rfdiagrams={objects[d['ParentID']]['Alias']:d['Diagram_ID'] for d in diagrams.values() if d['Package_ID']==83 and d['ParentID'] in objects and objects[d['ParentID']].get('Alias')}
oldcon=snap['t_connector']
def boundary(d,width,height):
    o=obj(83,'SUMA','Boundary');place(d,o,270,60,width,height,999);return o
for mi,m in enumerate(module_names,1):
    if m not in moddia:moddia[m]=dia(84,f'General {mi:02} - {m}','Use Case',notes='Casos generales por módulo oficial de la matriz. Doble clic en cada RF para abrir sus subrequisitos.')
    d=moddia[m];clear_diagram(d);members=[r for r in parents if r['values'][1]==m];h=max(400,len(members)*180+90);boundary(d,920,h)
    roles=list(dict.fromkeys(a for r in members for a in role_ids(r)))
    for j,a in enumerate(roles):place(d,a,50,130+j*170,100,110)
    for j,r in enumerate(members):
        o=rfid[r['code']];place(d,o,500,120+j*180,430,110)
        for a in role_ids(r):link(d,connector(a,o,'Association'))
    update('t_diagram',f'Diagram_ID={d}',Notes='Fuente: módulo exacto de Req. Funcionales; corte 2026-12-07. '+', '.join(r['code'] for r in members))
    expected['modules'][m]=d;export(d,'generales',f'Modulo-{mi:02}')
for r in parents:
    c=r['code'];o=rfid[c];children=[s for s in src['rf'] if s['code'].startswith(c+'-')]
    if c not in rfdiagrams:rfdiagrams[c]=dia(83,c+' Hijo - '+str(r['values'][2]),'Use Case',o,note(r))
    d=rfdiagrams[c];clear_diagram(d);composite(o,d);boundary(d,1250,max(650,len(children)*190+120));place(d,o,390,230,320,120)
    roles=list(dict.fromkeys(a for rr in [r]+children for a in role_ids(rr)))
    for j,a in enumerate(roles):place(d,a,50,90+j*150,110,100);link(d,connector(a,o,'Association'))
    for j,ch in enumerate(children):
        child=rfid[ch['code']];place(d,child,980,110+j*190,420,120)
        rel=[x for x in oldcon if {x['Start_Object_ID'],x['End_Object_ID']}=={o,child} and x['Connector_Type']=='UseCase']
        if rel:cid=rel[0]['Connector_ID']
        else:
            optional=ch['code'] in ['RF-23-5','RF-47-5'] or ch['values'][2] in ['Actualizar (Modificación)','Eliminar (Baja lógica)']
            cid=connector(child,o,'UseCase',notes='Punto de extensión: operación solicitada o condición aplicable.' if optional else 'Parte del comportamiento especificado.',Stereotype='extend' if optional else 'include') if optional else connector(o,child,'UseCase',Stereotype='include')
        link(d,cid)
        expected['rf'][ch['code']]={'id':child,'diagram':d,'moduleDiagram':moddia[r['values'][1]]}
    expected['rf'][c]={'id':o,'diagram':d,'moduleDiagram':moddia[r['values'][1]]};export(d,'requisitos',c)
# HU, UR and RNF are requirements with source coordinates; they are not extra use cases.
reqroot=pkg(18,'01 Trazabilidad documental vigente','74 HU, 62 UR y 29 RNF del corte 2026-12-07. Los estados de aceptación e integración real no se deducen del dibujo.')
urids={};rnids={};huid={};traces={}
for line in (ROOT/'specs/TRAZABILIDAD.md').read_text(encoding='utf-8').splitlines():
    if re.match(r'\| HU-\d+',line):
        a=[x.strip() for x in line.strip('|').split('|')];traces[a[0]]=a
for kind,rows in [('UR',src['ur']),('RNF',src['rnf']),('HU',src['hu'])]:
    p=pkg(reqroot,{'UR':'Requisitos de usuario','RNF':'Requisitos no funcionales','HU':'Historias del backlog'}[kind])
    for r in rows:
        a=r['values'];c=r.get('code',a[5]);text=str(a[2] if kind=='UR' else a[1] if kind=='RNF' else a[9]);name=c+' '+str(a[1] if kind=='UR' else a[2] if kind=='RNF' else a[7]);nt=text+'\nFuente: '+('Backlog_del_producto (3).xlsx / BKL-G1' if kind=='HU' else 'DocumentacionResumenRequisitos (1) (1).xlsx / '+('UserReq.' if kind=='UR' else 'Req. No Funcionales'))+' / fila '+str(r['row'])
        if kind=='HU':nt+='\nÉpica: '+str(a[1])+'\nSprint: '+str(a[10])+'\nComo: '+str(a[6])+'\nDeseo: '+str(a[7])+'\nPara: '+str(a[8])
        o=obj(p,name[:245],'Requirement',notes=nt,Alias=c);tag(o,'Fuente',c,nt)
        if kind=='UR':urids[c]=o
        elif kind=='RNF':
            rnids[c]=o
            for code in re.findall(r'RF-\d+(?:-\d+)?',str(a[5])):
                if code in rfid:trace(o,rfid[code])
        else:
            huid[c]=o;tag(o,'Sprint',a[10]);tag(o,'Épica',a[1]);table=traces.get(c,[])
            for code in set(re.findall(r'RF-\d+(?:-\d+)?',table[4] if len(table)>4 else text)):
                if code in rfid:trace(o,rfid[code])
for r in src['rf']:
    for ur in re.findall(r'UR-\d+',str(r['values'][6])):
        if ur in urids:trace(rfid[r['code']],urids[ur])
# Retain previous CU navigation as a labeled reference; current RF hierarchy is the entry point.
update('t_package','Package_ID=2',Name='Complementarios - casos CU anteriores',Notes='Vista complementaria anterior al corte 2026-12-07. Para el alcance vigente use 00 General RF y subrequisitos y los procesos RF actualizados.')
for d in list(diagrams.values()):
    if d['Package_ID']==2:update('t_diagram',f'Diagram_ID={d["Diagram_ID"]}',Notes='Referencia complementaria histórica. La jerarquía RF vigente al 2026-12-07 define el alcance actualizado.\n'+str(d.get('Notes') or ''))
# Updated context, preserving the same SUMA process and external boundary logic.
clear_diagram(19);update('t_diagram','Diagram_ID=19',Notes='Contexto vigente 2026-12-07: validación automática; asesor sin decisión crediticia; IA solo borradores revisados; geolocalización local con consentimiento.')
for c in oldcon:
    if c['Start_Object_ID']==75 or c['End_Object_ID']==75:
        sql.extend([f'DELETE FROM t_diagramlinks WHERE ConnectorID={c["Connector_ID"]}',f'DELETE FROM t_connector WHERE Connector_ID={c["Connector_ID"]}'])
place(19,75,700,500,440,260)
ctx=[('Prospecto',76,'Datos de registro y consentimiento','Confirmación de registro'),('Socio / Cliente',77,'Perfil, referidos y actividades','Puntos, avisos y solicitudes'),('Gestor de contenidos',78,'Contenidos, juegos y revisión de borradores','Estado de publicación'),('Administrador',79,'Roles, parámetros, campañas y consulta','Reportes y auditoría'),('Asesor comercial',None,'Seguimiento de solicitudes','Bandeja y prioridad'),('Visitante',None,'Consulta de marcas y agencias','Información pública'),('Fuente institucional de la Cooperativa',None,'Evidencia autorizada de titularidad','Consulta mínima; sin saldos'),('Proveedor de IA',None,'Borrador estructurado sin publicar','Temario autorizado; sin datos de socios'),('Servicio de correo',80,'Resultado de entrega','Códigos y enlaces'),('Redes sociales',81,'Resultado de compartir','Enlace de invitación')]
for i,(name,o,inc,out) in enumerate(ctx):
    o=o or obj(3,name,'Class',notes='Entidad externa del contexto vigente.');left=i<6;ix=i if left else i-6;x=80 if left else 1570;y=70+ix*240;place(19,o,x,y,300,100)
    for a,b,label,offset in [(o,75,inc,-38),(75,o,out,38)]:
        geometry=f'SX=0;SY=0;EX=0;EY=0;EDGE=2;$LLB=;LLT=;LMT=CX=270:CY=45:OX=0:OY={offset}:HDN=0:BLD=0:ITA=0:UND=0:CLR=-1:ALN=1:DIR=0:ROT=0;LMB=;LRT=;LRB=;IRHS=;ILHS=;'
        link(19,connector(a,b,'Dependency',label),geometry=geometry)
export(19,'contexto','Contexto-SUMA')
# Process specification merges the existing validated behavior with changed RF.
spec=json.loads((OLD/'spec.json').read_text(encoding='utf-8'));patch=json.loads((T/'scenarios-update.json').read_text(encoding='utf-8'))
if isinstance(patch,dict):patch=patch.get('requirements',patch.get('rf',patch.get('updates',patch)))
if isinstance(patch,dict):patch=[dict(code=k,**x) for k,x in patch.items()]
by={x['code']:x for x in spec}
for p in patch:
    c=p['code'];by.setdefault(c,{}).update(p)
by['RF-59']['scenarios'][1]['steps'].append({'refs':['RF-59'],'text':'Notificar al socio la aplicación o el rechazo confirmado del beneficio'})
spec=[]
for r in parents:
    c=r['code'];d=by[c];d.update(name=r['values'][2],module=r['values'][1],uc=rfid[c],notes=note(r),requirements=[dict(code=rr['code'],id=rfid[rr['code']],name=objects[rfid[rr['code']]]['Name'],notes=note(rr)) for rr in src['rf'] if rr['code']==c or rr['code'].startswith(c+'-')]);spec.append(d)
(T/'spec-current.json').write_text(json.dumps(spec,ensure_ascii=False,indent=2),encoding='utf-8')
# Class payload is applied before sequences so new lifelines use actual classifiers.
cp=json.loads((T/'classes-update.json').read_text(encoding='utf-8'))
classids={o['Name']:o['Object_ID'] for o in objects.values() if o['Object_Type'] in ('Class','Interface') and o['Object_ID']<10000 and o['Package_ID'] in [4,7,8,9,10,11,12,13]}
def features(o,c):
    sql.extend([f'DELETE FROM t_attribute WHERE Object_ID={o}',f'DELETE FROM t_operationparams WHERE OperationID IN (SELECT OperationID FROM t_operation WHERE Object_ID={o})',f'DELETE FROM t_operation WHERE Object_ID={o}'])
    for j,a in enumerate(c.get('attrs',[])):
        if isinstance(a,str):a={'name':a.split(':')[0],'type':a.split(':',1)[1] if ':' in a else 'Dato'}
        insert('t_attribute',ID=nxt('att'),Object_ID=o,Name=a.get('name',a.get('Name')),Type=a.get('type','Dato'),Scope=a.get('scope','Public'),Pos=j,ea_guid=uid())
    for j,a in enumerate(c.get('ops',[])):
        if isinstance(a,str):a={'name':a.split('(')[0]}
        insert('t_operation',OperationID=nxt('op'),Object_ID=o,Name=a.get('name',a.get('Name')),Type=a.get('type','Resultado'),Scope='Public',IsStatic='0',Concurrency='Sequential',Abstract='0',Pos=j,ea_guid=uid())
newclasses=[]
for c in cp.get('updates',[])+cp.get('new_classes',[]):
    name=c['name'];o=c.get('oid') or classids.get(name)
    nt=str(c.get('notes',''))+'\nEstado: '+str(c.get('status',''))+'\nRF: '+str(c.get('rf',''))+'\nFuente: '+str(c.get('source',''))+'\nCorte: 2026-12-07'
    if o:update('t_object',f'Object_ID={o}',Note=nt,Status='Implemented' if any(k in str(c.get('status','')).lower() for k in ['implement','confirmado']) else 'Proposed')
    else:o=obj(4,name,c.get('kind','Class'),notes=nt,Stereotype=c.get('stereotype',''));classids[name]=o;newclasses.append((o,c))
    features(o,c);tag(o,'Estado del diseño',c.get('status',''),nt);expected['classes'][name]=o
for edge in cp.get('edges',[]):
    if isinstance(edge,dict):
        a=edge.get('a');b=edge.get('b')
        if a in classids and b in classids:connector(classids[a],classids[b],edge.get('kind','Association'),edge.get('name',''),SourceCard=edge.get('sc',''),DestCard=edge.get('dc',''),DestIsAggregate=edge.get('aggregate',0))
for i,(o,c) in enumerate(newclasses):
    h=max(260,70+20*(len(c.get('attrs',[]))+len(c.get('ops',[]))));place(21,o,100+(i%6)*950,5050+(i//6)*800,620,h)
update('t_diagram','Diagram_ID=21',Notes='Clases unificadas, corte 2026-12-07. Se conservan las 56 identidades del modelo anterior y se incorporan clases reales y entidades propuestas con estado y fuentes. Las clases persistentes no implican una declaración JS.')
export(21,'clases','Clases-general')
for title,names in cp.get('layout',{}).get('groups',{}).items():
    d=dia(4,title,'Logical',features=True);valid=[n for n in names if n in classids]
    for i,name in enumerate(valid):place(d,classids[name],80+(i%3)*850,80+(i//3)*850,600,650)
    export(d,'clases','Clases-'+str(d))
# Rebuild every process from the complete current behavior specification.
# The former generated process subtree is removed only from the NEW model copy.
old_process_pkgs={p['Package_ID'] for p in packages.values() if p['Package_ID']>=1000}
old_process_objects={o['Object_ID'] for o in snap['t_object'] if o['Package_ID'] in old_process_pkgs or (o['Object_Type']=='Package' and str(o.get('PDATA1','')).isdigit() and int(o['PDATA1']) in old_process_pkgs)}
old_process_diagrams={d['Diagram_ID'] for d in snap['t_diagram'] if d['Package_ID'] in old_process_pkgs}
if old_process_objects:
    oo=','.join(map(str,old_process_objects));dd=','.join(map(str,old_process_diagrams));pp=','.join(map(str,old_process_pkgs))
    for q in [f'DELETE FROM t_operationparams WHERE OperationID IN (SELECT OperationID FROM t_operation WHERE Object_ID IN ({oo}))',f'DELETE FROM t_operation WHERE Object_ID IN ({oo})',f'DELETE FROM t_attribute WHERE Object_ID IN ({oo})',f'DELETE FROM t_objectproperties WHERE Object_ID IN ({oo})',f'DELETE FROM t_xref WHERE Client IN (SELECT ea_guid FROM t_object WHERE Object_ID IN ({oo}))',f'DELETE FROM t_diagramlinks WHERE DiagramID IN ({dd}) OR ConnectorID IN (SELECT Connector_ID FROM t_connector WHERE Start_Object_ID IN ({oo}) OR End_Object_ID IN ({oo}))',f'DELETE FROM t_connectortag WHERE ElementID IN (SELECT Connector_ID FROM t_connector WHERE Start_Object_ID IN ({oo}) OR End_Object_ID IN ({oo}))',f'DELETE FROM t_connector WHERE Start_Object_ID IN ({oo}) OR End_Object_ID IN ({oo})',f'DELETE FROM t_diagramobjects WHERE Diagram_ID IN ({dd}) OR Object_ID IN ({oo})',f'DELETE FROM t_diagram WHERE Diagram_ID IN ({dd})',f'DELETE FROM t_object WHERE Object_ID IN ({oo})',f'DELETE FROM t_package WHERE Package_ID IN ({pp})']:sql.append(q)
aroot=pkg(15,'Diagramas de actividades','60 ACT-RF vigentes. Operaciones alternativas y validaciones explícitas.');sroot=pkg(15,'Diagramas de secuencia','Secuencias por operación. UI, control, persistencia y servicios externos separados. Contratos de análisis; no afirmar métodos implementados.')
amods={};smods={}
def node(p,d,parent,name,typ,x,y,w=330,h=105,**ext):
    o=obj(p,name,typ,parent,**ext);place(d,o,x,y,w,h);return o
def edge(d,a,b,guard='',path=''):link(d,connector(a,b,'ControlFlow',PDATA2=guard),path)
def fragment(p,d,parent,guard,x,y,w,h,ntype=1,parts=None):
    o=obj(p,'','InteractionFragment',parent,NType=ntype,PDATA1=str(d));place(d,o,x,y,w,h,200)
    operands=parts or [(guard,h-20)]
    if len(operands)>1:operands=[(operands[0][0],operands[0][1]+20),*operands[1:]]
    if len(operands)>1:operands=list(reversed(operands))
    desc=''.join('@PAR;Name='+g+';Size='+str(sz)+';GUID='+uid()+';@ENDPAR;' for g,sz in operands);insert('t_xref',XrefID=uid(),Name='Partitions',Type='element property',Visibility='Public',Client=objects[o]['ea_guid'],Description=desc);return o
allreq={r['code']:r for rf in spec for r in rf['requirements']}
for rf in spec:
    code=rf['code'];mod=rf['module'];req=allreq;scs=rf['scenarios']
    seen={x for s in scs for st in s['steps'] for x in st['refs']};missing={r['code'] for r in rf['requirements']}-seen-{code};assert not missing,(code,missing)
    assert seen<=set(req),(code,seen-set(req))
    if mod not in amods:amods[mod]=pkg(aroot,mod);smods[mod]=pkg(sroot,mod)
    apkg=pkg(amods[mod],code+' '+rf['name']);spkg=pkg(smods[mod],code+' '+rf['name'])
    act=obj(apkg,'ACT-'+code+' - '+rf['name'],'Activity',notes=rf['notes']);ad=dia(apkg,'ACT-'+code+' - '+rf['name'],'Activity',act,rf['notes']);expected['activities'][code]={'diagram':ad,'root':act}
    for r in rf['requirements']:trace(act,r['id'])
    height=max(1400+sum(420 if st.get('when') else 400 if st.get('loop') else 340 if st.get('parallel') else 170 for st in s['steps']) for s in scs)
    start=node(apkg,ad,act,'','StateNode',460,30,26,26,NType=100)
    choice=None
    if len(scs)>1:choice=node(apkg,ad,act,'¿Qué operación\nse solicita?','Decision',370,100,220,85);edge(ad,start,choice)
    for si,s in enumerate(scs):
        x=si*1100
        for title,lx,lw in [(s['actor'],x+10,275),('SUMA',x+285,795)]:lane=obj(apkg,title,'ActivityPartition',act);place(ad,lane,lx,220,lw,height-220,500)
        request=node(apkg,ad,act,s['request'],'Action',x+35,280,230,115);edge(ad,choice or start,request,'operación = '+s['name'] if choice else '')
        check=node(apkg,ad,act,s['check'],'Action',x+340,440,340,120)
        edge(ad,request,check);dec=node(apkg,ad,act,'¿Validación\ncorrecta?','Decision',x+410,610,220,85,notes=s['guard']);edge(ad,check,dec)
        fail=node(apkg,ad,act,s['fail'],'Action',x+790,730,260,135);edge(ad,dec,fail,'no');endfail=node(apkg,ad,act,'','StateNode',x+900,915,26,26,NType=101);edge(ad,fail,endfail)
        prev=dec;y=780
        for st in s['steps']:
            nt='\n\n'.join(req[r]['notes'] for r in st['refs']);cond=st.get('when');first=s['guard'] if prev==dec else ''
            if cond:
                gate=node(apkg,ad,act,'¿Aplicar efecto?','Decision',x+410,y,220,85,notes=cond);edge(ad,prev,gate,first);prev=gate;y+=140;first=cond
            if st.get('parallel'):
                fork=node(apkg,ad,act,'','Synchronization',x+315,y,725,8);edge(ad,prev,fork,first);join=node(apkg,ad,act,'','Synchronization',x+315,y+220,725,8)
                for j,label in enumerate(st['parallel']):
                    ne=node(apkg,ad,act,label,'Action',x+310+j*240,y+55,220,120,notes=nt);edge(ad,fork,ne);edge(ad,ne,join)
                    for r in st['refs']:trace(ne,req[r]['id'])
                prev=join;y+=285;continue
            loopgate=None
            if st.get('loop'):
                loopgate=node(apkg,ad,act,'¿Quedan elementos?','Decision',x+400,y,240,85,notes=st['loop']);edge(ad,prev,loopgate,first);prev=loopgate;y+=130;first='sí: '+st['loop']
            ne=node(apkg,ad,act,', '.join(st['refs'])+'\n'+st['text'],'Action',x+325,y,380,135,notes=nt);edge(ad,prev,ne,first)
            for r in st['refs']:trace(ne,req[r]['id'])
            prev=ne;y+=185
            if loopgate:
                merge=node(apkg,ad,act,'','Decision',x+500,y,35,35);edge(ad,ne,loopgate,'siguiente',f'{x+300}:{-y};{x+300}:{-(y-220)};');edge(ad,loopgate,merge,'no');prev=merge;y+=80
            if cond:
                other=node(apkg,ad,act,st.get('otherwise','Continuar sin aplicar este efecto'),'Action',x+795,y-185,255,135);edge(ad,gate,other,'no')
                merge=node(apkg,ad,act,'','Decision',x+500,y,35,35);edge(ad,prev,merge);edge(ad,other,merge);prev=merge;y+=100
        final=node(apkg,ad,act,'','StateNode',x+500,y+25,26,26,NType=101);edge(ad,prev,final)
    export(ad,'actividades',code+'-activity')
    # An interaction per alternative operation, matching the existing final model.
    for si,s in enumerate(scs,1):
        refs=list(dict.fromkeys([code]+[r for st in s['steps'] for r in st['refs']]))
        nt=rf['notes']+'\nEscenario: '+s['name']+'\nCondición: '+s['guard']+'\nAlternativa: '+s['fail']
        inter=obj(spkg,f'SEQ-{code}-{si:02} - '+s['name'],'Interaction',notes=nt);sd=dia(spkg,f'SEQ-{code}-{si:02} - '+s['name'],'Sequence',inter,nt)
        item={'code':code,'diagram':sd,'interaction':inter,'refs':refs,'name':s['name']};expected['sequences'].append(item)
        for rr in refs:trace(inter,req[rr]['id'])
        auto=s['actor']=='Evento del sistema';life={};coords={};classifiers={}
        labels=[('A','Evento / temporizador' if auto else s['actor']),('U','ui'),('C','sistema'),('D','bd')]
        externals={'RF-02':'Servicio de correo','RF-07':'Servicio de correo','RF-10':'Canal externo','RF-50':'Fuente institucional','RF-57':'Proveedor de IA','RF-60':'Ubicación local / mapas'}
        if code in externals and not (code=='RF-57' and si!=2) and not (code=='RF-60' and si==1):labels.append(('E',externals[code]))
        if code=='RF-60':
            labels=[(k,{'U':'vista agencias','C':'buscador local','D':'catálogo local','E':'API ubicación' if si==2 else 'Mapas / teléfono'}.get(k,n)) for k,n in labels]
        for j,(key,name) in enumerate(labels):
            stereo={'U':'boundary','C':'control','D':'database'}.get(key,'')
            cl=None
            if key!='A':
                if code=='RF-60' and key=='D':stereo='entity'
                cl=obj(spkg,{'U':'UI SUMA','C':'Coordinador '+code,'D':('Catálogo estático local' if code=='RF-60' else 'Persistencia '+rf.get('class','SUMA')),'E':name}[key],'Class',notes=('Procesamiento local en navegador, sin envío ni persistencia de geolocalización.' if code=='RF-60' else 'Contrato de análisis del escenario; operaciones propuestas. No implica una clase implementada.'),Stereotype=stereo);classifiers[key]=cl
            life[key]=obj(spkg,name,'Actor' if key=='A' and not auto else 'Object',inter,Classifier=str(cl) if cl else '0');coords[key]=60+j*520
        y=155;seq=0;last=100
        def msg(a,b,label,reply=False,notes=''):
            global y,seq,last
            seq+=1;sy=-(y-last-35);last=y
            cc=connector(life[a],life[b],'Sequence',label,notes,DiagramID=sd,SeqNo=seq,PtStartX=coords[a]+90,PtEndX=coords[b]+90,PtStartY=-y,PtEndY=-y,SubType='Return' if reply else '',PDATA1='Synchronous',PDATA2='retval=;',PDATA3='Call',PDATA4='1' if reply else '0',PDATA5=f'SX=0;SY={sy};EX=0;EY=0;$LLB=;LLT=;LMT=CX=480:CY=40:OX=0:OY=0:HDN=0:BLD=0:ITA=0:UND=0:CLR=-1:ALN=1:DIR=0:ROT=0;LMB=;LRT=;LRB=;IRHS=;ILHS=;',StateFlags='Activation=0;');link(sd,cc);y+=95
        if auto:msg('A','C',s['request'])
        else:msg('A','U',s['request']);msg('U','C',s['name'])
        msg('C','D','Leer catálogo local y provincia del perfil' if code=='RF-60' else 'Consultar datos y permisos');msg('D','C','Datos actuales',True)
        if 'E' in life and code=='RF-50':msg('C','E','Consultar evidencia autorizada');msg('E','C','Evidencia / disponibilidad',True)
        if code=='RF-60' and si==2:msg('U','E','Solicitar permiso; esperar hasta 10 s');msg('E','U','Coordenadas locales o causa',True)
        msg('C','C','Comprobar resultado del permiso y tiempo de espera' if code=='RF-60' and si==2 else s['check']);top=y-20;success_start=y
        for st in s['steps']:
            step_top=y-15;stnotes='\n'.join(req[r]['notes'] for r in st['refs'])
            text=st['text'].lower();dest='C'
            if text.startswith(('guardar','persistir','registrar','almacenar','consultar','listar','leer','obtener','cargar','conservar')):dest='D'
            if text.startswith(('mostrar','presentar','informar','abrir','habilitar')):dest='U'
            if code in ['RF-02','RF-07','RF-10'] and 'E' in life and any(k in text for k in ['enviar','canal','whatsapp']):dest='E'
            if code=='RF-57' and 'RF-57-4' in st['refs']:dest='E'
            if code=='RF-60':dest='E' if si==3 else 'C' if si==2 else 'U'
            msg('C',dest,', '.join(st['refs'])+': '+st['text'],notes=stnotes)
            if dest!='C':msg(dest,'C','Resultado de la operación',True)
            success_end=y
            if st.get('loop'):fragment(spkg,sd,inter,st['loop'],coords['C']+15,step_top,1380,success_end-step_top,4)
            if st.get('when'):
                mid=y;y+=45;msg('C','C',st.get('otherwise','Continuar sin este efecto'));fragment(spkg,sd,inter,st['when'],coords['C']-40,step_top,1450,y-step_top,0,[(st['when'],mid-step_top),('else',y-mid)])
            elif st.get('parallel'):
                for text in st['parallel']:msg('C','D',text);msg('D','C','Resultado parcial',True)
                fragment(spkg,sd,inter,'lecturas independientes; reunir resultados',coords['C']-40,step_top,1450,y-step_top,3)
        msg('C','U' if not auto else 'A','Resultado confirmado',True);split=y;y+=45
        msg('C','U' if not auto else 'A',s['fail'],True);fragment(spkg,sd,inter,s['guard'],coords['U']-30,top,2110,y-top,0,[(s['guard'],split-top),('else',y-split)])
        if not auto:msg('U','A','Presentar resultado o causa',True)
        for key in life:place(sd,life[key],coords[key],30,200,y+110)
        export(sd,'secuencias',f'{code}-{si:02}-sequence')
# Hide pre-existing or trace relations that do not belong to a rebuilt view.
for d,visible in positions.items():
    if d==21:continue
    for c in oldcon+newconnectors:
        if c['Start_Object_ID'] in old_process_objects or c['End_Object_ID'] in old_process_objects:continue
        if c['Start_Object_ID']==75 or c['End_Object_ID']==75:
            if c in oldcon:continue
        cid=c['Connector_ID']
        if c['Start_Object_ID'] in visible and c['End_Object_ID'] in visible and cid not in shown.get(d,set()):
            # Class views show all relationships between their displayed classes.
            if diagrams[d]['Diagram_Type']=='Logical':link(d,cid)
            else:insert('t_diagramlinks',DiagramID=d,ConnectorID=cid,Hidden=True,Style='Mode=3;Color=0;LWidth=1;')
# Data for verification and portable review; output SQL only changes the fresh copy.
expected['classes'].update({k:v for k,v in classids.items()})
expected['counts']={'rf':60,'subrequirements':222,'modules':len(module_names),'activities':60,'sequences':len(expected['sequences']),'hu':74,'ur':62,'rnf':29}
(T/'expected.json').write_text(json.dumps(expected,ensure_ascii=False,indent=2),encoding='utf-8')
(T/'export-manifest.json').write_text(json.dumps(exports,ensure_ascii=False,indent=2),encoding='utf-8')
(T/'update.sql.json').write_text(json.dumps(sql,ensure_ascii=False),encoding='utf-8')
print(json.dumps({'statements':len(sql),'exports':len(exports),'counts':expected['counts'],'ids':ids},ensure_ascii=False))
