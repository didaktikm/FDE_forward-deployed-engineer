#!/usr/bin/env bash
# Client-only checks. Requires Helm 3; no registry, Kubernetes API or kubeconfig needed.
set -euo pipefail
chart="$(cd "$(dirname "$0")/../charts/fdecraft" && pwd)"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export KUBECONFIG="$tmp/no-kubeconfig"
manifest="$tmp/rendered.yaml"
# Synthetic digest only for rendering. Never used as a release default.
image="ghcr.io/didaktikm/fde_forward-deployed-engineer/site@sha256:$(printf '%064d' 1)"
trainer="ghcr.io/didaktikm/fde_forward-deployed-engineer/trainer@sha256:$(printf '%064d' 2)"
dev=(-f "$chart/values-dev.yaml")
news_image="ghcr.io/didaktikm/fde_forward-deployed-engineer/news-digest@sha256:$(printf '%064d' 3)"
prod=(-f "$chart/values-prod.yaml" --set-string "images.site=$image" --set-string "images.trainer=$trainer" --set-string "news-digest.image=$news_image")

render() { helm template check "$chart" "$@" >"$manifest"; }
contains() { grep -Fq -- "$1" "$manifest" || { printf 'Missing: %s\n' "$1" >&2; exit 1; }; }
absent() { if grep -Fq -- "$1" "$manifest"; then printf 'Unexpected: %s\n' "$1" >&2; exit 1; fi; }
# The chart never renders a Secret object: credentials come only by secretKeyRef to a
# Secret created outside Helm. Match the object kind, not text such as secretKeyRef.
no_secret() { if grep -Eq '^kind: Secret$' "$manifest"; then printf 'Unexpected Secret object in chart output\n' >&2; exit 1; fi; }
count() { local n; n=$(grep -cE -- "$1" "$manifest" || true); [[ $n == "$2" ]] || { printf 'Expected %s x %s, got %s\n' "$2" "$1" "$n" >&2; exit 1; }; }
reject() {
  local field=$1
  shift
  if render "$@" 2>"$tmp/error"; then
    printf 'Expected schema rejection: %s\n' "$*" >&2
    exit 1
  fi
  # A broken template or CLI error is not a successful schema test.
  # Helm 3.18 reports dotted paths; newer Helm 3 uses JSON pointers.
  local pointer
  pointer=$(printf '/%s' "$field" | tr '.' '/')
  if ! grep -Fq 'schema' "$tmp/error" || ! grep -Fq -e "$field" -e "$pointer" "$tmp/error"; then
    printf 'Unexpected error: %s\n' "$(<"$tmp/error")" >&2; exit 1
  fi
}

helm lint --strict "$chart"
helm lint --strict "$chart" "${dev[@]}"
helm lint --strict "$chart" "${prod[@]}"
render
contains 'image: "fdecraft:local"'
contains 'type: ClusterIP'
contains 'containerPort: 8080'
contains 'targetPort: http'
contains 'readOnlyRootFilesystem: true'
contains 'runAsUser: 10001'
contains 'runAsGroup: 10001'
contains 'mountPath: /tmp'
[[ $(grep -c 'path: /healthz$' "$manifest") == 3 ]] || { printf 'Expected three health probes\n' >&2; exit 1; }
absent 'kind: Ingress'
no_secret
absent 'imagePullSecrets:'
absent 'lead-relay'
absent 'LEAD_RELAY_KEY'
absent 'trainer'

