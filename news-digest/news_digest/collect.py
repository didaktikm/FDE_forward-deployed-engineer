"""Сбор публикаций: RSS/Atom и публичные Telegram-каналы (t.me/s/<username>). Только stdlib.

HTML-страницы без ленты (fetch: html) и приватные каналы через Telethon подключаются
отдельными сборщиками; формат на выходе тот же — список Item.
"""
from __future__ import annotations

import html
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser

from .model import Item

UA = "fdecraft-news-digest/0.1 (+https://fdecraft.ru)"
_TAG = re.compile(r"<[^>]+>")
_ATOM = "{http://www.w3.org/2005/Atom}"


def http_get(url: str, timeout: float = 20.0) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310 — адреса только из sources.yaml
        return resp.read(5_000_000)


def strip_html(text: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(_TAG.sub(" ", text or ""))).strip()


def _date(value: str | None) -> datetime | None:
    if not value:
        return None
    value = value.strip()
    try:
        return parsedate_to_datetime(value)
    except (TypeError, ValueError):
        pass
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


_BAD_XML_CHARS = re.compile(rb"[\x00-\x08\x0b\x0c\x0e-\x1f]")
_BARE_AMP = re.compile(rb"&(?!(?:[a-zA-Z][a-zA-Z0-9]{1,31}|#[0-9]{1,7}|#x[0-9a-fA-F]{1,6});)")
_HTML_ENTITY = re.compile(rb"&([a-zA-Z][a-zA-Z0-9]{1,31});")
_XML_ENTITIES = {b"amp", b"lt", b"gt", b"quot", b"apos"}


def _repair_xml(data: bytes) -> bytes:
    """Чинит типичные поломки лент: управляющие символы, голые &, HTML-сущности вроде &nbsp;."""
    data = _BAD_XML_CHARS.sub(b"", data.lstrip(b"\xef\xbb\xbf \r\n\t"))
    data = _BARE_AMP.sub(b"&amp;", data)

    def entity(m: re.Match) -> bytes:
        name = m.group(1)
        if name in _XML_ENTITIES:
            return m.group(0)
        ch = html.unescape("&" + name.decode() + ";")
        return ch.encode() if not ch.startswith("&") else b"&amp;" + name + b";"
    return _HTML_ENTITY.sub(entity, data)


def parse_feed(data: bytes, source: str, tier: int, lang: str = "en") -> list[Item]:
    try:
        root = ET.fromstring(data)
    except ET.ParseError:
        root = ET.fromstring(_repair_xml(data))
    items: list[Item] = []
    for node in root.iter("item"):  # RSS 2.0
        items.append(Item(
            source=source, tier=tier, lang=lang,
            url=(node.findtext("link") or "").strip(),
            title=strip_html(node.findtext("title") or ""),
            text=strip_html(node.findtext("{http://purl.org/rss/1.0/modules/content/}encoded")
                            or node.findtext("description") or ""),
            published=_date(node.findtext("pubDate")),
        ))
    for node in root.iter(f"{_ATOM}entry"):  # Atom
        link = next((l.get("href") for l in node.findall(f"{_ATOM}link")
                     if l.get("rel", "alternate") == "alternate"), None) or ""
        items.append(Item(
            source=source, tier=tier, lang=lang, url=link.strip(),
            title=strip_html(node.findtext(f"{_ATOM}title") or ""),
            text=strip_html(node.findtext(f"{_ATOM}content") or node.findtext(f"{_ATOM}summary") or ""),
            published=_date(node.findtext(f"{_ATOM}published") or node.findtext(f"{_ATOM}updated")),
        ))
    return [i for i in items if i.url and (i.title or i.text)]


class _TgParser(HTMLParser):
    """Разбирает t.me/s/<channel>: текст поста, ссылку на пост, время и внешние ссылки."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.posts: list[dict] = []
        self._depth = 0          # глубина внутри .tgme_widget_message_text
        self._cur: dict | None = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = a.get("class") or ""
        if tag == "div" and "tgme_widget_message " in cls + " " and a.get("data-post"):
            self._cur = {"post": a["data-post"], "text": [], "links": [], "time": None}
            self.posts.append(self._cur)
        if self._cur is None:
            return
        if tag == "div" and "tgme_widget_message_text" in cls:
            self._depth = 1
        elif self._depth and tag == "div":
            self._depth += 1
        if self._depth and tag == "a" and a.get("href", "").startswith("http"):
            self._cur["links"].append(a["href"])
        if self._depth and tag == "br":
            self._cur["text"].append("\n")
        if tag == "time" and a.get("datetime"):
            self._cur["time"] = a["datetime"]

    def handle_endtag(self, tag):
        if self._depth and tag == "div":
            self._depth -= 1

    def handle_data(self, data):
        if self._cur is not None and self._depth:
            self._cur["text"].append(data)


def parse_tg(data: bytes, source: str, lang: str = "ru") -> list[Item]:
    p = _TgParser()
    p.feed(data.decode("utf-8", "replace"))
    out = []
    for post in p.posts:
        text = re.sub(r"[ \t]+", " ", "".join(post["text"])).strip()
        if not text:
            continue
        first = text.split("\n", 1)[0][:200]
        links = [l for l in post["links"] if "t.me/" not in l]
        out.append(Item(source=source, tier=3, lang=lang, url=f"https://t.me/{post['post']}",
                        title=first, text=text, published=_date(post["time"]), links=links))
    return out


def collect_source(src: dict, get=http_get) -> list[Item]:
    if src["fetch"] not in ("rss", "telegram"):
        return []  # fetch: html — парсеры по сайтам ещё не написаны, страницу не скачиваем
    data = get(src["url"])
    if src["fetch"] == "rss":
        return parse_feed(data, src["name"], src["tier"], src.get("lang", "en"))
    if src["fetch"] == "telegram":
        return parse_tg(data, src["name"], src.get("lang", "ru"))
    return []


def now_utc() -> datetime:
    return datetime.now(timezone.utc)
