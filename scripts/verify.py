"""Run repeatable software checks and write a command/result receipt."""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parents[1]

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--url',default='http://127.0.0.1:62430');parser.add_argument('--skip-browser',action='store_true');args=parser.parse_args()
    out=ROOT/'evidence/checks';out.mkdir(parents=True,exist_ok=True)
    env=os.environ.copy();env['PYTHONPATH']=str(ROOT/'backend');env['AEGIS_URL']=args.url
    npm=shutil.which('npm.cmd' if os.name=='nt' else 'npm')
    commands=[('backend-tests',[sys.executable,'-m','pytest','backend/tests','-q'],ROOT),('frontend-typecheck',[npm,'run','typecheck'],ROOT/'frontend'),('frontend-build',[npm,'run','build'],ROOT/'frontend'),('frontend-unit',[npm,'test'],ROOT/'frontend'),('http',[sys.executable,'scripts/http_verify.py','--url',args.url],ROOT)]
    if not args.skip_browser:commands.append(('browser',[npm,'run','test:browser'],ROOT/'frontend'))
    receipts=[];start=time.perf_counter()
    for name,command,cwd in commands:
        began=time.perf_counter();result=subprocess.run(command,cwd=cwd,env=env,capture_output=True,text=True,encoding='utf-8',errors='replace',check=False)
        text=result.stdout+'\n'+result.stderr;(out/(name+'.log')).write_text(text,encoding='utf-8')
        passed=re.findall(r'(\d+) passed',text)
        row={'name':name,'command':command,'cwd':str(cwd.relative_to(ROOT)) or '.','exit_code':result.returncode,'elapsed_seconds':round(time.perf_counter()-began,3),'log':'evidence/checks/'+name+'.log','passed_count':int(passed[-1]) if passed else None}
        receipts.append(row);print(json.dumps(row),flush=True)
        if result.returncode:print(text[-5000:],flush=True);break
    git=lambda *a:subprocess.run(['git',*a],cwd=ROOT,capture_output=True,text=True,check=False).stdout.strip()
    sources={str(p.relative_to(ROOT)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for base,ext in [(ROOT/'backend/aegis','*.py'),(ROOT/'frontend/src','*')] for p in base.rglob(ext) if p.is_file()}
    result={'status':'PASSED' if len(receipts)==len(commands) and all(r['exit_code']==0 for r in receipts) else 'FAILED','timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat(),'git_commit':git('rev-parse','HEAD'),'git_dirty':bool(git('status','--porcelain')),'environment':{'python':sys.version,'platform':platform.platform()},'commands':receipts,'backend_test_count':next((r['passed_count'] for r in receipts if r['name']=='backend-tests'),None),'source_sha256':sources,'elapsed_seconds':round(time.perf_counter()-start,3),'scope':'Actual local synthetic application. No live models, real connectors, physical durability or exhaustive security audit.'}
    (ROOT/'evidence/verification.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    raise SystemExit(0 if result['status']=='PASSED' else 1)

if __name__=='__main__':main()
