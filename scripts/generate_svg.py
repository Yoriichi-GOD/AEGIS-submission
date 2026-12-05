"""Original code-native vector identity and stable interactive map geometry."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'frontend/public/art'
DEFS = '''<defs>
 <linearGradient id="grass" x2=".8" y2="1"><stop stop-color="#b6ce84"/><stop offset="1" stop-color="#668e58"/></linearGradient>
 <linearGradient id="stone" x2="1" y2="1"><stop stop-color="#eee1bb"/><stop offset="1" stop-color="#bbaa83"/></linearGradient>
 <linearGradient id="roof" x2="1" y2="1"><stop stop-color="#4e9890"/><stop offset="1" stop-color="#23535b"/></linearGradient>
 <linearGradient id="rock" x2="0" y2="1"><stop stop-color="#8b9b85"/><stop offset="1" stop-color="#3e5b62"/></linearGradient>
 <radialGradient id="aura"><stop stop-color="#7fe3ce" stop-opacity=".22"/><stop offset="1" stop-color="#7fe3ce" stop-opacity="0"/></radialGradient>
 <filter id="shadow" x="-50%" y="-50%" width="200%" height="220%"><feDropShadow dx="0" dy="12" stdDeviation="7" flood-color="#203634" flood-opacity=".24"/></filter>
</defs>'''

def tower(x, y, scale=1, roof=True):
    return f'''<g transform="translate({x} {y}) scale({scale})">
    <path d="M-27-52 0-67 27-52 27 0 0 16-27 0Z" fill="url(#stone)" stroke="#927d60" stroke-width="1.3"/>
    <path d="M0-67 27-52 27 0 0 16Z" fill="#a29475"/>
    <path d="M-32-54 0-73 32-54 32-43 0-24-32-43Z" fill="#e3d6ad"/>
    <path d="M0-24 32-43 32-54 0-36Z" fill="#9b8d6f"/>
    <path d="M-17-33-8-38-8-18-17-13Z M9-32 18-37 18-17 9-12Z" fill="#263f45"/>
    <path d="M-27-7 0 8 27-7M-27-24 0-9 27-24" fill="none" stroke="#8c7a5e" opacity=".38"/>
    {('<path d="M-37-59 0-103 37-59 0-37Z" fill="url(#roof)"/><path d="M0-103 37-59 0-37Z" fill="#234f58"/><path d="M0-103V-126M0-124 24-116 0-108" fill="#e3b862" stroke="#d6bc79" stroke-width="2"/>') if roof else ''}
    </g>'''

def hall(x,y,kind='archive',scale=1):
    return f'''<g transform="translate({x} {y}) scale({scale})">
    <path d="M-45-29 0-54 45-29 45 10 0 36-45 10Z" fill="url(#stone)" stroke="#a18c65"/>
    <path d="M0-54 45-29 45 10 0 36Z" fill="#a99a77"/>
    <path d="M-55-38 0-83 55-38 0-7Z" fill="url(#roof)"/><path d="M0-83 55-38 0-7Z" fill="#284f56"/>
    <path d="M-55-38 0-7 55-38" fill="none" stroke="#e4bf71" stroke-width="4"/>
    <path d="M-30-18-19-12-19 7-30 1Z M16-13 30-21 30-3 16 5Z" fill="#4a7980"/>
    <path d="M-6 17Q-6-4 5-2L12 2V23L-6 32Z" fill="#2e4141"/>
    {('<path d="M-11-39 0-54 12-39 0-28Z" fill="#edcd78"/><path d="M0-50V-31M-7-40H7" stroke="#455d5b" stroke-width="2"/>') if kind=='council' else ''}
    {('<path d="M-4-50 9-44 9-32-4-38Z" fill="#edca77"/>') if kind=='archive' else ''}
    </g>'''

def building(name,x,y):
    if name=='keep':
        return f'<g filter="url(#shadow)">{hall(x,y+18,scale=1.4)}{tower(x-48,y+3,.8)}{tower(x+48,y+3,.8)}{tower(x,y-30,1.05)}<path d="M{x-16} {y-52}V{y-32}Q{x} {y-11} {x+16} {y-32}V{y-52}L{x} {y-59}Z" fill="#78d5c2" stroke="#f1d48b" stroke-width="3"/></g>'
    if name=='tower':return '<g filter="url(#shadow)">'+tower(x,y,1.05)+'</g>'
    if name=='gate':
        return f'<g filter="url(#shadow)">{tower(x-43,y,.7,False)}{tower(x+43,y,.7,False)}<path d="M{x-25} {y-43}L{x} {y-57} {x+25} {y-43}V{y+24}L{x-25} {y+10}Z" fill="#c8b68d"/><path d="M{x-14} {y+10}V{y-19}Q{x} {y-42} {x+14} {y-19}V{y+10}" fill="#263e43"/><path d="M{x-8} {y-20}V{y+8}M{x} {y-25}V{y+13}M{x+8} {y-20}V{y+8}M{x-14} {y-2}H{x+14}" stroke="#c6a35b" stroke-width="3"/></g>'
    if name=='vault':
        return f'<g filter="url(#shadow)">{hall(x,y,scale=.95)}<path d="M{x-14} {y-48}L{x} {y-57} {x+14} {y-48}V{y-29}L{x} {y-20} {x-14} {y-29}Z" fill="#cdb274" stroke="#f0db9c" stroke-width="2"/><circle cx="{x}" cy="{y-39}" r="5" fill="#243f48"/></g>'
    if name=='training':
        return f'<g filter="url(#shadow)" transform="translate({x} {y})"><path d="M-64-4 0-40 64-4 0 32Z" fill="#c3b18a" stroke="#8f9b6b" stroke-width="4"/><path d="M-20-10V-55M27 10V-34" stroke="#a57c47" stroke-width="5"/><ellipse cx="-20" cy="-48" rx="18" ry="23" fill="#d7d1af" stroke="#9a6354" stroke-width="5"/><ellipse cx="-20" cy="-48" rx="7" ry="10" fill="#bb7561"/><path d="M15-35 27-51 39-35 39-14 27-5 15-14Z" fill="#627b86" stroke="#d3bf8e" stroke-width="3"/></g>'
    return '<g filter="url(#shadow)">'+hall(x,y,name,1.1 if name=='barracks' else 1)+'</g>'

def main():
    ART.mkdir(parents=True,exist_ok=True)
    nodes=[('tower',270,155),('archive',750,155),('barracks',200,304),('keep',500,242),('vault',800,304),('training',300,434),('gate',500,471),('council',700,434)]
    paths=''.join(f'<path d="M500 273 {x} {y+20}"/>' for _,x,y in nodes if (x,y)!=(500,242))
    scene=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 620" role="img" aria-label="Original isometric Aegis citadel illustration">{DEFS}
    <ellipse cx="500" cy="344" rx="445" ry="255" fill="url(#aura)"/>
    <ellipse cx="500" cy="489" rx="340" ry="63" fill="#0b1921" opacity=".2"/>
    <path d="M94 277 500 66 906 277 865 416 714 493 587 555 500 590 377 539 245 471 133 393Z" fill="url(#rock)"/>
    <path d="M94 277 500 66 906 277 500 506Z" fill="url(#grass)" stroke="#d4d9a3" stroke-width="5"/>
    <path d="M133 307 500 111 867 307 500 470Z" fill="none" stroke="#e2d7b0" stroke-width="11"/>
    <g fill="none" stroke="#d6c9a2" stroke-width="15" stroke-linejoin="round" opacity=".78">{paths}</g>
    <g fill="none" stroke="#6edac0" stroke-width="2" opacity=".6">{paths}</g>
    <g fill="#d2d5a5" opacity=".5"><path d="M172 290 189 280 206 290 189 300Z"/><path d="M775 342 792 332 809 342 792 352Z"/><path d="M419 163 436 153 453 163 436 173Z"/></g>
    {''.join(building(*n) for n in nodes)}
    <g fill="#3b6651"><path d="m126 265 13-41 13 41-13 9Z"/><path d="m846 265 13-41 13 41-13 9Z"/><path d="m372 422 13-41 13 41-13 9Z"/></g>
    </svg>'''
    (ART/'citadel-map.svg').write_text(scene,encoding='utf-8')
    for name,_,_ in nodes:
        (ART/f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">{DEFS}{building(name,120,145)}</svg>',encoding='utf-8')
    (ART/'crest.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 4 56 13V32Q54 48 32 60 10 48 8 32V13Z" fill="#193442" stroke="#e1bd73" stroke-width="3"/><path d="M19 40V23H25V17H39V23H45V40M25 40V29H39V40M32 17V8M12 24H19M45 24H52" fill="none" stroke="#7ed8be" stroke-width="3"/><path d="M27 45H37" stroke="#e1bd73" stroke-width="3"/></svg>',encoding='utf-8')
    entries=[{'filename':'frontend/public/art/'+p.name,'source':'original code-native SVG','tool':'scripts/generate_svg.py','date':'2026-11-28','license':'MIT project license','alt':p.stem+' illustration','intended_use':'Product identity; never software execution evidence'} for p in ART.glob('*.svg')]
    (ROOT/'assets/manifest.json').write_text(json.dumps(entries,indent=2),encoding='utf-8')
    print(f'Created {len(entries)} original SVG assets.')

if __name__=='__main__':main()
