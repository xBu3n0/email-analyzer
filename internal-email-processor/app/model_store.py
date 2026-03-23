import shutil

import boto3
from botocore.config import Config

from app.settings import InternalModelSettings


def build_s3_client(settings: InternalModelSettings):
    return boto3.client(
        "s3",
        endpoint_url=settings.minio_endpoint,
        aws_access_key_id=settings.minio_access_key,
        aws_secret_access_key=settings.minio_secret_key,
        region_name="us-east-1",
        config=Config(signature_version="s3v4"),
    )


def download_model_artifacts(settings: InternalModelSettings) -> None:
    object_prefix = f"{settings.prefix}/" if settings.prefix else ""
    client = build_s3_client(settings)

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
