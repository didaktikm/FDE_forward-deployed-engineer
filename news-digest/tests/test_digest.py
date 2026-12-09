"""Проверки без сети, LLM и Telegram: python -m unittest discover -s tests (из каталога news-digest)."""
import json
import pathlib
import sys
import unittest
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from news_digest import collect, dedup, feed, pipeline, rank, render  # noqa: E402
from news_digest.__main__ import fixture_getter  # noqa: E402
from news_digest.bot import Handlers  # noqa: E402
from news_digest.llm import apply_triage  # noqa: E402
from news_digest.model import Item, Story  # noqa: E402
from news_digest.store import MemoryStore  # noqa: E402

FX = ROOT / "tests" / "fixtures"
NOW = datetime(2026, 12, 9, 9, 0, tzinfo=timezone.utc)
CHAT = 42


def run_fixtures():
    sources = json.loads((FX / "sources.json").read_text(encoding="utf-8"))
    store = MemoryStore()
    ranked = pipeline.run_once(sources, store, get=fixture_getter(FX, sources), now=NOW)
    return store, ranked


class Collect(unittest.TestCase):
    def test_rss_and_atom(self):
        items = collect.parse_feed((FX / "lab.xml").read_bytes(), "Lab", 1)
        self.assertEqual(len(items), 2)
        self.assertTrue(items[0].published)
        atom = collect.parse_feed((FX / "tools.atom").read_bytes(), "Tools", 1)
        self.assertEqual(atom[0].url, "https://tools.example/releases/v2.4.0")
        self.assertIn("background agents", atom[0].text)

    def test_telegram_preview(self):
        posts = collect.parse_tg((FX / "tg.html").read_bytes(), "Канал")
        self.assertEqual([p.url for p in posts], [f"https://t.me/example_ai/{n}" for n in (101, 102, 103)])
        self.assertEqual(posts[0].title, "Вышла Nova-3!")
        self.assertEqual(posts[0].links, ["https://lab.example/news/nova-3"])
        self.assertEqual(posts[0].tier, 3)


class BrokenFeeds(unittest.TestCase):
    def test_repairs_bare_ampersand_entities_and_control_chars(self):
        bad = ("\ufeff<?xml version=\"1.0\"?><rss><channel><item><title>R&D at Lab&nbsp;X \x0b</title>"
               "<link>https://lab.example/a?x=1&y=2</link><description>a &mdash; b</description></item>"
               "</channel></rss>").encode()
        items = collect.parse_feed(bad, "Lab", 1)
        self.assertEqual(items[0].url, "https://lab.example/a?x=1&y=2")
        self.assertIn("R&D", items[0].title)
        self.assertIn("—", items[0].text)


class Dedup(unittest.TestCase):
    def test_canonical_url(self):
        self.assertEqual(dedup.canonical_url("http://www.Lab.example/a/?utm_source=x&id=2#top"),
                         "https://lab.example/a?id=2")
        self.assertEqual(dedup.canonical_url("https://t.me/s/chan/5"), dedup.canonical_url("https://t.me/chan/5"))

    def test_one_story_from_many_sources_primary_wins(self):
        _, ranked = run_fixtures()
        nova = [s for s in ranked if "Nova-3" in s.primary.title]
        self.assertEqual(len(nova), 1, "лаборатория, СМИ и Telegram — одна новость")
        self.assertEqual(nova[0].primary.source, "Lab News")
        self.assertEqual(len(nova[0].sources), 3)

    def test_unrelated_not_merged(self):
        a = Item("A", 1, "https://a/1", "New model released with tool use")
        b = Item("B", 2, "https://b/2", "Startup raises money for design tool")
        self.assertEqual(len(dedup.cluster([a, b])), 2)


