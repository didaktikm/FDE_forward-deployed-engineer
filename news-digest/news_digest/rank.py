"""Ранжирование: интерес от LLM, вес категории, первичность источника, резонанс и свежесть."""
from __future__ import annotations

import math
import re
from datetime import datetime, timezone

from .model import CATEGORIES, Story

# Эвристика категории, пока нет LLM или LLM не ответил. LLM-триаж её перекрывает.
_RULES: list[tuple[str, re.Pattern[str]]] = [
    ("graphics", re.compile(r"\b(video|image|видео|ролик|картинк|изображен|midjourney|sora|veo|kling|runway|анимац|генерац\w* (видео|изображ))", re.I)),
    ("design", re.compile(r"\b(дизайн\w*|design (system|of)|figma|ui kit|лендинг|website design)", re.I)),
    ("api", re.compile(r"\b(api|sdk|endpoint|rate limit|pricing|batch|changelog|release notes)\b", re.I)),
    ("dev-tools", re.compile(r"\b(claude code|codex|cursor|copilot|ide|cli|vscode|vibe ?coding|вайб.?кодинг)\b", re.I)),
    ("agents", re.compile(r"\b(agent|агент\w*|mcp|tool use|computer use)\b", re.I)),
    ("open-models", re.compile(r"\b(open[- ]weights?|открыт\w+ вес|hugging ?face|gguf|ollama|llama|qwen|deepseek|mistral)\b", re.I)),
    ("models", re.compile(r"\b(model|модел\w*|gpt-?\d|claude|gemini|grok|llm|release|релиз|launch)\b", re.I)),
    ("guides", re.compile(r"\b(guide|how to|tutorial|best practices|cookbook|инструкц\w*|гайд|как )\b", re.I)),
    ("research", re.compile(r"\b(paper|arxiv|статья|исследован\w*|benchmark|бенчмарк)\b", re.I)),
    ("infra", re.compile(r"\b(gpu|nvidia|tpu|datacenter|дата.?центр|chip|чип\w*)\b", re.I)),
    ("industry", re.compile(r"\b(funding|raises|ipo|valuation|revenue|выручк\w*|инвестиц\w*|оценк\w*)\b", re.I)),
    ("safety", re.compile(r"\b(safety|regulation|law|закон\w*|регулир\w*|безопасност\w*)\b", re.I)),
]


def guess_category(text: str) -> str:
    for name, rx in _RULES:
        if rx.search(text):
            return name
    return "other"


# Предрелизы (alpha/beta/rc/nightly) — шум: в ленте только если больше нечего читать.
_PRERELEASE = re.compile(r"(\b|[-.])(alpha|beta|rc|nightly|preview|dev)[.\d-]*\b", re.I)


def is_prerelease(title: str) -> bool:
    return bool(_PRERELEASE.search(title))


def score(story: Story, now: datetime | None = None, half_life_h: float = 36.0) -> float:
    """Итоговый балл. Чем выше, тем раньше показываем."""
    now = now or datetime.now(timezone.utc)
    weight = CATEGORIES.get(story.category, CATEGORIES["other"])[1]
    tier_bonus = {1: 1.25, 2: 1.0, 3: 0.8}[story.primary.tier]
    # Резонанс: о новости пишут независимые источники. Логарифм, чтобы 20 репостов не забивали всё.
    resonance = 1.0 + 0.35 * math.log1p(max(0, len(story.sources) - 1))
    published = story.published
    if published is None:
        freshness = 0.7
    else:
        if published.tzinfo is None:
            published = published.replace(tzinfo=timezone.utc)
        age_h = max(0.0, (now - published).total_seconds() / 3600)
        freshness = 0.5 ** (age_h / half_life_h)
    pre = 0.3 if is_prerelease(story.primary.title) else 1.0
    return round(story.interest * weight * tier_bonus * resonance * freshness * pre, 4)


def rank(stories: list[Story], now: datetime | None = None) -> list[Story]:
    for s in stories:
        if s.category == "other":
            p = s.primary
            s.category = guess_category(f"{p.title} {p.text[:500]}")
        s.score = score(s, now)
    return sorted(stories, key=lambda s: s.score, reverse=True)
