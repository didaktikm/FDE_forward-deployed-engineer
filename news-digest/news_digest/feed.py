"""Выдача порциями: /start — самые важные свежие, «Ещё» — следующая, менее важная порция.

Состояние читателя — множество уже показанных id. Порция не повторяет показанное.
"""
from __future__ import annotations

from dataclasses import dataclass

from .model import Story


@dataclass
class Page:
    stories: list[Story]
    has_more: bool


def next_page(ranked: list[Story], shown: set[str], size: int = 5,
              category: str | None = None, min_score: float = 0.0) -> Page:
    pool = [s for s in ranked if s.id not in shown and s.score >= min_score
            and (category is None or s.category == category)]
    page = pool[:size]
    return Page(stories=page, has_more=len(pool) > size)
