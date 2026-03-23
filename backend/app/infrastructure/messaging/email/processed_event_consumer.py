import asyncio
import json
import logging

from aiokafka import AIOKafkaConsumer

from app.domain import QueueStatus
from app.infrastructure.messaging.email.processed_event_failures import (
    format_processor_failure,
)
from app.infrastructure.messaging.email.processed_event_payload import (
    ProcessedEmailEvent,
    parse_processed_email_event,
)
from app.infrastructure.messaging.email.processed_event_state_updater import (
    ProcessedEventStateUpdater,
)
from app.infrastructure.persistence.email_request_repository import (
    SqlAlchemyEmailRequestRepository,
)
from app.infrastructure.realtime import (
    ProcessorFailureStore,
    build_error_event,
    RequestStreamHub,
    TransientEmailRequestStore,
    build_processor_status_event,
    build_result_event,
    build_status_event,
)

logger = logging.getLogger(__name__)


class KafkaProcessedEventConsumer:
    def __init__(
        self,
        *,
        bootstrap_servers: str,
        group_id: str,
        internal_result_topic: str,
        gpt_result_topic: str,
        repository: SqlAlchemyEmailRequestRepository,
        transient_store: TransientEmailRequestStore,
        failure_store: ProcessorFailureStore,
        stream_hub: RequestStreamHub,
        missing_record_retry_attempts: int = 10,
        missing_record_retry_delay_seconds: float = 0.5,
    ) -> None:
        self._failure_store = failure_store
        self._stream_hub = stream_hub
        self._state_updater = ProcessedEventStateUpdater(
            repository=repository,
            transient_store=transient_store,
            missing_record_retry_attempts=missing_record_retry_attempts,
            missing_record_retry_delay_seconds=missing_record_retry_delay_seconds,
        )
        self._consumer = AIOKafkaConsumer(
            internal_result_topic,
            gpt_result_topic,
            bootstrap_servers=bootstrap_servers,
            group_id=group_id,
            auto_offset_reset="earliest",
            value_deserializer=lambda value: json.loads(value.decode("utf-8")),
        )
        self._task: asyncio.Task[None] | None = None

    async def start(self) -> None:
        await self._consumer.start()
        self._task = asyncio.create_task(self._consume_loop())

    async def stop(self) -> None:
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass

        await self._consumer.stop()

    async def _consume_loop(self) -> None:
        try:
            async for message in self._consumer:
                try:
                    await self._handle_message(message.value)
                except Exception:  # pragma: no cover - depends on runtime failures
                    logger.exception("Failed to process Kafka result event.")
        except asyncio.CancelledError:
            raise

    async def _handle_message(self, payload: dict[str, object]) -> None:
        event = parse_processed_email_event(payload)
        if event is None:
            return

        if event.has_error:
            await self._handle_processor_failure(event)
            return

        if not event.has_prediction:
            return

        await self._handle_processing_result(event)

    async def _handle_processor_failure(self, event: ProcessedEmailEvent) -> None:
        formatted_error = format_processor_failure(
            processor=event.processor,
            error_payload=event.error_payload or {},
            status_code=event.status_code,
        )
        failure = self._failure_store.register(
            request_id=event.request_id,
            processor=event.processor,
            detail=formatted_error,
        )
        failed_record = await self._state_updater.mark_failed(request_id=event.request_id)
        if failed_record is not None:
            await self._stream_hub.broadcast(
                event.request_id,
                build_status_event(
                    request_id=event.request_id,
                    status=failed_record.status,
                    message="Analysis failed.",
                ),
            )
        await self._stream_hub.broadcast(
            event.request_id,
            build_error_event(
                request_id=event.request_id,
                detail=failure.detail,
                code="processor_failed",
                processor=failure.processor,
            ),
        )

    async def _handle_processing_result(self, event: ProcessedEmailEvent) -> None:
        record = await self._state_updater.apply_processing_result(
            request_id=event.request_id,
            processor=event.processor,
            prediction=event.prediction if event.prediction is not None else False,
            content=event.content,
            category=event.category,
            title=event.title,
            summary=event.summary,
            suggested_response=event.suggested_response,
        )

        if record is None:
            return

        await self._stream_hub.broadcast(
            event.request_id,
            build_processor_status_event(record=record, processor=event.processor),
        )

        if record.status is QueueStatus.COMPLETED:
            await self._stream_hub.broadcast(
                event.request_id,
                build_result_event(record),
            )
