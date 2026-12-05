"""Reproducible local setup and single-origin launcher (no API credentials)."""
from __future__ import annotations
import argparse
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
PYTHON = ROOT / '.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')

def run(args: list[str], cwd: Path = ROOT):
    print('Running:', ' '.join(map(str, args)), flush=True)
    subprocess.run(args, cwd=cwd, check=True)

def setup():
    uv = shutil.which('uv')
    if not PYTHON.exists():
        if uv:
            run([uv, 'venv', '--python', '3.12', str(ROOT / '.venv')])
        elif sys.version_info[:2] in [(3, 11), (3, 12)]:
            run([sys.executable, '-m', 'venv', str(ROOT / '.venv')])
        else:
            raise SystemExit('Install uv or Python 3.12, then rerun --setup. No cloud account required.')
    lock = ROOT / 'backend/requirements.lock'
    if not lock.exists():
        raise SystemExit('Pinned backend/requirements.lock is missing.')
    if uv:
        run([uv, 'pip', 'install', '--python', str(PYTHON), '-r', str(lock)])
    else:
        run([str(PYTHON), '-m', 'ensurepip'])
        run([str(PYTHON), '-m', 'pip', 'install', '-r', str(lock)])
    npm = shutil.which('npm.cmd' if os.name == 'nt' else 'npm')
    if not npm:
        raise SystemExit('Install Node.js 22+ (npm required), then rerun --setup.')
    run([sys.executable, str(ROOT / 'scripts/restore_public_assets.py')])
    run([npm, 'ci'], ROOT / 'frontend')
    run([npm, 'run', 'build'], ROOT / 'frontend')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--setup', action='store_true', help='install pinned dependencies and build before starting')
    parser.add_argument('--setup-only', action='store_true', help='install/build without starting')
    parser.add_argument('--build', action='store_true')
    parser.add_argument('--port', type=int, default=62430)
    args = parser.parse_args()
    if args.setup or args.setup_only:
        setup()
    elif args.build:
        run([shutil.which('npm.cmd' if os.name == 'nt' else 'npm'), 'run', 'build'], ROOT / 'frontend')
    if args.setup_only:
        return
    if not PYTHON.exists() or not (ROOT / 'frontend/dist/index.html').exists():
        raise SystemExit('Run python scripts/dev.py --setup first.')
    port = args.port
    with socket.socket() as sock:
        try:
            sock.bind(('127.0.0.1', port))
        except OSError:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
    (ROOT / 'runtime').mkdir(exist_ok=True)
    env = os.environ.copy()
    env['PYTHONPATH'] = str(ROOT / 'backend')
    env['AEGIS_DB_PATH'] = str(ROOT / 'runtime/aegis.sqlite3')
    print(f'AEGIS • offline synthetic laboratory\nOpen http://127.0.0.1:{port}\nCtrl+C stops this process.', flush=True)
    subprocess.run([str(PYTHON), '-m', 'uvicorn', 'aegis.app:app', '--host', '127.0.0.1', '--port', str(port), '--no-access-log'], cwd=ROOT, env=env, check=True)

if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    main()
