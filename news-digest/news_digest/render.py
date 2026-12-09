"""Тексты и кнопки для Telegram (parse_mode=HTML). Лимит сообщения — 4096 символов."""
from __future__ import annotations

import html

from .dedup import canonical_url
from .model import CATEGORIES, Story

LIMIT = 4096


def story_card(story: Story, n: int) -> str:
    p = story.primary
    head = html.escape(story.headline_ru or p.title)
    raw = story.teaser_ru or p.text
    if not story.teaser_ru and raw.startswith(p.title):
        raw = raw[len(p.title):].strip()  # у Telegram-поста заголовок — первая строка текста
    teaser = html.escape(raw[:280])
    cat = CATEGORIES.get(story.category, CATEGORIES["other"])[0]
    also = len(story.sources) - 1
    more = f" · ещё {also} ист." if also > 0 else ""
    body = f"{teaser}\n" if teaser else ""
    return (f"<b>{n}. {head}</b>\n{body}"
            f"<i>{html.escape(cat)}</i> · <a href=\"{html.escape(canonical_url(p.url), quote=True)}\">{html.escape(p.source)}</a>{more}")


def page_message(stories: list[Story], start: int, has_more: bool) -> tuple[str, dict]:
    """Порция анонсов одним сообщением и клавиатура: «Полностью N» на каждую новость и «Ещё»."""
    if not stories:
        return "Свежих новостей больше нет. Загляните позже.", {"inline_keyboard": []}
    text = "\n\n".join(story_card(s, start + i) for i, s in enumerate(stories))
    rows = [[{"text": f"📖 {start + i}", "callback_data": f"full:{s.id}"} for i, s in enumerate(stories)]]
    if has_more:
        rows.append([{"text": "Ещё новости", "callback_data": "more"}])
    return text[:LIMIT], {"inline_keyboard": rows}


def split_long(text: str, limit: int = LIMIT) -> list[str]:
    """Режет длинный перевод по абзацам, чтобы каждая часть влезала в сообщение."""
    parts, cur = [], ""
    for para in text.split("\n"):
        while len(para) > limit:
            parts.append(para[:limit])
            para = para[limit:]
        if len(cur) + len(para) + 1 > limit:
            parts.append(cur)
            cur = para
        else:
            cur = f"{cur}\n{para}" if cur else para
    if cur:
        parts.append(cur)
    return parts


def full_message(story: Story) -> list[str]:
    p = story.primary
    head = f"<b>{html.escape(story.headline_ru or p.title)}</b>\n<a href=\"{html.escape(p.url, quote=True)}\">Оригинал: {html.escape(p.source)}</a>\n\n"
    body = html.escape(story.full_ru or p.text)
    chunks = split_long(head + body)
    return chunks
