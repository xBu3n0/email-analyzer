def build_llm_error_payload(exc: Exception) -> tuple[int | None, dict[str, object]]:
    body = getattr(exc, "body", None)
    if isinstance(body, dict):
        return getattr(exc, "status_code", None), body

    return getattr(exc, "status_code", None), {
        "error": {
            "message": str(exc).strip(),
            "type": type(exc).__name__,
            "code": "unknown_error",
        }
    }
