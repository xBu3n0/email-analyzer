import asyncio
import json
import os
import shutil
import time
from dataclasses import dataclass
from pathlib import Path
import logging

import boto3
import torch
from botocore.config import Config
from transformers import AutoModelForSequenceClassification, AutoTokenizer

from aiokafka import AIOKafkaConsumer, AIOKafkaProducer

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class InternalModelSettings:
    minio_endpoint: str
    minio_access_key: str
    minio_secret_key: str
    bucket: str
    prefix: str
    cache_dir: Path
    max_length: int
    load_max_attempts: int
    load_retry_seconds: float

    @classmethod
    def from_env(cls) -> "InternalModelSettings":
        return cls(
            minio_endpoint=os.environ["INTERNAL_PROCESSOR_MODEL_MINIO_ENDPOINT"].strip(),
            minio_access_key=os.environ["MINIO_ROOT_USER"].strip(),
            minio_secret_key=os.environ["MINIO_ROOT_PASSWORD"].strip(),
            bucket=os.environ["INTERNAL_PROCESSOR_MODEL_BUCKET"].strip(),
            prefix=os.environ.get("INTERNAL_PROCESSOR_MODEL_PREFIX", "").strip().strip("/"),
            cache_dir=Path(
                os.environ.get(
                    "INTERNAL_PROCESSOR_MODEL_CACHE_DIR",
                    "/tmp/internal-email-processor/model",
                )
            ).expanduser(),
            max_length=max(1, int(os.environ.get("INTERNAL_PROCESSOR_MODEL_MAX_LENGTH", "512"))),
            load_max_attempts=max(
                1,
                int(os.environ.get("INTERNAL_PROCESSOR_MODEL_LOAD_MAX_ATTEMPTS", "30")),
            ),
            load_retry_seconds=max(
                0.1,
                float(os.environ.get("INTERNAL_PROCESSOR_MODEL_LOAD_RETRY_SECONDS", "2")),
            ),
        )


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
        self._productive_label_id = _resolve_productive_label_id(self._model.config.id2label)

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


def _resolve_productive_label_id(id2label: object) -> int:
    if not isinstance(id2label, dict):
        raise RuntimeError("The loaded model does not expose an id2label mapping.")

    for raw_id, raw_label in id2label.items():
        if str(raw_label).strip().lower() == "productive":
            return int(raw_id)

    raise RuntimeError("The loaded model does not contain a 'productive' label.")


def _build_s3_client(settings: InternalModelSettings):
    return boto3.client(
        "s3",
        endpoint_url=settings.minio_endpoint,
        aws_access_key_id=settings.minio_access_key,
        aws_secret_access_key=settings.minio_secret_key,
        region_name="us-east-1",
        config=Config(signature_version="s3v4"),
    )


def _download_model_artifacts(settings: InternalModelSettings) -> None:
    object_prefix = f"{settings.prefix}/" if settings.prefix else ""
    client = _build_s3_client(settings)

    if settings.cache_dir.exists():
        shutil.rmtree(settings.cache_dir)
    settings.cache_dir.mkdir(parents=True, exist_ok=True)

    downloaded_files = 0
    paginator = client.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=settings.bucket, Prefix=object_prefix):
        for item in page.get("Contents", []):
            object_name = item.get("Key")
            if not isinstance(object_name, str) or object_name.endswith("/"):
                continue

            relative_name = (
                object_name[len(object_prefix) :]
                if object_prefix and object_name.startswith(object_prefix)
                else object_name
            )
            target_path = settings.cache_dir / relative_name
            target_path.parent.mkdir(parents=True, exist_ok=True)
            client.download_file(settings.bucket, object_name, str(target_path))
            downloaded_files += 1

    if downloaded_files == 0:
        location = f"{settings.bucket}/{object_prefix}".rstrip("/")
        raise RuntimeError(f"No model artifacts were found in MinIO at '{location}'.")


def _load_classifier(settings: InternalModelSettings) -> InternalEmailClassifier:
    last_error: Exception | None = None
    for attempt in range(1, settings.load_max_attempts + 1):
        try:
            _download_model_artifacts(settings)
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

    raise RuntimeError("Unable to load the internal model from MinIO.") from last_error


def _build_internal_error_payload(exc: Exception) -> dict[str, object]:
    return {
        "error": {
            "message": str(exc).strip() or "Internal model inference failed.",
            "type": type(exc).__name__,
            "code": "internal_model_inference_failed",
        }
    }


async def main() -> None:
    settings = InternalModelSettings.from_env()
    classifier = await asyncio.to_thread(_load_classifier, settings)
    consumer = AIOKafkaConsumer(
        os.environ["KAFKA_EMAIL_REQUEST_TOPIC"],
        bootstrap_servers=os.environ["KAFKA_BOOTSTRAP_SERVERS"],
        group_id=os.environ["INTERNAL_PROCESSOR_CONSUMER_GROUP"],
        auto_offset_reset="earliest",
        value_deserializer=lambda value: json.loads(value.decode("utf-8")),
    )
    producer = AIOKafkaProducer(
        bootstrap_servers=os.environ["KAFKA_BOOTSTRAP_SERVERS"],
        value_serializer=lambda payload: json.dumps(payload).encode("utf-8"),
    )

    await consumer.start()
    await producer.start()

    try:
        async for message in consumer:
            payload = message.value
            content = payload.get("content")
            request_id = payload.get("request_id")

            if not isinstance(content, str) or not isinstance(request_id, str):
                continue

            try:
                prediction = await asyncio.to_thread(classifier.predict, content)
            except Exception as exc:  # pragma: no cover - depends on runtime failures
                logger.exception(
                    "Failed to run internal model inference.",
                    extra={"request_id": request_id},
                )
                await producer.send_and_wait(
                    os.environ["KAFKA_INTERNAL_RESULT_TOPIC"],
                    {
                        "request_id": request_id,
                        "processor": "internal",
                        "error": _build_internal_error_payload(exc),
                    },
                )
                continue

            await producer.send_and_wait(
                os.environ["KAFKA_INTERNAL_RESULT_TOPIC"],
                {
                    "request_id": request_id,
                    "processor": "internal",
                    "prediction": prediction,
                },
            )
    finally:
        await consumer.stop()
        await producer.stop()


if __name__ == "__main__":
    asyncio.run(main())
