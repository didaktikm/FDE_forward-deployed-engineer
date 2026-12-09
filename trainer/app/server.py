"""Тренажёр по Claude Code: небольшой HTTP-сервер на стандартной библиотеке и SQLite.

Сервер отдаёт статическую страницу из ``static/`` и JSON API под ``/api/``.
Вопросы и конспект загружаются из ``content/ru/content.json`` (его собирает
``scripts/build_content.py`` из YAML) при каждом старте, результаты сохраняются
в SQLite. Только стандартная библиотека Python.
"""

from __future__ import annotations

import json
import os
import random
import re
import sqlite3
import sys
import uuid
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs


APP_DIR = Path(__file__).resolve().parent
STATIC_DIR = APP_DIR / "static"
CONTENT_DIR = Path(os.environ.get("CONTENT_DIR", APP_DIR.parent / "content" / "ru"))
DB_PATH = Path(os.environ.get("DB_PATH", APP_DIR.parent / "data" / "trainer.db"))
GUIDE_BASE_URL = os.environ.get(
    "GUIDE_BASE_URL",
    "https://github.com/FlorianBruniaux/claude-code-ultimate-guide/blob/main/",
)
BASE_PATH = "/" + os.environ.get("BASE_PATH", "/trainer").strip("/")
BASE_PATH = "" if BASE_PATH == "/" else BASE_PATH
LEVELS = ("junior", "senior", "power")
MODES = ("train", "exam")
MAX_BODY = 64 * 1024

SCHEMA = """
CREATE TABLE IF NOT EXISTS topics (
    id TEXT PRIMARY KEY,
    position INTEGER NOT NULL,
    title TEXT NOT NULL,
    source TEXT NOT NULL,
    notes_json TEXT NOT NULL,
    ref TEXT NOT NULL,
    optional INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY,
    topic_id TEXT NOT NULL REFERENCES topics(id),
    level TEXT NOT NULL,
    text TEXT NOT NULL,
    correct TEXT NOT NULL,
    explanation TEXT NOT NULL,
    ref TEXT,
    docs TEXT,
    active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS options (
    question_id TEXT NOT NULL REFERENCES questions(id),
    key TEXT NOT NULL,
    text TEXT NOT NULL,
    PRIMARY KEY (question_id, key)
);
CREATE TABLE IF NOT EXISTS glossary (
    term TEXT PRIMARY KEY,
    position INTEGER NOT NULL,
    definition TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    mode TEXT NOT NULL,
    filters_json TEXT NOT NULL,
    started_at TEXT NOT NULL,
    finished_at TEXT,
    total INTEGER NOT NULL,
    score INTEGER
);
CREATE TABLE IF NOT EXISTS attempt_questions (
    attempt_id TEXT NOT NULL REFERENCES attempts(id),
    position INTEGER NOT NULL,
    question_id TEXT NOT NULL REFERENCES questions(id),
    PRIMARY KEY (attempt_id, question_id)
);
CREATE TABLE IF NOT EXISTS answers (
    attempt_id TEXT NOT NULL REFERENCES attempts(id),
    question_id TEXT NOT NULL REFERENCES questions(id),
    choice TEXT NOT NULL,
    is_correct INTEGER NOT NULL,
    answered_at TEXT NOT NULL,
    PRIMARY KEY (attempt_id, question_id)
);
"""


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def load_content(content_dir: Path) -> dict:
    """Read topics, glossary and questions built by scripts/build_content.py."""
    return json.loads((content_dir / "content.json").read_text(encoding="utf-8"))


