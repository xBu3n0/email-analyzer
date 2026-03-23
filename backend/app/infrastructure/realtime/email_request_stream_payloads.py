from datetime import datetime, timezone

from app.domain import AnalysisProvider, EmailProcessor, QueueStatus
from app.infrastructure.persistence.models import EmailRequestRecordModel
from app.infrastructure.realtime.transient_email_request_store import (
    TransientEmailRequestState,
)


def build_status_event(
    *,
    request_id: str,
    status: QueueStatus,
    message: str | None = None,
) -> dict[str, object | None]:
    return {
        "type": "status",
        "request_id": request_id,
        "status": str(status),
        "message": message,
    }


def build_error_event(
    *,
    request_id: str,
    detail: str,
    code: str | None = None,
    processor: EmailProcessor | None = None,
) -> dict[str, object | None]:
    return {
        "type": "error",
        "request_id": request_id,
        "detail": detail,
        "code": code,
        "processor": processor.value if processor else None,
    }


def build_processor_status_event(
    *,
    record: EmailRequestRecordModel | TransientEmailRequestState,
    processor: EmailProcessor,
) -> dict[str, object | None]:
    return build_status_event(
        request_id=record.request_id,
        status=record.status,
        message=f"{processor.value} processor finished.",
    )


def build_result_event(
    record: EmailRequestRecordModel | TransientEmailRequestState,
) -> dict[str, object | None]:
    predictions = [
        value for value in (record.internal_prediction, record.gpt_prediction) if value is not None
    ]
    productive = bool(
        record.gpt_prediction if record.gpt_prediction is not None else record.internal_prediction
    )
    score = sum(int(value) for value in predictions) / len(predictions) if predictions else 0.0

    return {
        "type": "result",
        "request_id": record.request_id,
        "created_at": _to_iso(record.created_at),
        "source_type": record.source_type.value,
        "filename": record.filename,
        "character_count": record.character_count,
        "productive": productive,
        "score": score,
        "internal_prediction": record.internal_prediction,
        "gpt_prediction": record.gpt_prediction,
        "category": _serialize_category(record.category),
        "title": record.title,
        "summary": record.summary or "Processing completed.",
        "suggested_response": record.suggested_response or "",
        "provider": _resolve_provider(record).value,
        "extracted_text_preview": record.email_content[:400],
    }


def _to_iso(value: datetime | None) -> str:
    return value.isoformat() if value else datetime.now(timezone.utc).isoformat()


def _resolve_provider(
    record: EmailRequestRecordModel | TransientEmailRequestState,
) -> AnalysisProvider:
    has_internal = record.internal_prediction is not None
    has_gpt = record.gpt_prediction is not None

    if has_internal and has_gpt:
        return AnalysisProvider.INTERNAL_GPT

    if has_gpt:
        return AnalysisProvider.GPT

    return AnalysisProvider.INTERNAL


def _serialize_category(value: object) -> str | None:
    if value is None:
        return None

    return value.value if hasattr(value, "value") else str(value)
