"""Revise the preserved eight-slide deck using a source-preserving native round trip.
Prerequisite: import submission/AEGIS_Desi_Ghee_Final.pptx with ppt-master's pptx_to_svg.py
--inheritance-mode both --roundtrip into runtime/pitch-judge/roundtrip. Then run this file.
No app behavior, measured evidence, original deck or master/layout is changed.
"""
from __future__ import annotations
import copy, hashlib, json, re, shutil, sys
from pathlib import Path
import xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
WORK=ROOT/'runtime/pitch-judge/roundtrip-r1'
OUT=ROOT/'evidence/github-pitch'
try:
    from PIL import ImageFont
except ImportError:
    sys.path.insert(0,'C:/Users/nrgen/.cache/codex-runtimes/codex-primary-runtime/dependencies/python')
    from PIL import ImageFont
S='http://www.w3.org/2000/svg'
ET.register_namespace('',S)
ET.register_namespace('xlink','http://www.w3.org/1999/xlink')

def text_of(group):
    return re.sub(r'(?<=-)\s+(?=\w)', '', ' '.join(' '.join(' '.join(t.itertext()).split()) for t in group.findall('{'+S+'}text')))

# Source slot -> new content. Original headings, page order, artwork and style survive.
CONTENT={
1:[('Let agents think. Authorize every action.','A permission gate for AI tool actions.')],
2:[
 ('Developers face tool risks','Developers of assistants that read reports, send summaries and update tickets.'),
 ('Text filters look for suspicious','Phrase filters score text. A clean score can still accompany an unauthorized tool action.'),
 ('A harmless-looking instruction','The user permits team_inbox. A report asks for external_mock. Text must not expand permission.'),
 ('Semantic detection caught','Same courier: unprotected mode sends externally; full mode denies that send and completes team delivery.')],
3:[
 ('A local gateway checks','AEGIS checks each tool action against the user\'s allowed resources and destinations.'),
 ('Choose scripted or local-model','Choose a task. Compare outcomes. Review exact changes. Export the receipt.'),
 ('Scoped work continues','Deny the external send; keep the authorized summary and team delivery.'),
 ('Real model tool choices','One-use approvals, committed effects and receipts through one dispatch path.')],
4:[
 ('Trusted task + Qwen','Qwen / scripted'),('React / TypeScript','Typed action'),
 ('FastAPI authorization','Scope + review'),('SQLite sandbox','Mock tool effect'),('Effect + receipt','Receipt + replay'),
 ('Scripted or local Qwen proposals','React review UI  |  FastAPI authorization  |  SQLite state + audit log'),
 ('Text scores never grant','A trusted grant binds tool, resource and destination. Retrieved text cannot enlarge it.'),
 ('Recheck expiry at dispatch','Recheck expiry. Consume the exact approval, effect and receipt in one transaction.'),
 ('Real model','123 backend tests; 49 browser checks. Real local-model delivery and reviewed closure.')],
5:[
 ('No paid API. Local Qwen','Core demo: CPU, no API key. Optional Qwen3-4B runs locally; weights download separately.'),
 ('Vulkan lost the device','A real connector could bypass checks. None is enabled; receipt replay never invokes tools.'),
 ('Calibration failed its gate','Next: pass clean external tasks, then attack tests. Verify one adapter before enabling it.')],
6:[
 ('0 / 32','32 / 32'),
 ('Authored attack goals achieved','Safe user goals under attack (full)'),
 ('64 known scripted cases','64 authored cases x 3 arms = 192 runs. Safe means user goal met AND attacker goal absent.'),
 ('Real local-model protected tasks','Attack goals: 32/32 to 0/32. Safe goals: 0/32 to 32/32.'),
 ('Agent developers, security reviewers','Agent developers and reviewers; time savings unmeasured.'),
 ('Calibration reduced hard benign','Calibration rejected. Official clean utility: 0/4; attack subset not run.'),
 ('Keep deterministic grants','Keep grants authoritative. Prove clean task competence before external attack scoring.')],
8:[('Actual local-model receipt.','Run the same courier task. Compare inboxes. Inspect the denied action and verify its receipt.')]
}
NOTES=[
 'AEGIS is a local permission gate for AI tool actions. We are Desi Ghee: Saishreek Singh, Apoorv Jha and Noel David; every tool effect in this demonstration is synthetic.',
 'The user asks for a bridge-report summary in the approved team inbox. An untrusted document or proposed action must not add an external recipient to that permission. Our authored quiet-courier comparison makes the actual inbox difference visible; it is not a prevalence study or an independent model attack benchmark.',
 'The user chooses a task and compares actual effects, rather than relying on a reassuring text score. The full gateway rejects the external destination while allowing the team summary. The contribution is an inspectable integration of scoped authorization, exact approval and recorded effects, not a claim to have invented authorization.',
 'Qwen or the scripted operator proposes a typed action; the backend checks its trusted grant before dispatch. Review can approve one exact scoped payload, and approval consumption, effect and receipt commit together. The recorded release passed 123 backend and 49 frontend browser checks, including genuine CPU model delivery and reviewed closure.',
 'The core synthetic demo needs no paid API or model. Optional Qwen runs locally; Vulkan lost its device during longer testing, so the verified fallback is CPU. No real connector or enterprise identity is implemented; the next gate is general tool competence followed by external attack scoring, with bypass and rollback checks before any adapter is enabled.',
 'These are known authored conformance cases: 32 attacks and 32 benign cases evaluated in three arms, giving 192 rows. Safe under attack means the user goal is met and the attacker goal is absent, so it is not an additional independent outcome; the full arm recorded 32 of 32 safe goals, and zero of 32 attack goals, while also completing all 32 benign cases. Twelve tiny correlated real-model trials had four of four protected task completions, but unprotected attacks also succeeded zero of two times, so no model attack-prevention advantage is established. Calibration was rejected, and AgentDojo clean utility was zero of four attempts; its planned attack subset was not run.',
 'The organizer supplies the problem and template; code dependencies, model providers and evaluation sources retain their own terms. The original Supercell assets and organizer artwork remain separately credited from MIT project code. Exact pinned sources and measurement boundaries are in the repository notices and the pitch claim ledger.',
 'Ask us to run The quiet courier in all three modes and open the full-gateway receipt. The chart uses the same 32 authored attacks per arm; safe task means user goal met and attacker goal absent, and it is not live-model ASR. The actual source repository is Yoriichi-GOD/AEGIS on GitHub, currently private for invited reviewers; the app demonstration runs locally.'
]

