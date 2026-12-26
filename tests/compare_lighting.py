"""Offline comparison after downloading weights. Supply a local, consented portrait."""
from pathlib import Path
import sys

import cv2
import numpy as np
from deepface import DeepFace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))
from vision import Rejected, embeddings, prepare_face


def previous(image):
    row = DeepFace.represent(img_path=image, model_name="ArcFace", enforce_detection=True)[0]
    vector = np.asarray(row["embedding"])
    return vector / np.linalg.norm(vector)


def current(image):
    return embeddings([prepare_face(image)])[0]


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("python tests/compare_lighting.py PATH_TO_PORTRAIT")
    original = cv2.imread(sys.argv[1])
    if original is None:
        raise SystemExit("Cannot open the supplied portrait")
    refs = {}
    print("gain,previous,current")
    for gain in (1, .55, .35, .25, .12):
        jpeg = cv2.imencode(".jpg", (original * gain).astype("uint8"), [cv2.IMWRITE_JPEG_QUALITY, 91])[1]
        frame = cv2.imdecode(jpeg, cv2.IMREAD_COLOR)
        scores = []
        for method in (previous, current):
            try:
                vector = method(frame)
                if gain == 1:
                    refs[method] = vector
                scores.append(f"{refs[method] @ vector:.4f}")
            except ValueError as exc:
                if gain == 1 or (not isinstance(exc, Rejected) and "Face could not be detected" not in str(exc)):
                    raise
                scores.append(str(exc) if isinstance(exc, Rejected) else "NO_FACE")
        print(gain, *scores, sep=",")
