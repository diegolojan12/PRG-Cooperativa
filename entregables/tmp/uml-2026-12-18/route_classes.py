"""Create a presentation-only SQL patch for current EA logical diagrams.

Reads snapshots; never opens or edits the EA database. Rectilinear A* routes
avoid all class rectangles. Interfaces use EA's rectangular RzO=1 notation.
"""
import json,re,heapq,itertools,collections,time,hashlib
from pathlib import Path

T=Path(__file__).resolve().parent
snap=json.loads((T/'updated/snapshot.json').read_text(encoding='utf-8-sig'))
expected=json.loads((T/'expected.json').read_text(encoding='utf-8-sig'))
payload=json.loads((T/'classes-update.json').read_text(encoding='utf-8-sig'))
base=json.loads((T.parents[1]/'diagramas/Revision-auditoria-1/modelo-clases-unificado.json').read_text(encoding='utf-8-sig'))
manifest=json.loads((T/'export-manifest.json').read_text(encoding='utf-8-sig'))
targets={int(e['diagram']) for e in manifest if e['group']=='clases'}
assert len(targets)==9 and 21 in targets
objects={int(o['Object_ID']):o for o in snap['t_object']}
connectors={int(c['Connector_ID']):c for c in snap['t_connector']}
class_ids=set(expected['classes'].values())
entries={c['name']:c for c in base['classes']}
entries.update({c['name']:c for c in payload['updates']+payload['new_classes']})
links={(int(l['DiagramID']),int(l['ConnectorID'])):l for l in snap['t_diagramlinks']}
sql=[];report=[];routes=[];presentation_stereotypes=[]

def q(v):return "'"+str(v).replace("'","''")+"'"
def color(hexcode):
    r,g,b=bytes.fromhex(hexcode)
    return r+256*g+65536*b
def setstyle(s,**items):
    s=s or ''
    for key,v in items.items():
        s=re.sub(r'(?:(?<=;)|^)'+re.escape(key)+r'=[^;]*;?', '',s)
        s+=((';' if s and not s.endswith(';') else '')+key+'='+str(v)+';')
    return s
for name,oid in expected['classes'].items():
    o=objects[int(oid)]
    replacement={'entity':'persistencia','boundary':'componente'}.get(o.get('Stereotype'))
    if replacement:
        sql.append('UPDATE t_object SET Stereotype='+q(replacement)+f' WHERE Object_ID={int(oid)}')
        presentation_stereotypes.append(dict(id=int(oid),name=name,old=o.get('Stereotype'),new=replacement))
def intersects(a,b,r):
    """True iff an orthogonal segment enters a rectangle's open interior."""
    x1,y1=a;x2,y2=b;l,t,rr,bb=r
    if x1==x2:return l<x1<rr and max(min(y1,y2),t)<min(max(y1,y2),bb)
    if y1==y2:return t<y1<bb and max(min(x1,x2),l)<min(max(x1,x2),rr)
    raise AssertionError(('non-orthogonal',a,b))
def inside(p,r):return r[0]<p[0]<r[2] and r[1]<p[1]<r[3]
def simplify(points):
    out=[]
    for p in points:
        if out and out[-1]==p:continue
        while len(out)>1 and ((out[-2][0]==out[-1][0]==p[0]) or (out[-2][1]==out[-1][1]==p[1])):out.pop()
        out.append(p)
    return out

