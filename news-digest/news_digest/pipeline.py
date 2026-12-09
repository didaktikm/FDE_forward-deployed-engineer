"""Один проход: собрать → склеить дубли → триаж LLM → ранжировать → сохранить."""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from . import collect, dedup, rank
from .model import Item, Story

log = logging.getLogger("news_digest.pipeline")


def run_once(sources: list[dict], store, llm=None, get=collect.http_get,
             max_age_h: float = 48, now: datetime | None = None) -> list[Story]:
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
    if llm is not None:
        for s in stories:
            try:
                llm.triage(s)
            except Exception as exc:  # noqa: BLE001
                log.warning("triage failed: %s", type(exc).__name__)
    ranked = rank.rank(stories, now)
    store.save(ranked)
    log.info("collected %d items, %d stories", len(fresh), len(ranked))
    return ranked


def _aware(d: datetime) -> datetime:
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
