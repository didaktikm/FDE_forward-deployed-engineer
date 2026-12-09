{{- define "news.fullname" -}}
{{- printf "news-%s" .Release.Name | replace "." "-" | trunc 50 | trimSuffix "-" -}}
{{- end -}}

{{- define "news.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name | quote }}
{{- end -}}

{{- define "news.labels" -}}
{{ include "news.selectorLabels" . }}
app.kubernetes.io/managed-by: {{ .Release.Service | quote }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | quote }}
{{- end -}}

{{- define "news.dbName" -}}
{{- printf "%s-db" (include "news.fullname" .) -}}
{{- end -}}

{{/* Secret и ключ со строкой подключения: CNPG создаёт <cluster>-app сам. */}}
{{- define "news.dbSecretName" -}}
{{- if eq .Values.postgres.mode "cnpg" -}}
{{- printf "%s-app" (include "news.dbName" .) -}}
{{- else -}}
{{- include "news.pgSecretName" . -}}
{{- end -}}
{{- end -}}

{{- define "news.pgSecretName" -}}
{{- .Values.postgres.statefulset.existingSecret | default .Values.existingSecret -}}
{{- end -}}

{{- define "news.dbSecretKey" -}}
{{- if eq .Values.postgres.mode "cnpg" -}}uri{{- else -}}DATABASE_URL{{- end -}}
{{- end -}}

{{- define "news.podSecurity" -}}
automountServiceAccountToken: false
securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  runAsGroup: 10001
  seccompProfile:
    type: RuntimeDefault
{{- with .Values.imagePullSecrets }}
imagePullSecrets:
  {{- range . }}
  - name: {{ . | quote }}
  {{- end }}
{{- end }}
{{- end -}}

{{- define "news.containerSecurity" -}}
securityContext:
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities:
    drop: ["ALL"]
{{- end -}}

{{/* Общие переменные: база, LLM и секреты только по ссылке на Secret. */}}
{{- define "news.env" -}}
- name: DATABASE_URL
  valueFrom:
    secretKeyRef:
      name: {{ include "news.dbSecretName" . | quote }}
      key: {{ include "news.dbSecretKey" . }}
- name: LLM_BASE_URL
  value: {{ .Values.llm.baseUrl | quote }}
- name: LLM_TRIAGE_MODEL
  value: {{ .Values.llm.triageModel | quote }}
- name: LLM_SUMMARY_MODEL
  value: {{ .Values.llm.summaryModel | quote }}
- name: LLM_TRANSLATE_MODEL
  value: {{ .Values.llm.translateModel | quote }}
- name: LLM_API_KEY
  valueFrom:
    secretKeyRef:
      name: {{ .Values.existingSecret | quote }}
      key: LLM_API_KEY
{{- end -}}
