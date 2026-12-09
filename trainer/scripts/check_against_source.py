#!/usr/bin/env python3
"""Сверяет русские вопросы с англоязычным источником.

Для каждого вопроса с id из quiz/questions/*.yaml репозитория
claude-code-ultimate-guide проверяет, что правильный ответ совпадает, а весь
код из вопроса и вариантов (в обратных кавычках) сохранён в переводе.
Отличия, внесённые после сверки с официальной документацией, перечислены в
REVIEWED и выводятся отдельно. Запуск из trainer/ (нужен PyYAML):

    python3 scripts/check_against_source.py --source ../claude-code-ultimate-guide
"""
import argparse
import json
import re
import sys
from pathlib import Path

import yaml

# Осознанные отличия от источника (сверено с code.claude.com/docs, декабрь 2026).
REVIEWED = {
    "03-010": "уточнена загрузка правил с paths: во frontmatter",
    "03-022": "кавычки в правиле экранированы для YAML",
    "09-040": "убрано устаревшее упоминание моделей",
    "14-001": "вопрос уточнён: срок при разрешённом обучении",
    "14-017": "переписан: CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1 убирает учётные данные провайдеров",
}
CODE = re.compile(r"`([^`]+)`")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", required=True, type=Path, help="клон claude-code-ultimate-guide")
    args = ap.parse_args()
    src = {}
    for f in sorted((args.source / "quiz" / "questions").glob("*.yaml")):
        for q in yaml.safe_load(f.read_text(encoding="utf-8"))["questions"]:
            src[q["id"]] = q
    ru = json.loads((Path(__file__).resolve().parent.parent / "content/ru/content.json").read_text(encoding="utf-8"))
    problems, notes, checked = [], [], 0
    for q in ru["questions"]:
        s = src.get(q["id"])
        if s is None:
            if not q["id"].startswith(("D-", "E-")):
                problems.append(f"{q['id']}: нет в источнике")
            continue
        checked += 1
        if q["a"] != s["correct"]:
            problems.append(f"{q['id']}: ответ {q['a']} ≠ {s['correct']} в источнике")
        src_text = s["question"] + " " + " ".join(s["options"].values())
        ru_text = q["q"] + " " + " ".join(q["o"].values())
        missing = [c for c in CODE.findall(src_text) if c not in ru_text]
        if missing:
            (notes if q["id"] in REVIEWED else problems).append(f"{q['id']}: нет кода {missing}")
    for n in notes:
        print("сверено вручную:", n, "—", REVIEWED[n.split(':')[0]])
    for p in problems:
        print("ПРОБЛЕМА:", p, file=sys.stderr)
    print(f"Проверено по источнику: {checked}, по документации (D-*): "
          f"{sum(q['id'].startswith('D-') for q in ru['questions'])}, экспертных (E-*): "
          f"{sum(q['id'].startswith('E-') for q in ru['questions'])}, проблем: {len(problems)}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
