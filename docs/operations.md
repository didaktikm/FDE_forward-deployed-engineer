# Эксплуатация FDE Craft

## Что именно поставляется

Один образ обслуживает сайт и методологию. Dockerfile восстанавливает зависимости по `bun.lock`, собирает Astro и запускает проверку страниц. В конечный `scratch`-слой попадают Caddy, его конфигурация и `dist/`; там нет Node.js, Bun, shell, исходников или kubeconfig. Базовые образы закреплены по multi-platform digest. HTTP слушает `:8080`, TLS завершается у Ingress. `/healthz` отвечает `200 ok`; неизвестный путь возвращает страницу сайта со статусом 404, а не главную с 200. Образ работает от UID/GID 10001, без capabilities, с read-only корнем. Для временных файлов разрешён только `/tmp`. Внешние ссылки и веб-шрифты открывает браузер посетителя; серверу не нужны ключи внешних API.

## Проверки и локальная сборка

Требуются Docker Engine с BuildKit, Compose v2+, Bash, `curl` и Python 3 для HTTP-проверки. Для нативной проверки — Bun 1.4.4, Node 24, Python 3.9+; для чарта — Helm 3. Команды выполнять в корне:

```sh
bun install --frozen-lockfile
bun run build && bun run verify
bash scripts/check-chart.sh
actionlint
docker compose config --quiet
docker build --build-arg PUBLIC_RELEASE=0 -t fdecraft:local .
bash scripts/smoke-container.sh fdecraft:local
docker compose up --no-build -d
```

Smoke-тест выбирает свободный локальный порт, запускает контейнер с ограничениями, проверяет вложенную статью, статику, robots, sitemap и тело 404, затем удаляет только свой контейнер. Для ручной проверки откройте `http://127.0.0.1:8080/library/practice/`. Остановить сервис: `docker compose down`.

Сборка для конкретной архитектуры: `docker buildx build --platform linux/amd64 --load -t fdecraft:local .` (или `linux/arm64`). Переносимый архив и CI-образы в этом выпуске рассчитаны на `linux/amd64`; ARM-кластеру нужна соответствующая сборка. Сменить `PUBLIC_RELEASE` у работающего контейнера нельзя: это параметр **сборки**. Черновики не защищает `noindex`; держите их внутри сети или за аутентификацией.

## Схема поставки

Проверки → образ GHCR → развёртывание chart из Git по digest → проверка rollout. Для одного статического сервиса не нужны матрица приложений и постоянный том. Из `main` все три этапа выполняются последовательно в одном workflow.

## GitHub Actions → GHCR

Registry: `ghcr.io/didaktikm/fde_forward-deployed-engineer/site`. Разрешите Actions и выдачу `GITHUB_TOKEN` права `packages: write` для публикации. Если пакет уже существует, предоставьте целевому репозиторию право записи в его настройках. Не выдавайте write-токен заданиям pull request. Защитите `main` и проверяйте изменения `.github/workflows/` и `charts/`.

| Событие | Результат |
| --- | --- |
| Pull request или push `dev` | Только быстрая сборка Astro и проверка страниц и внутренних ссылок |
| Push `main` или ручной запуск Site CI/CD из `main` | Проверки → сборка и публикация `prod-sha-<полный SHA>` в GHCR → Helm в `fdecraft` по digest из той же сборки |

Публичная сборка проверяет формат `telegramUsername` в `src/data/site.mjs`. Для сайта практики достаточно согласованного контакта `@didaktik`; имя владельца и личный кейс не обязательны. Адрес `/brief/` ведёт на квиз; пересылку ответов в Telegram см. ниже.

## Подготовка Kubernetes