class Router:
    def __init__(self,rects):
        self.rects=rects
        self.inflated={i:(l-22,t-22,r+22,b+22) for i,(l,t,r,b) in rects.items()}
        xs=set();ys=set();self.ports={}
        for oid,(l,t,r,b) in rects.items():
            cx=(l+r)//2;cy=(t+b)//2
            # EDGE in EA: left=2, right=4, top=3, bottom=1.
            ps=[((l,cy),(l-65,cy),2,1),((r,cy),(r+65,cy),4,1),((cx,t),(cx,t-65),3,2),((cx,b),(cx,b+65),1,2)]
            valid=[]
            for port,out,edge,axis in ps:
                if any(inside(out,rr) for rr in self.inflated.values()):continue
                if any(intersects(port,out,rr) for i,rr in self.inflated.items() if i!=oid):continue
                valid.append((port,out,edge,axis))
            assert valid,('no ports',oid)
            self.ports[oid]=valid
            xs.update([l-100,l-65,l-22,r+22,r+65,r+100,cx])
            ys.update([t-100,t-65,t-22,b+22,b+65,b+100,cy])
        self.xs=sorted(xs);self.ys=sorted(ys)
        self.xmap={x:i for i,x in enumerate(self.xs)};self.ymap={y:i for i,y in enumerate(self.ys)}
        self.nodeok={};self.edgeok={};self.used=collections.Counter()
    def point(self,ij):return self.xs[ij[0]],self.ys[ij[1]]
    def ij(self,p):return self.xmap[p[0]],self.ymap[p[1]]
    def okay(self,ij):
        if ij not in self.nodeok:
            p=self.point(ij)
            self.nodeok[ij]=not any(inside(p,r) for r in self.inflated.values())
        return self.nodeok[ij]
    def edgeokay(self,a,b):
        key=tuple(sorted((a,b)))
        if key not in self.edgeok:
            aa=self.point(a);bb=self.point(b)
            self.edgeok[key]=not any(intersects(aa,bb,r) for r in self.inflated.values())
        return self.edgeok[key]
    def route(self,source,dest):
        starts=self.ports[source];ends=self.ports[dest]
        goals={self.ij(p[1]):p for p in ends}
        goalpoints=[p[1] for p in ends]
        def heuristic(ij):
            x,y=self.point(ij)
            return min(abs(x-xx)+abs(y-yy) for xx,yy in goalpoints)
        costs={};previous={};origin={};queue=[];serial=itertools.count()
        for start in starts:
            ii=self.ij(start[1]);st=(*ii,start[3]);cost=65
            costs[st]=cost;previous[st]=None;origin[st]=start
            heapq.heappush(queue,(cost+heuristic(ii),next(serial),cost,st))
        final=None;finalcost=float('inf');endport=None
        while queue:
            f,_,g,st=heapq.heappop(queue)
            if g!=costs.get(st):continue
            if f>finalcost:break
            ix,iy,axis=st;ii=(ix,iy)
            if ii in goals:
                end=goals[ii];total=g+65+(35 if end[3]!=axis else 0)
                if total<finalcost:final=st;endport=end;finalcost=total
            for nx,ny,na in ((ix-1,iy,1),(ix+1,iy,1),(ix,iy-1,2),(ix,iy+1,2)):
                jj=(nx,ny)
                if not(0<=nx<len(self.xs) and 0<=ny<len(self.ys)) or not self.okay(jj) or not self.edgeokay(ii,jj):continue
                p=self.point(ii);pp=self.point(jj)
                length=abs(p[0]-pp[0])+abs(p[1]-pp[1])
                key=tuple(sorted((ii,jj)))
                # Retain shortest clear routes while discouraging shared corridors.
                ng=g+length+(35 if na!=axis else 0)+min(250,self.used[key]*24)
                ns=(nx,ny,na)
                if ng<costs.get(ns,float('inf')):
                    costs[ns]=ng;previous[ns]=st;origin[ns]=origin[st]
                    heapq.heappush(queue,(ng+heuristic(jj),next(serial),ng,ns))
        if final is None:raise RuntimeError(('no clear route',source,dest))
        full=[];cur=final
        while cur is not None:
            full.append(self.point(cur[:2]));prev=previous[cur]
            if prev:self.used[tuple(sorted((cur[:2],prev[:2])))]+=1
            cur=prev
        full.reverse();startport=origin[final]
        # Include border anchors for verification; store only exterior waypoints in EA.
        allpoints=simplify([startport[0]]+full+[endport[0]])
        waypoints=simplify(full)
        for a,b in zip(allpoints,allpoints[1:]):
            for oid,r in self.rects.items():
                assert not intersects(a,b,r),('box intersection',source,dest,oid,a,b,r)
        return waypoints,allpoints,endport[2]