render "${dev[@]}"
contains 'image: "ghcr.io/didaktikm/fde_forward-deployed-engineer/site:dev"'
absent 'kind: Ingress'
# Relay: separate pod on the host network, token only by Secret reference.
contains 'command: ["/usr/bin/lead-relay"]'
contains 'hostNetwork: true'
contains 'dnsPolicy: ClusterFirstWithHostNet'
contains 'type: Recreate'
contains 'name: "fdecraft-telegram"'
contains 'key: TELEGRAM_BOT_TOKEN'
contains 'value: "site-check-relay:18089"'
contains 'name: LEAD_RELAY_KEY'
no_secret
render "${dev[@]}" --set ingress.enabled=true
contains 'host: "dev.fdecraft.ru"'
absent 'tls:'
render "${prod[@]}" --namespace fdecraft
contains "image: \"$image\""
contains 'kind: Middleware'
contains 'traefik.ingress.kubernetes.io/router.entrypoints: websecure'
contains 'traefik.ingress.kubernetes.io/router.entrypoints: web'
contains 'traefik.ingress.kubernetes.io/router.middlewares: "fdecraft-site-check-https-redirect@kubernetescrd"'
contains 'cert-manager.io/cluster-issuer: "letsencrypt-prod"'
contains 'secretName: "fdecraft-tls"'
[[ $(grep -c '^kind: Ingress$' "$manifest") == 2 ]]
render "${prod[@]}" --set ingress.httpsRedirect=false
absent 'kind: Middleware'
render "${prod[@]}" --set ingress.enabled=false,ingress.tls.enabled=false,ingress.httpsRedirect=false
absent 'kind: Ingress'
render "${prod[@]}"
contains 'command: ["/usr/bin/lead-relay"]'
contains 'name: "fdecraft-telegram"'
contains 'value: "site-check-relay:18090"'
# Trainer: own image, own Service and PVC, /trainer routed before / on the same host.
contains "image: \"$trainer\""
contains 'name: site-check-trainer'
contains 'kind: PersistentVolumeClaim'
contains 'helm.sh/resource-policy: keep'
contains 'claimName: site-check-trainer'
contains 'value: /data/trainer.db'
[[ $(grep -c 'path: /trainer/healthz$' "$manifest") == 3 ]] || { printf 'Expected three trainer probes\n' >&2; exit 1; }
grep -A1 -- '- path: /trainer$' "$manifest" | grep -Fq 'pathType: Prefix' || { printf 'Missing /trainer ingress path\n' >&2; exit 1; }
grep -A1 -- '- path: /api/lead$' "$manifest" | grep -Fq 'pathType: Exact' || { printf 'Missing /api/lead exact ingress path\n' >&2; exit 1; }
render "${prod[@]}" --set trainer.enabled=false
absent 'trainer'
render "${prod[@]}" --set-string trainer.persistence.storageClassName=local-path
contains 'storageClassName: "local-path"'
render "${prod[@]}" --set relay.enabled=false
absent 'lead-relay'
contains "image: \"$image\""
render "${prod[@]}" --set-string 'imagePullSecrets[0]=ghcr-pull'
contains 'kind: Ingress'
contains 'host: "fdecraft.ru"'
contains 'tls:'
contains 'secretName: "fdecraft-tls"'
contains 'imagePullSecrets:'
contains 'name: "ghcr-pull"'
no_secret

# News digest subchart: off by default, secrets only by reference, own /api Ingress
# that reuses the site certificate Secret without requesting a second certificate.
news=(--set news-digest.enabled=true --set-string "news-digest.image=$news_image"
  --set-string news-digest.existingSecret=fdecraft-news)
# Production: bot and Postgres are on, Secret fdecraft-news by reference.
render "${prod[@]}" --namespace fdecraft
contains 'name: news-check-worker'
contains 'name: "fdecraft-news"'
contains 'kind: StatefulSet'
render "${prod[@]}" --set news-digest.enabled=false
absent 'news-digest'
render "${prod[@]}" "${news[@]}"
contains 'args: ["worker"]'
contains 'key: TELEGRAM_BOT_TOKEN'
contains 'key: ALLOWED_CHAT_IDS'
contains 'value: "60"'
absent 'args: ["api"]'
count '^kind: Ingress$' 2
render "${prod[@]}" --namespace fdecraft "${news[@]}" --set news-digest.api.enabled=true \
  --set news-digest.ingress.enabled=true,news-digest.ingress.tls.enabled=true \
  --set-string news-digest.ingress.host=fdecraft.ru,news-digest.ingress.tls.secretName=fdecraft-tls
