# Эксплуатация FDE Craft

## Что именно поставляется

Один образ обслуживает сайт и справочник. Dockerfile восстанавливает зависимости по `bun.lock`, собирает Astro и запускает проверку страниц. В конечный `scratch`-слой попадают Caddy, его конфигурация и `dist/`; там нет Node.js, Bun, shell, исходников или kubeconfig. Базовые образы закреплены по multi-platform digest. HTTP слушает `:8080`, TLS завершается у Ingress. `/healthz` отвечает `200 ok`; неизвестный путь возвращает страницу сайта со статусом 404, а не главную с 200. Образ работает от UID/GID 10001, без capabilities, с read-only корнем. Для временных файлов разрешён только `/tmp`. Внешние ссылки и веб-шрифты открывает браузер посетителя; серверу не нужны ключи внешних API.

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

## Что перенесено из power-motors.ru

[Эталонные workflows](https://github.com/didaktikm/power-motors.ru/tree/4b44442b6736d47052566e031d5d2541d21c18a7/.github/workflows) и [chart](https://github.com/didaktikm/power-motors.ru/tree/4b44442b6736d47052566e031d5d2541d21c18a7/charts/power-motors) используются как образец процесса, а не как источник паролей или адресов инфраструктуры. Общая схема: проверки → образ GHCR → развёртывание chart из Git по digest → проверка rollout. Для одного статического сервиса не нужны матрица приложений, бот и постоянный том. В отличие от эталона, push может выпустить образ, **но не выкатывает сайт в кластер**.

## GitHub Actions → GHCR

Registry: `ghcr.io/didaktikm/fde_forward-deployed-engineer/site`. Разрешите Actions и выдачу `GITHUB_TOKEN` права `packages: write` для публикации. Если пакет уже существует, предоставьте целевому репозиторию право записи в его настройках. Не выдавайте write-токен заданиям pull request. Защитите `main`, `dev`/`Dev`, изменения `.github/workflows/` и `charts/`; выберите одно каноническое имя dev-ветки.

| Событие | Результат |
| --- | --- |
| Pull request | Проверки и тестовый образ без отправки в registry или кластер |
| Push `dev` или `Dev` | После проверок — dev-образ `dev-sha-<полный SHA>`, алиас `dev` |
| Push `main` | Production-образ `prod-sha-<полный SHA>`, алиас `latest`, только после проверки контакта и публичной сборки |
| Ручной deploy | Берёт образ текущей ревизии для разрешённой среды, проверяет его и передаёт в Helm по `@sha256:…`; алиасы не используются для выкладки |

Публичная сборка проверяет формат `telegramUsername` в `src/data/site.mjs`. Для сайта практики достаточно согласованного контакта `@didaktik`; имя владельца и личный кейс не обязательны. Форма `/brief/` не требует серверных ключей или Telegram-бота.

## Подготовка Kubernetes

1. Администратор заранее создаёт namespace `fdecraft`. Подготовьте отдельный доверенный kubeconfig с правами только в этом namespace и явно указанным `context.namespace: fdecraft` в текущем контексте. Не используйте kubeconfig администратора или файл, ссылающийся на локальные сертификаты или утилиты, которых нет у раннера.
2. В GitHub откройте **Settings → Secrets and variables → Actions → Secrets** и добавьте **Repository secret `KUBE_CONFIG_PROD`**. Значение — исходный многострочный YAML, без дополнительного Base64. GitHub Environments и Repository Variables не нужны. Через CLI: `gh secret set KUBE_CONFIG_PROD --repo didaktikm/FDE_forward-deployed-engineer < ./kubeconfig-prod.yaml`. Не сохраняйте kubeconfig в Git или Variables. Секрет уровня репозитория не ограничен веткой: выдавайте право записи только доверенным участникам и защищайте workflow.
3. У deployment-учётной записи должны быть **namespace-scoped** права на объекты чарта (Deployment, Service и при включении Ingress), чтение состояния rollout и управление Helm release Secrets. У раннера должен быть сетевой доступ к API Kubernetes. Доступ к секретам namespace чувствителен: не смешивайте сайт с другими приложениями в этом namespace. Под приложения не подключается Kubernetes API-токен.
4. Если GHCR-пакет приватный, заранее создайте registry pull Secret в нужном namespace и добавьте его **имя** в `imagePullSecrets` нужного файла значений (список строк). Токен Actions для push и кластерные учётные данные для pull — разные вещи.
5. Для уже настроенного Traefik Ingress оставьте `ingress.enabled: false`: Helm не должен создавать второй маршрут для `fdecraft.ru`. Существующий Ingress должен вести на `site-fdecraft:80` в namespace `fdecraft`. Можно использовать тот же ClusterIssuer, что у другого сайта; сам сертификат должен покрывать `fdecraft.ru`, а TLS Secret — быть доступным Ingress. Чарт не меняет DNS и не выпускает сертификаты.

## Установить, проверить и откатить

После успешной сборки нужного SHA в `main` запустите в Actions **Deploy site by digest → Run workflow → main**. Только `main` допускается к ручному деплою. Namespace и имя Helm-релиза — `fdecraft`, Deployment и Service — `site-fdecraft`. Ветка `dev` может собирать образ для проверки, но не выкатывается в Kubernetes.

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
