"""Save public organizer references without executing remote scripts."""
import datetime
import json
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
import httpx

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'evidence/organizer'
URLS = {
    'problems.html': 'https://clash-of-commits.ieeerasvitc.in/problems',
    'submit.html': 'https://clash-of-commits.ieeerasvitc.in/submit',
    'listing.html': 'https://clash-of-commits.devfolio.co/',
    'template.html': 'https://docs.google.com/presentation/d/1XE-PHDyO1VDy2HhJ9FGxojaqh_DhDLIY3W2OkpciNwA/htmlpresent',
    'official-template.pptx': 'https://docs.google.com/presentation/d/1XE-PHDyO1VDy2HhJ9FGxojaqh_DhDLIY3W2OkpciNwA/export/pptx',
}

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    records = []
    with httpx.Client(timeout=25, follow_redirects=True) as client:
        for name, url in URLS.items():
            row = {'url': url, 'accessed_at': datetime.datetime.now(datetime.timezone.utc).isoformat()}
            try:
                response = client.get(url)
                row.update(status=response.status_code, content_type=response.headers.get('content-type'))
                if response.status_code == 200:
                    path = OUT / name
                    path.write_bytes(response.content)
                    row['saved_as'] = str(path.relative_to(ROOT))
                    if name.endswith('.pptx') and zipfile.is_zipfile(path):
                        with zipfile.ZipFile(path) as z:
                            slides = sorted([n for n in z.namelist() if n.startswith('ppt/slides/slide') and n.endswith('.xml')], key=lambda n: int(n.split('slide')[-1].split('.')[0]))
                            row['slide_count'] = len(slides)
                            text = ['# Official template text extraction']
                            for i, slide in enumerate(slides, 1):
                                doc = ET.fromstring(z.read(slide))
                                texts = [n.text for n in doc.iter() if n.tag.endswith('}t') and n.text]
                                text += [f'\n## Slide {i}', '\n'.join(texts)]
                            (OUT / 'template-text.md').write_text('\n'.join(text), encoding='utf-8')
                else:
                    row['error'] = 'Public reference unavailable; no eligibility conclusion.'
            except Exception as exc:
                row['error'] = type(exc).__name__ + ': ' + str(exc)[:160]
            records.append(row)
            print(json.dumps(row))
    (OUT / 'access-log.json').write_text(json.dumps(records, indent=2), encoding='utf-8')

if __name__ == '__main__':
    main()