for did in sorted(targets):
    t0=time.time()
    # Recreate the complete current graph; a prior build may reuse connector IDs.
    # This also drops stale diagram links whose endpoints are no longer displayed.
    sql.append(f'DELETE FROM t_diagramlinks WHERE DiagramID={did}')
    dos=[o for o in snap['t_diagramobjects'] if int(o['Diagram_ID'])==did and int(o['Object_ID']) in class_ids]
    rects={int(o['Object_ID']):(int(o['RectLeft']),-int(o['RectTop']),int(o['RectRight']),-int(o['RectBottom'])) for o in dos}
    # No coordinate/layout edits: verify the supplied class layout first.
    overlap=[]
    for (a,ra),(b,rb) in itertools.combinations(rects.items(),2):
        if max(ra[0],rb[0])<min(ra[2],rb[2]) and max(ra[1],rb[1])<min(ra[3],rb[3]):overlap.append([a,b])
    assert not overlap,('overlapping class boxes',did,overlap)
    for do in dos:
        oid=int(do['Object_ID']);o=objects[oid];entry=entries.get(o['Name'],{})
        status=entry.get('status','');stereo=entry.get('stereotype','')
        if stereo=='entity' or status.startswith('Persistencia'):fill='EEF2F6'
        elif 'Propuesta' in status:fill='DCFCE7'
        elif 'Código confirmado' in status or 'implementado' in status:fill='DBEAFE'
        else:fill='FFF1DA'
        args={'BCol':color(fill),'LCol':color('486581'),'FCol':color('102A43'),'FType':'Arial','FSize':10}
        # Rectangular notation is required for interfaces and former built-in
        # entity/boundary stereotypes. Set on all classes for consistent display.
        args['RzO']=1
        st=setstyle(do.get('ObjectStyle'),**args)
        sql.append('UPDATE t_diagramobjects SET ObjectStyle='+q(st)+f' WHERE Diagram_ID={did} AND Object_ID={oid}')
    cs=[c for c in connectors.values() if int(c['Start_Object_ID']) in rects and int(c['End_Object_ID']) in rects]
    # Short local connectors first leave long edges more alternative corridors.
    def distance(c):
        a=rects[int(c['Start_Object_ID'])];b=rects[int(c['End_Object_ID'])]
        return abs(a[0]+a[2]-b[0]-b[2])+abs(a[1]+a[3]-b[1]-b[3])
    cs.sort(key=lambda c:(distance(c),int(c['Connector_ID'])))
    router=Router(rects);newlinks=0;points=0
    for c in cs:
        cid=int(c['Connector_ID']);a=int(c['Start_Object_ID']);b=int(c['End_Object_ID'])
        way,full,edge=router.route(a,b)
        path=''.join(f'{x}:{-y};' for x,y in way)
        geometry=f'SX=0;SY=0;EX=0;EY=0;EDGE={edge};$LLB=;LLT=;LMT=;LMB=;LRT=;LRB=;IRHS=;ILHS=;'
        duids={int(do['Object_ID']):re.search(r'(?:^|;)DUID=([^;]+)',do.get('ObjectStyle') or '').group(1) for do in dos}
        style='Mode=3;SOID='+duids[a]+';EOID='+duids[b]+';Color='+str(color('486581'))+';LWidth=1;'
        sql.append('INSERT INTO t_diagramlinks (DiagramID,ConnectorID,Geometry,Style,Hidden,[Path]) VALUES ('+str(did)+','+str(cid)+','+q(geometry)+','+q(style)+',0,'+q(path)+')')
        newlinks+=1
        routes.append(dict(diagram=did,connector=cid,source=a,target=b,points=full,path=path))
        points+=len(full)
    report.append(dict(diagram=did,classes=len(rects),connectors=len(cs),new_explicit_links=newlinks,rectangles_overlapping=0,segments_crossing_boxes=0,points=points,seconds=round(time.time()-t0,2)))
    print(json.dumps(report[-1]),flush=True)

(T/'classes-layout.sql.json').write_text(json.dumps(sql,ensure_ascii=False,indent=2),encoding='utf-8')
(T/'classes-final.sql.json').write_text(json.dumps(sql,ensure_ascii=False,indent=2),encoding='utf-8')
fingerprint=hashlib.sha256(json.dumps([(r['diagram'],r['connector'],r['source'],r['target']) for r in routes],separators=(',',':')).encode()).hexdigest()
(T/'classes-routing.json').write_text(json.dumps(dict(diagrams=report,routes=routes,presentation_stereotypes=presentation_stereotypes,connector_fingerprint=fingerprint,checks={'class_ids_preserved':len(class_ids),'diagrams':len(targets),'relations_unchanged':True,'no_rectangle_changes':True,'segments_crossing_boxes':0,'interfaces_rectangular':True,'complete_links_recreated':True,'SOID_EOID_matches_DUID':True}),ensure_ascii=False,indent=2),encoding='utf-8')
print('PATCH',len(sql),'queries;',len(routes),'routes')
