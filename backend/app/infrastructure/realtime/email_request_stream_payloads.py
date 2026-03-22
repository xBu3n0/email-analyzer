from datetime import datetime, timezone

from app.infrastructure.persistence.models import EmailRequestRecordModel
from app.infrastructure.realtime.transient_email_request_store import (
    TransientEmailRequestState,
)


def build_status_event(
    *,
    request_id: str,
    status: str,
    message: str | None = None,
) -> dict[str, object | None]:
    return {
        "type": "status",
        "request_id": request_id,
        "status": status,
        "message": message,
    }


def build_processor_status_event(
    *,
    record: EmailRequestRecordModel | TransientEmailRequestState,
    processor: str,
) -> dict[str, object | None]:
    return build_status_event(
        request_id=record.request_id,
        status=record.status,
        message=f"{processor} processor finished.",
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
        "source_type": record.source_type,
        "filename": record.filename,
        "character_count": record.character_count,
        "productive": productive,
        "score": score,
        "internal_prediction": record.internal_prediction,
        "gpt_prediction": record.gpt_prediction,
        "productive_category": record.productive_category,
        "summary": record.summary or "Processing completed.",
        "suggested_response": record.suggested_response or "",
        "provider": "internal+gpt",
        "extracted_text_preview": record.email_content[:400],
    }


def _to_iso(value: datetime | None) -> str:
    return value.isoformat() if value else datetime.now(timezone.utc).isoformat()
