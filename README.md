# FDE Craft — Forward Deployed Engineering на русском

Сайт `fdecraft.ru`: русскоязычный справочник о профессии Forward Deployed Engineer для заказчиков и инженеров, с квизом «Нужен ли FDE вам?». В репозитории статический сайт на Astro и маленький сервис `relay/` на Go, который пересылает ответы квиза в Telegram (без базы данных и без записи на диск). По умолчанию собирается **предпросмотр**, не публичный релиз.

## Быстрый старт

Из корня репозитория, с работающим Docker Engine и Docker Compose v2+:

```sh
docker compose up --build -d
curl -fsS http://127.0.0.1:8080/healthz  # ok
# Сайт: http://127.0.0.1:8080/
docker compose down
```

Для скачанного пакета `fdecraft-site-linux-amd64.tar.gz` сборка не нужна: `docker load -i fdecraft-site-linux-amd64.tar.gz`, затем `docker compose up --no-build -d`. Для ARM64 без эмуляции соберите образ из исходников на этой платформе. Порт хоста можно изменить: `PORT=8081 docker compose up --build -d`.

**Локальная разработка без Docker:** Node.js 22.23.4+ (в Docker используется Node 24), Bun 1.4.4 и Python 3.9+. Запустите `bun install --frozen-lockfile && bun run dev`. Для проверки — `bun run build && bun run verify`. Статика появится в `dist/`; `bun run preview` запускает локальный HTTP-предпросмотр. Автономную версию для открытия по `file://` отдельно собирает `python3 scripts/package_preview.py`.

## Содержание справочника

| Материал | Что внутри |
| --- | --- |
| [Кто такой FDE](content/role.md) | История, практика, границы ответственности |
| [От пилота до эксплуатации](content/practice.md) | Приёмка, метрики, экономика и передача команде |
| [Международный рынок](content/market.md) | США, Китай, Европа и Япония; даты и ограничения данных |
| [Дорожная карта: 15 шагов](content/roadmap.md) | Перевод README Amit Shekhar / Outcome School, Apache-2.0 |
| [Словарь](content/glossary.md) | Технические термины и русский смысл |
| [Книга Фань Бина](content/reading.md) | Оригинал и статус прав; **не перевод книги** |

## Структура репозитория

| Путь | Назначение |
| --- | --- |
| `src/`, `content/`, `public/` | Страницы и оформление, единые Markdown-исходники, публичные файлы |
| `src/data/site.mjs`, `astro.config.mjs` | Реестр материалов и профиль, преобразование ссылок и проверка публичного релиза |
| `Dockerfile`, `docker/Caddyfile`, `compose.yaml` | Сборка статического сайта, раздача HTTP и локальный запуск |
| `charts/fdecraft/` | Helm chart v3: Deployment, Service и опциональный Ingress, значения dev/prod |
| `.github/workflows/` | Проверки, сборка и выпуск Docker-образа, деплой в Kubernetes |
| `scripts/` | Проверки страниц/контейнера/chart, упаковка автономного предпросмотра |
| [`DESIGN.md`](DESIGN.md) | Как оформлять рабочие разборы и проверять, что понятны решение инженера и первый шаг заказчика |
| `docs/` | [Сборка, CI, доступы, Kubernetes и откат](docs/operations.md), редакционные материалы |

Исходный ориентир для поставки — [power-motors.ru, ревизия 4b44442](https://github.com/didaktikm/power-motors.ru/tree/4b44442b6736d47052566e031d5d2541d21c18a7). Используются GitHub Actions, GHCR, SHA-теги и автоматическое развёртывание по digest после успешной сборки из `main` в namespace `fdecraft`. Бот, его хранилище и конфигурация другого сайта сюда не перенесены.

## Перед публичным выпуском

1. Публичный контакт — Telegram `@didaktik` (`telegramUsername` в `src/data/site.mjs`). Сайт не собирает персональные данные: квиз отправляет через под `lead-relay` только анонимные ответы, а связаться человек может кнопкой «Обсудить в Telegram». Настройка бота и Secret — в [руководстве эксплуатации](docs/operations.md#квиз-и-пересылка-ответов-в-telegram). Старый адрес `/brief/` ведёт на квиз.
2. Проверьте `PUBLIC_RELEASE=1 bun run build && bun run verify`. Без корректного Telegram username команда намеренно завершается ошибкой. `PUBLIC_RELEASE` задаётся **при сборке**, не при запуске контейнера. `noindex` и `robots.txt` не ограничивают доступ к черновику.
3. Настройте права GitHub и Kubernetes по [руководству эксплуатации](docs/operations.md). TLS-сертификаты, kubeconfig, DNS и реальный кластер в репозиторий не входят. Успешная публикация образа запускает отдельный этап Helm; проверяйте его статус в Actions.

Редакторам: [проверка исходных материалов](docs/editorial-fde-sources.md), [аудит перевода](docs/roadmap-audit.md), [атрибуция](THIRD_PARTY_NOTICES.md) и [неотправленное письмо правообладателю](docs/permission-request.md). Новые учебные примеры обозначайте явно; не помещайте в Git закрытые документы и клиентскую переписку.
