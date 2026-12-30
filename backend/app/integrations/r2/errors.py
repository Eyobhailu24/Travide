from botocore.exceptions import (
    ClientError,
    NoCredentialsError,
    PartialCredentialsError,
    ParamValidationError,
)

from app.core.problems import Problem


def storage_problem(error, action):
    """Return safe storage categories without exposing SDK requests or secrets."""
    if isinstance(error, (NoCredentialsError, PartialCredentialsError)):
        return Problem(
            503,
            "storage_credentials_missing",
            "R2 image storage credentials are missing or incomplete. Ask the administrator to check storage setup.",
        )
    if isinstance(error, (ParamValidationError, ValueError)):
        return Problem(
            503,
            "storage_configuration_invalid",
            "R2 image storage settings are invalid. Check the account identifier and bucket name; do not include a folder path.",
        )
    if isinstance(error, ClientError):
        code = error.response.get("Error", {}).get("Code")
        if code == "NoSuchBucket":
            return Problem(
                503,
                "storage_bucket_missing",
                "The configured R2 bucket was not found. Ask the administrator to check the bucket name and account.",
            )
        if code in {
            "InvalidAccessKeyId",
            "SignatureDoesNotMatch",
            "InvalidToken",
            "ExpiredToken",
            "AuthorizationHeaderMalformed",
        }:
            return Problem(
                503,
                "storage_authentication_failed",
                "R2 authentication failed. Ask the administrator to check the S3 access key, secret key, and account identifier.",
            )
        if code in {"AccessDenied", "AllAccessDisabled", "Forbidden", "403"}:
            return Problem(
                503,
                "storage_access_denied",
                "R2 denied image access. Ask the administrator to check object permissions for this bucket.",
            )
        if action == "read" and code in {"NoSuchKey", "NotFound", "404"}:
            return Problem(404, "photo_not_found", "Photo not found.")
        if code in {
            "InvalidArgument",
            "InvalidRequest",
            "BadDigest",
            "InvalidDigest",
            "NotImplemented",
        }:
            return Problem(
                503,
                "storage_request_rejected",
                "R2 rejected the image storage request. Ask the administrator to check storage compatibility and configuration.",
            )
    if isinstance(error, FileNotFoundError) and action == "read":
        return Problem(404, "photo_not_found", "Photo not found.")
    if isinstance(error, OSError) and not isinstance(error, ClientError):
        return Problem(
            503,
            "storage_unavailable",
            "Image storage could not be reached or written. Ask the administrator to check storage access.",
        )
    return Problem(
        503,
        "storage_unavailable",
        "Image storage is temporarily unavailable. Please try again.",
    )
