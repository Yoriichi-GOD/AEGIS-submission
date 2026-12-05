"""Read local tool metadata only. Never output configuration values or credentials."""
import hashlib
import json
import os
import platform
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
USER = Path.home()

def main():
    skills = []
    for base in [USER / '.codex/skills', USER / '.agents/skills', USER / '.codex/plugins/cache']:
        if not base.exists():
            continue
        for path in sorted(base.rglob('SKILL.md')):
            if 'node_modules' in path.parts or '.git' in path.parts:
                continue
            source = path.read_text(encoding='utf-8', errors='replace')
            skills.append({'path': str(path), 'sha256': hashlib.sha256(source.encode()).hexdigest(), 'catalog_header': source.split('---', 2)[1].strip() if source.startswith('---') else source.splitlines()[0], 'license_file_present': any((path.parent / x).exists() for x in ['LICENSE', 'LICENSE.md', 'LICENSE.txt'])})
    config_path = USER / '.codex/config.toml'
    config = tomllib.loads(config_path.read_text(encoding='utf-8')) if config_path.exists() else {}
    servers = [{'name': key, 'transport': 'stdio' if 'command' in value else 'http', 'enabled': value.get('enabled', True), 'config_keys_only': sorted(value.keys())} for key, value in config.get('mcp_servers', {}).items()]
    credentials = {key: bool(os.environ.get(key)) for key in ['OPENAI_API_KEY','ANTHROPIC_API_KEY','GEMINI_API_KEY','NVIDIA_API_KEY','NEBIUS_API_KEY','HF_TOKEN']}
    result = {'python': sys.version, 'platform': platform.platform(), 'skills': skills, 'skill_count': len(skills), 'mcp_servers': servers, 'credential_presence_only': credentials, 'tools': {name: shutil.which(name) for name in ['uv','python','node','npm','git','ffmpeg','magick','playwright-cli']}, 'plugins_configured': sorted(config.get('plugins', {}).keys()), 'scope': 'Local skill catalog and safe configuration key inventory; no secrets read into output. Runtime tool surface separately recorded.'}
    out = ROOT / 'evidence/environment-inventory.json'
    out.write_text(json.dumps(result, indent=2), encoding='utf-8')
    print(json.dumps({'skill_count': len(skills), 'mcp_servers': servers, 'tools': result['tools'], 'credential_presence_only': credentials, 'path': str(out)}, indent=2))

if __name__ == '__main__':
    main()
