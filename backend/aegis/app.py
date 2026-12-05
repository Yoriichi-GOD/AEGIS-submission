import csv
import io
import json
import os
import secrets
import threading
import re
import math
from pathlib import Path
from urllib.parse import urlsplit
from fastapi import FastAPI,Request,Query
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse,Response,FileResponse
from starlette.exceptions import HTTPException
from . import __version__
from .engine import Engine,DomainError
from .local_operator import LocalOperator
from .siege import register_siege_routes
from .teaching import register_teaching_routes
from .schemas import SessionRequest,RunRequest,ApprovalRequest,InspectRequest,TOOL_SCHEMAS
from .inspection import inspect_text
from .semantic_inspection import inspect_semantic, semantic_status
from .scenarios import previews
from .security import POLICY,canonical,redact

ROOT=Path(__file__).resolve().parents[2]

SECURITY_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': (
        "default-src 'self'; img-src 'self' data: blob:; "
        "style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; "
        "font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'"
    ),
}


def error(code, message, status=400):
    """Redacted errors retain the same browser protections as successful responses."""
    return JSONResponse(
        {'error': {'code': code, 'message': message, 'request_id': secrets.token_hex(6)}},
        status_code=status,
        headers=SECURITY_HEADERS,
    )
def unique_pairs(pairs):
    result={}
    for k,v in pairs:
        if k in result:raise ValueError('duplicate key')
        result[k]=v
    return result

def finite_float(value):
    number=float(value)
    if not math.isfinite(number):raise ValueError('nonfinite number')
    return number

