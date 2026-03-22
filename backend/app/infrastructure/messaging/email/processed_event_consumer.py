import asyncio
import json
import logging

from aiokafka import AIOKafkaConsumer

from app.domain import EmailProcessor, ProductiveCategory, QueueStatus
from app.infrastructure.persistence.email_request_repository import SqlAlchemyEmailRequestRepository
from app.infrastructure.realtime import (
    RequestStreamHub,
    TransientEmailRequestStore,
    build_processor_status_event,
    build_result_event,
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
        stream_hub: RequestStreamHub,
        missing_record_retry_attempts: int = 10,
        missing_record_retry_delay_seconds: float = 0.5,
    ) -> None:
        self._repository = repository
        self._transient_store = transient_store
        self._stream_hub = stream_hub
        self._missing_record_retry_attempts = missing_record_retry_attempts
        self._missing_record_retry_delay_seconds = missing_record_retry_delay_seconds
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
        request_id = payload.get("request_id")
        processor = payload.get("processor")
        prediction = payload.get("prediction")

        if not isinstance(request_id, str) or not isinstance(processor, str) or not isinstance(prediction, bool):
            return

        try:
            processor_kind = EmailProcessor(processor)
        except ValueError:
            return

        record = await self._apply_processing_result_with_retry(
            request_id=request_id,
            processor=processor_kind,
            prediction=prediction,
            content=payload.get("content") if isinstance(payload.get("content"), str) else None,
            productive_category=_resolve_productive_category(payload.get("productive_category")),
            summary=payload.get("summary") if isinstance(payload.get("summary"), str) else None,
            suggested_response=payload.get("suggested_response")
            if isinstance(payload.get("suggested_response"), str)
            else None,
        )

        if record is None:
            return

        await self._stream_hub.broadcast(
            request_id,
            build_processor_status_event(record=record, processor=processor_kind),
        )

        if record.status is QueueStatus.COMPLETED:
            await self._stream_hub.broadcast(
                request_id,
                build_result_event(record),
            )

    async def _apply_processing_result_with_retry(
        self,
        *,
        request_id: str,
        processor: EmailProcessor,
        prediction: bool,
        content: str | None = None,
        productive_category: ProductiveCategory | None = None,
        summary: str | None = None,
        suggested_response: str | None = None,
    ):
        for attempt in range(self._missing_record_retry_attempts):
            record = await self._repository.apply_processing_result(
                request_id=request_id,
                processor=processor,
                prediction=prediction,
                content=content,
                productive_category=productive_category,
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
                productive_category=productive_category,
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


def _resolve_productive_category(value: object) -> ProductiveCategory | None:
    if not isinstance(value, str):
        return None

    try:
        return ProductiveCategory(value)
    except ValueError:
        return None
