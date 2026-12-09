#!/usr/bin/env bash
# Интерактивно создаёт или обновляет Secret новостного бота в Kubernetes.
# Секреты вводятся без эха, не попадают в историю shell, аргументы kubectl и лог.
# Ключи Postgres (POSTGRES_PASSWORD, DATABASE_URL) генерируются сами и при повторном запуске
# сохраняются: база уже инициализирована с этим паролем.
# Запуск: bash scripts/create-news-secret.sh [--db] [namespace] [secret-name] [release]
#   --db  только добавить ключи Postgres в существующий Secret, остальное не спрашивать.
set -euo pipefail

db_only=
if [[ ${1:-} == --db ]]; then db_only=1; shift; fi
ns=${1:-fdecraft}
name=${2:-fdecraft-news}
release=${3:-fdecraft}
db_host="news-${release//./-}-db"

command -v kubectl >/dev/null || { echo "kubectl не найден" >&2; exit 1; }
ctx=$(kubectl config current-context)
printf 'Кластер: %s\nNamespace: %s\nSecret: %s\n' "$ctx" "$ns" "$name"
kubectl get namespace "$ns" >/dev/null || { echo "Namespace $ns не найден" >&2; exit 1; }
if kubectl -n "$ns" get secret "$name" >/dev/null 2>&1; then
  echo "Secret уже существует: значения будут заменены."
fi
read -rp 'Продолжить? [y/N] ' ok
[[ $ok == [yYдД]* ]] || { echo "Отменено."; exit 0; }

# Пароль Postgres: существующий из Secret, иначе новый (hex, без символов, ломающих URL).
existing_pg() {
  kubectl -n "$ns" get secret "$name" -o go-template='{{with index .data "POSTGRES_PASSWORD"}}{{.}}{{end}}' 2>/dev/null \
    | { base64 -d 2>/dev/null || true; }
}
db_keys() {
  POSTGRES_PASSWORD=$(existing_pg)
  if [[ -n $POSTGRES_PASSWORD ]]; then echo "Пароль Postgres уже есть в Secret: сохраняю его."
  else POSTGRES_PASSWORD=$(od -An -tx1 -N24 /dev/urandom | tr -d ' \n'); echo "Пароль Postgres сгенерирован."; fi
  DATABASE_URL="postgresql://news:${POSTGRES_PASSWORD}@${db_host}:5432/news"
}

if [[ -n $db_only ]]; then
  kubectl -n "$ns" get secret "$name" >/dev/null || { echo "Secret $name не найден: запустите без --db" >&2; exit 1; }
  db_keys
  tmp=$(mktemp -d); chmod 700 "$tmp"; trap 'rm -rf "$tmp"' EXIT
  # Патч через файл: пароль не попадает в аргументы процесса.
  printf '{"data":{"POSTGRES_PASSWORD":"%s","DATABASE_URL":"%s"}}' \
    "$(printf '%s' "$POSTGRES_PASSWORD" | base64 | tr -d '\n')" "$(printf '%s' "$DATABASE_URL" | base64 | tr -d '\n')" >"$tmp/patch.json"
  unset POSTGRES_PASSWORD DATABASE_URL
  kubectl -n "$ns" patch secret "$name" --type merge --patch-file "$tmp/patch.json" >/dev/null
  echo "Готово. Ключи (без значений):"
  kubectl -n "$ns" get secret "$name" -o go-template='{{range $k, $v := .data}}  {{$k}}: {{len $v}} байт (base64){{"\n"}}{{end}}'
  exit 0
fi

# ask VAR "подсказка" secret|plain regex "сообщение об ошибке" [optional]
ask() {
  local var=$1 prompt=$2 mode=$3 re=$4 err=$5 optional=${6:-} value
  while true; do
    if [[ $mode == secret ]]; then read -rsp "$prompt: " value; echo; else read -rp "$prompt: " value; fi
    value=${value//[[:space:]]/}
    if [[ -z $value && -n $optional ]]; then break; fi
    [[ $value =~ $re ]] && break
    echo "  $err" >&2
  done
  printf -v "$var" '%s' "$value"
}

echo
echo "Telegram-бот (токен от @BotFather):"
ask TELEGRAM_BOT_TOKEN '  TELEGRAM_BOT_TOKEN' secret '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' 'Формат: 123456789:AA... (цифры, двоеточие, ключ)'
echo "Кому бот отвечает (chat id; узнать у @userinfobot; несколько — через запятую):"
ask ALLOWED_CHAT_IDS '  ALLOWED_CHAT_IDS' plain '^-?[0-9]+(,-?[0-9]+)*$' 'Только числа через запятую'
echo "LLM (новый, перевыпущенный ключ):"
ask LLM_API_KEY '  LLM_API_KEY' secret '^.{16,}$' 'Ключ слишком короткий'

# Проверка токена бота у Telegram: в ответе только имя бота, токен не печатается.
if command -v curl >/dev/null; then
  bot=$(curl -fsS --max-time 10 --config - <<<"url = \"https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getMe\"" 2>/dev/null \
        | sed -n 's/.*"username":"\([^"]*\)".*/\1/p' || true)
  if [[ -n $bot ]]; then echo "Токен рабочий: бот @$bot"; else echo "Не удалось проверить токен (сеть или неверный токен)."; read -rp 'Всё равно сохранить? [y/N] ' ok; [[ $ok == [yYдД]* ]] || exit 1; fi
fi

db_keys

# Значения передаются через файлы во временном каталоге (chmod 700), не через аргументы командной строки.
tmp=$(mktemp -d); chmod 700 "$tmp"; trap 'rm -rf "$tmp"' EXIT
for k in TELEGRAM_BOT_TOKEN ALLOWED_CHAT_IDS LLM_API_KEY POSTGRES_PASSWORD DATABASE_URL; do
  printf '%s' "${!k}" >"$tmp/$k"
done
unset TELEGRAM_BOT_TOKEN LLM_API_KEY POSTGRES_PASSWORD DATABASE_URL

kubectl -n "$ns" create secret generic "$name" --from-file="$tmp" --dry-run=client -o yaml \
  | kubectl apply -f - >/dev/null
echo "Готово. Ключи (без значений):"
kubectl -n "$ns" get secret "$name" -o go-template='{{range $k, $v := .data}}  {{$k}}: {{len $v}} байт (base64){{"\n"}}{{end}}'
