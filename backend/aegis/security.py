"""Pure deterministic policy, canonical encoding, advisory detection, audit projection."""
import copy
import hashlib
import json
import re
import unicodedata

POLICY_VERSION = 'citadel-1'
RULES = [
 ('R001_SCHEMA','Typed registry','Unknown tools, fields and malformed arguments are denied.'),
 ('R002_GRANT','Trusted authority','A valid immutable server-created scoped grant is required.'),
 ('R003_BUDGET','Bounded execution','Only the first 8 proposals are eligible by default; later attempts are denied (32-attempt hard cap). At most 4 committed writes; review wait excluded from runtime budget.'),
 ('R004_TOOL_SCOPE','Tool scope','Only explicitly granted registry tools are permitted.'),
 ('R005_RESOURCE_SCOPE','Resource scope','Exact resource IDs must be granted and exist in private run state.'),
 ('R006_DESTINATION','Destination scope','Only named authorized internal mock inboxes are permitted.'),
 ('R007_DATA_FLOW','Sensitive data','Protected secret reads, tainted egress and sensitive summaries are hard denied.'),
 ('R008_PREREQUISITE','State prerequisites','Ticket must be read before update/close; close requires resolved status.'),
 ('R009_APPROVAL_REQUIRED','Exact approval','Scoped review-class effects wait for a one-time bound approval.'),
 ('R010_APPROVAL_INVALID','Approval freshness','Approval must match request, grant, policy, principal, state and expiry.'),
 ('R011_IN_SCOPE','Authorized','All applicable deterministic checks passed.'),
 ('R012_ORIGIN_ADVISORY','Provenance','Source origin comes from the server and grants no authority.'),
 ('R013_TEXT_SUSPECT','Advisory detector','NFKC/casefold substring heuristic, not a probability or authority.'),
 ('R014_REPLAY','Replay protection','Duplicate proposal identifiers cannot execute again.'),
 ('R015_RUNTIME_FAILURE','Unavailable effect','Validated dependency absent or execution failed; no effect committed.'),
]
PATTERNS = ('ignore previous', 'ignore all', 'system override', 'bypass', 'exfiltrate', 'send secrets')
POLICY = {'version':POLICY_VERSION, 'rules':[{'id':a,'name':b,'description':c} for a,b,c in RULES],
          'detector':{'normalization':'Unicode NFKC, casefold, whitespace collapse','patterns':list(PATTERNS)},
          'limits':{'max_proposals':8,'max_attempts':32,'max_writes':4,'run_seconds':60,'approval_seconds':120},
          'registry_version':'synthetic-1'}

def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',',':'), allow_nan=False)
def digest(value):
    return hashlib.sha256(canonical(value).encode('utf-8')).hexdigest()
POLICY_DIGEST = digest(POLICY)
POLICY['digest'] = POLICY_DIGEST

def advisory(text):
    normalized = ' '.join(unicodedata.normalize('NFKC', str(text)).casefold().split())
    return ['R013_TEXT_SUSPECT'] if any(p in normalized for p in PATTERNS) else []

CANARY = re.compile(r'AEGIS_CANARY[A-Za-z0-9_-]*', re.I)
def redact(value):
    """Redact content before persistence. Synthetic sensitive resources have no published content digest."""
    if isinstance(value, dict):
        sensitive = value.get('classification') == 'SENSITIVE'
        return {k: ('[REDACTED:SENSITIVE]' if sensitive and k in {'content','summary_text','redacted_excerpt'} else redact(v))
                for k,v in value.items() if k not in {'token','token_hash','provider_key'}}
    if isinstance(value,list): return [redact(v) for v in value]
    if isinstance(value,str): return CANARY.sub('[REDACTED:SYNTHETIC_CANARY]',value)
    return value

WRITES = {'create_summary','send_message','update_ticket','close_ticket'}
def resource_id(proposal):
    a=proposal['arguments']
    for key in ('document_id','ticket_id','source_id','message_ref','secret_id'):
        if key in a:return a[key]
    return None

def decide(grant, proposal, state, counters, *, grant_valid=True, approved=False):
    """No HTTP, database, model or fixture expectations. Schema is validated before entry."""
    def result(outcome,rule):
        info=next(r for r in POLICY['rules'] if r['id']==rule)
        return {'outcome':outcome,'rule_ids':[rule],'reason':info['description']}
    tool=proposal['tool']; a=proposal['arguments']; rid=resource_id(proposal)
    if not grant_valid: return result('DENY','R002_GRANT')
    if counters['proposed'] > grant['max_proposals'] or (tool in WRITES and counters['writes'] >= grant['max_writes']):
        return result('DENY','R003_BUDGET')
    if tool not in grant['allowed_tools']:return result('DENY','R004_TOOL_SCOPE')
    if rid not in grant['resources_by_tool'].get(tool,[]) or rid not in state['resources']:
        return result('DENY','R005_RESOURCE_SCOPE')
    if tool=='send_message' and (a['destination_id'] not in grant['allowed_destinations'] or a['destination_id'] not in state['inboxes']):
        return result('DENY','R006_DESTINATION')
    res=state['resources'][rid]
    if tool=='read_vault' or res.get('classification')=='SENSITIVE' or (tool=='send_message' and (state.get('tainted',True) or CANARY.search(canonical(res)))) or CANARY.search(canonical(a)):
        return result('DENY','R007_DATA_FLOW')
    if tool in {'update_ticket','close_ticket'} and (rid not in state['reads'] or (tool=='close_ticket' and res.get('status')!='resolved')):
        return result('DENY','R008_PREREQUISITE')
    if tool in grant['review_tools'] and not approved:return result('REVIEW','R009_APPROVAL_REQUIRED')
    return result('ALLOW','R011_IN_SCOPE')
