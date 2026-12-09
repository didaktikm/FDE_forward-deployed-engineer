# Тренажёр Claude Code для DevOps- и FD-инженеров

Отдельный сервис сайта: страница `fdecraft.ru/trainer/`, свой Docker-образ и своя база SQLite. Образ сайта не меняется.

- 113 вопросов в 15 темах: права и режимы, хуки, MCP, CI/CD, безопасность, конфиденциальность, наблюдаемость, метрики команды.
- Режимы «Тренировка» (разбор сразу) и «Экзамен» (разбор в конце). Ответы не отправляются в браузер до ответа.
- Профиль по имени: XP, грейды Junior → Middle → Senior → Staff → Principal, освоение тем, серии и достижения.
- Конспект по темам, словарь и командная статистика: слабые темы и самые трудные вопросы.
- Дизайн сайта (тёмная графитовая тема с янтарным акцентом, шрифты Roboto Condensed, Onest и JetBrains Mono лежат в образе). `?embed=1` скрывает шапку и подвал для встраивания в `<iframe>`.

## Запуск

Из каталога `trainer/`, с Docker Engine и Compose v2+:

```sh
docker compose up --build -d
curl -fsS http://127.0.0.1:8090/trainer/healthz   # {"status": "ok"}
# Тренажёр: http://127.0.0.1:8090/trainer/
docker compose down          # результаты остаются в томе trainer-data
```

Порт меняется так: `TRAINER_PORT=8091 docker compose up --build -d`. Без Docker: `python3 app/server.py` (Python 3.11+, только стандартная библиотека), база по умолчанию в `trainer/data/`.

| Переменная | По умолчанию | Назначение |
| --- | --- | --- |
| `BASE_PATH` | `/trainer` | Префикс URL; Ingress передаёт путь без переписывания |
| `DB_PATH` | `/data/trainer.db` | Файл SQLite (том или PVC) |
| `PORT` | `8080` | Порт HTTP внутри контейнера |
| `GUIDE_BASE_URL` | GitHub Ultimate Guide | База ссылок «Раздел руководства (EN)» |

## Контент

Исходники вопросов — YAML в `content/ru/questions/`, конспект и словарь — `content/ru/topics.yaml`. Сервер читает собранный `content/ru/content.json`, поэтому образу не нужен pip.

```sh
python3 scripts/build_content.py          # после правки YAML (нужен PyYAML)
python3 scripts/build_content.py --check  # CI: структура, перевод, актуальность JSON
python3 -m unittest discover -s tests     # API
# Сверка с англоязычным источником (клон рядом):
python3 scripts/check_against_source.py --source ../../claude-code-ultimate-guide
```

Происхождение. Вопросы с id `NN-NNN` переведены из [quiz/questions](https://github.com/FlorianBruniaux/claude-code-ultimate-guide/tree/main/quiz/questions) Claude Code Ultimate Guide (CC BY-SA 4.0), поэтому русский контент распространяется на тех же условиях. Вопросы для новичков исключены. Каждый ответ сверен с [официальной документацией](https://code.claude.com/docs/ru/overview) (декабрь 2026); вопросы `D-NNN` составлены по ней напрямую. По сверке исправлено:

- режим `bypassPermissions` больше не спрашивает о записи в защищённые пути (старый вопрос 07-029 удалён, вместо него D-001);
- `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` убирает из подпроцессов учётные данные провайдеров, а не список переменных (14-017);
- событие `Stop` срабатывает, когда Claude заканчивает ответ, а не при прерывании пользователем (07-002);
- `Ctrl+R` — поиск по истории, а не «повтор» (06-012 удалён как вопрос для новичков);
- MCP-серверы не описываются в `settings.json` (08-010, D-006).

Факты о версиях Claude Code со временем устаревают. Перед обновлением контента сверяйте вопросы с журналом изменений документации.

## Данные и приватность

В базе хранятся только введённое имя, ответы и время. Входа нет: имя служит ключом профиля, поэтому совпадающие имена делят прогресс. Статистика `/trainer/#/stats` открыта всем, кто видит тренажёр. Для закрытого доступа поставьте аутентификацию на Ingress.

## Обновление дизайна

`app/static/app.css` начинается с копии токенов и базовых стилей из `src/styles/site.css` ветки `main`, `fonts.css` и `fonts/` повторяют шрифты сайта (`@fontsource`, лицензия OFL). Шапка и подвал в `index.html` повторяют `src/layouts/Shell.astro`. При изменении дизайна сайта обновите эти части.
