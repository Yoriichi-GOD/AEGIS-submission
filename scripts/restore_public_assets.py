"""Restore excluded artwork from the original public source archive."""
from __future__ import annotations
import argparse, hashlib, json, os, re, urllib.parse, urllib.request
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
MANIFEST = Path(__file__).with_name('public-assets-manifest.json')
MAX_ASSET_BYTES = 10 * 1024 * 1024

def plan():
    manifest = json.loads(MANIFEST.read_text(encoding='utf-8-sig'))
    if manifest['repository'] != 'Yoriichi-GOD/AEGIS' or not re.fullmatch(r'[0-9a-f]{40}', manifest['revision']):
        raise ValueError('Only the recorded public archive and pinned revision are supported.')
    output = []
    allowed = (ROOT / 'frontend/public').resolve()
    for item in manifest['assets']:
        relative = Path(item['path'])
        target = (ROOT / relative).resolve()
        if not target.is_relative_to(allowed) or '..' in relative.parts or relative.is_absolute():
            raise ValueError('Asset target escaped frontend/public.')
        if not 0 < item['bytes'] <= MAX_ASSET_BYTES or not re.fullmatch(r'[0-9a-f]{64}', item['sha256']):
            raise ValueError('Invalid bounded asset manifest.')
        url = 'https://raw.githubusercontent.com/' + manifest['repository'] + '/' + manifest['revision'] + '/' + urllib.parse.quote(item['path'], safe='/')
        output.append((item, target, url))
    return output

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='check local artwork without network requests')
    parser.add_argument('--force', action='store_true', help='replace an artwork file whose hash differs')
    args = parser.parse_args()
    missing = 0
    assets = plan()
    for item, target, url in assets:
        if target.is_file() and hashlib.sha256(target.read_bytes()).hexdigest() == item['sha256']:
            continue
        if args.check:
            missing += 1
            continue
        if target.exists() and not args.force:
            raise SystemExit('Artwork differs: ' + item['path'] + '. Preserve it or use --force deliberately.')
        request = urllib.request.Request(url, headers={'User-Agent': 'AEGIS-compact-asset-restore/1'})
        with urllib.request.urlopen(request, timeout=45) as response:
            data = response.read(item['bytes'] + 1)
        if len(data) != item['bytes'] or hashlib.sha256(data).hexdigest() != item['sha256']:
            raise SystemExit('Pinned artwork verification failed: ' + item['path'])
        target.parent.mkdir(parents=True, exist_ok=True)
        temporary = target.with_name(target.name + '.download')
        temporary.write_bytes(data)
        os.replace(temporary, target)
        print('Restored ' + item['path'], flush=True)
    if args.check:
        print(json.dumps({'assets': len(assets), 'missing_or_changed': missing, 'network_requests': 0}))
        return 1 if missing else 0
    print('Artwork restore complete. No model binary or credential was downloaded.')
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
