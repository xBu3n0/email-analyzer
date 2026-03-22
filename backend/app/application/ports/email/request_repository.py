from typing import Protocol

from app.domain import EmailProcessor, EmailQueueMessage, ProductiveCategory, QueuedEmailRequest
from app.infrastructure.persistence.models import EmailRequestRecordModel


class EmailRequestRepository(Protocol):
    async def save(
        self,
        *,
        message: EmailQueueMessage,
        queued_request: QueuedEmailRequest,
    ) -> None: ...

    async def get_by_request_id(self, request_id: str) -> EmailRequestRecordModel | None: ...

    async def list_history(
        self,
        *,
        page: int,
        page_size: int,
    ) -> tuple[list[EmailRequestRecordModel], int]: ...

    async def delete_by_request_id(self, request_id: str) -> bool: ...

    async def apply_processing_result(
        self,
        *,
        request_id: str,
        processor: EmailProcessor,
        prediction: bool,
        content: str | None = None,
        productive_category: ProductiveCategory | None = None,
        summary: str | None = None,
        suggested_response: str | None = None,
    ) -> EmailRequestRecordModel | None: ...

    async def mark_failed(self, *, request_id: str) -> EmailRequestRecordModel | None: ...
