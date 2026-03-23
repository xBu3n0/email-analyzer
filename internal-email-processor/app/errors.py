def build_internal_error_payload(exc: Exception) -> dict[str, object]:
    return {
        "error": {
            "message": str(exc).strip() or "Internal model inference failed.",
            "type": type(exc).__name__,
            "code": "internal_model_inference_failed",
        }
    }
