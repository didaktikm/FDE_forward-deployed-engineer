{{- define "fdecraft.fullname" -}}
{{- printf "site-%s" .Release.Name | replace "." "-" -}}
{{- end -}}

{{- define "fdecraft.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name | quote }}
app.kubernetes.io/component: site
{{- end -}}

{{- define "fdecraft.labels" -}}
{{ include "fdecraft.selectorLabels" . }}
app.kubernetes.io/managed-by: {{ .Release.Service | quote }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | quote }}
{{- end -}}
