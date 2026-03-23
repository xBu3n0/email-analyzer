from dataclasses import dataclass
from datetime import datetime, timezone

from app.domain import (
    EmailCategory,
    EmailProcessor,
    EmailQueueMessage,
    EmailSourceType,
    QueueStatus,
    QueuedEmailRequest,
)


@dataclass(slots=True)
class TransientEmailRequestState:
    request_id: str
    email_content: str
    source_type: EmailSourceType
    filename: str | None
    character_count: int
    topic: str
    status: QueueStatus
    internal_prediction: bool | None
    gpt_prediction: bool | None
    category: EmailCategory | None
    title: str | None
    summary: str | None
    suggested_response: str | None
    received_at: datetime
    created_at: datetime


class TransientEmailRequestStore:
    def __init__(self) -> None:
        self._items: dict[str, TransientEmailRequestState] = {}

    def register_pending(
        self,
        *,
        message: EmailQueueMessage,
        queued_request: QueuedEmailRequest,
    ) -> None:
        self._items[message.request_id.value] = TransientEmailRequestState(
            request_id=message.request_id.value,
            email_content=message.email.value,
            source_type=message.source_type,
            filename=message.filename.value if message.filename else None,
            character_count=message.character_count.value,
            topic=queued_request.topic.value,
            status=queued_request.status,
            internal_prediction=None,
            gpt_prediction=None,
            category=None,
            title=None,
            summary=None,
            suggested_response=None,
            received_at=message.received_at,
            created_at=datetime.now(timezone.utc),
        )

    def get(self, request_id: str) -> TransientEmailRequestState | None:
        return self._items.get(request_id)

    def apply_processing_result(
        self,
        *,
        request_id: str,
        processor: EmailProcessor,
        prediction: bool,
        content: str | None = None,
        category: EmailCategory | None = None,
        title: str | None = None,
        summary: str | None = None,
        suggested_response: str | None = None,
    ) -> TransientEmailRequestState | None:
        state = self._items.get(request_id)

        if state is None:
            return None

        if content is not None:
            state.email_content = content

        if processor is EmailProcessor.INTERNAL:
            state.internal_prediction = prediction
        elif processor is EmailProcessor.GPT:
            state.gpt_prediction = prediction
            state.category = category
            state.title = title
            state.summary = summary
            state.suggested_response = suggested_response
        else:
            return None

        state.status = self._resolve_status(state)
        return state

    def mark_failed(self, request_id: str) -> TransientEmailRequestState | None:
        state = self._items.get(request_id)

        if state is None:
            return None

        state.status = QueueStatus.FAILED
        return state

    @staticmethod
    def _resolve_status(state: TransientEmailRequestState) -> QueueStatus:
        if state.status is QueueStatus.FAILED:
            return QueueStatus.FAILED

        has_internal_result = state.internal_prediction is not None
        has_gpt_result = (
            state.gpt_prediction is not None
            and state.summary is not None
            and state.suggested_response is not None
        )

        if has_internal_result and has_gpt_result:
            return QueueStatus.COMPLETED

        if has_internal_result or has_gpt_result:
            return QueueStatus.PROCESSING

        return QueueStatus.PENDING
