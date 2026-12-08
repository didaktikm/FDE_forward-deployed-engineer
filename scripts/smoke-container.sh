#!/usr/bin/env bash
# Run the supplied local image as a restricted container on an ephemeral loopback port.
set -euo pipefail
image=${1:?Usage: bash scripts/smoke-container.sh IMAGE}
tmp=$(mktemp -d)
cid=''
cleanup() {
  if [[ -n "$cid" ]]; then docker rm -f "$cid" >/dev/null; fi
  rm -rf "$tmp"
}
trap cleanup EXIT
cid=$(docker run -d --read-only --cap-drop=ALL --security-opt=no-new-privileges \
  --tmpfs /tmp:rw,noexec,nosuid,size=16m,mode=1777 -p 127.0.0.1::8080 "$image")
[[ $(docker inspect -f '{{.Config.User}}' "$cid") == '10001:10001' ]]
base="http://$(docker port "$cid" 8080/tcp)"
fetch() { curl --noproxy '*' -sS --max-time 5 "$@"; }
for ((i=0;i<30;i++)); do
  if fetch -f "$base/healthz" >"$tmp/health" 2>/dev/null; then break; fi
  if [[ $(docker inspect -f '{{.State.Running}}' "$cid") != true ]]; then docker logs "$cid"; exit 1; fi
  sleep 1
done
[[ $(<"$tmp/health") == ok ]]
fetch -f "$base/" >"$tmp/home"
grep -q 'Нужен ли FDE вам' "$tmp/home"
fetch -fL "$base/library/practice" >"$tmp/article"
grep -q 'Полнотекстовый\|полнотекстовый' "$tmp/article"
[[ $(fetch -o /dev/null -w '%{http_code}' "$base/brief.txt") == 404 ]]
for path in /library/ /icon.svg /brief/ /privacy/ /home.js /licenses/Apache-2.0.txt /robots.txt /sitemap.xml; do
  fetch -f -o /dev/null "$base$path"
done
css=$(python3 -I -c 'from html.parser import HTMLParser
import sys
class CSS(HTMLParser):
 def handle_starttag(self,t,a):
  d=dict(a)
  if t=="link" and d.get("rel")=="stylesheet" and d.get("href", "").startswith("/_astro/"): print(d["href"])
CSS().feed(open(sys.argv[1], encoding="utf-8").read())' "$tmp/home")
[[ -n "$css" ]]; fetch -f -o /dev/null "$base${css%%$'\n'*}"
# Without a relay the quiz endpoint fails closed, so the page offers manual sending.
[[ $(fetch -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' "$base/api/lead") == 502 ]]
[[ $(docker run --rm --entrypoint /usr/bin/lead-relay "$image" 2>&1 || true) == *TELEGRAM_BOT_TOKEN* ]]
code=$(fetch -o "$tmp/missing" -w '%{http_code}' "$base/not-an-fde-page")
[[ "$code" == 404 ]]
fetch -f "$base/404.html" >"$tmp/reference"; cmp "$tmp/reference" "$tmp/missing"
printf '%s\n' 'Container HTTP checks passed (health, site, article, assets, metadata and custom 404).'
