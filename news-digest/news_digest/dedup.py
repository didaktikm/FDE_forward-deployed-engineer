"""Дедупликация: одна новость из многих источников становится одной Story.

Три признака, от точного к приблизительному:
1. совпадает канонический URL (без utm, якорей, www, хвостового слеша);
2. пост из Telegram ссылается на URL, который уже есть в истории (пересказ первоисточника);
3. заголовки/начало текста похожи по шинглам (Jaccard >= порога).
"""
from __future__ import annotations

import hashlib
import re
import unicodedata
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from .model import Item, Story

_TRACKING = re.compile(r"^(utm_|ref$|ref_src$|s$|si$|fbclid$|gclid$|mc_|rc$)")
_WORD = re.compile(r"[\w.+-]+", re.UNICODE)
_STOP = frozenset(
    "the a an and or of to in on for with from by is are was were at as its it this that new "
    "и в во на с со по для из от о об что это как к у не же ли или а но".split()
)


def canonical_url(url: str) -> str:
    parts = urlsplit(url.strip())
    host = parts.netloc.lower().removeprefix("www.").removeprefix("m.")
    query = urlencode(sorted((k, v) for k, v in parse_qsl(parts.query) if not _TRACKING.match(k)))
    path = parts.path.rstrip("/") or "/"
    # t.me/s/<channel>/<id> и t.me/<channel>/<id> — одна и та же запись.
    if host == "t.me" and path.startswith("/s/"):
        path = path[2:]
    return urlunsplit(("https", host, path, query, ""))


def _tokens(text: str) -> list[str]:
    text = unicodedata.normalize("NFKC", text).lower()
    return [w for w in _WORD.findall(text) if w not in _STOP and len(w) > 1]


def shingles(text: str, k: int = 2) -> set[str]:
    toks = _tokens(text)
    if len(toks) < k:
        return set(toks)
    return {" ".join(toks[i:i + k]) for i in range(len(toks) - k + 1)}


def jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def _fingerprint(item: Item) -> set[str]:
    # Заголовок плюс начало текста: у Telegram-постов заголовка нет, он и есть начало текста.
    return shingles(f"{item.title} {item.text[:300]}")


def _title_words(item: Item) -> set[str]:
    return set(_tokens(item.title))


def similar(a: Item, b: Item, threshold: float = 0.35) -> float:
    """Похожесть двух публикаций: максимум из биграмм текста и слов заголовка.

    Слова заголовка ловят перефразы («Introducing X» / «Lab launches X»); минимум три общих
    слова защищает от склейки коротких общих заголовков.
    """
    by_text = jaccard(_fingerprint(a), _fingerprint(b))
    ta, tb = _title_words(a), _title_words(b)
    common = len(ta & tb)
    by_title = jaccard(ta, tb) if common >= 3 else 0.0
    return max(by_text, by_title * threshold / 0.5)


def story_id(item: Item) -> str:
    return hashlib.sha1(canonical_url(item.url).encode()).hexdigest()[:12]


def cluster(items: list[Item], threshold: float = 0.35) -> list[Story]:
    """Группирует публикации в истории. Порядок входа не важен: первоисточники идут первыми."""
    ordered = sorted(items, key=lambda i: i.tier)
    stories: list[Story] = []
    by_url: dict[str, Story] = {}
    seen: list[tuple[Item, Story]] = []

    for item in ordered:
        url = canonical_url(item.url)
        target = by_url.get(url)
        if target is None:
            for link in item.links:
                target = by_url.get(canonical_url(link))
                if target:
                    break
        if target is None:
            best = max(((similar(item, other, threshold), s) for other, s in seen),
                       default=(0.0, None), key=lambda x: x[0])
            if best[0] >= threshold:
                target = best[1]
        if target is None:
            target = Story(id=story_id(item), items=[])
            stories.append(target)
        target.items.append(item)
        by_url[url] = target
        for link in item.links:
            by_url.setdefault(canonical_url(link), target)
        seen.append((item, target))
    return stories
