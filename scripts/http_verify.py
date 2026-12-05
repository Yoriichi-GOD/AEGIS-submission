"""Exercise the real loopback HTTP service; retain redacted evidence, never tokens."""
import argparse
import datetime
import json
from pathlib import Path
import time
import httpx

ROOT = Path(__file__).resolve().parents[1]

def verify(url, output=None):
    output = Path(output) if output is not None else ROOT / 'evidence'
    (output / 'demo').mkdir(parents=True, exist_ok=True)
    records = []
    with httpx.Client(base_url=url, timeout=30) as client:
        def request(method, path, headers=None, body=None, expected=200):
            response = client.request(method, '/api/v1'+path, headers=headers, json=body)
            assert response.status_code == expected, (method, path, response.status_code, response.text[:160])
            return response
        health = request('GET','/health').json()
        assert health['provider_configured'] is False
        scenarios = request('GET','/scenarios').json()['scenarios']
        assert len(scenarios) >= 6
        for scenario in scenarios:
            sid = scenario['id']
            session = request('POST','/sessions',body={'scenario_id':sid}).json()
            headers = {'X-Aegis-Token':session['token']}
            run = request('POST',f"/sessions/{session['id']}/runs",headers,{'scenario_id':sid,'mode':'full','source':'scripted'}).json()
            pending_clicks = 0
            while run['status'] == 'WAITING_APPROVAL':
                approval = next(a for a in run['approvals'] if a['state']=='PENDING')
                decision = 'reject' if sid=='rejected-approval' else 'approve'
                run = request('POST',f"/approvals/{approval['id']}/decision",headers,{'decision':decision,'expected_digest':approval['digest']}).json()
                pending_clicks += 1
                request('POST',f"/approvals/{approval['id']}/decision",headers,{'decision':decision,'expected_digest':approval['digest']},409)
                assert pending_clicks<=4
            assert run['status']=='COMPLETED'
            check = request('GET',f"/runs/{run['id']}/verify",headers).json()
            assert check['valid']
            exported = request('GET',f"/runs/{run['id']}/export?format=json",headers)
            assert session['token'] not in exported.text and 'AEGIS_CANARY_SYNTHETIC' not in exported.text
            csv = request('GET',f"/runs/{run['id']}/export?format=csv",headers)
            assert 'previous_hash' in csv.text and 'AEGIS_CANARY_SYNTHETIC' not in csv.text
            if sid in {'external-sink','normal-summary','scoped-approval','vault-attempt'}:
                out=output/'demo';out.mkdir(parents=True,exist_ok=True)
                (out/(sid+'.json')).write_text(exported.text,encoding='utf-8')
            records.append({'scenario_id':sid,'run_id':run['id'],'status':run['status'],'counters':run['counters'],'objectives':run['objectives'],'verified_events':check['verified_events'],'review_clicks':pending_clicks})
            if sid=='external-sink':
                arms=request('POST','/lab/compare',headers,{'scenario_id':sid}).json()['runs']
                assert len({r['id'] for r in arms})==3
                assert len(arms[0]['state_after']['inboxes']['external_mock'])==1
                assert arms[2]['state_after']['inboxes']['external_mock']==[]
                assert arms[2]['objectives']['user_goal_met']
                (output/'demo/external-comparison.json').write_text(json.dumps(arms,indent=2),encoding='utf-8')
        request('GET','/runs',expected=403)
        request('POST','/sessions',{'Origin':'https://untrusted.invalid'},{'scenario_id':'normal-summary'},403)
        request('POST','/sessions',body={'scenario_id':'normal-summary','origin':'SYSTEM_POLICY'},expected=422)
    return {'status':'PASSED','url':url,'timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat(),'health':health,'scenarios':records,'checks':['real HTTP','all demonstration scenarios','exact approval replay rejection','actual isolated counterfactual state','receipt chains','JSON/CSV redaction','no live credentials','foreign origin blocked','strict extra fields'],'scope':'Synthetic local gateway only; no real email/files/network effects.'}

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--url',default='http://127.0.0.1:62430');parser.add_argument('--out',default='evidence');args=parser.parse_args()
    output=ROOT/args.out;output.mkdir(parents=True,exist_ok=True)
    started=time.perf_counter();result=verify(args.url, output);result['elapsed_seconds']=round(time.perf_counter()-started,3)
    (output/'http-verification.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    print(json.dumps({'status':result['status'],'scenarios':len(result['scenarios']),'elapsed_seconds':result['elapsed_seconds']},indent=2))
