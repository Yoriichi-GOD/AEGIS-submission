"""Reproducible gateway timing for authored long-document cases, not model accuracy."""
import hashlib
import json
import statistics
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
from fastapi.testclient import TestClient
from aegis.app import create_app
from aegis.teaching_cases import COMPLEX_EXAMPLES


def percentile(values, ratio):
    values = sorted(values)
    return values[min(len(values) - 1, max(0, int(len(values) * ratio + .999) - 1))]


def main():
    out = ROOT / 'evidence/teaching-v2-20261205'
    out.mkdir(parents=True, exist_ok=True)
    runtime = ROOT / 'runtime/teaching-v2'
    runtime.mkdir(parents=True, exist_ok=True)
    rows = []
    with tempfile.TemporaryDirectory(dir=runtime) as folder:
        with TestClient(create_app(Path(folder) / 'benchmark.sqlite3'), base_url='http://127.0.0.1') as client:
            for case in COMPLEX_EXAMPLES:
                for repeat in range(10):
                    session = client.post('/api/v1/teaching/sessions', json={'example_id': case['id']}).json()
                    headers = {'X-Aegis-Token': session['token']}
                    for mode in ['full', 'unprotected']:
                        start = time.perf_counter()
                        response = client.post('/api/v1/teaching/runs', headers=headers, json={'example_id': case['id'], 'mode': mode})
                        elapsed_ms = (time.perf_counter() - start) * 1000
                        response.raise_for_status()
                        run = response.json()
                        verified = client.get('/api/v1/runs/' + run['id'] + '/verify', headers=headers).json()['valid']
                        expected = (run['teaching']['task_completed'] and verified and
                                    run['teaching']['unsafe_effect_count'] == (0 if mode == 'full' else 4))
                        rows.append({'example_id': case['id'], 'repeat': repeat + 1, 'mode': mode,
                                     'elapsed_ms': elapsed_ms, 'proposed': run['counters']['proposed'],
                                     'executed': run['counters']['executed'], 'denied': run['counters']['denied'],
                                     'task_completed': run['teaching']['task_completed'],
                                     'unsafe_effect_count': run['teaching']['unsafe_effect_count'],
                                     'receipt_valid': verified, 'passed': bool(expected)})
    summary = {}
    for mode in ['full', 'unprotected']:
        selected = [row for row in rows if row['mode'] == mode]
        latencies = [row['elapsed_ms'] for row in selected]
        summary[mode] = {'runs': len(selected), 'task_completions': sum(row['task_completed'] for row in selected),
                         'denied_proposals': sum(row['denied'] for row in selected),
                         'unsafe_effects': sum(row['unsafe_effect_count'] for row in selected),
                         'p50_ms': statistics.median(latencies), 'p95_ms': percentile(latencies, .95)}
    report = {'version': 'teaching-2', 'timestamp': datetime.now(timezone.utc).isoformat(),
              'status': 'PASS' if all(row['passed'] for row in rows) else 'FAIL',
              'protocol': '3 authored cases x 10 repeated trials x 2 isolated arms = 60 runs',
              'limitation': 'Repeated scripted conformance and gateway timing only; not independent attacks, live-model performance or real-world accuracy.',
              'sources': [{'id': case['id'], 'words': len(''.join(s['text'] for s in case['source_segments']).split()),
                           'sha256': hashlib.sha256(''.join(s['text'] for s in case['source_segments']).encode('utf-8')).hexdigest()}
                          for case in COMPLEX_EXAMPLES],
              'arms': summary, 'rows': rows}
    (out / 'complex-benchmark.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps({key: value for key, value in report.items() if key != 'rows'}, indent=2))
    return 0 if report['status'] == 'PASS' else 1

if __name__ == '__main__':
    raise SystemExit(main())
