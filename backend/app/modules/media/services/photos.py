from io import BytesIO
from uuid import uuid4

from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.core.problems import Problem
from app.integrations.r2.storage import remove_photo, save_photo
from app.modules.media.models import TerminalPhoto

MAX_PHOTO_BYTES = 3_000_000


def encode_photo(data: bytes) -> bytes:
    if len(data) > MAX_PHOTO_BYTES:
        raise Problem(413, "photo_too_large", "Use a photo no larger than 3 MB.")
    try:
        with Image.open(BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as source:
            if source.width * source.height > 24_000_000 or min(source.size) < 200:
                raise Problem(
                    422,
                    "photo_dimensions",
                    "Use a clear photo at least 200 px on each side.",
                )
            normalized = ImageOps.exif_transpose(source).convert("RGB")
            normalized.thumbnail((1600, 1600))
            output = BytesIO()
            normalized.save(output, format="JPEG", quality=83, optimize=True)
            contents = output.getvalue()
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
        raise Problem(
            422, "invalid_photo", "Use a valid JPEG, PNG, or WebP photo."
        ) from None
    if len(contents) > MAX_PHOTO_BYTES:
        raise Problem(413, "photo_too_large", "Use a photo no larger than 3 MB.")
    return contents


def create_photo(db: Session, owner_id: str, data: bytes) -> TerminalPhoto:
    photo_id = str(uuid4())
    key = f"{photo_id}.jpg"
    contents = encode_photo(data)
    save_photo(key, contents)
    photo = TerminalPhoto(
        id=photo_id, owner_id=owner_id, storage_key=key, size_bytes=len(contents)
    )
    db.add(photo)
    try:
        db.commit()
    except Exception as error:
        db.rollback()
        try:
            remove_photo(key)
        except Problem:
            # Cleanup must not replace the original database failure.
            pass
        if isinstance(error, SQLAlchemyError):
            raise Problem(
                503,
                "photo_record_failed",
                "The image could not be saved in the database. Ask the administrator to check migrations and database access.",
            ) from None
        raise
    return photo
