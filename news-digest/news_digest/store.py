"""Хранилище историй и состояния читателя. MemoryStore — для тестов и dry-run, PgStore — в кластере."""
from __future__ import annotations

import json
from dataclasses import asdict
from datetime import datetime

from .model import Item, Story

SCHEMA = """
CREATE TABLE IF NOT EXISTS stories (
  id          text PRIMARY KEY,
  day         date NOT NULL,
  category    text NOT NULL,
  interest    real NOT NULL,
  score       real NOT NULL,
  headline_ru text NOT NULL DEFAULT '',
  teaser_ru   text NOT NULL DEFAULT '',
  full_ru     text NOT NULL DEFAULT '',
  items       jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stories_day_score ON stories (day DESC, score DESC);
-- Что уже показано читателю: «Ещё» не повторяет новости.
CREATE TABLE IF NOT EXISTS shown (
  chat_id  bigint NOT NULL,
  story_id text   NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  shown_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chat_id, story_id)
);
-- Разрешённые чаты: бот отвечает только им.
CREATE TABLE IF NOT EXISTS chats (
  chat_id bigint PRIMARY KEY,
  added_at timestamptz NOT NULL DEFAULT now()
);
"""


def _items_json(items: list[Item]) -> str:
    return json.dumps([{**asdict(i), "published": i.published.isoformat() if i.published else None}
                       for i in items], ensure_ascii=False)


def _items_load(raw) -> list[Item]:
    data = raw if isinstance(raw, list) else json.loads(raw)
    out = []
    for d in data:
        d = dict(d)
        d["published"] = datetime.fromisoformat(d["published"]) if d.get("published") else None
        out.append(Item(**d))
    return out


class MemoryStore:
    def __init__(self) -> None:
        self.stories: dict[str, Story] = {}
        self.shown: dict[int, set[str]] = {}

    def save(self, stories: list[Story]) -> None:
        for s in stories:
            self.stories[s.id] = s

    def ranked(self) -> list[Story]:
        return sorted(self.stories.values(), key=lambda s: s.score, reverse=True)

    def get(self, story_id: str) -> Story | None:
        return self.stories.get(story_id)

    def shown_ids(self, chat_id: int) -> set[str]:
        return set(self.shown.get(chat_id, set()))

    def mark_shown(self, chat_id: int, ids: list[str]) -> None:
        self.shown.setdefault(chat_id, set()).update(ids)

    def reset_shown(self, chat_id: int) -> None:
        self.shown.pop(chat_id, None)


class PgStore:  # pragma: no cover — проверяется в кластере, в unit-тестах нет Postgres
    def __init__(self, dsn: str) -> None:
        import psycopg  # noqa: PLC0415 — зависимость нужна только в кластере

        self.conn = psycopg.connect(dsn, autocommit=True)
        self.conn.execute(SCHEMA)

    def save(self, stories: list[Story]) -> None:
        for s in stories:
            day = (s.published or datetime.now()).date()
            self.conn.execute(
                """INSERT INTO stories (id, day, category, interest, score, headline_ru, teaser_ru, full_ru, items)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb)
                   ON CONFLICT (id) DO UPDATE SET category=EXCLUDED.category, interest=EXCLUDED.interest,
                     score=EXCLUDED.score, headline_ru=EXCLUDED.headline_ru, teaser_ru=EXCLUDED.teaser_ru,
                     full_ru=CASE WHEN EXCLUDED.full_ru <> '' THEN EXCLUDED.full_ru ELSE stories.full_ru END,
                     items=EXCLUDED.items""",
                (s.id, day, s.category, s.interest, s.score, s.headline_ru, s.teaser_ru, s.full_ru,
                 _items_json(s.items)))

    def _row(self, r) -> Story:
        return Story(id=r[0], category=r[1], interest=r[2], score=r[3], headline_ru=r[4],
                     teaser_ru=r[5], full_ru=r[6], items=_items_load(r[7]))

    def ranked(self, days: int = 2) -> list[Story]:
        rows = self.conn.execute(
            "SELECT id, category, interest, score, headline_ru, teaser_ru, full_ru, items FROM stories "
            "WHERE day >= current_date - %s ORDER BY score DESC LIMIT 300", (days,)).fetchall()
        return [self._row(r) for r in rows]

    def get(self, story_id: str) -> Story | None:
        r = self.conn.execute(
            "SELECT id, category, interest, score, headline_ru, teaser_ru, full_ru, items FROM stories WHERE id=%s",
            (story_id,)).fetchone()
        return self._row(r) if r else None

    def shown_ids(self, chat_id: int) -> set[str]:
        return {r[0] for r in self.conn.execute("SELECT story_id FROM shown WHERE chat_id=%s", (chat_id,))}

    def mark_shown(self, chat_id: int, ids: list[str]) -> None:
        for i in ids:
            self.conn.execute("INSERT INTO shown (chat_id, story_id) VALUES (%s,%s) ON CONFLICT DO NOTHING",
                              (chat_id, i))

    def reset_shown(self, chat_id: int) -> None:
        self.conn.execute("DELETE FROM shown WHERE chat_id=%s", (chat_id,))
