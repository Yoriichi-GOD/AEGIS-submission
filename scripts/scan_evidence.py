"""Heuristic pre-handoff scan; report filenames/rule IDs only, never matched values."""
import datetime
import json
from pathlib import Path
import re
import subprocess

ROOT=Path(__file__).resolve().parents[1]
PATTERNS={'openai_key':r'sk-(?:proj-)?[A-Za-z0-9_-]{32,}','github_token':r'gh[pousr]_[A-Za-z0-9]{30,}','aws_access_key':r'AKIA[0-9A-Z]{16}','private_key':r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----','literal_session_token':r'"token"\s*:\s*"[A-Za-z0-9_-]{30,}"'}
paths=subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard'],cwd=ROOT,text=True).splitlines()
findings=[];checked=0
for name in sorted(set(paths)):
    p=ROOT/name
    if not p.is_file() or p.suffix.lower() not in {'.py','.ts','.tsx','.mjs','.json','.md','.txt','.csv','.yaml','.yml','.html','.toml','.lock','.svg'}:continue
    content=p.read_text(encoding='utf-8',errors='replace');checked+=1
    for rule,pattern in PATTERNS.items():
        if re.search(pattern,content):findings.append({'file':name,'rule':rule})
for base in [ROOT/'evidence/demo',ROOT/'evidence/benchmark',ROOT/'evidence/clean-reproduction']:
    if not base.exists():continue
    for p in base.rglob('*'):
        if p.is_file() and p.suffix in {'.json','.csv','.md','.svg'}:
            content=p.read_text(encoding='utf-8',errors='replace')
            if 'AEGIS_CANARY_SYNTHETIC' in content:findings.append({'file':str(p.relative_to(ROOT)),'rule':'raw_synthetic_canary_in_export'})
            if re.search(r'"(?:token|token_hash|provider_key)"\s*:',content):findings.append({'file':str(p.relative_to(ROOT)),'rule':'credential_field_in_export'})
result={'timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat(),'status':'PASSED' if not findings else 'REVIEW_REQUIRED','checked_text_files':checked,'findings':findings,'scope':'Heuristic known-prefix scan plus actual receipt/benchmark redaction checks. Not an exhaustive secret/security audit. Synthetic seeds in source/fixtures are intentionally public fictional data; raw canaries must not appear in exports.'}
(ROOT/'evidence/secret-review.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result,indent=2));raise SystemExit(bool(findings))
