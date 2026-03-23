import logging
import time

import torch
from botocore.exceptions import (
    ClientError,
    ConnectionClosedError,
    ConnectTimeoutError,
    EndpointConnectionError,
    ReadTimeoutError,
)
from transformers import AutoModelForSequenceClassification, AutoTokenizer

from app.model_store import download_model_artifacts
from app.settings import InternalModelSettings

logger = logging.getLogger(__name__)


class InternalEmailClassifier:
    def __init__(self, settings: InternalModelSettings) -> None:
        self._settings = settings
        self._device = torch.device("cpu")
        self._tokenizer = AutoTokenizer.from_pretrained(
            str(settings.cache_dir),
            local_files_only=True,
        )
        self._model = AutoModelForSequenceClassification.from_pretrained(
            str(settings.cache_dir),
            local_files_only=True,
            use_safetensors=True,
            low_cpu_mem_usage=True,
        )
        self._model.to(self._device)
        self._model.eval()
        self._productive_label_id = resolve_productive_label_id(self._model.config.id2label)

    def predict(self, content: str) -> bool:
        encoded = self._tokenizer(
            content,
            return_tensors="pt",
            truncation=True,
            max_length=self._settings.max_length,
        )
        inputs = {name: tensor.to(self._device) for name, tensor in encoded.items()}

        with torch.inference_mode():
            logits = self._model(**inputs).logits

        prediction_id = int(logits.argmax(dim=-1).item())
        return prediction_id == self._productive_label_id


class MockInternalEmailClassifier:
    def predict(self, content: str) -> bool:
        del content
        return False


def load_classifier(
    settings: InternalModelSettings,
) -> InternalEmailClassifier | MockInternalEmailClassifier:
    last_error: Exception | None = None
    for attempt in range(1, settings.load_max_attempts + 1):
        try:
            download_model_artifacts(settings)
            classifier = InternalEmailClassifier(settings)
            logger.info(
                "Loaded internal model from MinIO.",
                extra={
                    "bucket": settings.bucket,
                    "prefix": settings.prefix,
                    "cache_dir": str(settings.cache_dir),
                },
            )
            return classifier
        except Exception as exc:  # pragma: no cover - depends on runtime services
            last_error = exc
            logger.warning(
                "Failed to load the internal model from MinIO.",
                extra={
                    "attempt": attempt,
                    "max_attempts": settings.load_max_attempts,
                    "bucket": settings.bucket,
                    "prefix": settings.prefix,
                    "endpoint": settings.minio_endpoint,
                },
                exc_info=exc,
            )
            if attempt < settings.load_max_attempts:
                time.sleep(settings.load_retry_seconds)

    if last_error is not None and should_use_mock_classifier(last_error):
        logger.warning(
            "S3 model store is unavailable. Falling back to the mock internal classifier.",
            extra={
                "bucket": settings.bucket,
                "prefix": settings.prefix,
                "endpoint": settings.minio_endpoint,
            },
            exc_info=last_error,
        )
        return MockInternalEmailClassifier()

    raise RuntimeError("Unable to load the internal model from MinIO.") from last_error


def resolve_productive_label_id(id2label: object) -> int:
    if not isinstance(id2label, dict):
        raise RuntimeError("The loaded model does not expose an id2label mapping.")

    for raw_id, raw_label in id2label.items():
        if str(raw_label).strip().lower() == "productive":
            return int(raw_id)

    raise RuntimeError("The loaded model does not contain a 'productive' label.")


def should_use_mock_classifier(exc: Exception) -> bool:
    connectivity_errors = (
        ConnectionClosedError,
        ConnectTimeoutError,
        EndpointConnectionError,
        OSError,
        ReadTimeoutError,
        TimeoutError,
    )
    service_error_codes = {
        "InternalError",
        "RequestTimeout",
        "RequestTimeoutException",
        "ServiceUnavailable",
        "SlowDown",
    }

    current: Exception | None = exc
    while current is not None:
        if isinstance(current, connectivity_errors):
            return True

        if isinstance(current, ClientError):
            error = current.response.get("Error", {})
            if error.get("Code") in service_error_codes:
                return True

        next_error = current.__cause__ or current.__context__
        current = next_error if isinstance(next_error, Exception) else None

    return False
