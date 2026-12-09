"""Telegram-бот: long polling (без входящего Ingress), команды и кнопки.

/start  — свежая подборка: самые важные новости, которые вы ещё не видели.
«Ещё»   — следующая порция, ниже по важности. Не нажали — ничего не приходит.
«📖 N»  — полный перевод новости N.
/top    — сбросить «уже показано» и начать сначала.
Бот отвечает только чатам из ALLOWED_CHAT_IDS: это личный дайджест.
"""
from __future__ import annotations

import json
import logging
import os
import time
import urllib.error
import urllib.request

from . import feed, render

log = logging.getLogger("news_digest.bot")
PAGE = 5


class Handlers:
    """Логика без сети: принимает update, возвращает список вызовов Telegram API. Её и тестируем."""

    def __init__(self, store, allowed: set[int], llm=None, page_size: int = PAGE) -> None:
        self.store, self.allowed, self.llm, self.page_size = store, allowed, llm, page_size

    def handle(self, update: dict) -> list[tuple[str, dict]]:
        if "message" in update:
            msg = update["message"]
            chat = msg["chat"]["id"]
            if chat not in self.allowed:
                return []
            text = (msg.get("text") or "").strip()
            if text.startswith("/top"):
                self.store.reset_shown(chat)
                return self._page(chat)
            if text.startswith("/start") or text.lower() in {"ещё", "еще", "новости"}:
                return self._page(chat)
            return [("sendMessage", {"chat_id": chat, "text": "Нажмите /start или кнопку «Ещё новости»."})]
        if "callback_query" in update:
            cq = update["callback_query"]
            chat = cq["message"]["chat"]["id"]
            if chat not in self.allowed:
                return []
            calls: list[tuple[str, dict]] = [("answerCallbackQuery", {"callback_query_id": cq["id"]})]
            data = cq.get("data", "")
            if data == "more":
                return calls + self._page(chat)
            if data.startswith("full:"):
                return calls + self._full(chat, data[5:])
            return calls
        return []

    def _page(self, chat: int) -> list[tuple[str, dict]]:
        shown = self.store.shown_ids(chat)
        page = feed.next_page(self.store.ranked(), shown, self.page_size)
        start = len(shown) + 1
        text, kb = render.page_message(page.stories, start, page.has_more)
        self.store.mark_shown(chat, [s.id for s in page.stories])
        return [("sendMessage", {"chat_id": chat, "text": text, "parse_mode": "HTML",
                                 "disable_web_page_preview": True, "reply_markup": kb})]

    def _full(self, chat: int, story_id: str) -> list[tuple[str, dict]]:
        story = self.store.get(story_id)
        if story is None:
            return [("sendMessage", {"chat_id": chat, "text": "Новость уже убрана из подборки."})]
        if not story.full_ru and self.llm is not None:
            try:
                story.full_ru = self.llm.translate(story)  # перевод по требованию, потом из базы
                self.store.save([story])
            except Exception as exc:  # noqa: BLE001 — без перевода отдаём оригинал, бот не падает
                log.warning("translate failed: %s", type(exc).__name__)
        return [("sendMessage", {"chat_id": chat, "text": part, "parse_mode": "HTML",
                                 "disable_web_page_preview": True})
                for part in render.full_message(story)]


class TelegramAPI:  # pragma: no cover — сеть
    def __init__(self, token: str) -> None:
        self._base = f"https://api.telegram.org/bot{token}/"  # токен не логируется

    def call(self, method: str, params: dict, timeout: float = 40.0) -> dict:
        req = urllib.request.Request(self._base + method, data=json.dumps(params).encode(),
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
            return json.load(resp)


def run(store, llm=None) -> None:  # pragma: no cover — бесконечный цикл
    api = TelegramAPI(os.environ["TELEGRAM_BOT_TOKEN"])
    allowed = {int(x) for x in os.environ.get("ALLOWED_CHAT_IDS", "").split(",") if x.strip()}
    handlers = Handlers(store, allowed, llm)
    offset = 0
    while True:
        try:
            res = api.call("getUpdates", {"offset": offset, "timeout": 30,
                                          "allowed_updates": ["message", "callback_query"]}, timeout=40)
            for upd in res.get("result", []):
                offset = upd["update_id"] + 1
                try:
                    for method, params in handlers.handle(upd):
                        api.call(method, params)
                except Exception as exc:  # noqa: BLE001 — одно сообщение не останавливает бота
                    log.warning("update failed: %s", type(exc).__name__)
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            log.warning("telegram polling error: %s", type(exc).__name__)
            time.sleep(5)
