#!/usr/bin/env bash
# Интерактивно создаёт или обновляет Secret новостного бота в Kubernetes.
# Секреты вводятся без эха, не попадают в историю shell, аргументы kubectl и лог.
# Запуск: bash scripts/create-news-secret.sh [namespace] [secret-name]
set -euo pipefail

ns=${1:-fdecraft}
name=${2:-fdecraft-news}

command -v kubectl >/dev/null || { echo "kubectl не найден" >&2; exit 1; }
ctx=$(kubectl config current-context)
printf 'Кластер: %s\nNamespace: %s\nSecret: %s\n' "$ctx" "$ns" "$name"
kubectl get namespace "$ns" >/dev/null || { echo "Namespace $ns не найден" >&2; exit 1; }
if kubectl -n "$ns" get secret "$name" >/dev/null 2>&1; then
  echo "Secret уже существует: значения будут заменены."
fi
read -rp 'Продолжить? [y/N] ' ok
[[ $ok == [yYдД]* ]] || { echo "Отменено."; exit 0; }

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
echo "Telethon для приватных каналов (my.telegram.org). Пока не используется — Enter пропускает:"
ask TG_API_ID '  TG_API_ID' plain '^[0-9]{3,12}$' 'Только цифры' optional
ask TG_API_HASH '  TG_API_HASH' secret '^[0-9a-f]{32}$' '32 шестнадцатеричных символа' optional
ask TELETHON_SESSION '  TELETHON_SESSION' secret '^.{20,}$' 'Строка сессии слишком короткая' optional

# Проверка токена бота у Telegram: в ответе только имя бота, токен не печатается.
if command -v curl >/dev/null; then
  bot=$(curl -fsS --max-time 10 --config - <<<"url = \"https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getMe\"" 2>/dev/null \
        | sed -n 's/.*"username":"\([^"]*\)".*/\1/p' || true)
  if [[ -n $bot ]]; then echo "Токен рабочий: бот @$bot"; else echo "Не удалось проверить токен (сеть или неверный токен)."; read -rp 'Всё равно сохранить? [y/N] ' ok; [[ $ok == [yYдД]* ]] || exit 1; fi
fi

# Значения передаются через файлы во временном каталоге (chmod 700), не через аргументы командной строки.
tmp=$(mktemp -d); chmod 700 "$tmp"; trap 'rm -rf "$tmp"' EXIT
for k in TELEGRAM_BOT_TOKEN ALLOWED_CHAT_IDS LLM_API_KEY TG_API_ID TG_API_HASH TELETHON_SESSION; do
  printf '%s' "${!k}" >"$tmp/$k"
done
unset TELEGRAM_BOT_TOKEN LLM_API_KEY TG_API_HASH TELETHON_SESSION

kubectl -n "$ns" create secret generic "$name" --from-file="$tmp" --dry-run=client -o yaml \
  | kubectl apply -f - >/dev/null
echo "Готово. Ключи (без значений):"
kubectl -n "$ns" get secret "$name" -o go-template='{{range $k, $v := .data}}  {{$k}}: {{len $v}} байт (base64){{"\n"}}{{end}}'