1. Namespace `fdecraft` должен существовать. Workflow использует текущий контекст kubeconfig для выбора кластера, а namespace передаёт Helm явно через `--namespace fdecraft`. Менять namespace в kubeconfig не нужно. Учётные данные должны иметь права на релиз в `fdecraft`; параметр `--namespace` не ограничивает права самих учётных данных.
2. В GitHub откройте **Settings → Secrets and variables → Actions → Secrets** и добавьте **Repository secret `KUBE_CONFIG_PROD`**. Значение — исходный многострочный YAML, без дополнительного Base64. GitHub Environments и Repository Variables не нужны. Через CLI: `gh secret set KUBE_CONFIG_PROD --repo didaktikm/FDE_forward-deployed-engineer < ./kubeconfig-prod.yaml`. Не сохраняйте kubeconfig в Git или Variables. Секрет уровня репозитория не ограничен веткой: выдавайте право записи только доверенным участникам и защищайте workflow.
3. У deployment-учётной записи должны быть **namespace-scoped** права на объекты чарта (Deployment, Service и при включении Ingress), чтение состояния rollout и управление Helm release Secrets. У раннера должен быть сетевой доступ к API Kubernetes. Доступ к секретам namespace чувствителен: не смешивайте сайт с другими приложениями в этом namespace. Под приложения не подключается Kubernetes API-токен.
4. Если GHCR-пакет приватный, заранее создайте registry pull Secret в нужном namespace и добавьте его **имя** в `imagePullSecrets` нужного файла значений (список строк). Токен Actions для push и кластерные учётные данные для pull — разные вещи.
5. В production Helm создаёт Traefik Ingress для `fdecraft.ru` к `site-fdecraft:80` и отдельный HTTP → HTTPS редирект. В кластере должны быть Traefik с точками входа `web` / `websecure` и CRD `Middleware`, cert-manager и готовый ClusterIssuer `letsencrypt-prod`. cert-manager выпустит сертификат в отдельный TLS Secret `fdecraft-tls` в namespace `fdecraft`. Секрет соседнего сайта не используется; DNS чарт не меняет. Перед применением убедитесь, что для `fdecraft.ru` нет другого Ingress, созданного вне этого релиза.

## Установить, проверить и откатить

Push в `main` запускает проверки, сборку образа и деплой. Для повторного запуска выберите **Actions → Site CI/CD → Run workflow → main**. Если любой этап упал, следующие не запускаются. Namespace и имя Helm-релиза — `fdecraft`, Deployment и Service — `site-fdecraft`.

Для оператора с настроенным контекстом, вместо Actions (пример production):

```sh
# Перед применением сверьте kubectl config current-context и namespace.
NS=fdecraft
: "${DIGEST:?Укажите digest проверенного production-образа, включая sha256:}"
IMAGE="ghcr.io/didaktikm/fde_forward-deployed-engineer/site@$DIGEST"
helm template fdecraft charts/fdecraft -n "$NS" \
  -f charts/fdecraft/values-prod.yaml --set-string images.site="$IMAGE"
helm upgrade --install fdecraft charts/fdecraft -n "$NS" \
  -f charts/fdecraft/values-prod.yaml --set-string images.site="$IMAGE" \
  --atomic --wait --timeout 5m
kubectl -n "$NS" rollout status deployment/site-fdecraft --timeout=2m
kubectl -n "$NS" port-forward svc/site-fdecraft 18080:80
# В другом терминале: curl -fsS http://127.0.0.1:18080/healthz
```

Локальный тег `fdecraft:local` из Docker Desktop не появляется в удалённом кластере автоматически.

При `ImagePullBackOff` проверьте доступность digest, архитектуру ноды и pull Secret. Если Pod не готов — `kubectl -n "$NS" describe pod <pod>` и `kubectl -n "$NS" logs deployment/site-fdecraft -c site`. Если Service отвечает, а домен нет — проверьте ingress class, TLS и DNS. Для возврата к предыдущему релизу выберите рабочую ревизию из `helm history fdecraft -n "$NS"`, затем выполните `helm rollback fdecraft <ревизия> -n "$NS" --wait --timeout 5m` и повторите проверку HTTP. Старую ревизию образа нельзя удалять из GHCR до истечения окна отката.

Упаковка для обмена без публикации чарта: `mkdir -p release && helm package charts/fdecraft -d release`. Установить полученный `.tgz` можно вместо каталога чарта, с теми же values и digest.

## Квиз и пересылка ответов в Telegram

