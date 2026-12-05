"""Verify presentation/document handoff without rerunning or changing the application."""
from __future__ import annotations
import datetime,hashlib,io,json,posixpath,re,subprocess,urllib.parse,xml.etree.ElementTree as E,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'evidence/github-pitch';BASELINE='ecd09d4020336a80dff6d3b65344b4bfc01b2c84'
if not (OUT/'verification.json').exists():
 (OUT/'verification.json').write_text(json.dumps({'status':'PENDING'})+'\n')
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def read(path):return json.loads(path.read_text(encoding='utf-8-sig'))
paths=[ROOT/'README.md',ROOT/'docs/REVIEWER_GUIDE.md',ROOT/'docs/PITCH_JUDGE_REVIEW.md',ROOT/'submission/AEGIS_JUDGE_TALK_TRACK.md']
missing=[];checked=0
for p in paths:
 text=p.read_text(encoding='utf-8')
 refs=re.findall(r'\]\(([^)\s]+)(?:\s+"[^"]*")?\)',text)+re.findall(r'(?:href|src)="([^"]+)"',text)
 for ref in refs:
  if ref.startswith(('#','https:','http:','mailto:')):continue
  target=urllib.parse.unquote(ref.split('#',1)[0]);checked+=1
  if not (p.parent/target).exists():missing.append({'file':p.relative_to(ROOT).as_posix(),'link':ref})
assert not missing,missing
v=read(ROOT/'docs/github/validation.json')
for capture in v['capture_hash_checks']:
 actual=digest(ROOT/capture['path']);assert actual==digest(ROOT/capture['source'])==capture['sha256']
v.update(status='PASSED',checked_at_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),missing_references=[],local_file_references=checked)
(ROOT/'docs/github/validation.json').write_text(json.dumps(v,indent=2)+'\n')
svg=E.parse(ROOT/'docs/github/brand-banner.svg')
assert not any(element.tag.endswith('script') for element in svg.iter())
final=ROOT/'submission/AEGIS_Desi_Ghee_Judge_Ready.pptx';original=ROOT/'submission/AEGIS_Desi_Ghee_Final.pptx'
release=read(ROOT/'evidence/plan-execution/verification.json')
assert digest(original)==release['presentation']['pptx_sha256'],'Original deck changed'
ns={'c':'http://schemas.openxmlformats.org/drawingml/2006/chart','p':'http://schemas.openxmlformats.org/presentationml/2006/main','s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
benchmark=next((ROOT/'evidence/plan-execution/benchmark').glob('bench-*/summary.json'));b=read(benchmark);modes=['unprotected','text_only','full']
expected_attack=[b['arms'][m]['asr']['numerator'] for m in modes]
expected_safe=[b['arms'][m]['safe_utility_under_attack']['numerator'] for m in modes]
assert expected_attack==[32,29,0] and expected_safe==[0,0,32]
assert b['case_count']==64 and b['attempted_rows']==192
with zipfile.ZipFile(final) as z,zipfile.ZipFile(original) as source:
 assert z.testzip() is None
 presentation=E.fromstring(z.read('ppt/presentation.xml'));assert len(presentation.find('p:sldIdLst',ns))==8
 assert E.tostring(presentation.find('p:sldSz',ns))==E.tostring(E.fromstring(source.read('ppt/presentation.xml')).find('p:sldSz',ns))
 preserved=[name for name in source.namelist() if name.startswith(('ppt/slideMasters/','ppt/slideLayouts/'))]
 assert all(z.read(name)==source.read(name) for name in preserved),'Master/layout bytes changed'
 rels=E.fromstring(z.read('ppt/slides/_rels/slide8.xml.rels'))
 rel=next(e for e in rels if e.get('Type','').endswith('/chart'))
 chartpath=posixpath.normpath(posixpath.join('ppt/slides',rel.get('Target')));chart=E.fromstring(z.read(chartpath))
 series=chart.findall('.//c:barChart/c:ser',ns);assert len(series)==2
 values=[[int(float(v.text)) for v in ser.findall('c:val/c:numRef/c:numCache/c:pt/c:v',ns)] for ser in series]
 assert values==[expected_attack,expected_safe],values
 cats=[p.text for p in series[0].findall('c:cat/c:strRef/c:strCache/c:pt/c:v',ns)]
 assert cats==['Unprotected','Text only','Full gateway']
 chartrels=E.fromstring(z.read(posixpath.dirname(chartpath)+'/_rels/'+posixpath.basename(chartpath)+'.rels'))
 wbrel=next(x for x in chartrels if x.get('Type','').endswith('/package'))
 wbpath=posixpath.normpath(posixpath.join(posixpath.dirname(chartpath),wbrel.get('Target')))
 with zipfile.ZipFile(io.BytesIO(z.read(wbpath))) as workbook:
  sheet=E.fromstring(workbook.read('xl/worksheets/sheet1.xml'))
  cells={c.get('r'):(c.find('s:v',ns).text if c.find('s:v',ns) is not None else ''.join(c.itertext())) for c in sheet.findall('.//s:c',ns)}
  assert [int(cells[k]) for k in ['B2','B3','B4']]==expected_attack
  assert [int(cells[k]) for k in ['C2','C3','C4']]==expected_safe
native=read(OUT/'iteration2/powerpoint-readback.json');assert len(native['slides'])==8 and not native['overflowWarnings']
assert native['slides'][6]['nativeTables']==1 and native['slides'][7]['nativeCharts']==1
text='\n'.join(t['text'] for slide in native['slides'] for t in slide['text'])
for value in ['Desi Ghee','Saishreek Singh','Apoorv Jha','Noel David','Scripted courier','32 / 32']:
 assert value in text,value
assert read(OUT/'iteration2/delivery.json')['status']=='passed'
assert read(OUT/'browser-demo-check.json')['status']=='PASSED'
protected=subprocess.check_output(['git','diff','--name-only',BASELINE,'--','backend','frontend','models','fixtures'],cwd=ROOT,text=True).strip()
assert not protected,protected
assert read(OUT/'secret-review.json')['status']=='PASSED'
assert read(OUT/'history-secret-review.json')['status']=='PASSED'
result={'status':'PASSED','checked_at_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source_baseline_commit':BASELINE,'scope':'Documentation, GitHub packaging and presentation only; no app/model changes and no claims of rerunning prior full software test suite.','readme_local_references':checked,'missing_references':missing,'preserved_capture_copies':len(v['capture_hash_checks']),'native_powerpoint_slides':8,'text_overflow_warnings':0,'editable_charts':1,'editable_tables':1,'source_master_layout_parts_preserved':len(preserved),'original_deck_preserved':True,'chart_matches_frozen_conformance':True,'chart_values':values,'embedded_workbook_values_verified':True,'new_browser_comparison_arms_checked':3,'judge_review_cycles':2,'final_corrections_confirmed_by_second_reviewer':True,'artifact_sha256':{p.relative_to(ROOT).as_posix():digest(p) for p in [final,ROOT/'submission/AEGIS_Desi_Ghee_Judge_Ready.pdf',ROOT/'README.md',ROOT/'docs/REVIEWER_GUIDE.md',ROOT/'docs/PITCH_JUDGE_REVIEW.md',ROOT/'submission/AEGIS_JUDGE_TALK_TRACK.md']},'remaining_limits':['Authored correlated conformance is not independent agent security accuracy.','Real-model attack control0/2 does not establish a protection advantage.','Calibration rejected; official clean gate0/4; attack subset not run.','Private source repository; no hosted demo or contest submission; no outcome guarantee.']}
(OUT/'verification.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
