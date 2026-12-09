#!/usr/bin/env python3
"""Собирает content/ru/content.json из YAML-исходников и проверяет их.

YAML удобен редактору, а сервер читает только JSON, поэтому образу не нужны
сторонние пакеты. Запуск из каталога trainer/ (нужен PyYAML):

    python3 scripts/build_content.py          # пересобрать content.json
    python3 scripts/build_content.py --check  # CI: проверить, что JSON актуален
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent / "content" / "ru"
LEVELS = {"junior", "senior", "power"}
CYR = re.compile(r"[А-Яа-яЁё]")


def plain(text: str) -> str:
    """Текст без кода в обратных кавычках и блоков ```."""
    text = re.sub(r"```.*?```", " ", text, flags=re.S)
    return re.sub(r"`[^`]*`", " ", text)


def build() -> tuple[dict, list[str]]:
    errors: list[str] = []
    topics_doc = yaml.safe_load((ROOT / "topics.yaml").read_text(encoding="utf-8"))
    topic_ids = [t["id"] for t in topics_doc["topics"]]
    questions: list[dict] = []
    for path in sorted((ROOT / "questions").glob("*.yaml")):
        doc = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        for q in doc.get("questions", []):
            q = {k: (v.strip() if isinstance(v, str) else v) for k, v in q.items()}
            where = f"{path.name}:{q.get('id')}"
            for key in ("id", "topic", "level", "q", "o", "a", "e"):
                if key not in q:
                    errors.append(f"{where}: нет поля {key}")
            if errors and errors[-1].startswith(where):
                continue
            if q["topic"] not in topic_ids:
                errors.append(f"{where}: неизвестная тема {q['topic']}")
            if q["level"] not in LEVELS:
                errors.append(f"{where}: неизвестный уровень {q['level']}")
            if sorted(q["o"]) != ["a", "b", "c", "d"]:
                errors.append(f"{where}: нужны ровно варианты a–d")
            if q["a"] not in q["o"]:
                errors.append(f"{where}: правильный ответ {q['a']} не среди вариантов")
            if len(set(q["o"].values())) != len(q["o"]):
                errors.append(f"{where}: повторяющиеся варианты")
            for field in ("q", "e"):
                if not CYR.search(plain(q[field])):
                    errors.append(f"{where}: поле {field} не переведено")
            if q["e"].count("```") % 2:
                errors.append(f"{where}: незакрытый блок кода")
            if q.get("docs") and not q["docs"].startswith("https://code.claude.com/docs/"):
                errors.append(f"{where}: docs должен вести на code.claude.com/docs")
            questions.append(q)
    ids = [q["id"] for q in questions]
    dupes = {i for i in ids if ids.count(i) > 1}
    if dupes:
        errors.append(f"повторяющиеся id: {sorted(dupes)}")
    content = {"topics": topics_doc["topics"], "glossary": topics_doc.get("glossary", []), "questions": questions}
    return content, errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true", help="не писать файл, проверить актуальность")
    args = parser.parse_args()
    content, errors = build()
    for e in errors:
        print("ОШИБКА:", e, file=sys.stderr)
    if errors:
        return 1
    data = json.dumps(content, ensure_ascii=False, indent=1) + "\n"
    target = ROOT / "content.json"
    if args.check:
        if not target.exists() or target.read_text(encoding="utf-8") != data:
            print("content.json устарел: запустите python3 scripts/build_content.py", file=sys.stderr)
            return 1
    else:
        target.write_text(data, encoding="utf-8")
    print(f"OK: {len(content['questions'])} вопросов, {len(content['topics'])} тем, {len(content['glossary'])} терминов")
    return 0


if __name__ == "__main__":
    sys.exit(main())
