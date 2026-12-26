from io import BytesIO

from fastapi import HTTPException
from PIL import Image


def validate_image(data: bytes, *, webcam=False) -> bytes:
    max_bytes, max_pixels = (1_500_000, 2_100_000) if webcam else (8_000_000, 16_000_000)
    if len(data) > max_bytes:
        raise HTTPException(413, "IMAGE_TOO_LARGE")
    try:
        with Image.open(BytesIO(data), formats=["JPEG"] if webcam else ["JPEG", "PNG"]) as image:
            if image.width * image.height > max_pixels:
                raise HTTPException(413, "IMAGE_TOO_LARGE")
            image.verify()
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise HTTPException(422, "INVALID_IMAGE") from exc
    return data
