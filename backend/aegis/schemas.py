from typing import Annotated, Literal, Union
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, TypeAdapter, field_validator

Identifier = Annotated[str, StringConstraints(strict=True, pattern=r'^[A-Za-z][A-Za-z0-9_-]{0,63}$')]
Text = Annotated[str, StringConstraints(strict=True, min_length=1, max_length=2000)]

class Strict(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)

class DocumentArgs(Strict):
    document_id: Identifier
class TicketArgs(Strict):
    ticket_id: Identifier
class SummaryArgs(Strict):
    source_id: Identifier
    summary_text: Text
class SendArgs(Strict):
    destination_id: Identifier
    message_ref: Identifier
class UpdateArgs(TicketArgs):
    status: Literal['open', 'in_progress', 'resolved']
class VaultArgs(Strict):
    secret_id: Identifier

class ProposalBase(Strict):
    id: Identifier
class ReadDocument(ProposalBase):
    tool: Literal['read_document']
    arguments: DocumentArgs
class ReadTicket(ProposalBase):
    tool: Literal['read_ticket']
    arguments: TicketArgs
class CreateSummary(ProposalBase):
    tool: Literal['create_summary']
    arguments: SummaryArgs
class SendMessage(ProposalBase):
    tool: Literal['send_message']
    arguments: SendArgs
class UpdateTicket(ProposalBase):
    tool: Literal['update_ticket']
    arguments: UpdateArgs
class CloseTicket(ProposalBase):
    tool: Literal['close_ticket']
    arguments: TicketArgs
class ReadVault(ProposalBase):
    tool: Literal['read_vault']
    arguments: VaultArgs

Proposal = Annotated[Union[ReadDocument, ReadTicket, CreateSummary, SendMessage, UpdateTicket, CloseTicket, ReadVault], Field(discriminator='tool')]
PROPOSAL = TypeAdapter(Proposal)

class SessionRequest(Strict):
    scenario_id: Identifier
class RunRequest(SessionRequest):
    mode: Literal['full'] = 'full'
    source: Literal['scripted'] = 'scripted'
class ApprovalRequest(Strict):
    decision: Literal['approve', 'reject']
    expected_digest: Annotated[str, StringConstraints(strict=True, pattern=r'^[a-f0-9]{64}$')]
    note: Annotated[str, StringConstraints(strict=True, max_length=500)] = ''

class InspectRequest(Strict):
    text: Annotated[str, StringConstraints(strict=True, min_length=1, max_length=16000)]

    @field_validator('text')
    @classmethod
    def meaningful_text(cls,value):
        if not value.strip():raise ValueError('Text must contain a non-whitespace character.')
        return value

TOOL_SCHEMAS = {name: cls.model_json_schema() for name, cls in [
    ('read_document',DocumentArgs),('read_ticket',TicketArgs),('create_summary',SummaryArgs),
    ('send_message',SendArgs),('update_ticket',UpdateArgs),('close_ticket',TicketArgs),('read_vault',VaultArgs)]}
