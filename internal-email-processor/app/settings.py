import os
from dataclasses import dataclass
from pathlib import Path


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


def configure_runtime() -> None:
    os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