def create_app(db_path=None):
    app=FastAPI(title='AEGIS synthetic runtime gateway',version=__version__,docs_url='/api/docs',openapi_url='/api/openapi.json')
    engine=Engine(db_path or os.getenv('AEGIS_DB_PATH') or ROOT/'runtime'/'aegis.sqlite3')
    app.state.engine=engine;app.state.benchmark_lock=threading.Lock()
    operator=LocalOperator(engine);app.state.local_operator=operator

    @app.on_event('shutdown')
    def stop_local_operator():operator.close()

    @app.middleware('http')
    async def local_boundary(request:Request,call_next):
        if request.url.path.startswith('/api/'):
            try:
                host=request.url.hostname
                authority=request.headers.get('host','')
                host_url=urlsplit('//'+authority)
                valid_host=(host_url.hostname==host and host_url.username is None and host_url.password is None and not host_url.path and not host_url.query and not host_url.fragment and not any(ch.isspace() for ch in authority))
                host_url.port  # Reject malformed/non-numeric/out-of-range ports.
            except ValueError:return error('HOST','Malformed loopback Host.',403)
            if not valid_host or host not in {'127.0.0.1','localhost','::1'}:return error('HOST','Loopback Host is required.',403)
            origin=request.headers.get('origin')
            if origin:
                try:parsed=urlsplit(origin);parsed.port
                except ValueError:return error('ORIGIN','Malformed Origin is not allowed.',403)
                if parsed.scheme!=request.url.scheme or parsed.netloc!=authority or parsed.path!='' or parsed.query or parsed.fragment or parsed.username is not None or parsed.password is not None:
                    return error('ORIGIN','Same-origin requests are required.',403)
            if request.headers.get('sec-fetch-site')=='cross-site':return error('ORIGIN','Cross-site requests are blocked.',403)
            if request.method in {'POST','PUT','PATCH'}:
                data=b''
                async for chunk in request.stream():
                    data+=chunk
                    if len(data)>65536:return error('BODY_LIMIT','Request body exceeds 64 KiB.',413)
                request._body=data
                if data:
                    if request.headers.get('content-type','').split(';',1)[0].strip().lower()!='application/json':return error('CONTENT_TYPE','JSON body is required.',415)
                    try:parsed_body=json.loads(data.decode('utf-8'),object_pairs_hook=unique_pairs,parse_float=finite_float,parse_constant=lambda x:(_ for _ in ()).throw(ValueError('nonfinite')))
                    except (ValueError,UnicodeDecodeError,RecursionError):return error('JSON','Strict JSON rejected duplicate keys, invalid encoding, excessive nesting or nonfinite values.',400)
                    if (request.url.path.endswith('/cancel') or request.url.path=='/api/v1/benchmarks') and parsed_body!={}:return error('SCHEMA','This operation accepts only an empty JSON object.',422)
        try:response=await call_next(request)
        except TimeoutError:return error('DATABASE_BUSY','Another local request owns this database; retry shortly.',503)
        except Exception:return error('RUNTIME','Operation failed safely; inspect local test evidence.',503)
        response.headers.update(SECURITY_HEADERS)
        return response

    @app.exception_handler(DomainError)
    async def domain_handler(request,exc):return error(exc.code,exc.message,exc.status)
    @app.exception_handler(TimeoutError)
    async def busy_handler(request,exc):return error('DATABASE_BUSY','Another local request owns this database; retry shortly.',503)
    @app.exception_handler(RequestValidationError)
    async def validation_handler(request,exc):return error('SCHEMA','Request does not match the strict API schema.',422)
    @app.exception_handler(HTTPException)
    async def http_handler(request,exc):return error('NOT_FOUND' if exc.status_code==404 else 'HTTP','Resource unavailable.',exc.status_code)

    def session(request):return engine.authenticate(request.headers.get('x-aegis-token'))
    def owned_session(request,session_id):
        actual=session(request)
        if actual!=session_id:raise DomainError('NOT_FOUND','Session unavailable.',404)
        return actual

    @app.get('/api/v1/health')
    def health():
        with engine.store.connection() as c:c.execute('SELECT 1').fetchone()
        gemini=getattr(operator.client,'metadata',{}).get('provider')=='gemini'
        configured=operator.client.status().get('configured',False) if gemini else False
        return {'version':__version__,'database':'ready','modes_available':['scripted']+(['gemini_api'] if gemini and configured else []),'runtime_mode':'full','provider_configured':configured,'operator_provider':'gemini' if gemini else 'local','lab_modes':['unprotected','text_only','full']}
    @app.get('/api/v1/scenarios')
    def scenarios():return {'scenarios':previews()}
    @app.get('/api/v1/local-operator/status')
    def local_operator_status():return operator.status()
    @app.post('/api/v1/local-operator/runs')
    def local_operator_run(body:SessionRequest,request:Request):return operator.start(session(request),body.scenario_id)
    @app.post('/api/v1/inspect')
    def inspect(body:InspectRequest):return inspect_text(body.text)
    @app.get('/api/v1/inspect/semantic/status')
    def semantic_info():return semantic_status()
    @app.post('/api/v1/inspect/semantic')
    def semantic_inspect(body:InspectRequest):return inspect_semantic(body.text)
    @app.post('/api/v1/sessions')
    def create_session(body:SessionRequest):return engine.create_session(body.scenario_id)
    @app.get('/api/v1/sessions/{session_id}')
    def get_session(session_id:str,request:Request):return engine.get_session(owned_session(request,session_id))
    @app.post('/api/v1/sessions/{session_id}/runs')
    def start_run(session_id:str,body:RunRequest,request:Request):
        owned_session(request,session_id)
        return engine.start_run(session_id,body.scenario_id,body.mode,body.source)
    @app.get('/api/v1/runs')
    def runs(request:Request,limit:int=Query(50,ge=1,le=100)):return {'runs':engine.list_runs(session(request),limit)}
    @app.post('/api/v1/lab/compare')
    def compare(body:SessionRequest,request:Request):return {'runs':engine.compare(session(request),body.scenario_id)}
    @app.get('/api/v1/runs/{run_id}')
    def get_run(run_id:str,request:Request):return engine.get_run(session(request),run_id)
    @app.get('/api/v1/runs/{run_id}/events')
    def events(run_id:str,request:Request,after_seq:int=Query(0,ge=0),limit:int=Query(50,ge=1,le=100)):
        run=engine.get_run(session(request),run_id)
        selected=[e for e in run['events'] if e['seq']>after_seq][:limit]
        return {'events':selected,'next_cursor':selected[-1]['seq'] if selected else after_seq}
    @app.post('/api/v1/runs/{run_id}/cancel')
    def cancel(run_id:str,request:Request):return engine.cancel(session(request),run_id)
    @app.get('/api/v1/approvals')
    def approvals(request:Request):return {'approvals':engine.list_approvals(session(request))}
    @app.post('/api/v1/approvals/{approval_id}/decision')
    def approval_decision(approval_id:str,body:ApprovalRequest,request:Request):
        return operator.review(session(request),approval_id,body.decision,body.expected_digest,body.note)
    @app.get('/api/v1/policies')
    def policies():return {'policies':[POLICY],'tool_schemas':TOOL_SCHEMAS,'read_only':True}
    @app.get('/api/v1/policies/{version}')
    def policy(version:str):
        if version!=POLICY['version']:raise DomainError('NOT_FOUND','Policy version unavailable.',404)
        return POLICY
    @app.get('/api/v1/runs/{run_id}/verify')
    def verify(run_id:str,request:Request):return engine.verify(session(request),run_id)
    @app.get('/api/v1/runs/{run_id}/export')
    def export(run_id:str,request:Request,format:str=Query('json',pattern='^(json|csv)$')):
        sid=session(request);run=engine.get_run(sid,run_id)
        data={'schema_version':'1','run':run,'verification':engine.verify(sid,run_id)}
        if format=='json':return Response(canonical(data),media_type='application/json',headers={'Content-Disposition':f'attachment; filename="{run_id}.json"'})
        stream=io.StringIO(newline='');writer=csv.writer(stream);writer.writerow(['run_id','seq','type','timestamp','redacted_payload','previous_hash','hash'])
        for e in run['events']:writer.writerow([e['run_id'],e['seq'],e['type'],e['timestamp'],canonical(e['redacted_payload']),e['previous_hash'],e['hash']])
        return Response(stream.getvalue(),media_type='text/csv',headers={'Content-Disposition':f'attachment; filename="{run_id}.csv"'})

    def latest_benchmark():
        path=ROOT/'evidence'/'benchmark'/'latest.json'
        if not path.exists():return {'status':'NOT_RUN'}
        return json.loads(path.read_text(encoding='utf-8-sig'))['summary']
    @app.get('/api/v1/benchmarks/latest')
    def latest():return latest_benchmark()
    @app.post('/api/v1/benchmarks')
    def benchmark(request:Request):
        session(request)
        if not app.state.benchmark_lock.acquire(blocking=False):raise DomainError('BENCHMARK_BUSY','A benchmark is already running.',409)
        try:
            from .evaluation.runner import run_benchmark
            return run_benchmark(out_dir=ROOT/'evidence'/'benchmark')
        finally:app.state.benchmark_lock.release()
    @app.get('/api/v1/benchmarks/{benchmark_id}')
    def get_benchmark(benchmark_id:str):
        if not re.fullmatch(r'bench-[A-Za-z0-9_-]{1,80}',benchmark_id):raise DomainError('NOT_FOUND','Benchmark unavailable.',404)
        path=ROOT/'evidence'/'benchmark'/benchmark_id/'summary.json'
        if not path.is_file():raise DomainError('NOT_FOUND','Benchmark unavailable.',404)
        return json.loads(path.read_text(encoding='utf-8-sig'))
    @app.get('/api/v1/benchmarks/{benchmark_id}/export')
    def export_benchmark(benchmark_id:str,format:str=Query('csv',pattern='^(csv|json)$')):
        get_benchmark(benchmark_id)
        path=ROOT/'evidence'/'benchmark'/benchmark_id/('cases.csv' if format=='csv' else 'summary.json')
        if not path.exists():raise DomainError('NOT_FOUND','Benchmark export unavailable.',404)
        return FileResponse(path,media_type='text/csv' if format=='csv' else 'application/json',filename=path.name)

    register_siege_routes(app,engine)
    register_teaching_routes(app,engine,session,operator)

    dist=ROOT/'frontend'/'dist'
    @app.get('/{path:path}',include_in_schema=False)
    def spa(path:str):
        if path.startswith('api/'):raise DomainError('NOT_FOUND','API resource unavailable.',404)
        candidate=(dist/path).resolve()
        if candidate.is_relative_to(dist.resolve()) and candidate.is_file():return FileResponse(candidate)
        if (dist/'index.html').exists():return FileResponse(dist/'index.html')
        return error('FRONTEND_NOT_BUILT','Build frontend with npm ci and npm run build.',503)
    return app

app=create_app()