Сайт не собирает персональные данные. На экране результата квиза есть кнопка «Обсудить в Telegram»: она открывает чат с готовым текстом ответов, и человек сам решает, отправлять ли сообщение. Параллельно на `/api/lead` уходят только номера выбранных вариантов. Caddy передаёт запрос в отдельный под `lead-relay` (тот же образ, процесс `/usr/bin/lead-relay`), а тот отправляет одно анонимное сообщение в Telegram. Любые поля, кроме `answers`, relay отклоняет. Сайт и relay ничего не пишут на диск.

Под relay работает с `hostNetwork: true` и `dnsPolicy: ClusterFirstWithHostNet`: Telegram API из сети подов недоступен, а с хоста доступен по IPv4. Соединения с Telegram relay открывает только по IPv4. Порт `relay.port` (по умолчанию 18089) слушается на ноде и должен быть свободен; при обновлении старый под останавливается раньше нового (`strategy: Recreate`). Прямой доступ к порту без общего ключа `RELAY_SHARED_KEY` отклоняется.

Ответы помечаются автоматически: горячий (пилот застрял или уже в работе, срок месяц или квартал), тёплый, холодный («только идея» или «просто изучаем»). Холодные приходят без звука.

### Что подготовить один раз на каждую среду

1. Создайте бота в @BotFather и напишите ему `/start` со своего аккаунта.
2. Узнайте свой `chat_id`: откройте `https://api.telegram.org/bot<токен>/getUpdates` и возьмите `message.chat.id`. Эту ссылку не пересылайте: в ней токен.
3. Создайте Secret в namespace среды. Токен не попадает ни в репозиторий, ни в историю shell, если вводить его так:

```sh
read -rs TG_TOKEN; read -r TG_CHAT
kubectl -n dev-fdecraft create secret generic fdecraft-telegram \
  --from-literal=TELEGRAM_BOT_TOKEN="$TG_TOKEN" \
  --from-literal=TELEGRAM_CHAT_ID="$TG_CHAT" \
  --from-literal=RELAY_SHARED_KEY="$(head -c 32 /dev/urandom | base64 | tr -d '/+=' )"
unset TG_TOKEN TG_CHAT
```

4. Relay включён в `values-dev.yaml` и `values-prod.yaml`. Для production Secret создаётся так же, но в namespace `fdecraft`.
5. Проверка после выкладки: `kubectl -n dev-fdecraft logs deploy/site-fdecraft-relay` должно показать `lead-relay listening`, затем пройдите квиз на dev.fdecraft.ru.

Без Secret выкладка с включённым relay не пройдёт (`--atomic` откатит релиз), поэтому сначала Secret, потом деплой.

## Тренажёр Claude Code (`/trainer/`)

Отдельный сервис из каталога `trainer/`: свой образ `ghcr.io/didaktikm/fde_forward-deployed-engineer/trainer` (Python, только стандартная библиотека) и своя SQLite-база. Образ сайта он не меняет. Из `main` workflow собирает оба образа и передаёт Helm оба digest. Подробности о содержимом и локальном запуске — `trainer/README.md`.

- В production чарт создаёт Deployment и Service `site-fdecraft-trainer`, PVC того же имени на 1 Gi (StorageClass кластера по умолчанию, `trainer.persistence.storageClassName` меняет его) и путь `/trainer` в Ingress перед `/`. Путь не переписывается: сервис сам работает под `/trainer`.
- Одна реплика со стратегией `Recreate`: SQLite и том `ReadWriteOnce`. У PVC стоит `helm.sh/resource-policy: keep`, поэтому `helm uninstall` не удаляет результаты; удалять PVC нужно вручную.
- Учётной записи деплоя дополнительно нужны права на PersistentVolumeClaim в `fdecraft`.
- После первой публикации пакет `trainer` в GHCR может оказаться приватным. Сделайте его публичным, как `site`, или добавьте pull Secret в `imagePullSecrets`; иначе под не скачает образ и `--atomic` откатит релиз.
- Отключить тренажёр: `trainer.enabled: false` в `values-prod.yaml`.

