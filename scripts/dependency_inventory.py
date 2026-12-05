"""Capture installed license metadata, not a legal-compliance certification."""
import importlib.metadata as metadata
import json
from pathlib import Path
import shutil

ROOT=Path(__file__).resolve().parents[1]
rows=[]
for dist in metadata.distributions():
    data=dist.metadata
    rows.append({'ecosystem':'python','name':data.get('Name'),'version':dist.version,'license_expression':data.get('License-Expression'),'license':data.get('License'),'classifiers':[s for s in data.get_all('Classifier',[]) if s.startswith('License')]})
lock=ROOT/'frontend/package-lock.json'
if lock.exists():
    for name,record in json.loads(lock.read_text(encoding='utf-8')).get('packages',{}).items():
        if name:
            rows.append({'ecosystem':'npm','name':name,'version':record.get('version'),'license':record.get('license'),'dev':record.get('dev',False)})
licenses=ROOT/'assets/licenses';licenses.mkdir(exist_ok=True)
for family in ['baloo-2','inter']:
    base=ROOT/'frontend/node_modules/@fontsource'/family
    candidates=[base/'LICENSE',base/'LICENSE.txt',base/'OFL.txt']
    source=next((p for p in candidates if p.exists()),None)
    if source:shutil.copyfile(source,licenses/(family+'-OFL.txt'))
(ROOT/'evidence/dependency-licenses.json').write_text(json.dumps({'scope':'Installed metadata, preserve package notices; not legal advice or an exhaustive license audit.','dependencies':sorted(rows,key=lambda x:(x['ecosystem'],x['name'].lower()))},indent=2),encoding='utf-8')
print(f'Inventoried {len(rows)} dependency records.')
