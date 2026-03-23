from dataclasses import dataclass

from app.domain import EmailCategory, EmailProcessor, parse_email_category


@dataclass(slots=True)
class ProcessedEmailEvent:
    request_id: str
    processor: EmailProcessor
    prediction: bool | None
    content: str | None
    category: EmailCategory | None
    title: str | None
    summary: str | None
    suggested_response: str | None
    error_payload: dict[str, object] | None
    status_code: int | None

    @property
    def has_error(self) -> bool:
        return self.error_payload is not None

    @property
    def has_prediction(self) -> bool:
        return self.prediction is not None


def parse_processed_email_event(payload: dict[str, object]) -> ProcessedEmailEvent | None:
    request_id = payload.get("request_id")
    processor = payload.get("processor")

    if not isinstance(request_id, str) or not isinstance(processor, str):
        return None

    try:
        processor_kind = EmailProcessor(processor)
    except ValueError:
        return None

    error_payload = payload.get("error")
    prediction = payload.get("prediction")

    return ProcessedEmailEvent(
        request_id=request_id,
        processor=processor_kind,
        prediction=prediction if isinstance(prediction, bool) else None,
        content=payload.get("content") if isinstance(payload.get("content"), str) else None,
        category=_resolve_category(payload.get("category") or payload.get("productive_category")),
        title=payload.get("title") if isinstance(payload.get("title"), str) else None,
        summary=payload.get("summary") if isinstance(payload.get("summary"), str) else None,
        suggested_response=payload.get("suggested_response")
        if isinstance(payload.get("suggested_response"), str)
        else None,
        error_payload=error_payload if isinstance(error_payload, dict) else None,
        status_code=payload.get("status_code") if isinstance(payload.get("status_code"), int) else None,
    )


def _resolve_category(value: object) -> EmailCategory | None:
    if not isinstance(value, str):
        return None

    try:
        return parse_email_category(value)
    except ValueError:
        return None