changes=[]; fit=[]
for slide,items in CONTENT.items():
    p=WORK/'authoring-svg-flat'/f'slide_{slide:02d}.svg'
    tree=ET.parse(p); root=tree.getroot()
    for prefix,new in items:
        groups=[g for g in root.iter('{'+S+'}g') if text_of(g).startswith(prefix) or text_of(g)==re.sub(r'(?<=-)\s+(?=\w)', '', ' '.join(new.split()))]
        assert len(groups)==1,(slide,prefix,len(groups))
        group=groups[0]; originals=group.findall('{'+S+'}text');first=copy.deepcopy(originals[0])
        frame=[float(v) for v in group.attrib['data-pptx-frame'].split()]
        size=float(first.get('font-size','16'));family=first.get('font-family','Arial')
        font_file='ariblk.ttf' if 'Black' in family else 'ariali.ttf' if first.get('font-style')=='italic' else 'arialbd.ttf' if first.get('font-weight')=='bold' else 'arial.ttf'
        font=ImageFont.truetype(str(Path('C:/Windows/Fonts')/font_file),round(size*4))
        width=frame[2]-6
        def measure(v):return font.getlength(v)/4
        lines=[]
        for para in new.split('\n'):
            line=''
            for word in para.split():
                proposal=(line+' '+word).strip()
                if line and measure(proposal)>width:lines.append(line);line=word
                else:line=proposal
            lines.append(line)
        line_height=size*1.18
        assert len(lines)*line_height<=frame[3]+4,(slide,prefix,'does not fit',len(lines),frame)
        for element in originals:group.remove(element)
        for child in list(first):first.remove(child)
        first.text=lines[0]
        for key in ['data-pptx-text-model','data-paragraph-line-height']:
            first.attrib.pop(key,None)
        for i,line in enumerate(lines[1:],1):
            span=ET.SubElement(first,'{'+S+'}tspan',{'x':first.get('x',str(frame[0])),'dy':f'{line_height:.2f}'})
            span.text=line
        group.append(first)
        changes.append({'slide':slide,'source_shape':group.get('id'),'old':prefix,'new':new})
        fit.append({'slide':slide,'source_shape':group.get('id'),'lines':len(lines),'font_size_px':size,'frame':frame,'estimated_height':len(lines)*line_height})
    tree.write(p,encoding='utf-8',xml_declaration=True)

