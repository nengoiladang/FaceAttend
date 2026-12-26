"""Fast regression tests. No camera, weights, Docker or network required."""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

import numpy as np
from fastapi import HTTPException
from PIL import Image
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "backend"), str(ROOT / "worker")]

from app import db, models
from app.recognition import InvalidAttendance, record_match, finish_registration
from routers import attendance
from schemas.common import ChallengePayload, RecognizePayload
import vision
import worker


def pose(yaw):
    return SimpleNamespace(yaw=yaw, original=None, box=(0, 0, 100, 100))


class FaceChecks(unittest.TestCase):
    def test_both_challenge_directions_and_return(self):
        for sign, direction in [(1, "left"), (-1, "right")]:
            vision.check_motion([pose(0), pose(sign * .27), pose(.01)], direction)
            for middle in [sign * -.3, .03, 0]:
                with self.assertRaisesRegex(vision.Rejected, "TURN_REQUIRED"):
                    vision.check_motion([pose(.01), pose(middle), pose(.02)], direction)
            with self.assertRaisesRegex(vision.Rejected, "LOOK_FORWARD"):
                vision.check_motion([pose(0), pose(sign * .3), pose(.27)], direction)

    def test_moving_print_does_not_change_relative_pose(self):
        landmarks = np.array([[30., 30.], [90., 30.], [62., 53.]])
        moved = landmarks @ np.array([[.8, -.6], [.6, .8]]) * 1.7 + 230
        self.assertAlmostEqual(vision.nose_offset(landmarks), vision.nose_offset(moved))

    def test_multiple_faces_rejected_before_embedding(self):
        detector = Mock()
        detector.detect.return_value = (2, np.zeros((2, 15)))
        with patch.object(vision, "detector", return_value=detector):
            with self.assertRaisesRegex(vision.Rejected, "MULTIPLE_FACES"):
                vision.prepare_face(np.zeros((360, 640, 3), np.uint8))

    def test_dark_retry_and_bounded_correction(self):
        detector = Mock()
        detector.detect.return_value = (0, None)
        frame = np.full((120, 120, 3), 30, np.uint8)
        with patch.object(vision, "detector", return_value=detector):
            with self.assertRaisesRegex(vision.Rejected, "TOO_DARK"):
                vision.prepare_face(frame)
        self.assertEqual(detector.detect.call_count, 2)
        self.assertGreater(detector.detect.call_args.args[0].mean(), 30)
        bright = frame * 5
        self.assertIs(vision.enhance(bright, 150), bright)

    def test_spoof_or_uncertain_score_fails_closed(self):
        model = Mock()
        deepface = SimpleNamespace(DeepFace=Mock())
        deepface.DeepFace.build_model.return_value = model
        with patch.dict(sys.modules, {"deepface": deepface}), patch.object(vision, "weight"):
            for prediction in [(False, .98), (True, .4), (True, float("nan"))]:
                model.analyze.side_effect = [(True, .95), prediction]
                with self.assertRaisesRegex(vision.Rejected, "LIVENESS_FAILED"):
                    vision.check_live([pose(0), pose(.3), pose(0)])

    def test_identity_swap_on_turn(self):
        vectors = np.eye(2)[[0, 1, 0]]
        with patch.object(vision, "prepare_face", side_effect=[pose(0), pose(.3), pose(0)]), \
             patch.object(vision, "check_live"), patch.object(vision, "embeddings", return_value=vectors):
            with self.assertRaisesRegex(vision.Rejected, "INCONSISTENT_FACE"):
                vision.verify_sequence([1, 2, 3], "left")

    def test_two_independent_unambiguous_matches_required(self):
        a = SimpleNamespace(id=1, score=.84)
        b = SimpleNamespace(id=2, score=.81)
        low = SimpleNamespace(id=1, score=.63)
        self.assertEqual(vision.agree([[a], [a]], .7)[0], a)
        for options in [[], [[a]], [[a], [b]], [[a, b], [a]], [[low], [a]], [[], [a]]]:
            with self.assertRaises(vision.Rejected):
                vision.agree(options, .7)


def jpeg(color):
    buffer = BytesIO()
    Image.new("RGB", (100, 100), color).save(buffer, "JPEG")
    return "data:image/jpeg;base64," + b64encode(buffer.getvalue()).decode()


