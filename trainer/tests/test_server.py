"""API tests: python3 -m unittest discover -s tests (from trainer/)."""
import json
import os
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TMP = tempfile.mkdtemp()
os.environ["DB_PATH"] = str(Path(TMP) / "test.db")
os.environ["BASE_PATH"] = "/trainer"
sys.path.insert(0, str(ROOT / "app"))
import server  # noqa: E402


class ApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.count = server.init_db()
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.base = f"http://127.0.0.1:{cls.httpd.server_address[1]}"
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()

    def call(self, path, body=None, expect=200):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.base + path, data=data, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req) as res:
                self.assertEqual(res.status, expect)
                return json.loads(res.read())
        except urllib.error.HTTPError as err:
            self.assertEqual(err.code, expect, err.read())
            return json.loads(err.read() or b"{}")

    def correct_key(self, qid):
        with server.connect() as conn:
            return conn.execute("SELECT correct FROM questions WHERE id = ?", (qid,)).fetchone()[0]

    def test_content_loaded(self):
        self.assertGreaterEqual(self.count, 100)
        meta = self.call("/trainer/api/meta")
        self.assertEqual(sum(t["questions"] for t in meta["topics"]), self.count)
        self.assertTrue(all(t["notes"] for t in meta["topics"]))

    def test_questions_go_from_basic_to_advanced(self):
        att = self.call("/trainer/api/attempts", {"name": "ramp", "mode": "train", "count": 200})
        order = [server.LEVELS.index(q["level"]) for q in att["questions"]]
        self.assertEqual(order, sorted(order))

    def test_resume_unfinished_attempt(self):
        att = self.call("/trainer/api/attempts", {"name": "resume-me", "mode": "train", "count": 5})
        self.assertIsNone(self.call("/trainer/api/profile?name=resume-me")["open_attempt"])
        q0, q1 = att["questions"][0], att["questions"][1]
        self.call(f"/trainer/api/attempts/{att['attempt_id']}/answer", {"question_id": q0["id"], "choice": self.correct_key(q0["id"])})
        self.call(f"/trainer/api/attempts/{att['attempt_id']}/answer", {"question_id": q1["id"], "choice": "b" if self.correct_key(q1["id"]) == "a" else "a"})
        open_ = self.call("/trainer/api/profile?name=resume-me")["open_attempt"]
        self.assertEqual((open_["id"], open_["answered"], open_["total"]), (att["attempt_id"], 2, 5))
        state = self.call(f"/trainer/api/attempts/{att['attempt_id']}")
        # Same questions, same option order, earlier answers with their review.
        self.assertEqual(state["questions"], att["questions"])
        self.assertEqual(set(state["answers"]), {q0["id"], q1["id"]})
        self.assertTrue(state["answers"][q0["id"]]["is_correct"])
        self.assertEqual(state["xp"], 10)
        self.assertIn("explanation", state["answers"][q0["id"]])
        self.call(f"/trainer/api/attempts/{att['attempt_id']}/finish", {})
        self.assertIsNone(self.call("/trainer/api/profile?name=resume-me")["open_attempt"])
        self.call(f"/trainer/api/attempts/{att['attempt_id']}", expect=409)

    def test_expert_section_is_opt_in(self):
        meta = self.call("/trainer/api/meta")
        expert = [t for t in meta["topics"] if t["optional"]]
        self.assertEqual([t["id"] for t in expert], ["99"])
        main = sum(t["questions"] for t in meta["topics"] if not t["optional"])
        self.assertEqual(sum(meta["levels"].values()), main)
        att = self.call("/trainer/api/attempts", {"name": "main-only", "mode": "train", "count": 200})
        self.assertEqual(len(att["questions"]), main)
        self.assertNotIn("99", {q["topic"] for q in att["questions"]})
        att = self.call("/trainer/api/attempts", {"name": "expert", "mode": "train", "topics": ["99"], "count": 200})
        self.assertEqual({q["topic"] for q in att["questions"]}, {"99"})

    def test_static_and_health_under_base_path(self):
        with urllib.request.urlopen(self.base + "/trainer/") as res:
            self.assertIn("Тренажёр", res.read().decode())
        self.assertEqual(self.call("/trainer/healthz"), {"status": "ok"})
        self.assertEqual(self.call("/healthz"), {"status": "ok"})
        self.call("/other/api/meta", expect=404)

    def test_train_flow_reveals_answer_and_awards_xp(self):
        attempt = self.call("/trainer/api/attempts", {"name": "alice", "mode": "train", "count": 3})
        self.assertEqual(len(attempt["questions"]), 3)
        self.assertNotIn("correct", json.dumps(attempt["questions"]))
        first, second = attempt["questions"][0]["id"], attempt["questions"][1]["id"]
        res = self.call(f"/trainer/api/attempts/{attempt['attempt_id']}/answer",
                        {"question_id": first, "choice": self.correct_key(first)})
        self.assertTrue(res["is_correct"])
        self.assertEqual(res["xp_gain"], server.XP_MASTERED)
        self.assertIn("explanation", res)
        wrong = next(k for k in "abcd" if k != self.correct_key(second))
        res = self.call(f"/trainer/api/attempts/{attempt['attempt_id']}/answer", {"question_id": second, "choice": wrong})
        self.assertFalse(res["is_correct"])
        self.call(f"/trainer/api/attempts/{attempt['attempt_id']}/answer",
                  {"question_id": second, "choice": wrong}, expect=409)
        result = self.call(f"/trainer/api/attempts/{attempt['attempt_id']}/finish", {})
        self.assertEqual((result["score"], result["total"]), (1, 3))
        profile = self.call("/trainer/api/profile?name=alice")
        self.assertEqual(profile["xp"], server.XP_MASTERED)
        self.assertEqual(profile["mastered"], 1)
        self.assertTrue(next(a for a in profile["achievements"] if a["id"] == "first-run")["earned"])

    def test_repeat_correct_answer_gives_practice_xp(self):
        a1 = self.call("/trainer/api/attempts", {"name": "bob", "mode": "train", "topics": ["07"], "count": 1})
        qid = a1["questions"][0]["id"]
        self.call(f"/trainer/api/attempts/{a1['attempt_id']}/answer", {"question_id": qid, "choice": self.correct_key(qid)})
        self.call(f"/trainer/api/attempts/{a1['attempt_id']}/finish", {})
        a2 = self.call("/trainer/api/attempts", {"name": "bob", "mode": "train", "topics": ["07"], "count": 200})
        res = self.call(f"/trainer/api/attempts/{a2['attempt_id']}/answer", {"question_id": qid, "choice": self.correct_key(qid)})
        self.assertEqual(res["xp_gain"], server.XP_PRACTICE)

    def test_exam_hides_answers_until_finish(self):
        attempt = self.call("/trainer/api/attempts", {"name": "carol", "mode": "exam", "count": 2, "levels": ["power"]})
        qid = attempt["questions"][0]["id"]
        res = self.call(f"/trainer/api/attempts/{attempt['attempt_id']}/answer", {"question_id": qid, "choice": "a"})
        self.assertEqual(res, {"saved": True})
        result = self.call(f"/trainer/api/attempts/{attempt['attempt_id']}/finish", {})
        self.assertEqual(len(result["review"]), 2)
        self.assertIn("explanation", result["review"][0])
        self.call(f"/trainer/api/attempts/{attempt['attempt_id']}/answer", {"question_id": qid, "choice": "b"}, expect=409)

    def test_validation(self):
        self.call("/trainer/api/attempts", {"name": "", "mode": "train"}, expect=400)
        self.call("/trainer/api/attempts", {"name": "x", "mode": "nope"}, expect=400)
        self.call("/trainer/api/attempts", {"name": "x", "topics": ["zz"]}, expect=400)
        self.call("/trainer/api/attempts/" + "0" * 32 + "/finish", {}, expect=404)
        attempt = self.call("/trainer/api/attempts", {"name": "dan", "count": 1})
        self.call(f"/trainer/api/attempts/{attempt['attempt_id']}/answer", {"question_id": "nope", "choice": "a"}, expect=400)
        self.call("/trainer/api/profile?name=", expect=400)

    def test_stats(self):
        stats = self.call("/trainer/api/stats")
        self.assertIn("recent", stats)
        self.assertIn("hardest", stats)


if __name__ == "__main__":
    unittest.main()
