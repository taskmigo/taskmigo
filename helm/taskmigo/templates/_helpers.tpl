{{- define "taskmigo.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "taskmigo.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{- define "taskmigo.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "taskmigo.labels" -}}
helm.sh/chart: {{ include "taskmigo.chart" . }}
app.kubernetes.io/name: {{ include "taskmigo.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{- define "taskmigo.selectorLabels" -}}
app.kubernetes.io/name: {{ include "taskmigo.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{- define "taskmigo.serviceAccountName" -}}
{{- default "default" .Values.serviceAccountName }}
{{- end }}

{{- define "taskmigo.webUrl" -}}
{{- default (printf "http://%s-web:%v" (include "taskmigo.fullname" .) .Values.web.service.port) .Values.web.publicUrl }}
{{- end }}

{{- define "taskmigo.clientUrl" -}}
{{- default (printf "http://%s-client:%v" (include "taskmigo.fullname" .) .Values.client.service.port) .Values.client.publicUrl }}
{{- end }}

{{- define "taskmigo.clientIssuer" -}}
{{- default (include "taskmigo.webUrl" .) .Values.client.auth.issuer }}
{{- end }}

{{- define "taskmigo.gatewayName" -}}
{{- if .Values.gateway.create -}}
{{- default (include "taskmigo.fullname" .) .Values.gateway.name | trunc 63 | trimSuffix "-" }}
{{- else -}}
{{- required "gateway.name is required when gateway.enabled=true and gateway.create=false" .Values.gateway.name | trunc 63 | trimSuffix "-" }}
{{- end -}}
{{- end }}

{{- define "taskmigo.databaseEnv" -}}
- name: TASKMIGO_DATABASE_URL
  value: {{ .Values.database.url | quote }}
- name: TASKMIGO_DATABASE_USERNAME
  value: {{ .Values.database.username | quote }}
- name: TASKMIGO_DATABASE_PASSWORD
  valueFrom:
    secretKeyRef:
      name: {{ .Values.database.existingSecret | quote }}
      key: {{ .Values.database.passwordKey | quote }}
{{- end }}

{{/*
Telemetry settings for one component when CI diagnostics are enabled. Services export OTLP over HTTP and
propagate W3C Trace Context; pod identity comes from the downward API.
*/}}
{{- define "taskmigo.diagnosticsEnv" -}}
{{- $root := index . 0 -}}
{{- $component := index . 1 -}}
{{- if $root.Values.diagnostics.enabled }}
- name: K8S_POD_NAME
  valueFrom:
    fieldRef:
      fieldPath: metadata.name
- name: K8S_NODE_NAME
  valueFrom:
    fieldRef:
      fieldPath: spec.nodeName
- name: OTEL_SERVICE_NAME
  value: {{ printf "taskmigo-%s" $component | quote }}
- name: OTEL_RESOURCE_ATTRIBUTES
  value: "k8s.pod.name=$(K8S_POD_NAME),k8s.node.name=$(K8S_NODE_NAME),k8s.namespace.name={{ $root.Release.Namespace }}"
- name: OTEL_EXPORTER_OTLP_ENDPOINT
  value: {{ $root.Values.diagnostics.otlpEndpoint | quote }}
- name: OTEL_EXPORTER_OTLP_PROTOCOL
  value: http/protobuf
- name: OTEL_PROPAGATORS
  value: tracecontext,baggage
{{- if ne $component "client" }}
- name: MANAGEMENT_TRACING_EXPORT_OTLP_ENABLED
  value: "true"
- name: MANAGEMENT_TRACING_SAMPLING_PROBABILITY
  value: {{ $root.Values.diagnostics.sampleProbability | quote }}
- name: MANAGEMENT_LOGGING_EXPORT_OTLP_ENABLED
  value: "true"
- name: MANAGEMENT_OTLP_METRICS_EXPORT_ENABLED
  value: "true"
- name: JDBC_DATASOURCEPROXY_ENABLED
  value: "true"
- name: TASKMIGO_DIAGNOSTICS_CODEORIGIN
  value: "true"
{{- end }}
{{- end }}
{{- end }}
