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
              category: str | None = None, min_score: float = 0.0, per_source: int = 2) -> Page:
    """Порция без повторов. Не больше per_source новостей одного источника в порции,
    чтобы пачка релизов одного репозитория не забивала ленту; остальные уходят в «Ещё»."""
    pool = [s for s in ranked if s.id not in shown and s.score >= min_score
            and (category is None or s.category == category)]
    page: list[Story] = []
    used: dict[str, int] = {}
    for s in pool:
        src = s.primary.source
        if used.get(src, 0) >= per_source:
            continue
        page.append(s)
        used[src] = used.get(src, 0) + 1
        if len(page) == size:
            break
    if len(page) < size:  # источников мало — добираем без ограничения
        page += [s for s in pool if s not in page][:size - len(page)]
    return Page(stories=page, has_more=len(pool) > len(page))
