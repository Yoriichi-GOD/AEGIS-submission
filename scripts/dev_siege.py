"""Single-loopback Siege launcher; reuses existing virtualenv packages and supported base Python."""
import argparse,os,socket,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--port',type=int,default=62430);parser.add_argument('--strict-port',action='store_true');parser.add_argument('--build',action='store_true');parser.add_argument('--database',default='runtime/aegis.sqlite3');args=parser.parse_args()
 database=(ROOT/args.database).resolve()
 if not database.is_relative_to(ROOT):raise SystemExit('Keep the database inside Aegis.')
 env=os.environ.copy();python=ROOT/'.venv'/('Scripts/python.exe' if os.name=='nt' else 'bin/python')
 if os.name=='nt':
  cfg=dict(line.split(' = ',1) for line in (ROOT/'.venv/pyvenv.cfg').read_text().splitlines() if ' = ' in line)
  base=Path(cfg['home'])/'python.exe'
  version=subprocess.check_output([str(base),'-c','import sys;print(str(sys.version_info.major)+str(sys.version_info.minor))'],text=True).strip()
  user=ROOT/'runtime/siege/python-user';site=user/('Python'+version)/'site-packages';site.mkdir(parents=True,exist_ok=True)
  (site/'aegis-dependencies.pth').write_text(str(ROOT/'.venv/Lib/site-packages')+'\n',encoding='utf-8')
  env['PYTHONUSERBASE']=str(user);env.pop('PYTHONNOUSERSITE',None);python=base
 if args.build:subprocess.run(['npm.cmd' if os.name=='nt' else 'npm','run','build'],cwd=ROOT/'frontend',check=True)
 if not (ROOT/'frontend/dist/index.html').exists():raise SystemExit('Build the frontend first.')
 with socket.socket() as sock:
  try:sock.bind(('127.0.0.1',args.port));port=args.port
  except OSError:
   if args.strict_port:raise SystemExit(f'AEGIS requires fixed port {args.port}; it is unavailable. No alternate port was started.')
   sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 env['PYTHONPATH']=str(ROOT/'backend');env['AEGIS_DB_PATH']=str(database)
 print(f'AEGIS local Siege: http://127.0.0.1:{port}/siege\nPresenter: http://127.0.0.1:{port}/siege/control\nGateway/model remain private. All tool effects fictional.',flush=True)
 subprocess.run([str(python),'-m','uvicorn','aegis.app:app','--host','127.0.0.1','--port',str(port),'--workers','1','--no-access-log'],cwd=ROOT,env=env,check=True)
if __name__=='__main__':main()
