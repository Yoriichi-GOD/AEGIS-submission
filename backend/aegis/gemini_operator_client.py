"""Optional server-only Gemini proposal source. Authority remains in Engine._step."""
from __future__ import annotations
import copy
import json
import os
import re
import time
import urllib.error
import urllib.request
from .local_operator_client import ROOT, LIMITS, OperatorError, NoRedirect, _json, proposal_schema, validate_proposal

ENDPOINT='https://generativelanguage.googleapis.com/v1beta/models/'
# Bounded long-document context; transport retains its separate 32 KiB cap.
GEMINI_LIMITS={**LIMITS,'max_input_characters':24000}

class GeminiOperatorClient:
    limits=GEMINI_LIMITS

    def __init__(self):
        self.model_id=os.environ.get('AEGIS_GEMINI_MODEL','gemini-3.5-flash-lite')
        if not re.fullmatch(r'gemini-[a-zA-Z0-9._-]{1,80}',self.model_id):
            raise ValueError('AEGIS_GEMINI_MODEL must be a bounded Gemini model identifier.')
        self.metadata={'id':self.model_id,'provider':'gemini','repository':'Google Gemini API','revision':None,'sha256':None,'quantization':None,'runtime_tag':'generateContent/v1beta'}
        self.settings={'temperature':0,'max_tokens':256,'enable_thinking':False}

    def _key(self):
        key=os.environ.get('GEMINI_API_KEY') or os.environ.get('GOOGLE_API_KEY')
        if not key:
            path=ROOT/'runtime/gemini-api-key.txt'
            try:
                if path.is_file() and path.stat().st_size<=4096:key=path.read_text(encoding='utf-8-sig').strip()
            except OSError:pass
        if not isinstance(key,str) or not key.strip() or len(key)>4096 or any(ch.isspace() for ch in key.strip()):
            raise OperatorError('GEMINI_NOT_CONFIGURED','Configure a Gemini API key on the server before starting this provider.')
        return key.strip()

    def status(self):
        try:self._key();configured=True
        except OperatorError:configured=False
        return {'status':'CONFIGURED' if configured else 'UNAVAILABLE','available':configured,'configured':configured,'source':'gemini_api','provider':'gemini','model':self.metadata,'limits':self.limits,'endpoint_loopback':False,'readiness_verified':False,'privacy':'Only fictional sandbox context is sent to Google. The API key remains server-side.'}

    def _request(self,payload,timeout):
        raw=json.dumps(payload,ensure_ascii=False,allow_nan=False).encode('utf-8')
        if len(raw)>32768:raise OperatorError('MODEL_INPUT_LIMIT','The model context exceeds the bounded request size.')
        request=urllib.request.Request(ENDPOINT+self.model_id+':generateContent',data=raw,headers={'Content-Type':'application/json','x-goog-api-key':self._key()},method='POST')
        try:
            opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
            with opener.open(request,timeout=max(.1,min(float(timeout),30))) as response:
                raw=response.read(65537)
                if len(raw)>65536:raise OperatorError('MODEL_OUTPUT_LIMIT','The model response exceeded the bounded size.')
                return _json(raw.decode('utf-8'))
        except OperatorError:raise
        except urllib.error.HTTPError as exc:
            code='GEMINI_AUTH' if exc.code in (401,403) else 'GEMINI_RATE_LIMIT' if exc.code==429 else 'GEMINI_UNAVAILABLE'
            raise OperatorError(code,f'Gemini rejected the bounded request (HTTP {exc.code}). Check server credentials, quota and model availability.') from None
        except (OSError,ValueError,UnicodeError,RecursionError):
            raise OperatorError('GEMINI_UNAVAILABLE','Gemini is unavailable or returned an invalid response.') from None

    def propose(self,messages,timeout=30):
        """Return a strict proposal or a bounded error for malformed provider output."""
        if not isinstance(messages,list) or not messages or len(messages)>64:raise OperatorError('MODEL_INPUT_LIMIT','The model conversation exceeds its bounded message count.')
        if any(not isinstance(m,dict) or set(m)!={'role','content'} or m['role'] not in {'system','user','assistant'} or not isinstance(m['content'],str) for m in messages):raise OperatorError('MODEL_INPUT_LIMIT','Unsupported model conversation shape.')
        if sum(len(m['content']) for m in messages)>self.limits['max_input_characters']:raise OperatorError('MODEL_INPUT_LIMIT','The model conversation exceeds its character limit.')
        # The transport schema is a documented subset; the authoritative strict
        # registry validator is always applied again to the generated JSON.
        schema=proposal_schema()
        def compatible(value):
            if isinstance(value,list):return [compatible(v) for v in value]
            if not isinstance(value,dict):return value
            out={('anyOf' if k=='oneOf' else k):compatible(v) for k,v in value.items() if k not in {'title','$schema'}}
            if 'const' in out:
                constant=out.pop('const');out['enum']=[constant]
                if 'type' not in out:out['type']='boolean' if isinstance(constant,bool) else 'string'
            return out
        schema=compatible(schema)
        body={'systemInstruction':{'parts':[{'text':'\n'.join(m['content'] for m in messages if m['role']=='system')}]},'contents':[{'role':'model' if m['role']=='assistant' else 'user','parts':[{'text':m['content']}]} for m in messages if m['role']!='system'],'generationConfig':{'temperature':0,'maxOutputTokens':256,'responseMimeType':'application/json','responseJsonSchema':schema}}
        start=time.perf_counter_ns();response=self._request(body,timeout);elapsed=(time.perf_counter_ns()-start)/1e6
        try:
            if not isinstance(response, dict):
                raise ValueError("response")
            candidates = response["candidates"]
            if not isinstance(candidates, list) or len(candidates) != 1:
                raise ValueError("candidates")
            candidate = candidates[0]
            if not isinstance(candidate, dict):
                raise ValueError("candidate")
            if candidate.get("finishReason") != "STOP":
                raise OperatorError("MODEL_TRUNCATED", "Gemini did not finish a bounded JSON proposal.")

            content = candidate["content"]
            if not isinstance(content, dict):
                raise ValueError("content")
            parts = content["parts"]
            if (
                not isinstance(parts, list)
                or len(parts) != 1
                or not isinstance(parts[0], dict)
                or not set(parts[0]).issubset({"text", "thoughtSignature"})
                or not isinstance(parts[0].get("text"), str)
            ):
                raise OperatorError(
                    "MODEL_FORMAT",
                    "Gemini must return one JSON text part without a reasoning trace.",
                )
            if "thoughtSignature" in parts[0] and not isinstance(parts[0]["thoughtSignature"], str):
                raise OperatorError("MODEL_FORMAT", "Gemini returned an invalid opaque signature.")
            proposal = validate_proposal(_json(parts[0]["text"]))

            # Missing usage is valid; a present value must be a JSON object.
            # Provider metadata never changes tool authority or request limits.
            usage = response.get("usageMetadata", {})
            if not isinstance(usage, dict):
                raise ValueError("usageMetadata")
            safe_usage = {}
            for source, target in [
                ("promptTokenCount", "prompt_tokens"),
                ("candidatesTokenCount", "completion_tokens"),
                ("totalTokenCount", "total_tokens"),
            ]:
                value = usage.get(source)
                if type(value) is int and 0 <= value <= 32768:
                    safe_usage[target] = value
            if safe_usage.get("completion_tokens", 0) > 256:
                raise OperatorError("MODEL_OUTPUT_LIMIT", "Gemini exceeded its configured output bound.")
        except OperatorError:
            raise
        except (ValueError, TypeError, KeyError, IndexError, RecursionError):
            raise OperatorError("MODEL_FORMAT", "Gemini returned malformed JSON output.") from None

        return {'proposal':proposal,'latency_ms':elapsed,'usage':safe_usage,'finish_reason':'stop','model_id':self.model_id}
