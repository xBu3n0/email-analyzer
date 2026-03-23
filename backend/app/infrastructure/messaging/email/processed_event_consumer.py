import asyncio
import json
import logging

from aiokafka import AIOKafkaConsumer

from app.domain import EmailCategory, EmailProcessor, QueueStatus, parse_email_category
from app.infrastructure.persistence.email_request_repository import SqlAlchemyEmailRequestRepository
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
        self._repository = repository
        self._transient_store = transient_store
        self._failure_store = failure_store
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

        if not isinstance(request_id, str) or not isinstance(processor, str):
            return

        try:
            processor_kind = EmailProcessor(processor)
        except ValueError:
            return

        error_payload = payload.get("error")
        status_code = payload.get("status_code")
        if isinstance(error_payload, dict):
            formatted_error = _format_processor_failure(
                processor_kind,
                error_payload,
                status_code if isinstance(status_code, int) else None,
            )
            failure = self._failure_store.register(
                request_id=request_id,
                processor=processor_kind,
                detail=formatted_error,
            )
            failed_record = await self._mark_failed_with_retry(request_id=request_id)
            if failed_record is not None:
                await self._stream_hub.broadcast(
                    request_id,
                    build_status_event(
                        request_id=request_id,
                        status=failed_record.status,
                        message="Analysis failed.",
                    ),
                )
            await self._stream_hub.broadcast(
                request_id,
                build_error_event(
                    request_id=request_id,
                    detail=failure.detail,
                    code="processor_failed",
                    processor=failure.processor,
                ),
            )
            return

        prediction = payload.get("prediction")
        if not isinstance(prediction, bool):
            return

        record = await self._apply_processing_result_with_retry(
            request_id=request_id,
            processor=processor_kind,
            prediction=prediction,
            content=payload.get("content") if isinstance(payload.get("content"), str) else None,
            category=_resolve_category(payload.get("category") or payload.get("productive_category")),
            title=payload.get("title") if isinstance(payload.get("title"), str) else None,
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

    async def _mark_failed_with_retry(self, *, request_id: str):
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


def _resolve_category(value: object) -> EmailCategory | None:
    if not isinstance(value, str):
        return None

    try:
        return parse_email_category(value)
    except ValueError:
        return None


def _format_processor_failure(
    processor: EmailProcessor,
    error_payload: dict[str, object],
    status_code: int | None,
) -> str:
    nested_error = error_payload.get("error")
    detail = nested_error if isinstance(nested_error, dict) else error_payload
    message = str(detail.get("message") or "Unknown processor error.").strip()
    error_type = str(detail.get("type") or "unknown_error").strip()
    error_code = str(detail.get("code") or "unknown_error").strip()
    parts = [f"The {processor.value} processor failed"]

    if status_code is not None:
        parts.append(f"status {status_code}")

    parts.extend([error_type, error_code, message])
    return " | ".join(parts)
