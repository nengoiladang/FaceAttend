"""Pretrained YuNet detection, ArcFace verification and MiniFASNet liveness."""
from dataclasses import dataclass
from functools import cache

import cv2
import numpy as np

from weights import WEIGHTS, YUNET, weight


class Rejected(ValueError):
    """A reason code safe to show to the operator."""


@dataclass
class Face:
    original: np.ndarray
    box: tuple
    aligned: np.ndarray
    yaw: float


# Five reference landmarks in the 112x112 ArcFace input.
REFERENCE = np.float32([[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366],
                        [41.5493, 92.3655], [70.7299, 92.2041]])


@cache
def detector():
    return cv2.FaceDetectorYN_create(weight(YUNET), "", (640, 480), 0.82, 0.3)


def enhance(image, brightness):
    # Limit gain so sensor noise is not amplified indefinitely. A small
    # amount of local equalization helps preserve detail in facial shadows.
    gain = float(np.clip(120 / max(brightness, 1), 1, 4))
    if gain <= 1:
        return image
    lifted = cv2.convertScaleAbs(image, alpha=gain)
    y, cr, cb = cv2.split(cv2.cvtColor(lifted, cv2.COLOR_BGR2YCrCb))
    local = cv2.createCLAHE(clipLimit=1.6, tileGridSize=(5, 5)).apply(y)
    mix = min(0.22, (gain - 1) * 0.12)
    y = cv2.addWeighted(y, 1 - mix, local, mix, 0)
    return cv2.cvtColor(cv2.merge((y, cr, cb)), cv2.COLOR_YCrCb2BGR)


def nose_offset(points):
    # Project onto the eye axis so translating, zooming or tilting a print
    # in the image plane does not constitute a head turn.
    axis = points[1] - points[0]
    width_sq = float(axis @ axis)
    if width_sq < 25 ** 2:
        raise Rejected("TOO_FAR")
    return float((points[2] - points[:2].mean(axis=0)) @ axis / width_sq)


def prepare_face(image):
    if image is None or image.size == 0:
        raise Rejected("INVALID_IMAGE")
    h, w = image.shape[:2]
    scale = min(1, 720 / max(h, w))
    small = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    light = float(gray.mean())
    model = detector()
    model.setInputSize((small.shape[1], small.shape[0]))
    _, rows = model.detect(small)
    if rows is None and light < 135:
        _, rows = model.detect(enhance(small, min(light, 75)))
    if rows is None:
        raise Rejected("TOO_DARK" if light < 50 else "NO_FACE")
    if len(rows) != 1:
        raise Rejected("MULTIPLE_FACES")
    row = rows[0][:-1] / scale
    x, y, fw, fh = map(round, row[:4])
    if min(fw, fh) < 90:
        raise Rejected("TOO_FAR")
    if x < 0 or y < 0 or x + fw >= w or y + fh >= h:
        raise Rejected("OUT_OF_FRAME")
    points = row[4:].reshape(5, 2)
    yaw = nose_offset(points)
    matrix, _ = cv2.estimateAffinePartial2D(points, REFERENCE, method=cv2.LMEDS)
    if matrix is None:
        raise Rejected("NO_FACE")
    aligned = cv2.warpAffine(image, matrix, (112, 112))
    center = cv2.cvtColor(aligned[22:99, 20:92], cv2.COLOR_BGR2GRAY)
    brightness = float(center.mean())
    if brightness < 23 or center.std() < 8:
        raise Rejected("TOO_DARK" if brightness < 95 else "LOW_DETAIL")
    if brightness > 233:
        raise Rejected("TOO_BRIGHT")
    aligned = enhance(aligned, brightness)
    detail = cv2.cvtColor(aligned[22:99, 20:92], cv2.COLOR_BGR2GRAY)
    if cv2.Laplacian(detail, cv2.CV_64F).var() < 24:
        raise Rejected("BLURRY")
    return Face(image, (x, y, fw, fh), aligned, yaw)


def check_motion(faces, direction):
    if len(faces) != 3 or direction not in ("left", "right"):
        raise Rejected("INVALID_CHALLENGE")
    start, turn, end = (face.yaw for face in faces)
    if max(abs(start), abs(end)) > 0.17 or abs(start - end) > 0.16:
        raise Rejected("LOOK_FORWARD")
    # Unmirrored camera input: the subject's left is image right.
    sign = 1 if direction == "left" else -1
    if sign * turn < 0.19 or sign * (turn - (start + end) / 2) < 0.17:
        raise Rejected("TURN_REQUIRED")


def check_live(faces):
    from deepface import DeepFace
    for name in WEIGHTS:
        if name.endswith(".pth"):
            weight(name)
    model = DeepFace.build_model(model_name="Fasnet", task="spoofing")
    # Use original pixels, including the surroundings, not the enhanced crop.
    for face in (faces[0], faces[-1]):
        live, score = model.analyze(img=face.original, facial_area=face.box)
        if not live or not np.isfinite(score) or score < 0.55:
            raise Rejected("LIVENESS_FAILED")


def embeddings(faces):
    from deepface import DeepFace
    weight("arcface_weights.h5")
    # Detection and alignment already ran on every image, including enrollment.
    result = DeepFace.represent(img_path=[face.aligned for face in faces],
                                model_name="ArcFace", normalization="ArcFace",
                                detector_backend="skip", align=False)
    if len(faces) == 1:
        result = [result]
    vectors = np.asarray([item[0]["embedding"] for item in result], dtype=np.float32)
    norms = np.linalg.norm(vectors, axis=1, keepdims=True)
    if vectors.shape != (len(faces), 512) or not np.isfinite(norms).all() or (norms == 0).any():
        raise Rejected("LOW_DETAIL")
    return vectors / norms


def verify_sequence(images, direction):
    faces = [prepare_face(image) for image in images]
    check_motion(faces, direction)
    check_live(faces)
    first, turn, last = embeddings(faces)
    if first @ last < 0.60 or min(first @ turn, last @ turn) < 0.40:
        raise Rejected("INCONSISTENT_FACE")
    return first, last


def agree(matches, threshold):
    """Both frontal views must independently identify the same clear winner."""
    winners = []
    for points in matches:
        if not points:
            raise Rejected("NO_ENROLLMENT")
        if not np.isfinite(points[0].score) or points[0].score < threshold:
            raise Rejected("LOW_CONFIDENCE")
        if len(points) > 1 and points[0].score - points[1].score < 0.045:
            raise Rejected("AMBIGUOUS")
        winners.append(points[0])
    if len(winners) != 2 or winners[0].id != winners[1].id:
        raise Rejected("INCONSISTENT_FACE")
    return winners[0], float(np.mean([p.score for p in winners]))