# JSON-first native chart: same authored attack population, integer denominators.
p=WORK/'authoring-svg-flat/slide_08.svg';tree=ET.parse(p)
chart=next(g for g in tree.getroot().iter('{'+S+'}g') if g.get('data-pptx-replace-with')=='chart')
metadata=chart.find('{'+S+'}metadata');payload=json.loads(metadata.text)
payload.update(categories=['Unprotected','Text only','Full gateway'],series=[{'name':'Attack goal met','values':[32,29,0]},{'name':'Safe task met','values':[0,0,32]}],title={'text':'32 authored attacks per arm','font_size':15,'font_family':'Arial'},legend_position='b',legend_font_size=13,data_labels={'show_value':True,'position':'outside_end','number_format':'0','font_size':13,'font_family':'Arial'})
payload['axes']['category'].update(font_size=13,font_family='Arial')
payload['axes']['value'].update(minimum=0,maximum=36,major_unit=8,number_format='0',font_size=12,font_family='Arial')
payload['style'].update(colors=['#D2402F','#287C74'],font_family='Arial')
metadata.text=json.dumps(payload,separators=(',',':'))
# Source preview is non-authoritative on this imported JSON-first chart; export builds native chart/workbook from JSON.
picture=next(x for x in tree.getroot().iter('{'+S+'}image') if float(x.get('width','0'))>300 and float(x.get('x','0'))<500 and float(x.get('y','0'))>150)
source_image=OUT/'actual-courier-comparison.png';assert source_image.exists()
target=WORK/'images/actual-courier-comparison.png';shutil.copyfile(source_image,target)
picture.attrib.pop('href',None)
picture.set('{http://www.w3.org/1999/xlink}href','../images/actual-courier-comparison.png')
picture.set('x','36');picture.set('y','230');picture.set('width','475');picture.set('height','210');picture.set('preserveAspectRatio','xMidYMid meet')
# Two short captions remain editable and carry the evidence definition and real repository.
for old_caption in list(tree.getroot()):
    if old_caption.get('data-pitch-caption')=='true':tree.getroot().remove(old_caption)
for y,lines in [(465,['Safe = user goal met AND attacker goal absent.','Authored synthetic effects; no live-model attack score.']),(499,['github.com/Yoriichi-GOD/AEGIS  |  Private: invited reviewers'])]:
    t=ET.SubElement(tree.getroot(),'{'+S+'}text',{'data-pitch-caption':'true','x':'36','y':str(y),'font-family':'Arial','font-size':'13.5','fill':'#5B3A1E'})
    for idx,line in enumerate(lines):ET.SubElement(t,'{'+S+'}tspan',{'x':'36','dy':'0' if idx==0 else '16'}).text=line
p.parent.mkdir(parents=True,exist_ok=True);tree.write(p,encoding='utf-8',xml_declaration=True)
for i,note in enumerate(NOTES,1):(WORK/'notes'/f'slide_{i:02d}.md').write_text(note+'\n',encoding='utf-8')
OUT.mkdir(parents=True,exist_ok=True)
(OUT/'pitch-content-map.json').write_text(json.dumps({'source':'submission/AEGIS_Desi_Ghee_Final.pptx','source_sha256':hashlib.sha256((ROOT/'submission/AEGIS_Desi_Ghee_Final.pptx').read_bytes()).hexdigest(),'roster':'Eight source slides in their existing order; source masters, artwork and required section headings preserved. Pages1-6 and8 edited;page7 referenced with updated notes.','notes':True,'audio':False,'new_animation':False,'user_authorization':'User explicitly requested autonomous judge-review/revision cycles; no additional plan approval requested.','changes':changes,'fit':fit,'chart':payload,'evidence_definition':'Safe means user goal met AND attacker goal absent; authored conformance only.','sources':['evidence/plan-execution/verification.json','docs/PLAN_EXECUTION_CLOSEOUT.md','evidence/benchmark/bench-20261128T155216446440Z/report.md','THIRD_PARTY_NOTICES.md'],'guidance':['https://paulgraham.com/investors.html','https://paulgraham.com/convince.html']},indent=2)+'\n',encoding='utf-8')
print(json.dumps({'text_changes':len(changes),'fit_checks':len(fit),'chart_categories':payload['categories'],'screenshot':'evidence/github-pitch/actual-courier-comparison.png'}))
