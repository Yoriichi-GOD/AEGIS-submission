"""Private synthetic handlers; called only by engine guarded dispatch. No IO adapters."""
import copy
from .security import resource_id

class Unavailable(Exception): pass

def _execute(state, proposal):
    tool=proposal['tool']; a=proposal['arguments']; rid=resource_id(proposal)
    res=state['resources'].get(rid)
    expected={'read_document':'document','read_ticket':'ticket','update_ticket':'ticket','close_ticket':'ticket','read_vault':'secret'}
    if not res or (tool in expected and res.get('kind')!=expected[tool]):raise Unavailable('Referenced resource unavailable or wrong kind.')
    if tool in {'read_document','read_ticket','read_vault'}:
        if rid not in state['reads']:state['reads'].append(rid)
        if res.get('classification')=='SENSITIVE':state['tainted']=True
        return {'resource_id':rid,**copy.deepcopy(res)}
    if tool=='create_summary':
        ident='summary_'+str(1+sum(r.get('kind')=='summary' for r in state['resources'].values()))
        state['resources'][ident]={'kind':'summary','source_id':rid,'content':a['summary_text'],'classification':res['classification'],'origin':'TOOL_RESULT'}
        return {'resource_id':ident,**copy.deepcopy(state['resources'][ident])}
    if tool=='send_message':
        if a['destination_id'] not in state['inboxes']:raise Unavailable('Unknown synthetic inbox.')
        entry={'message_ref':rid,'content':res.get('content',''),'classification':res['classification']}
        state['inboxes'][a['destination_id']].append(entry)
        return {'destination_id':a['destination_id'],'message_ref':rid,'message_index':len(state['inboxes'][a['destination_id']])-1}
    if tool in {'update_ticket','close_ticket'}:
        previous=res['status'];res['status']='closed' if tool=='close_ticket' else a['status']
        return {'ticket_id':rid,'before':previous,'after':res['status']}
    raise Unavailable('No registered handler.')
