<div align="center">

<a href="https://fdecraft.ru"><img src="public/icon.svg" width="104" height="104" alt="FDE Craft"></a>

# FDE Craft

**Открытая методология Forward Deployed Engineering на русском**

Инженер, который доводит ИИ от пилота до работы внутри компании.

[![Сайт](https://img.shields.io/badge/fdecraft.ru-f5a524?style=flat-square&logo=googlechrome&logoColor=1c1b19&labelColor=1c1b19&color=f5a524&label=%D1%81%D0%B0%D0%B9%D1%82)](https://fdecraft.ru)
[![Site CI/CD](https://img.shields.io/github/actions/workflow/status/didaktikm/FDE_forward-deployed-engineer/ci.yml?branch=main&style=flat-square&label=CI%2FCD&labelColor=1c1b19)](https://github.com/didaktikm/FDE_forward-deployed-engineer/actions/workflows/ci.yml)
[![Telegram](https://img.shields.io/badge/@didaktik-26A5E4?style=flat-square&logo=telegram&logoColor=white&labelColor=1c1b19&label=Telegram)](https://t.me/didaktik)

[![Astro](https://img.shields.io/badge/Astro-7-BC52EE?style=flat-square&logo=astro&logoColor=white&labelColor=1c1b19)](https://astro.build)
[![Bun](https://img.shields.io/badge/Bun-1.4-fbf0df?style=flat-square&logo=bun&logoColor=fbf0df&labelColor=1c1b19)](https://bun.sh)
[![Go](https://img.shields.io/badge/Go-relay-00ADD8?style=flat-square&logo=go&logoColor=white&labelColor=1c1b19)](relay/)
[![Caddy](https://img.shields.io/badge/Caddy-2-1F88C0?style=flat-square&logo=caddy&logoColor=white&labelColor=1c1b19)](docker/Caddyfile)
[![Docker](https://img.shields.io/badge/Docker-GHCR-2496ED?style=flat-square&logo=docker&logoColor=white&labelColor=1c1b19)](Dockerfile)
[![Helm](https://img.shields.io/badge/Helm-3-0F1689?style=flat-square&logo=helm&logoColor=white&labelColor=1c1b19)](charts/fdecraft/)

[Сайт](https://fdecraft.ru) · [Методология](https://fdecraft.ru/library/) · [Квиз «Нужен ли FDE вам?»](https://fdecraft.ru/#quiz) · [Эксплуатация](docs/operations.md) · [Атрибуция](THIRD_PARTY_NOTICES.md)

</div>

---

## О проекте

`fdecraft.ru` — русскоязычная методология о профессии Forward Deployed Engineer для заказчиков и инженеров. FDE не консультант и не продавец: он приходит в процессы заказчика, пишет код на его данных и в его системах и остаётся, пока система не заработает у сотрудников.

Что есть на сайте:

- **Методология** — роль FDE, путь от пилота до эксплуатации, рынок, дорожная карта и словарь.
- **Квиз «Нужен ли FDE вам?»** — минута на ответы; анонимный результат уходит в Telegram, контакты не собираются.
- **Связь напрямую** — кнопка «Обсудить в Telegram» с готовым текстом.

В репозитории статический сайт на Astro и маленький сервис [`relay/`](relay/) на Go, который пересылает ответы квиза в Telegram без базы данных и без записи на диск.

> [!NOTE]
> По умолчанию собирается **предпросмотр**, а не публичный релиз. Как собрать публичную версию, описано в разделе [«Публичный выпуск»](#публичный-выпуск).

## Методология

| | Материал | Что внутри |
| :---: | --- | --- |
| 🧭 | [Кто такой FDE](content/role.md) | История, практика, границы ответственности |
| 🛠️ | [От пилота до эксплуатации](content/practice.md) | Приёмка, метрики, экономика и передача команде |
| 🌏 | [Международный рынок](content/market.md) | США, Китай, Европа и Япония; даты и ограничения данных |
| 🗺️ | [Дорожная карта: 15 шагов](content/roadmap.md) | Перевод README Amit Shekhar / Outcome School, Apache-2.0 |
| 📖 | [Словарь](content/glossary.md) | Технические термины и их русский смысл |
| 📚 | [Книга Фань Бина](content/reading.md) | Оригинал и статус прав; **не перевод книги** |

Все тексты лежат в `content/` единым Markdown-источником: из него собираются страницы `/library/…` на сайте.

## Быстрый старт

### Docker

Нужны Docker Engine и Docker Compose v2+. Из корня репозитория:

```sh
docker compose up --build -d
curl -fsS http://127.0.0.1:8080/healthz   # ok
# Сайт: http://127.0.0.1:8080/
docker compose down
```

- Другой порт хоста: `PORT=8081 docker compose up --build -d`.
- Готовый пакет `fdecraft-site-linux-amd64.tar.gz` собирать не нужно: `docker load -i fdecraft-site-linux-amd64.tar.gz`, затем `docker compose up --no-build -d`.
- Для ARM64 без эмуляции соберите образ из исходников на этой платформе.

### Локально, без Docker

Нужны Node.js 22.23.4+ (в Docker используется Node 24), Bun 1.4.4 и Python 3.9+.

```sh
bun install --frozen-lockfile
bun run dev                       # сервер разработки
bun run build && bun run verify   # сборка в dist/ и проверка страниц
bun run preview                   # локальный HTTP-предпросмотр
```

Автономную версию для открытия по `file://` собирает `python3 scripts/package_preview.py`.

## Как устроена поставка

```mermaid
flowchart LR
  A[push в main] --> B[Проверки<br>Astro + страницы]
  B --> C[Образ в GHCR<br>prod-sha-…]
  C --> D[Helm в Kubernetes<br>по digest]
```

Используются GitHub Actions, GHCR, SHA-теги и автоматическое развёртывание по digest после успешной сборки из `main` в namespace `fdecraft`. Pull request и push в `dev` запускают только быструю сборку и проверку страниц. Подробности о доступах, Secret и откате — в [руководстве эксплуатации](docs/operations.md).

## Структура репозитория

| Путь | Назначение |
| --- | --- |
| `src/`, `content/`, `public/` | Страницы и оформление, Markdown-исходники методологии, публичные файлы |
| `src/data/site.mjs`, `astro.config.mjs` | Реестр материалов и профиль, преобразование ссылок, проверка публичного релиза |
| `relay/` | Сервис `lead-relay` на Go: пересылка ответов квиза в Telegram |
| `Dockerfile`, `docker/Caddyfile`, `compose.yaml` | Сборка статического сайта, раздача HTTP и локальный запуск |
| `charts/fdecraft/` | Helm chart v3: Deployment, Service и опциональный Ingress, значения dev/prod |
| `.github/workflows/` | Проверки, сборка и выпуск Docker-образа, деплой в Kubernetes |
| `scripts/` | Проверки страниц, контейнера и chart, упаковка автономного предпросмотра |
| [`DESIGN.md`](DESIGN.md) | Как оформлять рабочие разборы и проверять, что понятны решение инженера и первый шаг заказчика |
| `docs/` | [Сборка, CI, доступы, Kubernetes и откат](docs/operations.md), редакционные материалы |

## Публичный выпуск

1. **Контакт.** Публичный контакт — Telegram `@didaktik` (`telegramUsername` в `src/data/site.mjs`). Сайт не собирает персональные данные: квиз отправляет через под `lead-relay` только анонимные ответы, а связаться человек может кнопкой «Обсудить в Telegram». Настройка бота и Secret — в [руководстве эксплуатации](docs/operations.md#квиз-и-пересылка-ответов-в-telegram). Старый адрес `/brief/` ведёт на квиз.
2. **Сборка.** Проверьте `PUBLIC_RELEASE=1 bun run build && bun run verify`. Без корректного Telegram username команда намеренно завершается ошибкой.
3. **Доступы.** Настройте права GitHub и Kubernetes по [руководству эксплуатации](docs/operations.md). TLS-сертификаты, kubeconfig, DNS и реальный кластер в репозиторий не входят. Успешная публикация образа запускает отдельный этап Helm; проверяйте его статус в Actions.

> [!IMPORTANT]
> `PUBLIC_RELEASE` задаётся **при сборке**, а не при запуске контейнера. `noindex` и `robots.txt` не ограничивают доступ к черновику.

## Редакторам

- [Проверка исходных материалов](docs/editorial-fde-sources.md)
- [Аудит перевода дорожной карты](docs/roadmap-audit.md)
- [Атрибуция и границы использования](THIRD_PARTY_NOTICES.md)
- [Неотправленное письмо правообладателю](docs/permission-request.md)

Новые учебные примеры обозначайте явно. Не помещайте в Git закрытые документы и клиентскую переписку.

## Права

Перевод дорожной карты распространяется по [Apache License 2.0](public/licenses/Apache-2.0.txt) с указанием автора оригинала. Эта лицензия не распространяется на остальные тексты, внешние сайты и бренды. Подробности — в [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<div align="center">
<sub>FDE Craft · <a href="https://fdecraft.ru">fdecraft.ru</a> · <a href="https://t.me/didaktik">@didaktik</a></sub>
</div>
