"""Passive diagnostics use bounded, comparable evidence and never expose inputs."""

import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from backend.db import schema
from backend.models import face_model
from backend.services import adaptive_clustering as adaptive, health_signals as health, inference_timing as timing
from backend.services.library_epoch import get_library_epoch


class TestHealthSignals(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        database = patch.object(schema, "DB_PATH", str(Path(folder.name) / "library.sqlite"))
        database.start()
        self.addCleanup(database.stop)
        schema.init_db(scan_sources=False)
        self.conn = schema.get_conn()
        self.addCleanup(self.conn.close)

    def test_failed_acceleration_only_and_no_hardware_probes(self):
        with patch.object(face_model.ort, "get_available_providers", side_effect=AssertionError) as probe:
            for state, reason, provider, expected in (
                ("idle", "not_checked", None, "unknown"),
                ("active", "cpu_only", face_model.CPU_PROVIDER, "ok"),
                ("fallback", "gpu_unavailable", face_model.CPU_PROVIDER, "ok"),
                ("fallback", "intel_inference_failed", face_model.CPU_PROVIDER, "fallback"),
            ):
                details = face_model.provider_details(state, reason, provider)
                with patch.object(face_model, "get_runtime_provider_details", return_value=details):
                    self.assertEqual(health.collect_signals()["hardware"], expected)
            probe.assert_not_called()

    def test_only_repeated_crashes_and_no_private_details(self):
        self.conn.execute("INSERT INTO import_crash VALUES ('/secret/image.jpg',1,'today')")
        self.conn.commit()
        self.assertEqual(health.collect_signals()["imports"], "ok")
        self.conn.execute("UPDATE import_crash SET crash_count = 2")
        self.conn.commit()
        with patch.object(face_model, "get_runtime_provider_details", side_effect=RuntimeError("secret")):
            signals = health.collect_signals()
        self.assertEqual(signals["hardware"], "unknown")
        self.assertEqual(signals["imports"], "repeated")
        self.assertNotIn("secret", str(signals))
        self.assertEqual(self.conn.execute("SELECT crash_count FROM import_crash").fetchone()[0], 2)
        with patch.object(health, "get_library_epoch", side_effect=["old", "new"]):
            self.assertEqual(set(health.collect_signals().values()), {"unknown"})

    def test_cold_runtime_and_partial_import_history_do_not_claim_success(self):
        self.conn.executemany("INSERT INTO import_crash VALUES (?,1,'today')", [(str(i),) for i in range(300)])
        self.conn.commit()
        with patch.object(health.models, "face_model", None):
            self.assertEqual(set(health.collect_signals().values()), {"unknown"})

    def test_no_database_creation_when_unavailable(self):
        path = Path(schema.DB_PATH).with_name("absent.sqlite")
        with patch.object(schema, "DB_PATH", str(path)):
            result = health.collect_signals()
        self.assertFalse(path.exists())
        self.assertEqual(result["recognition"], "unknown")
        self.assertEqual(result["imports"], "unknown")

    def test_only_compare_the_same_holdout_labels_model_and_fresh_generation(self):
        holdout = [SimpleNamespace(id=n, person_id=n // 2) for n in range(16)]
        first = {
            "_space": adaptive.active_embedding_space(),
            "_generation": adaptive._generation(self.conn),
            "pairs": 120,
            "errors_after": 1,
            "outcome": "kept",
        }
        adaptive._compare_holdout(first, {}, holdout)

        def evaluate(previous, examples, errors=4):
            report = dict(first, errors_after=errors)
            adaptive._compare_holdout(report, previous, examples)
            self.conn.execute(
                "INSERT OR REPLACE INTO app_settings VALUES (?,?)", (adaptive.QUALITY_SETTING, json.dumps(report))
            )
            self.conn.commit()
            return health.collect_signals()["recognition"]

        self.assertEqual(evaluate({}, holdout), "unknown")
        self.assertEqual(evaluate(dict(first, _space="different"), holdout), "unknown")
        self.assertEqual(evaluate(first, holdout, 2), "ok")
        self.assertEqual(evaluate(first, list(reversed(holdout))), "declined")
        holdout[0].person_id = 20
        self.assertEqual(evaluate(first, holdout), "unknown")
        holdout[0].person_id = 0
        self.conn.execute("INSERT OR REPLACE INTO app_settings VALUES ('cluster_profile_source','manual')")
        self.assertEqual(evaluate(first, holdout), "unknown")
        self.conn.execute("UPDATE app_settings SET value='auto' WHERE key='cluster_profile_source'")
        self.conn.execute("UPDATE person_suggestion_state SET generation = generation + 1")
        self.assertEqual(evaluate(first, holdout), "unknown")


class TestInferenceTimings(unittest.TestCase):
    def test_lasting_slowdown_recovery_expiry_and_isolation(self):
        history = timing.InferenceTimings()

        def sample(seconds, faces=1, provider="cpu"):
            history.record(get_library_epoch(), provider, (400, 600), faces, 100 - seconds, 100)

        with patch.object(timing, "perf_counter", return_value=101):
            for _ in range(8):
                sample(0.1)
                sample(1.5, faces=2)
                sample(1.5, provider="gpu")
            for _ in range(7):
                sample(1.5)
            self.assertEqual(history.status("cpu"), "unknown")
            for _ in range(12):
                sample(1.5)
            self.assertEqual(history.status("cpu"), "slow")
            with patch.object(timing, "get_library_epoch", return_value="new"):
                self.assertEqual(history.status("cpu"), "unknown")
            sample(0.1)
            self.assertEqual(history.status("cpu"), "ok")
        with patch.object(timing, "perf_counter", return_value=1100):
            self.assertEqual(history.status("cpu"), "unknown")

    def test_measurement_failure_does_not_change_inference(self):
        image = SimpleNamespace(shape=(1, 1))
        faces = [object()]
        with patch.object(timing.InferenceTimings, "record", side_effect=RuntimeError):
            model = SimpleNamespace(_inference_timings=timing.InferenceTimings())
            self.assertIs(timing.timed_inference(model, "cpu", lambda _: faces, image), faces)
        with self.assertRaises(RuntimeError):
            timing.timed_inference(model, "cpu", Mock(side_effect=RuntimeError), image)
