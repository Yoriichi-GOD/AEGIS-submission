"""Apply the final critique to a fresh import of the delivered first revision."""
import json,xml.etree.ElementTree as E
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];W=ROOT/'runtime/pitch-judge/roundtrip-r2';S='http://www.w3.org/2000/svg';E.register_namespace('',S)
changes=[]
p=W/'authoring-svg-flat/slide_02.svg';tree=E.parse(p)
for old,new in [('The user permits team_inbox.','Task: team inbox only. Proposed action: external recipient. Text cannot expand permission.'),('Same courier:','Scripted courier: the full gateway delivers only to the team; unprotected also sends externally.')]:
 candidates=[]
 for g in tree.getroot().iter('{'+S+'}g'):
  direct=g.findall('{'+S+'}text')
  text=' '.join(' '.join(t.itertext()) for t in direct)
  if text.startswith(old):candidates.append((g,direct,text))
 assert len(candidates)==1,(old,len(candidates))
 g,direct,text=candidates[0];first=direct[0]
 for child in list(first):first.remove(child)
 first.text=new
 for t in direct[1:]:g.remove(t)
 for key in ['data-pptx-text-model','data-paragraph-line-height']:first.attrib.pop(key,None)
 changes.append({'slide':2,'old':text,'new':new})
tree.write(p,encoding='utf-8',xml_declaration=True)
p=W/'authoring-svg-flat/slide_08.svg';tree=E.parse(p)
links=[g for g in tree.getroot().iter('{'+S+'}g') if 'github.com/Yoriichi-GOD/AEGIS' in ' '.join(' '.join(t.itertext()) for t in g.findall('{'+S+'}text'))]
assert len(links)==1,len(links)
assert not links[0].get('transform'),links[0].attrib
links[0].set('transform','translate(0 -281)')
changes.append({'slide':8,'change':'Move the actual private repository address above the left image, clear of the castle footer.'})
tree.write(p,encoding='utf-8',xml_declaration=True)
(ROOT/'evidence/github-pitch/round2-changes.json').write_text(json.dumps({'purpose':'Second judge review: explicitly qualify authored evidence, use plain recipient terms, clear footer overlap.','changes':changes},indent=2)+'\n')
print(json.dumps({'revision':2,'changes':len(changes)}))
