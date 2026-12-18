"""Dibuja los diagramas del modelo a PNG a partir de su contenido (posiciones, nombres y relaciones).
No usa Enterprise Architect: lee updated/snapshot.json. Uso: python dibujar.py [texto en el nombre del archivo]"""
import json,re,sys,math
from pathlib import Path
from collections import defaultdict
from PIL import Image,ImageDraw,ImageFont
T=Path(__file__).resolve().parent;OUT=T.parents[1]/'diagramas/Actualizados-2026-12-18'
S=json.loads((T/'updated/snapshot.json').read_text(encoding='utf-8-sig'));M=json.loads((T/'export-manifest.json').read_text(encoding='utf-8'))
O={o['Object_ID']:o for o in S['t_object']};D={d['Diagram_ID']:d for d in S['t_diagram']};C={c['Connector_ID']:c for c in S['t_connector']}
DO=defaultdict(list);DL=defaultdict(dict);AT=defaultdict(list);OP=defaultdict(list);SEQ=defaultdict(list);POR=defaultdict(list)
for x in S['t_diagramobjects']:DO[x['Diagram_ID']].append(x)
for x in S['t_diagramlinks']:DL[x['DiagramID']][x['ConnectorID']]=x
for x in S['t_attribute']:AT[x['Object_ID']].append(x)
for x in S['t_operation']:OP[x['Object_ID']].append(x)
for c in C.values():
    if c['Connector_Type']=='Sequence':SEQ[c['DiagramID']].append(c)
    else:POR[c['Start_Object_ID']].append(c)
PART={x['Client']:x['Description'] for x in S['t_xref'] if x['Name']=='Partitions'}
F={};TINTA=(16,42,67);LINEA=(72,101,129)
def fuente(n,b=False):
    if (n,b) not in F:F[n,b]=ImageFont.truetype('arialbd.ttf' if b else 'arial.ttf',n)
    return F[n,b]
def lineas(dr,t,f,w):
    out=[]
    for p in str(t).split('\n'):
        a=''
        for q in p.split():
            for q in ([q] if dr.textlength(q,f)<=w else re.findall(r'.{1,%d}'%max(6,int(w/(dr.textlength(q,f)/len(q)))),q)):
                if a and dr.textlength(a+' '+q,f)>w:out.append(a);a=q
                else:a=(a+' '+q).strip()
        out.append(a)
    return out
def texto(dr,caja,t,f,centro=True,color=TINTA,arriba=False):
    l,tt,r,b=caja;alto=f.size+3
    while True:
        ls=lineas(dr,t,f,r-l-10)
        if len(ls)*(f.size+3)<=b-tt-4 or f.size<=9:break
        f=fuente(f.size-1)
    alto=f.size+3;y=tt+4 if arriba else (tt+b)/2-len(ls)*alto/2
    for s in ls:
        x=(l+r)/2-dr.textlength(s,f)/2 if centro else l+8
        dr.text((x,y),s,font=f,fill=color);y+=alto
    return y
def borde(r,p,o=None,via=False):
    l,t,rr,b=r;cx,cy=(l+rr)/2,(t+b)/2;dx,dy=p[0]-cx,p[1]-cy
    if o=='Actor':l,rr,b=cx-26,cx+26,b+12
    if via and t<=p[1]<=b and not l<=p[0]<=rr:return (l if p[0]<l else rr),p[1]
    if via and l<=p[0]<=rr:return p[0],(t if p[1]<t else b)
    if o=='UseCase' and (dx or dy):
        k=1/math.hypot(dx/((rr-l)/2),dy/((b-t)/2));return cx+dx*k,cy+dy*k
    if not dx and not dy:return cx,cy
    k=min((rr-l)/2/abs(dx) if dx else 1e9,(b-t)/2/abs(dy) if dy else 1e9);return cx+dx*k,cy+dy*k
