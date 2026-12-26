"""Cache pinned pretrained weights where DeepFace expects them."""
from functools import cache
import hashlib
import os
from pathlib import Path
from shutil import copyfileobj
from tempfile import NamedTemporaryFile
from urllib.request import urlopen


YUNET = "face_detection_yunet_2023mar.onnx"
FASNET = "https://raw.githubusercontent.com/minivision-ai/Silent-Face-Anti-Spoofing/master/resources/anti_spoof_models/"
WEIGHTS = {
    YUNET: (
        "https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/",
        "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4",
    ),
    "arcface_weights.h5": (
        "https://github.com/serengil/deepface_models/releases/download/v1.0/",
        "6336979c0c602cae08d1122a66f4dfb862d059bbcd8ef80306aef2b2249b0c93",
    ),
    "2.7_80x80_MiniFASNetV2.pth": (FASNET, "a5eb02e1843f19b5386b953cc4c9f011c3f985d0ee2bb9819eea9a142099bec0"),
    "4_0_0_80x80_MiniFASNetV1SE.pth": (FASNET, "84ee1d37d96894d5e82de5a57df044ef80a58be2b218b5ed7cdfd875ec2f5990"),
}


def digest(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


@cache
def weight(name):
    base, expected = WEIGHTS[name]
    root = Path(os.getenv("DEEPFACE_HOME", Path.home())) / ".deepface" / "weights"
    root.mkdir(parents=True, exist_ok=True)
    target = root / name
    if not target.exists() or digest(target) != expected:
        with NamedTemporaryFile(dir=root, delete=False) as f:
            tmp = Path(f.name)
        try:
            with urlopen(base + name, timeout=120) as source, tmp.open("wb") as out:
                copyfileobj(source, out)
            if digest(tmp) != expected:
                raise ValueError(f"Unexpected model file: {name}")
            tmp.replace(target)
        finally:
            tmp.unlink(missing_ok=True)
    return str(target)


if __name__ == "__main__":
    for filename in WEIGHTS:
        print(weight(filename))
