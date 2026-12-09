#!/usr/bin/env bash
# Run the trainer image as a restricted container with a throwaway data volume and walk one attempt.
set -euo pipefail
image=${1:?Usage: bash scripts/smoke-trainer.sh IMAGE}
tmp=$(mktemp -d)
cid=''
vol="trainer-smoke-$$"
cleanup() {
  if [[ -n "$cid" ]]; then docker rm -f "$cid" >/dev/null; fi
  docker volume rm -f "$vol" >/dev/null 2>&1 || true
  rm -rf "$tmp"
}
trap cleanup EXIT
cid=$(docker run -d --read-only --cap-drop=ALL --security-opt=no-new-privileges \
  --tmpfs /tmp:rw,noexec,nosuid,size=16m,mode=1777 -v "$vol:/data" -p 127.0.0.1::8080 "$image")
[[ $(docker inspect -f '{{.Config.User}}' "$cid") == '10001:10001' ]]
base="http://$(docker port "$cid" 8080/tcp)"
fetch() { curl --noproxy '*' -sS --max-time 5 "$@"; }
for ((i=0;i<30;i++)); do
  if fetch -f "$base/trainer/healthz" >"$tmp/health" 2>/dev/null; then break; fi
  if [[ $(docker inspect -f '{{.State.Running}}' "$cid") != true ]]; then docker logs "$cid"; exit 1; fi
  sleep 1
done
grep -q '"ok"' "$tmp/health"
fetch -f "$base/trainer/" | grep -q 'Тренажёр Claude Code'
for path in app.js app.css fonts.css icon.svg favicon.ico; do fetch -f -o /dev/null "$base/trainer/$path"; done
[[ $(fetch -o /dev/null -w '%{http_code}' "$base/") == 302 ]]
fetch -f "$base/trainer/api/meta" >"$tmp/meta"
python3 -I - "$tmp/meta" <<'PY'
import json, sys
meta = json.load(open(sys.argv[1], encoding="utf-8"))
assert sum(t["questions"] for t in meta["topics"]) >= 100, meta["levels"]
PY
fetch -f -H 'Content-Type: application/json' -d '{"name":"smoke","mode":"train","count":1}' "$base/trainer/api/attempts" >"$tmp/attempt"
read -r aid qid < <(python3 -I -c 'import json,sys; d=json.load(open(sys.argv[1])); print(d["attempt_id"], d["questions"][0]["id"])' "$tmp/attempt")
fetch -f -H 'Content-Type: application/json' -d "{\"question_id\":\"$qid\",\"choice\":\"a\"}" "$base/trainer/api/attempts/$aid/answer" | grep -q explanation
fetch -f -H 'Content-Type: application/json' -d '{}' "$base/trainer/api/attempts/$aid/finish" | grep -q '"total": 1'
fetch -f "$base/trainer/api/profile?name=smoke" | grep -q '"attempts": 1'
# Results survive a restart because they live on the volume.
docker restart "$cid" >/dev/null
base="http://$(docker port "$cid" 8080/tcp)"
for ((i=0;i<30;i++)); do fetch -f -o /dev/null "$base/trainer/healthz" 2>/dev/null && break; sleep 1; done
fetch -f "$base/trainer/api/profile?name=smoke" | grep -q '"attempts": 1'
printf 'Trainer smoke test passed: %s\n' "$image"