class Ranking(unittest.TestCase):
    def test_models_and_guides_above_graphics_and_design(self):
        _, ranked = run_fixtures()
        order = [s.category for s in ranked]
        self.assertEqual(order[0], ranked[0].category)
        pos = {s.category: i for i, s in enumerate(ranked)}
        for low in ("graphics", "design"):
            for high in ("guides", "dev-tools"):
                self.assertLess(pos[high], pos[low], f"{high} должно быть выше {low}")

    def test_inactive_sources_skipped(self):
        # «Отключённый» источник ссылается на несуществующий файл: если бы его читали, был бы warning и 0 историй.
        _, ranked = run_fixtures()
        self.assertTrue(all("Отключённый" not in s.sources for s in ranked))

    def test_freshness_decays(self):
        s = Story("x", [Item("A", 1, "https://a", "t", published=NOW)], category="models", interest=8)
        fresh = rank.score(s, NOW)
        s.items[0].published = datetime(2026, 12, 6, 9, 0, tzinfo=timezone.utc)
        self.assertLess(rank.score(s, NOW), fresh / 3)


class Pipeline(unittest.TestCase):
    def test_saved_before_llm_and_triage_reused(self):
        sources = json.loads((FX / "sources.json").read_text(encoding="utf-8"))
        store = MemoryStore()
        seen_before_llm = []

        class FakeLLM:
            calls = 0

            def triage(self, story):
                seen_before_llm.append(len(store.stories))
                FakeLLM.calls += 1
                apply_triage(story, json.dumps({"category": "models", "interest": 7,
                                                "headline_ru": "Заголовок", "teaser_ru": "Анонс"}))

        llm = FakeLLM()
        pipeline.run_once(sources, store, llm=llm, get=fixture_getter(FX, sources), now=NOW)
        self.assertTrue(seen_before_llm and min(seen_before_llm) > 0, "истории в базе до LLM")
        first = FakeLLM.calls
        pipeline.run_once(sources, store, llm=llm, get=fixture_getter(FX, sources), now=NOW)
        self.assertEqual(FakeLLM.calls, first, "повторный проход не зовёт LLM для уже разобранных")
        self.assertTrue(all(s.teaser_ru == "Анонс" for s in store.stories.values()))


class LLMErrors(unittest.TestCase):
    def test_triage_errors_stop_early_and_are_counted(self):
        from news_digest.llm import LLMError
        sources = json.loads((FX / "sources.json").read_text(encoding="utf-8"))

        class Unauthorized:
            calls = 0

            def triage(self, story):
                Unauthorized.calls += 1
                raise LLMError(401, '{"error":"bad key sk-SECRET123"}')

        with self.assertLogs("news_digest.pipeline", "WARNING") as logs:
            pipeline.run_once(sources, MemoryStore(), llm=Unauthorized(), get=fixture_getter(FX, sources),
                              now=NOW, workers=1)
        self.assertEqual(Unauthorized.calls, 1, "после 401 проход не долбит endpoint")
        text = "\n".join(logs.output)
        self.assertIn("HTTP 401", text)
        self.assertNotIn("SECRET123", text)

    def test_fenced_json_answer(self):
        s = Story("x", [Item("A", 1, "https://a", "t")])
        apply_triage(s, 'Вот ответ:\n```json\n{"category": "api", "interest": 6}\n```')
        self.assertEqual((s.category, s.interest), ("api", 6.0))


class Feed(unittest.TestCase):
    def test_more_returns_next_less_important_without_repeats(self):
        _, ranked = run_fixtures()
        shown: set[str] = set()
        seen_scores = []
        while True:
            page = feed.next_page(ranked, shown, size=2)
            if not page.stories:
                break
            self.assertFalse(shown & {s.id for s in page.stories})
            seen_scores += [s.score for s in page.stories]
            shown |= {s.id for s in page.stories}
        self.assertEqual(len(shown), len(ranked))
        self.assertEqual(seen_scores, sorted(seen_scores, reverse=True))


