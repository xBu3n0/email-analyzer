import asyncio
import logging

from app.domain import EmailCategory, EmailProcessor
from app.infrastructure.persistence.email_request_repository import SqlAlchemyEmailRequestRepository
from app.infrastructure.realtime import TransientEmailRequestStore

logger = logging.getLogger(__name__)


class ProcessedEventStateUpdater:
    def __init__(
        self,
        *,
        repository: SqlAlchemyEmailRequestRepository,
        transient_store: TransientEmailRequestStore,
        missing_record_retry_attempts: int,
        missing_record_retry_delay_seconds: float,
    ) -> None:
        self._repository = repository
        self._transient_store = transient_store
        self._missing_record_retry_attempts = missing_record_retry_attempts
        self._missing_record_retry_delay_seconds = missing_record_retry_delay_seconds

    async def apply_processing_result(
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
    ):
        for attempt in range(self._missing_record_retry_attempts):
            record = await self._repository.apply_processing_result(
                request_id=request_id,
                processor=processor,
                prediction=prediction,
                content=content,
                category=category,
                title=title,
                summary=summary,
                suggested_response=suggested_response,
            )

            if record is not None:
                return record

            transient_state = self._transient_store.apply_processing_result(
                request_id=request_id,
                processor=processor,
                prediction=prediction,
                content=content,
                category=category,
                title=title,
                summary=summary,
                suggested_response=suggested_response,
            )

            if transient_state is not None:
                return transient_state

            if attempt < self._missing_record_retry_attempts - 1:
                await asyncio.sleep(self._missing_record_retry_delay_seconds)

        logger.warning(
            "Dropping Kafka result event because request state was not found after retries.",
            extra={"request_id": request_id, "processor": processor},
        )
        return None

    async def mark_failed(self, *, request_id: str):
        for attempt in range(self._missing_record_retry_attempts):
            record = await self._repository.mark_failed(request_id=request_id)

            if record is not None:
                return record

            transient_state = self._transient_store.mark_failed(request_id)

            if transient_state is not None:
                return transient_state

            if attempt < self._missing_record_retry_attempts - 1:
                await asyncio.sleep(self._missing_record_retry_delay_seconds)

        return None
