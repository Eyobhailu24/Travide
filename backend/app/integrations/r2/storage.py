from functools import lru_cache

import boto3

from app.core.config import settings


@lru_cache
def r2_client():
    config = settings()
    return boto3.client(
        "s3", endpoint_url=f"https://{config.r2_account_id}.r2.cloudflarestorage.com",
        aws_access_key_id=config.r2_access_key_id, aws_secret_access_key=config.r2_secret_access_key,
        region_name="auto",
    )


def save_photo(key: str, contents: bytes) -> None:
    config = settings()
    if config.r2_bucket:
        r2_client().put_object(Bucket=config.r2_bucket, Key=key, Body=contents, ContentType="image/jpeg")
        return
    directory = config.media_directory
    directory.mkdir(parents=True, exist_ok=True)
    (directory / key).write_bytes(contents)


def read_photo(key: str) -> bytes:
    config = settings()
    if config.r2_bucket:
        with r2_client().get_object(Bucket=config.r2_bucket, Key=key)["Body"] as item:
            return item.read()
    return (config.media_directory / key).read_bytes()


def remove_photo(key: str) -> None:
    config = settings()
    if config.r2_bucket:
        r2_client().delete_object(Bucket=config.r2_bucket, Key=key)
    else:
        (config.media_directory / key).unlink(missing_ok=True)