def init_db(content_dir: Path = CONTENT_DIR) -> int:
    """Create the schema and synchronise content. Results are kept."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    content = load_content(content_dir)
    with connect() as conn:
        conn.executescript(SCHEMA)
        if "optional" not in {r[1] for r in conn.execute("PRAGMA table_info(topics)")}:
            conn.execute("ALTER TABLE topics ADD COLUMN optional INTEGER NOT NULL DEFAULT 0")
        for pos, t in enumerate(content["topics"]):
            conn.execute(
                "INSERT INTO topics (id, position, title, source, notes_json, ref, optional) VALUES (?,?,?,?,?,?,?) "
                "ON CONFLICT(id) DO UPDATE SET position=excluded.position, title=excluded.title, "
                "source=excluded.source, notes_json=excluded.notes_json, ref=excluded.ref, optional=excluded.optional",
                (t["id"], pos, t["title"], t["source"], json.dumps(t["notes"], ensure_ascii=False), t["ref"],
                 int(bool(t.get("optional")))),
            )
        conn.execute("DELETE FROM glossary")
        for pos, g in enumerate(content["glossary"]):
            conn.execute("INSERT INTO glossary (term, position, definition) VALUES (?,?,?)", (g["term"], pos, g["ru"]))
        conn.execute("UPDATE questions SET active = 0")
        for q in content["questions"]:
            conn.execute(
                "INSERT INTO questions (id, topic_id, level, text, correct, explanation, ref, docs, active) "
                "VALUES (?,?,?,?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET topic_id=excluded.topic_id, "
                "level=excluded.level, text=excluded.text, correct=excluded.correct, "
                "explanation=excluded.explanation, ref=excluded.ref, docs=excluded.docs, active=1",
                (q["id"], q["topic"], q["level"], q["q"], q["a"], q["e"], q.get("ref"), q.get("docs")),
            )
            conn.execute("DELETE FROM options WHERE question_id = ?", (q["id"],))
            for key, text in q["o"].items():
                conn.execute("INSERT INTO options (question_id, key, text) VALUES (?,?,?)", (q["id"], key, text))
    return len(content["questions"])


def guide_url(ref: str | None) -> str | None:
    if not ref:
        return None
    return GUIDE_BASE_URL + ref


class ApiError(Exception):
    def __init__(self, status: HTTPStatus, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


# --- API handlers -----------------------------------------------------------


def api_meta(conn: sqlite3.Connection, _body=None) -> dict:
    topics = []
    for row in conn.execute(
        "SELECT t.id, t.title, t.source, t.notes_json, t.ref, t.optional, "
        "(SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id AND q.active = 1) AS n "
        "FROM topics t ORDER BY t.position"
    ):
        if row["n"] == 0:
            continue
        topics.append(
            {
                "id": row["id"],
                "title": row["title"],
                "source": row["source"],
                "notes": json.loads(row["notes_json"]),
                "guide_url": guide_url(row["ref"]),
                "questions": row["n"],
                "optional": bool(row["optional"]),
            }
        )
    levels = {
        r["level"]: r["n"]
        for r in conn.execute(
            "SELECT level, COUNT(*) AS n FROM questions WHERE active = 1 "
            "AND topic_id NOT IN (SELECT id FROM topics WHERE optional = 1) GROUP BY level"
        )
    }
    glossary = [
        {"term": r["term"], "definition": r["definition"]}
        for r in conn.execute("SELECT term, definition FROM glossary ORDER BY position")
    ]
    return {"topics": topics, "levels": levels, "glossary": glossary}


def _question_payload(conn: sqlite3.Connection, qid: str, rng: random.Random) -> dict:
    q = conn.execute("SELECT id, topic_id, level, text FROM questions WHERE id = ?", (qid,)).fetchone()
    opts = [{"key": r["key"], "text": r["text"]} for r in conn.execute(
        "SELECT key, text FROM options WHERE question_id = ? ORDER BY key", (qid,))]
    rng.shuffle(opts)
    return {"id": q["id"], "topic": q["topic_id"], "level": q["level"], "text": q["text"], "options": opts}


def api_create_attempt(conn: sqlite3.Connection, body: dict) -> dict:
    name = str(body.get("name", "")).strip()[:60]
    if not name:
        raise ApiError(HTTPStatus.BAD_REQUEST, "Укажите имя")
    mode = body.get("mode", "train")
    if mode not in MODES:
        raise ApiError(HTTPStatus.BAD_REQUEST, "Неизвестный режим")
    topics = [str(t) for t in body.get("topics") or []]
    levels = [lv for lv in body.get("levels") or list(LEVELS) if lv in LEVELS]
    try:
        count = max(1, min(int(body.get("count", 20)), 200))
    except (TypeError, ValueError):
        raise ApiError(HTTPStatus.BAD_REQUEST, "Некорректное число вопросов")

    sql = "SELECT id FROM questions WHERE active = 1"
    args: list = []
    if topics:
        sql += " AND topic_id IN (%s)" % ",".join("?" * len(topics))
        args += topics
    else:  # экспертная секция только по явному выбору
        sql += " AND topic_id NOT IN (SELECT id FROM topics WHERE optional = 1)"
    if levels:
        sql += " AND level IN (%s)" % ",".join("?" * len(levels))
        args += levels
    rows = conn.execute(sql.replace("SELECT id", "SELECT id, level", 1), args).fetchall()
    ids = [r["id"] for r in rows]
    level_of = {r["id"]: r["level"] for r in rows}
    if not ids:
        raise ApiError(HTTPStatus.BAD_REQUEST, "По выбранным фильтрам вопросов нет")
    attempt_id = uuid.uuid4().hex
    random.SystemRandom().shuffle(ids)
    # От простого к сложному: случайная выборка, затем порядок по уровню.
    ids = sorted(ids[:count], key=lambda qid: LEVELS.index(level_of[qid]))
    rng = random.Random(attempt_id)

    filters = {"topics": topics, "levels": levels, "count": count}
    conn.execute(
        "INSERT INTO attempts (id, name, mode, filters_json, started_at, total) VALUES (?,?,?,?,?,?)",
        (attempt_id, name, mode, json.dumps(filters, ensure_ascii=False), now(), len(ids)),
    )
    conn.executemany(
        "INSERT INTO attempt_questions (attempt_id, position, question_id) VALUES (?,?,?)",
        [(attempt_id, i, qid) for i, qid in enumerate(ids)],
    )
    return {
        "attempt_id": attempt_id,
        "mode": mode,
        "questions": [_question_payload(conn, qid, rng) for qid in ids],
    }


def api_get_attempt(conn: sqlite3.Connection, attempt_id: str) -> dict:
    """State of an unfinished attempt, to continue it on any device.

    Options are shuffled with the attempt id as seed, so their order is the same as before.
    """
    attempt = _get_attempt(conn, attempt_id)
    if attempt["finished_at"]:
        raise ApiError(HTTPStatus.CONFLICT, "Попытка уже завершена")
    ids = [r["question_id"] for r in conn.execute(
        "SELECT question_id FROM attempt_questions WHERE attempt_id = ? ORDER BY position", (attempt_id,))]
    rng = random.Random(attempt_id)
    answers = {}
    xp = 0
    for r in conn.execute(
        "SELECT a.question_id, a.choice, a.is_correct FROM answers a WHERE a.attempt_id = ? ORDER BY a.answered_at",
        (attempt_id,),
    ):
        item = {"choice": r["choice"]}
        if attempt["mode"] == "train":
            item.update({"is_correct": bool(r["is_correct"]), **_review(conn, r["question_id"])})
            if r["is_correct"]:
                xp += XP_PRACTICE if _mastered_elsewhere(conn, attempt, r["question_id"]) else XP_MASTERED
        answers[r["question_id"]] = item
    return {
        "xp": xp,
        "attempt_id": attempt_id,
        "name": attempt["name"],
        "mode": attempt["mode"],
        "questions": [_question_payload(conn, qid, rng) for qid in ids],
        "answers": answers,
    }


def _open_attempt(conn: sqlite3.Connection, name: str) -> dict | None:
    row = conn.execute(
        "SELECT t.id, t.mode, t.total, (SELECT COUNT(*) FROM answers a WHERE a.attempt_id = t.id) AS answered "
        "FROM attempts t WHERE t.name = ? AND t.finished_at IS NULL "
        "AND EXISTS (SELECT 1 FROM answers a WHERE a.attempt_id = t.id) ORDER BY t.started_at DESC LIMIT 1",
        (name,),
    ).fetchone()
    if row is None:
        return None
    return {"id": row["id"], "mode": row["mode"], "answered": row["answered"], "total": row["total"]}


def _mastered_elsewhere(conn: sqlite3.Connection, attempt: sqlite3.Row, qid: str) -> bool:
    """Whether the latest answer to qid in another attempt of the same name was correct."""
    previous = conn.execute(
        "SELECT a.is_correct FROM answers a JOIN attempts t ON t.id = a.attempt_id "
        "WHERE t.name = ? AND a.question_id = ? AND a.attempt_id <> ? ORDER BY a.answered_at DESC LIMIT 1",
        (attempt["name"], qid, attempt["id"]),
    ).fetchone()
    return bool(previous and previous["is_correct"])


def _get_attempt(conn: sqlite3.Connection, attempt_id: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM attempts WHERE id = ?", (attempt_id,)).fetchone()
    if row is None:
        raise ApiError(HTTPStatus.NOT_FOUND, "Попытка не найдена")
    return row


def _review(conn: sqlite3.Connection, qid: str) -> dict:
    q = conn.execute("SELECT * FROM questions WHERE id = ?", (qid,)).fetchone()
    return {
        "correct": q["correct"],
        "explanation": q["explanation"],
        "guide_url": guide_url(q["ref"]),
        "docs_url": q["docs"],
    }


def api_answer(conn: sqlite3.Connection, attempt_id: str, body: dict) -> dict:
    attempt = _get_attempt(conn, attempt_id)
    if attempt["finished_at"]:
        raise ApiError(HTTPStatus.CONFLICT, "Попытка уже завершена")
    qid = str(body.get("question_id", ""))
    choice = str(body.get("choice", ""))
    in_attempt = conn.execute(
        "SELECT 1 FROM attempt_questions WHERE attempt_id = ? AND question_id = ?", (attempt_id, qid)
    ).fetchone()
    if not in_attempt:
        raise ApiError(HTTPStatus.BAD_REQUEST, "Вопрос не входит в эту попытку")
    if not conn.execute("SELECT 1 FROM options WHERE question_id = ? AND key = ?", (qid, choice)).fetchone():
        raise ApiError(HTTPStatus.BAD_REQUEST, "Нет такого варианта ответа")
    review = _review(conn, qid)
    is_correct = int(choice == review["correct"])
    already_mastered = _mastered_elsewhere(conn, attempt, qid)
    xp_gain = (XP_PRACTICE if already_mastered else XP_MASTERED) if is_correct else 0
    if attempt["mode"] == "train" and conn.execute(
        "SELECT 1 FROM answers WHERE attempt_id = ? AND question_id = ?", (attempt_id, qid)
    ).fetchone():
        raise ApiError(HTTPStatus.CONFLICT, "На этот вопрос уже дан ответ")
    conn.execute(
        "INSERT INTO answers (attempt_id, question_id, choice, is_correct, answered_at) VALUES (?,?,?,?,?) "
        "ON CONFLICT(attempt_id, question_id) DO UPDATE SET choice=excluded.choice, "
        "is_correct=excluded.is_correct, answered_at=excluded.answered_at",
        (attempt_id, qid, choice, is_correct, now()),
    )
    if attempt["mode"] == "exam":
        return {"saved": True}
    return {"saved": True, "is_correct": bool(is_correct), "xp_gain": xp_gain, **review}


def api_finish(conn: sqlite3.Connection, attempt_id: str, _body=None) -> dict:
    attempt = _get_attempt(conn, attempt_id)
    rows = conn.execute(
        "SELECT aq.question_id, q.topic_id, q.text, a.choice, COALESCE(a.is_correct, 0) AS ok "
        "FROM attempt_questions aq JOIN questions q ON q.id = aq.question_id "
        "LEFT JOIN answers a ON a.attempt_id = aq.attempt_id AND a.question_id = aq.question_id "
        "WHERE aq.attempt_id = ? ORDER BY aq.position",
        (attempt_id,),
    ).fetchall()
    score = sum(r["ok"] for r in rows)
    if not attempt["finished_at"]:
        conn.execute("UPDATE attempts SET finished_at = ?, score = ? WHERE id = ?", (now(), score, attempt_id))
    titles = {r["id"]: r["title"] for r in conn.execute("SELECT id, title FROM topics")}
    by_topic: dict[str, dict] = {}
    review = []
    for r in rows:
        t = by_topic.setdefault(r["topic_id"], {"topic": titles.get(r["topic_id"], r["topic_id"]), "ok": 0, "total": 0})
        t["total"] += 1
        t["ok"] += r["ok"]
        opts = {o["key"]: o["text"] for o in conn.execute(
            "SELECT key, text FROM options WHERE question_id = ?", (r["question_id"],))}
        item = _review(conn, r["question_id"])
        review.append(
            {
                "id": r["question_id"],
                "text": r["text"],
                "choice": r["choice"],
                "choice_text": opts.get(r["choice"]),
                "correct_text": opts[item["correct"]],
                "is_correct": bool(r["ok"]),
                **item,
            }
        )
    return {
        "name": attempt["name"],
        "mode": attempt["mode"],
        "score": score,
        "total": len(rows),
        "by_topic": list(by_topic.values()),
        "review": review,
    }


def api_stats(conn: sqlite3.Connection, _body=None) -> dict:
    recent = [
        dict(r)
        for r in conn.execute(
            "SELECT name, mode, score, total, finished_at FROM attempts "
            "WHERE finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT 30"
        )
    ]
    topics = [
        dict(r)
        for r in conn.execute(
            "SELECT t.title AS topic, COUNT(a.question_id) AS answers, "
            "ROUND(100.0 * AVG(a.is_correct)) AS accuracy "
            "FROM answers a JOIN questions q ON q.id = a.question_id JOIN topics t ON t.id = q.topic_id "
            "GROUP BY t.id HAVING answers > 0 ORDER BY accuracy ASC"
        )
    ]
    hardest = [
        dict(r)
        for r in conn.execute(
            "SELECT q.id, q.text, COUNT(*) AS answers, ROUND(100.0 * AVG(a.is_correct)) AS accuracy "
            "FROM answers a JOIN questions q ON q.id = a.question_id "
            "GROUP BY q.id HAVING answers >= 3 ORDER BY accuracy ASC, answers DESC LIMIT 10"
        )
    ]
    return {"recent": recent, "topics": topics, "hardest": hardest}


GRADES = [  # (порог XP, грейд)
    (0, "Пользователь"),
    (250, "Практик"),
    (550, "Специалист"),
    (850, "Эксперт"),
    (950, "Архитектор"),
]
MASTERY = [(0.9, "Экспертиза"), (0.7, "Уверенно"), (0.4, "Рабочий уровень"), (0.0, "Знакомство")]
XP_MASTERED = 10  # вопрос, на который последний ответ верный
XP_PRACTICE = 2  # каждый повторный верный ответ


def _grade(xp: int) -> dict:
    current = GRADES[0]
    nxt = None
    for i, g in enumerate(GRADES):
        if xp >= g[0]:
            current = g
            nxt = GRADES[i + 1] if i + 1 < len(GRADES) else None
    return {
        "title": current[1],
        "from": current[0],
        "next_title": nxt[1] if nxt else None,
        "next_at": nxt[0] if nxt else None,
    }


def api_profile(conn: sqlite3.Connection, name: str) -> dict:
    """Skill profile across all attempts of one name: XP, grade, topic mastery and achievements."""
    name = name.strip()[:60]
    if not name:
        raise ApiError(HTTPStatus.BAD_REQUEST, "Укажите имя")
    rows = conn.execute(
        "SELECT a.question_id, a.is_correct, a.answered_at, q.topic_id, t.mode, t.id AS attempt_id "
        "FROM answers a JOIN attempts t ON t.id = a.attempt_id JOIN questions q ON q.id = a.question_id "
        "WHERE t.name = ? AND q.active = 1 ORDER BY a.answered_at",
        (name,),
    ).fetchall()
    latest: dict[str, sqlite3.Row] = {}
    correct_total = 0
    for r in rows:
        latest[r["question_id"]] = r
        correct_total += r["is_correct"]
    mastered = {qid for qid, r in latest.items() if r["is_correct"]}
    xp = XP_MASTERED * len(mastered) + XP_PRACTICE * max(0, correct_total - len(mastered))

    topics = []
    for t in conn.execute(
        "SELECT t.id, t.title, t.optional, (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id AND q.active = 1) AS n "
        "FROM topics t ORDER BY t.position"
    ):
        if not t["n"]:
            continue
        ids = {r["id"] for r in conn.execute("SELECT id FROM questions WHERE topic_id = ? AND active = 1", (t["id"],))}
        done = len(ids & mastered)
        share = done / t["n"]
        level = next(label for bound, label in MASTERY if share >= bound)
        topics.append({"id": t["id"], "title": t["title"], "mastered": done, "total": t["n"], "level": level,
                       "optional": bool(t["optional"])})

    finished = conn.execute(
        "SELECT id, mode, score, total FROM attempts WHERE name = ? AND finished_at IS NOT NULL", (name,)
    ).fetchall()
    best_streak = 0
    for attempt in finished:
        streak = 0
        for r in conn.execute(
            "SELECT a.is_correct FROM attempt_questions aq LEFT JOIN answers a "
            "ON a.attempt_id = aq.attempt_id AND a.question_id = aq.question_id "
            "WHERE aq.attempt_id = ? ORDER BY aq.position",
            (attempt["id"],),
        ):
            streak = streak + 1 if r["is_correct"] else 0
            best_streak = max(best_streak, streak)
    by_id = {t["id"]: t for t in topics}
    docs_ids = {r["id"] for r in conn.execute("SELECT id FROM questions WHERE active = 1 AND id LIKE 'D-%'")}
    main_topics = [t for t in topics if not t["optional"]]
    total_q = sum(t["total"] for t in main_topics)
    main_mastered = sum(t["mastered"] for t in main_topics)

    def full(tid: str) -> bool:
        t = by_id.get(tid)
        return bool(t) and t["mastered"] == t["total"]

    achievements = [
        ("first-run", "Первый прогон", "Завершить первую попытку", bool(finished)),
        ("streak-10", "Без отката", "10 верных ответов подряд в одной попытке", best_streak >= 10),
        ("clean-exam", "Чистый экзамен", "Экзамен от 10 вопросов без единой ошибки",
         any(a["mode"] == "exam" and a["total"] >= 10 and a["score"] == a["total"] for a in finished)),
        ("basics", "Фундамент", "Освоить все вопросы темы «Claude в работе: основы»", full("00")),
        ("hooks", "Хуки под контролем", "Освоить все вопросы темы «Хуки»", full("07")),
        ("perimeter", "Периметр", "Освоить все вопросы темы «Безопасность»", full("13")),
        ("pipeline", "Конвейер", "Освоить все вопросы темы «Продвинутые приёмы и CI/CD»", full("09")),
        ("by-the-docs", "Сверено с документацией", "Освоить все вопросы, составленные по официальной документации",
         bool(docs_ids) and docs_ids <= mastered),
        ("coverage", "Полное покрытие", "Хотя бы «Рабочий уровень» во всех темах основного курса",
         bool(main_topics) and all(t["mastered"] / t["total"] >= 0.4 for t in main_topics)),
        ("expert", "Высшая лига", "Освоить все задачи экспертной секции", full("99")),
    ]
    return {
        "name": name,
        "xp": xp,
        "grade": _grade(xp),
        "mastered": main_mastered,
        "total": total_q,
        "best_streak": best_streak,
        "attempts": len(finished),
        "open_attempt": _open_attempt(conn, name),
        "topics": topics,
        "achievements": [
            {"id": a, "title": ti, "description": d, "earned": e} for a, ti, d, e in achievements
        ],
    }


ROUTES = [
    ("GET", re.compile(r"^/api/profile$"), lambda c, m, b: api_profile(c, b.get("name", ""))),
    ("GET", re.compile(r"^/api/meta$"), lambda c, m, b: api_meta(c)),
    ("GET", re.compile(r"^/api/stats$"), lambda c, m, b: api_stats(c)),
    ("POST", re.compile(r"^/api/attempts$"), lambda c, m, b: api_create_attempt(c, b)),
    ("GET", re.compile(r"^/api/attempts/([0-9a-f]{32})$"), lambda c, m, b: api_get_attempt(c, m.group(1))),
    ("POST", re.compile(r"^/api/attempts/([0-9a-f]{32})/answer$"), lambda c, m, b: api_answer(c, m.group(1), b)),
    ("POST", re.compile(r"^/api/attempts/([0-9a-f]{32})/finish$"), lambda c, m, b: api_finish(c, m.group(1))),
]


class Handler(SimpleHTTPRequestHandler):
    server_version = "ClaudeCodeTrainer/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(STATIC_DIR), **kwargs)

    def log_message(self, fmt, *args):  # one line per request on stderr
        sys.stderr.write("%s %s\n" % (self.address_string(), fmt % args))

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        super().end_headers()

    def _json(self, status: int, payload: dict) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _strip_base(self) -> str | None:
        """Return the path below BASE_PATH, or None when the request is outside it."""
        path = self.path.split("?", 1)[0]
        if not BASE_PATH:
            return path
        if path == BASE_PATH or path.startswith(BASE_PATH + "/"):
            return path[len(BASE_PATH):] or "/"
        return None

    def _dispatch(self, method: str) -> bool:
        path = self._strip_base()
        if path is None:
            if self.path.split("?", 1)[0] in ("/", "/healthz") and method == "GET":
                if self.path.startswith("/healthz"):
                    self._json(200, {"status": "ok"})
                    return True
                self.send_response(302)
                self.send_header("Location", BASE_PATH + "/")
                self.end_headers()
                return True
            self._json(404, {"error": "Не найдено"})
            return True
        if BASE_PATH and self.path.split("?", 1)[0] == BASE_PATH:
            self.send_response(301)
            self.send_header("Location", BASE_PATH + "/")
            self.end_headers()
            return True
        if path == "/healthz":
            self._json(200, {"status": "ok"})
            return True
        if not path.startswith("/api/"):
            return False
        for verb, pattern, fn in ROUTES:
            match = pattern.match(path)
            if match and verb == method:
                break
        else:
            self._json(404, {"error": "Не найдено"})
            return True
        body: dict = {}
        if method == "GET" and "?" in self.path:
            body = {k: v[0] for k, v in parse_qs(self.path.split("?", 1)[1]).items()}
        if method == "POST":
            length = int(self.headers.get("Content-Length") or 0)
            if length > MAX_BODY:
                self._json(413, {"error": "Слишком большой запрос"})
                return True
            raw = self.rfile.read(length) if length else b"{}"
            try:
                body = json.loads(raw or b"{}")
                if not isinstance(body, dict):
                    raise ValueError
            except ValueError:
                self._json(400, {"error": "Некорректный JSON"})
                return True
        try:
            with connect() as conn:
                self._json(200, fn(conn, match, body))
        except ApiError as err:
            self._json(err.status, {"error": err.message})
        return True

    def translate_path(self, path):
        # Static files are looked up below BASE_PATH only.
        stripped = path.split("?", 1)[0]
        if BASE_PATH and stripped.startswith(BASE_PATH):
            stripped = stripped[len(BASE_PATH):] or "/"
        return super().translate_path(stripped)

    def do_GET(self):
        if not self._dispatch("GET"):
            super().do_GET()

    def do_HEAD(self):
        path = self._strip_base()
        if path is None or path.startswith("/api/") or path == "/healthz":
            self.send_response(405)
            self.end_headers()
            return
        super().do_HEAD()

    def do_POST(self):
        if not self._dispatch("POST"):
            self._json(404, {"error": "Не найдено"})


def main() -> None:
    count = init_db()
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "8080"))
    print(f"Загружено вопросов: {count}. База: {DB_PATH}. Адрес: http://{host}:{port}{BASE_PATH}/", flush=True)
    ThreadingHTTPServer((host, port), Handler).serve_forever()


if __name__ == "__main__":
    main()
