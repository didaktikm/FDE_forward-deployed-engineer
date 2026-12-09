"""CLI.

  python -m news_digest preview --fixtures DIR   прогон на сохранённых лентах, без сети и LLM
  python -m news_digest worker                   сбор по расписанию + бот (в кластере)
"""
from __future__ import annotations

import argparse
import logging
import os
import pathlib
import threading
import time

from . import pipeline, render
from .store import MemoryStore

ROOT = pathlib.Path(__file__).resolve().parent.parent


def load_sources(path: pathlib.Path) -> list[dict]:
    import yaml  # noqa: PLC0415

    return yaml.safe_load(path.read_text(encoding="utf-8"))["sources"]


def fixture_getter(directory: pathlib.Path, sources: list[dict]):
    """Подменяет сеть: url источника → файл <slug>.xml|.html в каталоге фикстур."""
    by_url = {s["url"]: s for s in sources}

    def get(url: str) -> bytes:
        slug = by_url[url]["fixture"]
        return (directory / slug).read_bytes()
    return get


def preview(args) -> None:
    import json  # noqa: PLC0415

    fx = pathlib.Path(args.fixtures)
    sources = json.loads((fx / "sources.json").read_text(encoding="utf-8"))
    store = MemoryStore()
    pipeline.run_once(sources, store, get=fixture_getter(fx, sources), max_age_h=24 * 3650)
    shown: set[str] = set()
    from .feed import next_page  # noqa: PLC0415

    for n in range(args.pages):
        page = next_page(store.ranked(), shown, args.size)
        text, kb = render.page_message(page.stories, len(shown) + 1, page.has_more)
        print(f"===== /start, порция {n + 1} =====" if n == 0 else f"===== «Ещё», порция {n + 1} =====")
        print(text)
        print("кнопки:", [[b["text"] for b in row] for row in kb["inline_keyboard"]])
        shown |= {s.id for s in page.stories}
        if not page.has_more:
            break


def worker(_args) -> None:  # pragma: no cover
    from .bot import run  # noqa: PLC0415
    from .llm import LLM  # noqa: PLC0415
    from .store import PgStore  # noqa: PLC0415

    store = PgStore(os.environ["DATABASE_URL"])
    llm = LLM() if os.environ.get("LLM_API_KEY") else None
    sources = load_sources(pathlib.Path(os.environ.get("SOURCES_FILE", ROOT / "sources.yaml")))
    every = int(os.environ.get("COLLECT_EVERY_MIN", "60")) * 60

    log = logging.getLogger("news_digest.worker")

    def loop():
        while True:
            try:
                pipeline.run_once(sources, store, llm)
            except Exception as exc:  # noqa: BLE001 — сбор повторится в следующий раз
                log.warning("collect failed: %s", type(exc).__name__)
            time.sleep(every)
    threading.Thread(target=loop, daemon=True).start()
    run(store, llm)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    ap = argparse.ArgumentParser(prog="news_digest")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("preview")
    p.add_argument("--fixtures", default=str(ROOT / "tests" / "fixtures"))
    p.add_argument("--size", type=int, default=5)
    p.add_argument("--pages", type=int, default=3)
    sub.add_parser("worker")
    args = ap.parse_args()
    {"preview": preview, "worker": worker}[args.cmd](args)


if __name__ == "__main__":
    main()
