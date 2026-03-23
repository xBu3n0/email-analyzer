from app.domain import EmailProcessor


def format_processor_failure(
    *,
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
