from dataclasses import dataclass
from datetime import datetime, timezone

from app.domain import EmailProcessor


@dataclass(slots=True)
class ProcessorFailure:
    request_id: str
    processor: EmailProcessor
    detail: str
    occurred_at: datetime


class ProcessorFailureStore:
    def __init__(self) -> None:
        self._items: dict[str, dict[EmailProcessor, ProcessorFailure]] = {}

    def register(
        self,
        *,
        request_id: str,
        processor: EmailProcessor,
        detail: str,
    ) -> ProcessorFailure:
        failure = ProcessorFailure(
            request_id=request_id,
            processor=processor,
            detail=detail,
            occurred_at=datetime.now(timezone.utc),
        )
        self._items.setdefault(request_id, {})[processor] = failure
        return failure

    def list_for_request(self, request_id: str) -> list[ProcessorFailure]:
        failures = self._items.get(request_id, {})
        return list(failures.values())