class Quality(unittest.TestCase):
    def test_prerelease_ranked_below_release(self):
        mk = lambda title: Story(title, [Item("Codex", 1, f"https://x/{title}", title, published=NOW)],
                                 category="dev-tools", interest=6)
        ranked = rank.rank([mk("0.177.0-alpha.3"), mk("v2.4.0: background agents"), mk("1.2.0-rc1")], NOW)
        self.assertEqual(ranked[0].id, "v2.4.0: background agents")
        self.assertTrue(rank.is_prerelease("Release 0.176.0-alpha.10.1"))
        self.assertFalse(rank.is_prerelease("Introducing Gemini 4 Developer tools"))

    def test_page_limits_one_source(self):
        many = [Story(f"c{i}", [Item("Codex", 1, f"https://c/{i}", f"r{i}")], score=10 - i * 0.1) for i in range(6)]
        other = [Story("g", [Item("GitHub", 1, "https://g", "g")], score=1.0)]
        page = feed.next_page(many + other, set(), size=3, per_source=2)
        self.assertEqual([s.id for s in page.stories], ["c0", "c1", "g"])
        self.assertTrue(page.has_more)


class Bot(unittest.TestCase):
    def setUp(self):
        self.store, _ = run_fixtures()
        self.h = Handlers(self.store, allowed={CHAT}, page_size=2)

    def msg(self, text, chat=CHAT):
        return {"update_id": 1, "message": {"chat": {"id": chat}, "text": text}}

    def cb(self, data):
        return {"update_id": 2, "callback_query": {"id": "q", "data": data, "message": {"chat": {"id": CHAT}}}}

    def test_start_then_more(self):
        (method, first), = self.h.handle(self.msg("/start"))
        self.assertEqual(method, "sendMessage")
        self.assertIn("<b>1.", first["text"])
        buttons = [b["callback_data"] for row in first["reply_markup"]["inline_keyboard"] for b in row]
        self.assertIn("more", buttons)
        calls = self.h.handle(self.cb("more"))
        self.assertEqual(calls[0][0], "answerCallbackQuery")
        self.assertIn("<b>3.", calls[1][1]["text"])

    def test_stranger_gets_nothing(self):
        self.assertEqual(self.h.handle(self.msg("/start", chat=7)), [])

    def test_full_text_and_top_reset(self):
        (_, page), = self.h.handle(self.msg("/start"))
        sid = page["reply_markup"]["inline_keyboard"][0][0]["callback_data"][5:]
        calls = self.h.handle(self.cb(f"full:{sid}"))
        self.assertTrue(calls[1][1]["text"].startswith("<b>"))
        (_, again), = self.h.handle(self.msg("/top"))
        self.assertIn("<b>1.", again["text"])

    def test_translate_failure_falls_back_to_original(self):
        class Broken:
            def translate(self, story):
                raise OSError("llm down")
        h = Handlers(self.store, allowed={CHAT}, llm=Broken(), page_size=2)
        (_, page), = h.handle(self.msg("/start"))
        sid = page["reply_markup"]["inline_keyboard"][0][0]["callback_data"][5:]
        calls = h.handle(self.cb(f"full:{sid}"))
        self.assertEqual(calls[1][0], "sendMessage")

    def test_runs_out(self):
        for _ in range(10):
            (_, last), = self.h.handle(self.msg("/start"))
        self.assertIn("больше нет", last["text"])


class Rendering(unittest.TestCase):
    def test_html_escaped_and_split(self):
        s = Story("x", [Item("A&B", 1, "https://a/?q=<1>", "x < y & z", text="t")])
        card = render.story_card(s, 1)
        self.assertIn("x &lt; y &amp; z", card)
        self.assertNotIn("<1>", card)
        parts = render.split_long("абзац\n" * 2000, limit=4096)
        self.assertTrue(all(len(p) <= 4096 for p in parts))
        self.assertEqual("".join(parts).count("абзац"), 2000)


class Triage(unittest.TestCase):
    def test_apply_and_garbage(self):
        s = Story("x", [Item("A", 1, "https://a", "t")])
        apply_triage(s, json.dumps({"category": "models", "interest": 15, "headline_ru": "Заголовок", "teaser_ru": "Анонс"}))
        self.assertEqual((s.category, s.interest, s.headline_ru), ("models", 10.0, "Заголовок"))
        apply_triage(s, "not json")
        apply_triage(s, json.dumps({"category": "nonsense", "interest": "bad"}))
        self.assertEqual((s.category, s.interest), ("models", 10.0))


if __name__ == "__main__":
    unittest.main()
