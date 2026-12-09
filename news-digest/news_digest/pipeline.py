"""Один проход: собрать → склеить дубли → триаж LLM → ранжировать → сохранить."""
from __future__ import annotations

import logging
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from . import collect, dedup, rank
from .model import Item, Story

log = logging.getLogger("news_digest.pipeline")


def run_once(sources: list[dict], store, llm=None, get=collect.http_get,
             max_age_h: float = 48, now: datetime | None = None, workers: int = 8) -> list[Story]:
    now = now or datetime.now(timezone.utc)
    items: list[Item] = []
    for src in sources:
        if src.get("status") != "active":
            continue
        try:
            items += collect.collect_source(src, get)
        except Exception as exc:  # noqa: BLE001 — один упавший источник не роняет проход
            log.warning("source failed: %s (%s)", src["name"], type(exc).__name__)
    cutoff = now - timedelta(hours=max_age_h)
    fresh = [i for i in items if i.published is None or _aware(i.published) >= cutoff]
    stories = dedup.cluster(fresh)
    # Уже разобранные LLM истории берут анонс из базы до сохранения, чтобы его не затереть.
    new = [s for s in stories if not _already_triaged(store, s)] if llm is not None else []
    # Сначала сохраняем с эвристической оценкой: /start работает сразу, не дожидаясь LLM.
    ranked = rank.rank(stories, now)
    store.save(ranked)
    log.info("collected %d items, %d stories", len(fresh), len(ranked))
    if not new:
        return ranked

    failures: list[str] = []
    stop = threading.Event()

    def triage(s: Story) -> None:
        if stop.is_set():
            return
        try:
            llm.triage(s)
        except Exception as exc:  # noqa: BLE001
            failures.append(str(exc) or type(exc).__name__)
            # Ключ не принят или endpoint не тот: дальше в этом проходе не долбим.
            if getattr(exc, "status", None) in (401, 403, 404) or len(failures) >= 10:
                stop.set()

    with ThreadPoolExecutor(max_workers=workers) as pool:
        list(pool.map(triage, new))
    if failures:
        log.warning("triage failed for %d of %d stories; first error: %s", len(failures), len(new), failures[0])
    ranked = rank.rank(stories, now)
    store.save(ranked)
    log.info("triaged %d stories", len(new))
    return ranked


def _already_triaged(store, story: Story) -> bool:
    """Не тратим LLM повторно: если в базе уже есть анонс, переносим его в свежую историю."""
    old = store.get(story.id)
    if old is None or not old.teaser_ru:
        return False
    story.category, story.interest = old.category, old.interest
    story.headline_ru, story.teaser_ru, story.full_ru = old.headline_ru, old.teaser_ru, old.full_ru
    return True


def _aware(d: datetime) -> datetime:
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
