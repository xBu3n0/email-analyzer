from typing import Protocol

from app.domain import EmailQueueMessage, QueuedEmailRequest


class EmailRequestRuntimeStore(Protocol):
    def register_pending(
        self,
        *,
        message: EmailQueueMessage,
        queued_request: QueuedEmailRequest,
    ) -> None: ...
