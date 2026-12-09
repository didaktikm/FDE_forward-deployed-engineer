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

{{- define "fdecraft.relayName" -}}
{{- printf "%s-relay" (include "fdecraft.fullname" .) -}}
{{- end -}}

{{- define "fdecraft.relaySelectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name | quote }}
app.kubernetes.io/component: relay
{{- end -}}

{{- define "fdecraft.relayLabels" -}}
{{ include "fdecraft.relaySelectorLabels" . }}
app.kubernetes.io/managed-by: {{ .Release.Service | quote }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | quote }}
{{- end -}}

{{- define "fdecraft.trainerFullname" -}}
{{- printf "%s-trainer" (include "fdecraft.fullname" .) -}}
{{- end -}}

{{- define "fdecraft.trainerSelectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name | quote }}
app.kubernetes.io/component: trainer
{{- end -}}

{{- define "fdecraft.trainerLabels" -}}
{{ include "fdecraft.trainerSelectorLabels" . }}
app.kubernetes.io/managed-by: {{ .Release.Service | quote }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | quote }}
{{- end -}}
