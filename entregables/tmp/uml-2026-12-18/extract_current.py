import json,re,hashlib
from pathlib import Path
import openpyxl
ROOT=Path(__file__).resolve().parents[3]
OUT=Path(__file__).resolve().parent
sources={}
def load(name):
    path=ROOT/'entregables'/name
    sources[name]={'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    return openpyxl.load_workbook(path,data_only=True)
w=load('DocumentacionResumenRequisitos (1) (1).xlsx')
def requirements(sheet,pattern):
    out=[];current=None
    for rowno,row in enumerate(w[sheet].values,1):
        cells=list(row)
        code=str(cells[0] or '').strip()
        if re.fullmatch(pattern,code):
            current={'code':code,'row':rowno,'values':cells[:9],'continuation':[]}
            out.append(current)
        elif current and any(v is not None for v in cells[:9]):
            current['continuation'].append({'row':rowno,'values':cells[:9]})
    return out
rf=requirements('Req. Funcionales',r'RF-\d+(?:-\d+)?')
ur=requirements('UserReq.',r'UR-\d+')
rnf=requirements('Req. No Funcionales',r'RNF-\d+')
b=load('Backlog_del_producto (3).xlsx')
hu=[]
for rowno,row in enumerate(b['BKL-G1'].values,1):
    if any(re.fullmatch(r'HU-\d+',str(v or '').strip()) for v in row):hu.append({'row':rowno,'values':list(row)})
old=json.loads((OUT.parent/('uml-2026-12-'+'07')/'sources.json').read_text(encoding='utf-8'))['rf']
oldby={r['code']:r['values'] for r in old}
diff=[{'code':r['code'],'row':r['row'],'before':oldby.get(r['code']),'after':r['values']} for r in rf if r['values']!=oldby.get(r['code'])]
data={'rf':rf,'ur':ur,'rnf':rnf,'hu':hu,'sources':sources,'changed':diff}
(OUT/'sources.json').write_text(json.dumps(data,ensure_ascii=False,indent=2,default=str),encoding='utf-8')
print(json.dumps({'rf':len(rf),'parents':sum('-' not in r['code'][3:] for r in rf),'ur':len(ur),'rnf':len(rnf),'hu':len(hu),'changed':[x['code'] for x in diff]},ensure_ascii=False))