def poli(dr,pts,disc=False,color=LINEA):
    for a,b in zip(pts,pts[1:]):
        if not disc:dr.line([a,b],fill=color,width=2);continue
        n=math.dist(a,b);k=0
        while k<n:
            e=min(k+9,n);dr.line([(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n),(a[0]+(b[0]-a[0])*e/n,a[1]+(b[1]-a[1])*e/n)],fill=color,width=2);k+=15
def punta(dr,a,b,tipo='abierta'):
    an=math.atan2(b[1]-a[1],b[0]-a[0]);q=[(b[0]-14*math.cos(an+s),b[1]-14*math.sin(an+s)) for s in(.42,-.42)]
    if tipo=='llena':dr.polygon([b,*q],fill=LINEA)
    elif tipo=='hueca':dr.polygon([b,*q],fill='white',outline=LINEA,width=2)
    else:dr.line([q[0],b,q[1]],fill=LINEA,width=2)
def rgb(st,default):
    m=re.search(r'BCol=(-?\d+)',st or '');v=int(m[1]) if m else -1
    return default if v<0 else (v&255,v>>8&255,v>>16&255)
def dibujar(d):
    obs=sorted(DO[d],key=lambda x:-(x['Sequence'] or 0));tipo=D[d]['Diagram_Type']
    rec={x['Object_ID']:(x['RectLeft'],-x['RectTop'],x['RectRight'],-x['RectBottom']) for x in obs}
    cs=[c for o in rec for c in POR[o] if c['End_Object_ID'] in rec and not (DL[d].get(c['Connector_ID']) or {}).get('Hidden')] if tipo!='Sequence' else []
    if tipo in('Activity','Sequence'):cs=[c for c in cs if c['Connector_Type']=='ControlFlow']
    ext=list(rec.values());rutas={}
    for c in cs:
        l=DL[d].get(c['Connector_ID']) or {};w=[tuple(map(float,q.split(':'))) for q in (l.get('Path') or '').strip(';').split(';') if ':' in q];rutas[c['Connector_ID']]=[(x,-y) for x,y in w]
        ext+=[(x,-y,x,-y) for x,y in w]
    mx=min(r[0] for r in ext)-30;my=min(r[1] for r in ext)-64;W=int(max(r[2] for r in ext)-mx+40);H=int(max(r[3] for r in ext)-my+40)
    k=min(1,9000/W,12000/H);im=Image.new('RGB',(max(W,600),H),'white');dr=ImageDraw.Draw(im)
    rec={o:(r[0]-mx,r[1]-my,r[2]-mx,r[3]-my) for o,r in rec.items()};rutas={i:[(x-mx,y-my) for x,y in w] for i,w in rutas.items()}
    dr.text((20,16),D[d]['Name'],font=fuente(22),fill=TINTA)
    etiquetas=[]
    def nodo(x):
        o=O[x['Object_ID']];r=rec[x['Object_ID']];t=o['Object_Type'];n=o['Name'] or '';st=o.get('Stereotype') or '';col=rgb(x['ObjectStyle'],'white');l,tt,rr,b=r
        if t in('Boundary','ActivityPartition'):dr.rectangle(r,outline=LINEA,width=2);texto(dr,(l,tt,rr,tt+34),n,fuente(16))
        elif t=='InteractionFragment':
            dr.rectangle(r,outline=LINEA,width=2);nom={0:'alt',1:'opt',3:'par',4:'loop'}.get(o.get('NType'),'');dr.rectangle((l,tt,l+44,tt+22),fill=(232,236,241),outline=LINEA);dr.text((l+8,tt+3),nom,font=fuente(13),fill=TINTA)
            ps=re.findall(r'Name=(.*?);Size=(\d+)',PART.get(o['ea_guid'],''));y=tt
            for i,(g,sz) in enumerate(reversed(ps)):
                if i:poli(dr,[(l,y),(rr,y)],True)
                etiquetas.append((l+52,y+3,'['+g+']',min(900,rr-l-60)));y+=int(sz)
        elif t=='Actor':
            cx=(l+rr)/2;h=b-tt-24;s=h/60
            dr.ellipse((cx-9*s,tt,cx+9*s,tt+18*s),outline=TINTA,width=2,fill='white');dr.line([(cx,tt+18*s),(cx,tt+40*s)],fill=TINTA,width=2);dr.line([(cx-16*s,tt+26*s),(cx+16*s,tt+26*s)],fill=TINTA,width=2);dr.line([(cx-13*s,tt+60*s),(cx,tt+40*s),(cx+13*s,tt+60*s)],fill=TINTA,width=2);texto(dr,(l-20,b-24,rr+20,b+10),n,fuente(14))
        elif t=='UseCase':dr.ellipse(r,fill=col,outline=LINEA,width=2);texto(dr,(l+(rr-l)*.1,tt+6,rr-(rr-l)*.1,b-6),n,fuente(14))
        elif t=='StateNode':
            dr.ellipse(r,fill=TINTA if o.get('NType')==100 else 'white',outline=TINTA,width=2)
            if o.get('NType')==101:dr.ellipse((l+6,tt+6,rr-6,b-6),fill=TINTA)
        elif t=='Decision':dr.polygon([((l+rr)/2,tt),(rr,(tt+b)/2),((l+rr)/2,b),(l,(tt+b)/2)],fill='white',outline=LINEA,width=2);n and texto(dr,(l+30,tt,rr-30,b),n,fuente(12))
        elif t=='Synchronization':dr.rectangle(r,fill=TINTA)
        elif t in('Action','Activity'):dr.rounded_rectangle(r,12,fill='white',outline=LINEA,width=2);texto(dr,r,n,fuente(14))
        elif t=='Object' and tipo=='Sequence' or t=='Actor':
            dr.rectangle((l,tt,rr,tt+52),fill='white',outline=LINEA,width=2);texto(dr,(l,tt,rr,tt+52),n,fuente(14));poli(dr,[((l+rr)/2,tt+52),((l+rr)/2,b)],True)
        else:
            if t=='Node':dr.polygon([(l,tt),(l+12,tt-12),(rr+12,tt-12),(rr+12,b-12),(rr,b)],fill=(222,229,236),outline=LINEA)
            dr.rectangle(r,fill=col,outline=LINEA,width=2);y=tt+6;tit=('«'+st+'»\n' if st else '')+n
            if t=='Interface' and not st:tit='«interface»\n'+n
            cont=(x['Sequence'] or 0)>=900
            if tipo=='Logical':
                y=texto(dr,(l,tt,rr,b),tit,fuente(15,True),arriba=True)+4;f=fuente(13)
                for grupo in (AT,OP):
                    dr.line([(l,y),(rr,y)],fill=LINEA);y+=5
                    for a in sorted(grupo[o['Object_ID']],key=lambda a:a['Pos'] or 0):
                        s=('- ' if a['Scope']=='Private' else '+ ')+a['Name']+('()' if grupo is OP else '')+(': '+a['Type'] if a['Type'] else '')
                        while dr.textlength(s,f)>rr-l-16:s=s[:-2]
                        if y<b-14:dr.text((l+8,y),s,font=f,fill=TINTA)
                        y+=17
            elif cont:texto(dr,(l,tt,rr,tt+58),tit,fuente(15),arriba=True)
            else:texto(dr,r,tit,fuente(14))
            if t=='Component' and not cont:dr.rectangle((rr-20,tt+6,rr-8,tt+20),outline=LINEA);dr.rectangle((rr-24,tt+8,rr-17,tt+11),fill='white',outline=LINEA);dr.rectangle((rr-24,tt+14,rr-17,tt+17),fill='white',outline=LINEA)
    fondo=[x for x in obs if (x['Sequence'] or 0)>=200];frente=[x for x in obs if (x['Sequence'] or 0)<200]
    for x in fondo:nodo(x)
    for c in cs:
        a,b=rec[c['Start_Object_ID']],rec[c['End_Object_ID']];w=rutas[c['Connector_ID']];tc=c['Connector_Type'];ste=c.get('Stereotype') or ''
        ca,cb=((a[0]+a[2])/2,(a[1]+a[3])/2),((b[0]+b[2])/2,(b[1]+b[3])/2)
        if not w and tc=='ControlFlow' and abs(ca[0]-cb[0])>3:
            # Codo: primero horizontal y luego vertical, como en el lienzo ortogonal.
            if cb[1]>a[3]+20 or cb[1]<a[1]:w=[(cb[0],ca[1])]
            if a[0]<cb[0]<a[2]:w=[((ca[0]),(a[3]+b[1])/2),(cb[0],(a[3]+b[1])/2)]
        ta,tb=O[c['Start_Object_ID']]['Object_Type'],O[c['End_Object_ID']]['Object_Type'];pts=[borde(a,w[0] if w else cb,ta,bool(w)),*w,borde(b,w[-1] if w else ca,tb,bool(w))]
        disc=tc in('Dependency','Realisation') or ste in('include','extend');poli(dr,pts,disc)
        fl={'Realisation':'hueca','Generalization':'hueca','ControlFlow':'llena'}.get(tc)
        if fl or tc=='Dependency' or ste in('include','extend'):punta(dr,pts[-2],pts[-1],fl or 'abierta')
        et='«'+ste+'»' if ste in('include','extend') else (c.get('PDATA2') if tc=='ControlFlow' else c.get('Name')) or ''
        if et and tc!='UseCase' or ste in('include','extend'):
            if tc=='UseCase' and c.get('Name'):et+=' '+c['Name'].replace('\n',' ')
            i=max(range(len(pts)-1),key=lambda i:math.dist(pts[i],pts[i+1]));off=re.search(r'LMT=[^;]*OY=(-?\d+)',(DL[d].get(c['Connector_ID']) or {}).get('Geometry') or '')
            etiquetas.append(((pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2+(int(off[1]) if off else 0)-9,et,-230 if tc!='UseCase' else -260))
    for x in frente:nodo(x)
    if tipo=='Sequence':
        for c in sorted(SEQ[d],key=lambda c:c['SeqNo'] or 0):
            a,b,y=c['PtStartX']-mx,c['PtEndX']-mx,-c['PtStartY']-my;resp=str(c.get('PDATA4'))=='1'
            if c['Start_Object_ID']==c['End_Object_ID']:pts=[(a,y),(a+46,y),(a+46,y+22),(a,y+22)];etiquetas.append((a+54,y-8,c['Name'],390))
            else:pts=[(a,y),(b,y)];n=len(lineas(dr,c['Name'],fuente(13),abs(b-a)-30));etiquetas.append((min(a,b)+16,y-n*16-4,c['Name'],abs(b-a)-30))
            poli(dr,pts,resp);punta(dr,pts[-2],pts[-1],'abierta' if resp else 'llena')
    for x,y,t,w in etiquetas:
        f=fuente(13);ls=lineas(dr,t,f,abs(w))
        for i,s in enumerate(ls):
            an=dr.textlength(s,f);xx=x-an/2 if w<0 else x;yy=y+(i-(len(ls)-1)/2 if w<0 else i)*16
            dr.rectangle((xx-2,yy,xx+an+2,yy+15),fill='white');dr.text((xx,yy),s,font=f,fill=TINTA)
    return im if k==1 else im.resize((int(im.width*k),int(im.height*k)),Image.LANCZOS)
filtro=sys.argv[1] if len(sys.argv)>1 else ''
hechos=[]
for i in M:
    if not re.search(filtro,i['file']):continue
    f=OUT/i['file'];f.parent.mkdir(parents=True,exist_ok=True);dibujar(i['diagram']).save(f,optimize=True);hechos.append(i['file'])
if not filtro:(T/'exported-all.json').write_text(json.dumps(hechos,ensure_ascii=False),encoding='utf-8')
print(len(hechos),'imágenes')