contains "image: \"$news_image\""
contains 'args: ["api"]'
contains 'args: ["worker"]'
contains 'name: news-check-api'
contains 'name: news-check-worker'
contains 'value: "/api"'
contains 'path: /api'
count 'path: /api/healthz$' 3
contains 'name: "fdecraft-news"'
contains 'key: LLM_API_KEY'
absent 'TG_API_ID'
absent 'TG_API_HASH'
absent 'TELETHON_SESSION'
contains 'value: "https://agents.ai.atechlab.ru/v1"'
contains 'value: "jun/ext/gpt-6.2-sol"'
contains 'value: "jun/ext/gpt-6.2-astra"'
contains 'kind: StatefulSet'
contains 'key: POSTGRES_PASSWORD'
contains 'key: DATABASE_URL'
absent 'kind: Cluster'
count '^kind: Ingress$' 3
count 'secretName: "fdecraft-tls"' 2
count 'cert-manager.io/cluster-issuer' 1
no_secret
render "${prod[@]}" "${news[@]}" --set-string news-digest.postgres.statefulset.existingSecret=fdecraft-news-db
contains 'name: "fdecraft-news-db"'
render "${prod[@]}" "${news[@]}" --set news-digest.postgres.mode=cnpg
contains 'kind: Cluster'
contains 'apiVersion: postgresql.cnpg.io/v1'
contains 'name: "news-check-db-app"'
contains 'key: uri'
absent 'kind: StatefulSet'
no_secret
render "${prod[@]}" "${news[@]}" --set news-digest.worker.hostNetwork=false
count 'hostNetwork: true' 1

reject images.site -f "$chart/values-prod.yaml"
reject images.site -f "$chart/values-prod.yaml" --set-string images.site=fdecraft:latest
reject images.site --set-string images.site=site@sha256:abc
reject images.site --set-string images.site.repository=site
reject ingress.host --set ingress.enabled=true
reject ingress.host --set ingress.enabled=true --set-string ingress.host=https://fdecraft.ru
reject ingress.enabled "${prod[@]}" --set ingress.enabled=false
reject ingress.tls.secretName "${prod[@]}" --set-string ingress.tls.secretName=
reject ingress.className "${prod[@]}" --set ingress.className=nginx
reject ingress.tls.enabled "${prod[@]}" --set ingress.tls.enabled=false
reject imagePullSecrets --set-string 'imagePullSecrets[0]=Bad_Name'
reject site.resources.requests.cpu --set-string site.resources.requests.cpu=huge
reject relay.existingSecret --set relay.enabled=true
reject relay.port --set relay.port=80
reject relay --set relay.token=leak
reject images.trainer -f "$chart/values-prod.yaml" --set-string "images.site=$image"
reject images.trainer -f "$chart/values-prod.yaml" --set-string "images.site=$image" --set-string images.trainer=trainer:latest
reject trainer.persistence.size --set-string trainer.persistence.size=lots
reject trainer --set trainer.replicas=2

reject existingSecret "${prod[@]}" --set-string news-digest.existingSecret=
reject image "${prod[@]}" "${news[@]}" --set news-digest.requireDigest=true --set-string news-digest.image=news:latest
reject image "${prod[@]}" --set-string news-digest.image=news-digest:local
reject host "${prod[@]}" "${news[@]}" --set news-digest.ingress.enabled=true
reject collectEveryMin "${prod[@]}" "${news[@]}" --set news-digest.worker.collectEveryMin=1
reject secretName "${prod[@]}" "${news[@]}" --set news-digest.ingress.enabled=true,news-digest.ingress.tls.enabled=true \
  --set-string news-digest.ingress.host=fdecraft.ru
reject mode "${prod[@]}" "${news[@]}" --set-string news-digest.postgres.mode=sqlite
reject llm "${prod[@]}" "${news[@]}" --set-string news-digest.llm.apiKey=leak

helm package "$chart" --destination "$tmp" >/dev/null
helm template check "$tmp"/fdecraft-*.tgz "${prod[@]}" >/dev/null
printf 'Chart checks passed (local, dev, production digest, ingress/TLS, trainer, news digest and invalid values).\n'
