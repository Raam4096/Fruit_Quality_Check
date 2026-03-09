"""Image upload validation: size, format, dimensions."""
from typing import Optional

from fastapi import UploadFile
from PIL import Image
import io

from app.config import MAX_UPLOAD_MB, MAX_IMAGE_PIXELS, SUPPORTED_EXTENSIONS, SUPPORTED_CONTENT_TYPES


def validate_upload(file: Optional[UploadFile] = None, content: Optional[bytes] = None, filename: Optional[str] = None) -> tuple[bool, Optional[str]]:
    """Return (ok, error_message). Accept either file or (content, filename)."""
    if file is not None:
        if file.filename is None or file.filename.strip() == "":
            return False, "No file provided."
        filename = file.filename
        try:
            content = file.file.read()
        except Exception as e:
            return False, f"Could not read file: {str(e)}"
    if content is None:
        return False, "No file provided."
    if len(content) > MAX_UPLOAD_MB * 1024 * 1024:
        return False, f"File too large. Maximum size is {MAX_UPLOAD_MB}MB."
    if filename:
        ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        if ext not in SUPPORTED_EXTENSIONS:
            return False, f"Unsupported format. Use: {', '.join(SUPPORTED_EXTENSIONS)}"
    if file and file.content_type and file.content_type.lower() not in SUPPORTED_CONTENT_TYPES:
        return False, f"Unsupported content type. Use JPEG, PNG, or WebP."
    try:
        img = Image.open(io.BytesIO(content))
        img.load()
        pixels = img.width * img.height
        if pixels > MAX_IMAGE_PIXELS:
            return False, "Image dimensions too large. Please resize and try again."
        return True, None
    except Exception as e:
        return False, f"Invalid or corrupted image: {str(e)}"