class ChallengeTests(unittest.TestCase):
    def setUp(self):
        self.user = {"id": "teacher"}
        self.context = {"classId": "class", "sessionId": "session"}
        self.cache = {}
        redis = Mock()
        redis.setex.side_effect = lambda key, ttl, value: self.cache.update({key: value})
        redis.getdel.side_effect = lambda key: self.cache.pop(key, None)
        self.redis = redis
        self.enterContext(patch.object(attendance, "results", redis))
        self.enterContext(patch.object(db, "get_class", return_value={"id": "class"}))
        self.session = self.enterContext(patch.object(db, "get_session", return_value={
            "status": "ACTIVE", "class_id": "class",
        }))

    def test_one_image_api_is_no_longer_valid(self):
        with self.assertRaises(ValidationError):
            RecognizePayload(**self.context, image=jpeg("red"))

    def test_session_must_be_active_and_match_class(self):
        for status, course in [("CLOSED", "class"), ("ACTIVE", "other")]:
            self.session.return_value = {"status": status, "class_id": course}
            with self.assertRaises(HTTPException) as error:
                attendance.create_challenge(ChallengePayload(**self.context), self.user)
            self.assertEqual(error.exception.status_code, 409)
        self.assertFalse(self.cache)

    def test_challenge_bound_to_staff_and_consumed_once(self):
        issued = attendance.create_challenge(ChallengePayload(**self.context), self.user)
        self.assertEqual(self.redis.setex.call_args.args[1], 30)
        request = RecognizePayload(**self.context, challengeId=issued["challengeId"], images=[jpeg("red")] * 3)
        for user, code in [({"id": "other"}, "INVALID_CHALLENGE"), (self.user, "TURN_REQUIRED"),
                           (self.user, "INVALID_CHALLENGE")]:
            with self.assertRaises(HTTPException) as error:
                attendance.recognize_face_async(request, user)
            self.assertEqual(error.exception.detail, code)

    def test_replay_blocked_before_queuing(self):
        issued = attendance.create_challenge(ChallengePayload(**self.context), self.user)
        request = RecognizePayload(**self.context, challengeId=issued["challengeId"],
                                    images=[jpeg(c) for c in ("red", "blue", "white")])
        self.redis.set.return_value = False
        with self.assertRaises(HTTPException) as error:
            attendance.recognize_face_async(request, self.user)
        self.assertEqual(error.exception.detail, "REPLAY")


class PersistenceTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        models.Base.metadata.create_all(engine)
        self.enterContext(patch.object(db, "SessionLocal", sessionmaker(bind=engine)))
        db.save_session({"id": "s", "class_id": "c", "status": "ACTIVE"})
        db.save_student({"id": "u", "class_ids": ["c"], "face_image_url": "new", "face_status": "pending"})
        self.assertTrue(finish_registration("u", "new", "vector"))
        self.settings = {"duplicatePrevention": True, "recognitionCooldown": 0,
                         "saveAttendanceSnapshots": False, "saveUnknownFaces": False,
                         "confidenceThreshold": .7}

    def record(self, job):
        return record_match("s", "c", "u", "new", .86, job, None, self.settings)

    def test_stale_enrollment_cannot_replace_new_one(self):
        upsert = Mock()
        self.assertFalse(finish_registration("u", "old", "stale", upsert))
        upsert.assert_not_called()
        self.assertEqual(db.get_student("u")["face_vector_id"], "vector")

    def test_cooldown_and_deduplication_survive_fresh_db_sessions(self):
        self.assertFalse(self.record("job1")["alreadyCheckedIn"])
        self.assertTrue(self.record("job2")["alreadyCheckedIn"])
        self.settings.update(duplicatePrevention=False, recognitionCooldown=60)
        self.assertTrue(self.record("job3")["alreadyCheckedIn"])
        self.settings["recognitionCooldown"] = 0
        self.assertTrue(self.record("job1")["alreadyCheckedIn"])
        self.assertFalse(self.record("job4")["alreadyCheckedIn"])
        self.assertEqual(len(db.list_attendance()), 2)

    def test_worker_rechecks_class_and_session_at_commit(self):
        db.update_student("u", {"class_ids": ["other"]})
        with self.assertRaisesRegex(InvalidAttendance, "NOT_IN_CLASS"):
            self.record("job")
        db.update_session("s", {"status": "CLOSED"})
        with self.assertRaisesRegex(InvalidAttendance, "SESSION_CLOSED"):
            self.record("job")
        self.assertFalse(db.list_attendance())

    def test_worker_commits_before_broadcast_without_websocket(self):
        candidate = SimpleNamespace(payload={"student_id": "u", "image_url": "new"})
        def check(channel, payload):
            self.assertEqual(channel, "session:s")
            self.assertEqual(payload["type"], "RECOGNITION_SUCCESS")
            self.assertEqual(db.get_attendance("job")["student_id"], "u")

        with patch.object(worker, "storage") as storage, patch.object(worker, "read_image"), \
             patch.object(worker, "verify_sequence"), patch.object(worker, "identify", return_value=(candidate, .86)), \
             patch.object(worker, "notify", side_effect=check) as notify:
            worker.process_attendance_frame.run(["b/1", "b/2", "b/3"], "c", "s", "left", "job", self.settings)
        self.assertEqual(storage.remove_object.call_count, 3)
        notify.assert_called_once()

    def test_spoof_has_no_db_record_or_saved_frame(self):
        self.settings.update(saveAttendanceSnapshots=True, saveUnknownFaces=True)
        with patch.object(worker, "storage") as storage, patch.object(worker, "read_image"), \
             patch.object(worker, "verify_sequence", side_effect=vision.Rejected("LIVENESS_FAILED")), \
             patch.object(worker, "notify"):
            event = worker.process_attendance_frame.run(["b/1", "b/2", "b/3"], "c", "s", "left", "job", self.settings)
        self.assertEqual(event["error"], "LIVENESS_FAILED")
        self.assertEqual(storage.remove_object.call_count, 3)
        self.assertFalse(db.list_attendance())
