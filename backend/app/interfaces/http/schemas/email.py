from pydantic import BaseModel, Field

from app.application.use_cases.email import EmailRequestHistoryPage
from app.domain import (
    AnalysisProvider,
    NonProductiveCategory,
    ProductiveCategory,
    QueueStatus,
    QueuedEmailRequest,
    parse_email_category,
)
from app.domain.entities import EmailSourceType
from app.infrastructure.persistence.models import EmailRequestRecordModel


class QueueRawEmailRequest(BaseModel):
    email: str = Field(..., description="Raw email content to enqueue for downstream processing.")
    persist_result: bool = Field(
        True,
        description="Whether the analysis request should be stored in the database and appear in history.",
    )


class QueueEmailRequestResponse(BaseModel):
    request_id: str
    topic: str
    source_type: EmailSourceType
    character_count: int
    status: QueueStatus
    filename: str | None = None

    @classmethod
    def from_entity(cls, queued_email_request: QueuedEmailRequest) -> "QueueEmailRequestResponse":
        return cls(
            request_id=queued_email_request.request_id.value,
            topic=queued_email_request.topic.value,
            source_type=queued_email_request.source_type,
            character_count=queued_email_request.character_count.value,
            status=queued_email_request.status,
            filename=queued_email_request.filename.value if queued_email_request.filename else None,
        )


class EmailRequestHistoryItemResponse(BaseModel):
    request_id: str
    created_at: str
    topic: str
    status: QueueStatus
    source_type: EmailSourceType
    filename: str | None = None
    character_count: int
    internal_prediction: bool | None = None
    gpt_prediction: bool | None = None
    productive: bool | None = None
    category: ProductiveCategory | NonProductiveCategory | None = None
    provider: AnalysisProvider | None = None
    title: str | None = None
    email_content: str
    extracted_text_preview: str
    summary: str | None = None
    suggested_response: str | None = None

    @classmethod
    def from_record(cls, record: EmailRequestRecordModel) -> "EmailRequestHistoryItemResponse":
        return cls(
            request_id=record.request_id,
            created_at=record.created_at.isoformat(),
            topic=record.topic,
            status=record.status,
            source_type=record.source_type,
            filename=record.filename,
            character_count=record.character_count,
            internal_prediction=record.internal_prediction,
            gpt_prediction=record.gpt_prediction,
            productive=_resolve_productive(record),
            category=_resolve_category(record.category),
            provider=_resolve_provider(record),
            title=record.title,
            email_content=record.email_content,
            extracted_text_preview=record.email_content[:400],
            summary=record.summary,
            suggested_response=record.suggested_response,
        )


class EmailRequestHistoryPageResponse(BaseModel):
    items: list[EmailRequestHistoryItemResponse]
    page: int
    page_size: int
    total_items: int
    total_pages: int
    summary: dict[str, dict[str, int]]

    @classmethod
    def from_entity(cls, history_page: EmailRequestHistoryPage) -> "EmailRequestHistoryPageResponse":
        return cls(
            items=[EmailRequestHistoryItemResponse.from_record(item) for item in history_page.items],
            page=history_page.page,
            page_size=history_page.page_size,
            total_items=history_page.total_items,
            total_pages=history_page.total_pages,
            summary={
                "classification_counts": history_page.classification_counts,
                "category_counts": history_page.category_counts,
            },
        )


def _resolve_productive(record: EmailRequestRecordModel) -> bool | None:
    if record.gpt_prediction is not None:
        return record.gpt_prediction

    if record.internal_prediction is not None:
        return record.internal_prediction

    return None


def _resolve_provider(record: EmailRequestRecordModel) -> AnalysisProvider | None:
    has_internal = record.internal_prediction is not None
    has_gpt = record.gpt_prediction is not None

    if has_internal and has_gpt:
        return AnalysisProvider.INTERNAL_GPT

    if has_gpt:
        return AnalysisProvider.GPT

    if has_internal:
        return AnalysisProvider.INTERNAL

    return None


def _resolve_category(value: str | None) -> ProductiveCategory | NonProductiveCategory | None:
    if value is None:
        return None

    try:
        return parse_email_category(value)
    except ValueError:
        return None