Проверки: `bash scripts/check-chart.sh` и `docker build -t fdecraft-trainer:local trainer && bash scripts/smoke-trainer.sh fdecraft-trainer:local` (ограниченный контейнер, одна попытка, сохранность данных после перезапуска).

## Новостной AI-дайджест (`/news`, `/api`)

Сабчарт `charts/fdecraft/charts/news-digest/`, по умолчанию выключен (`news-digest.enabled: false`). Один образ `ghcr.io/didaktikm/fde_forward-deployed-engineer/news-digest`, два процесса:

- `worker` (`args: ["worker"]`): собирает источники из `news-digest/sources.yaml`, LLM делает триаж, анонсы и перевод, Telegram-бот отвечает на `/start` и «Ещё новости» (long polling, входящий трафик не нужен). Одна реплика, `Recreate`: сессия Telethon не должна работать из двух подов. По умолчанию `hostNetwork: true`, как у relay: Telegram из подов кластера недоступен. Порт не слушает.
- `api` (`args: ["api"]`, `news-digest.api.enabled`, по умолчанию выключен): HTTP для страницы `/news` под `BASE_PATH=/api`. Пока дайджест только в Telegram.

Код бота, тесты и порядок проверки — `news-digest/README.md`.

Модели и endpoint задаются в `news-digest.llm` (`jun/ext/gpt-6.2-sol` для триажа и тезисов, `jun/ext/gpt-6.2-astra` для перевода, `https://agents.ai.atechlab.ru/v1`).

**Секреты.** Чарт Secret не создаёт, только ссылается на `news-digest.existingSecret` с ключами `TELEGRAM_BOT_TOKEN`, `ALLOWED_CHAT_IDS`, `LLM_API_KEY`, `TG_API_ID`, `TG_API_HASH`, `TELETHON_SESSION`. Создать или обновить вручную: `bash scripts/create-news-secret.sh` (интерактивный ввод без эха, проверка формата и токена бота). Значения также хранятся в GitHub Environment secrets и до `helm upgrade` записываются в кластер так, чтобы не попасть ни в values, ни в историю Helm, ни в лог:

```sh
kubectl -n fdecraft create secret generic fdecraft-news \
  --from-literal=TELEGRAM_BOT_TOKEN="$TELEGRAM_BOT_TOKEN" --from-literal=ALLOWED_CHAT_IDS="$ALLOWED_CHAT_IDS" \
  --from-literal=LLM_API_KEY="$LLM_API_KEY" --from-literal=TG_API_ID="$TG_API_ID" \
  --from-literal=TG_API_HASH="$TG_API_HASH" --from-literal=TELETHON_SESSION="$TELETHON_SESSION" \
  --dry-run=client -o yaml | kubectl apply -f -
```

Поэтому проверка `no_secret` в `scripts/check-chart.sh` остаётся в силе: появление `kind: Secret` в выводе чарта — ошибка.

**Ingress.** Отдельный Ingress на путь `/api` того же хоста `fdecraft.ru`, ссылается на `fdecraft-tls` без аннотации cert-manager: сертификат уже выпускается по Ingress сайта, второй Certificate на тот же Secret конфликтовал бы с первым. Новый DNS не нужен.

**Postgres.** `news-digest.postgres.mode`:

- `cnpg` (по умолчанию) — ресурс `Cluster` CloudNativePG; оператор сам создаёт Secret `news-fdecraft-db-app`, приложение берёт из него ключ `uri`. Нужен оператор: `kubectl get crd clusters.postgresql.cnpg.io`.
- `statefulset` — один под `postgres:18-alpine` с PVC; нужен Secret из `postgres.statefulset.existingSecret` с ключами `POSTGRES_PASSWORD` и `DATABASE_URL`.

Режим на живых данных не переключать: данные между вариантами не переносятся. Учётной записи деплоя нужны права на `clusters.postgresql.cnpg.io` (или StatefulSet и PVC).

## Персональные данные

`collectsPersonalData` в `src/data/site.mjs` сейчас `false`. Если сайт когда-нибудь начнёт собирать контакты, поставьте `true` и заполните `operator.name`: без оператора публичная сборка (`PUBLIC_RELEASE=1`) завершится ошибкой.
