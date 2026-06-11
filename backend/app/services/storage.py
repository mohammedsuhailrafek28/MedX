import hashlib
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile


UPLOAD_DIR = Path(__file__).resolve().parents[1] / "data" / "uploads"
SUPPORTED_EXTENSIONS = {".md", ".txt", ".csv", ".json"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024


class StorageValidationError(ValueError):
    pass


async def store_upload(file: UploadFile) -> dict[str, str]:
    filename = Path(file.filename or "").name
    suffix = Path(filename).suffix.lower()
    if suffix not in SUPPORTED_EXTENSIONS:
        raise StorageValidationError("Unsupported artifact type.")

    content = await file.read()
    if not content:
        raise StorageValidationError("Empty artifacts are not accepted.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise StorageValidationError("Artifact is too large.")

    content.decode("utf-8")
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    content_hash = hashlib.sha256(content).hexdigest()
    stored_name = f"{uuid4().hex}{suffix}"
    file_path = UPLOAD_DIR / stored_name
    file_path.write_bytes(content)

    return {
        "filename": filename,
        "artifact_type": suffix.removeprefix("."),
        "file_path": str(file_path),
        "content_hash": content_hash,
    }


def read_text_artifact(path: str) -> str:
    return Path(path).read_text(encoding="utf-8")
