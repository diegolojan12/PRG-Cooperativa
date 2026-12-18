import json,textwrap
from pathlib import Path
T=Path(__file__).resolve().parent
expected=json.loads((T/'expected.json').read_text(encoding='utf-8'))
payload=json.loads((T/'classes-update.json').read_text(encoding='utf-8'))
snap=json.loads((T/'updated/snapshot.json').read_text(encoding='utf-8'))
queries=[]
def q(x):return "'"+str(x).replace("'","''")+"'"
for c in payload['updates']+payload['new_classes']:
    oid=expected['classes'][c['name']]
    if 'confirmado' in c['status'].lower():queries.append(f"UPDATE t_object SET Status='Implemented' WHERE Object_ID={oid}")
    for a in c['attrs']:
        if not isinstance(a,dict):continue
        queries.append(f"UPDATE t_attribute SET IsStatic={q('1' if a.get('static') else '0')},Derived={q('1' if a.get('derived') else '0')} WHERE Object_ID={oid} AND Name={q(a['name'])}")
    for a in c['ops']:
        if not isinstance(a,dict):continue
        queries.append(f"UPDATE t_operation SET IsStatic={q('1' if a.get('static') else '0')} WHERE Object_ID={oid} AND Name={q(a['name'])}")
extensions=json.loads((T/'extensions.json').read_text(encoding='utf-8'))
rf=expected['rf']
for code,guard in extensions.items():
    parent=code.rsplit('-',1)[0];child=rf[code]['id'];par=rf[parent]['id']
    matches=[c for c in snap['t_connector'] if c['Connector_Type']=='UseCase' and {c['Start_Object_ID'],c['End_Object_ID']}=={child,par}]
    assert len(matches)==1,(code,matches)
    cid=matches[0]['Connector_ID']
    queries.append(f"UPDATE t_connector SET Start_Object_ID={child},End_Object_ID={par},Stereotype='extend',SubType='Extends',Name={q('['+textwrap.fill(guard,36)+']')},Notes={q('Extiende el comportamiento general únicamente cuando '+guard+'. Las operaciones alternativas no forman una cadena CRUD obligatoria.')} WHERE Connector_ID={cid}")
c=expected['counts'];summary=f"Corte vigente: 2026-12-18. {c['modules']} módulos; {c['rf']} RF y {c['subrequirements']} subrequisitos; {c['activities']} actividades; {c['sequences']} secuencias; {len(expected['classes'])} clases, interfaces y entidades; CU-01 a CU-47; componentes de la arquitectura hexagonal y despliegue en tres capas. Fuentes: backlog y matriz de requisitos, specs y código. Lo planificado para el Sprint 5 y la integración institucional real mantienen su estado."
queries.append('UPDATE t_package SET Notes='+q(summary)+',Version=\'2.0\' WHERE Package_ID=1')
(T/'final-semantics.sql.json').write_text(json.dumps(queries,ensure_ascii=False),encoding='utf-8')
print(len(queries),'ajustes finales de semántica y propiedades estáticas')
