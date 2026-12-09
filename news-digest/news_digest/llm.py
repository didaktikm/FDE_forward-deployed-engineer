"""LLM через OpenAI-совместимый endpoint: триаж (категория, интерес, анонс) и полный перевод.

Ключ только из окружения (LLM_API_KEY, Secret в Kubernetes). В лог ключ и тексты запросов не пишутся.
"""
from __future__ import annotations

import json
import logging
import os
import re
import urllib.error
import urllib.request

from .model import CATEGORIES, Story

log = logging.getLogger("news_digest.llm")
_SECRETISH = re.compile(r"(sk-|Bearer\s+)[A-Za-z0-9._-]+")


class LLMError(RuntimeError):
    """Ошибка endpoint с кодом и коротким телом ответа (без ключа) — для логов и диагностики."""

    def __init__(self, status: int, body: str) -> None:
        self.status = status
        super().__init__(f"HTTP {status}: {_SECRETISH.sub('***', body)[:300]}")

TRIAGE_PROMPT = """Ты редактор ежедневного русскоязычного дайджеста новостей ИИ для инженера.
Читатель ценит: новые модели и их возможности, API и цены, инструменты разработчика, агентов,
практические инструкции, важные исследования. Неинтересно: генерация картинок и видео без
технической сути, дизайн сайтов, маркетинг, слухи без источника, мемы.
Верни строго JSON: {"category": одна из [%s], "interest": число 0..10,
"headline_ru": заголовок до 90 символов, "teaser_ru": 2-3 предложения: что сделано и почему это важно}."""

TRANSLATE_PROMPT = """Переведи текст на русский язык полностью, без сокращений и пересказа.
Сохрани структуру абзацев, списки, названия продуктов, код и числа. Без вступлений от себя."""


class LLM:
    def __init__(self, base_url: str | None = None, api_key: str | None = None,
                 triage_model: str | None = None, translate_model: str | None = None,
                 timeout: float = 120.0) -> None:
        self.base_url = (base_url or os.environ.get("LLM_BASE_URL", "")).rstrip("/")
        self.api_key = api_key or os.environ.get("LLM_API_KEY", "")
        self.triage_model = triage_model or os.environ.get("LLM_TRIAGE_MODEL", "jun/ext/gpt-6.2-sol")
        self.translate_model = translate_model or os.environ.get("LLM_TRANSLATE_MODEL", "jun/ext/gpt-6.2-astra")
        self.timeout = timeout

    def chat(self, model: str, system: str, user: str, json_mode: bool = False) -> str:
        body = {"model": model, "temperature": 0.2,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
        if json_mode:
            body["response_format"] = {"type": "json_object"}
        req = urllib.request.Request(
            f"{self.base_url}/chat/completions", data=json.dumps(body).encode(),
            headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:  # noqa: S310
                data = json.load(resp)
        except urllib.error.HTTPError as exc:
            body = exc.read(2000).decode("utf-8", "replace") if exc.fp else ""
            # Не все OpenAI-совместимые endpoint знают response_format: повтор без него.
            if json_mode and exc.code in (400, 422):
                return self.chat(model, system, user, json_mode=False)
            raise LLMError(exc.code, body) from None
        return data["choices"][0]["message"]["content"]

    def triage(self, story: Story) -> None:
        p = story.primary
        user = f"Источник: {p.source}\nЗаголовок: {p.title}\nТекст: {p.text[:4000]}\n" \
               f"Также пишут: {', '.join(story.sources)}"
        raw = self.chat(self.triage_model, TRIAGE_PROMPT % ", ".join(CATEGORIES), user, json_mode=True)
        apply_triage(story, raw)

    def translate(self, story: Story) -> str:
        p = story.primary
        if p.lang == "ru":
            return p.text
        return self.chat(self.translate_model, TRANSLATE_PROMPT, f"{p.title}\n\n{p.text}")


def apply_triage(story: Story, raw: str) -> None:
    """Разбирает ответ триажа; мусор не роняет пайплайн, а оставляет эвристику."""
    try:
        data = json.loads(raw)
    except (TypeError, ValueError):
        # Без JSON-режима модель может обернуть ответ в ```json ... ``` или текст.
        m = re.search(r"\{.*\}", raw or "", re.S)
        try:
            data = json.loads(m.group(0)) if m else None
        except ValueError:
            data = None
    if not isinstance(data, dict):
        return
    if data.get("category") in CATEGORIES:
        story.category = data["category"]
    try:
        story.interest = max(0.0, min(10.0, float(data.get("interest", story.interest))))
    except (TypeError, ValueError):
        pass
    story.headline_ru = str(data.get("headline_ru") or story.headline_ru)[:120]
    story.teaser_ru = str(data.get("teaser_ru") or story.teaser_ru)[:600]
