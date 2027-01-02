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

{{/*
Unset browser security settings follow the public URLs, so that an HTTPS installation is strict without more values.
*/}}
{{- define "taskmigo.allowInsecureRequests" -}}
{{- if kindIs "invalid" .Values.client.auth.allowInsecureRequests -}}
{{- not (hasPrefix "https://" (include "taskmigo.clientIssuer" . | lower)) -}}
{{- else -}}
{{- .Values.client.auth.allowInsecureRequests -}}
{{- end -}}
{{- end }}

{{- define "taskmigo.secureCookie" -}}
{{- if kindIs "invalid" .Values.client.auth.cookie.secure -}}
{{- hasPrefix "https://" (include "taskmigo.clientUrl" . | lower) -}}
{{- else -}}
{{- .Values.client.auth.cookie.secure -}}
{{- end -}}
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
Redis connection of one component ("web" or "client"). Each uses its own user.
*/}}
{{- define "taskmigo.redisEnv" -}}
{{- $root := index . 0 -}}
{{- $component := index . 1 -}}
{{- $redis := $root.Values.redis -}}
{{- $credentials := index $redis $component -}}
{{- if eq $component "client" }}
- name: TASKMIGO_REDIS_MODE
  value: {{ $redis.mode | quote }}
{{- end }}
{{- if eq $redis.mode "standalone" }}
- name: TASKMIGO_REDIS_HOST
  value: {{ $redis.host | quote }}
- name: TASKMIGO_REDIS_PORT
  value: {{ $redis.port | quote }}
{{- else if eq $redis.mode "sentinel" }}
{{- /* Spring Boot has its own settings for Sentinel. */}}
{{- $prefix := ternary "TASKMIGO_REDIS_SENTINEL" "SPRING_DATA_REDIS_SENTINEL" (eq $component "client") }}
- name: {{ $prefix }}_NODES
  value: {{ required "redis.sentinel.nodes is required" (join "," $redis.sentinel.nodes) | quote }}
- name: {{ $prefix }}_MASTER
  value: {{ required "redis.sentinel.master is required" $redis.sentinel.master | quote }}
{{- with $redis.sentinel.username }}
- name: {{ $prefix }}_USERNAME
  value: {{ . | quote }}
{{- end }}
{{- with $redis.sentinel.passwordKey }}
- name: {{ $prefix }}_PASSWORD
  valueFrom:
    secretKeyRef:
      name: {{ $redis.existingSecret | quote }}
      key: {{ . | quote }}
{{- end }}
{{- else }}
{{- fail "redis.mode must be standalone or sentinel" }}
{{- end }}
- name: TASKMIGO_REDIS_KEY_PREFIX
  value: {{ $redis.keyPrefix | quote }}
- name: TASKMIGO_REDIS_USERNAME
  value: {{ $credentials.username | quote }}
- name: TASKMIGO_REDIS_PASSWORD
  valueFrom:
    secretKeyRef:
      name: {{ $redis.existingSecret | quote }}
      key: {{ $credentials.passwordKey | quote }}
- name: TASKMIGO_REDIS_TLS
  value: {{ $redis.tls.enabled | quote }}
{{- if and $redis.tls.enabled $redis.tls.caSecret }}
{{- if eq $component "client" }}
- name: NODE_EXTRA_CA_CERTS
  value: /etc/taskmigo/redis/ca.crt
{{- else }}
- name: SPRING_DATA_REDIS_SSL_BUNDLE
  value: redis
- name: SPRING_SSL_BUNDLE_PEM_REDIS_TRUSTSTORE_CERTIFICATE
  value: file:/etc/taskmigo/redis/ca.crt
{{- end }}
{{- end }}
{{- end }}

{{- define "taskmigo.redisCaMount" -}}
{{- if and .Values.redis.tls.enabled .Values.redis.tls.caSecret }}
- name: redis-ca
  mountPath: /etc/taskmigo/redis
  readOnly: true
{{- end }}
{{- end }}

{{- define "taskmigo.redisCaVolume" -}}
{{- if and .Values.redis.tls.enabled .Values.redis.tls.caSecret }}
- name: redis-ca
  secret:
    secretName: {{ .Values.redis.tls.caSecret | quote }}
    items:
      - key: {{ .Values.redis.tls.caKey | quote }}
        path: ca.crt
{{- end }}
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
{{- if eq $component "client" }}
- name: OTEL_BSP_SCHEDULE_DELAY
  value: "1000"
- name: OTEL_METRIC_EXPORT_INTERVAL
  value: "10000"
{{- else }}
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

{{/*
Kubernetes stops a pod and removes it from routing at the same time. Serving a little longer keeps requests that are
still routed to the pod from failing. The grace period of the pod covers this and the server's own graceful shutdown.
*/}}
{{- define "taskmigo.drain" -}}
lifecycle:
  preStop:
    sleep:
      seconds: 10
{{- end }}

{{/*
Broker and email settings of the web and worker applications. The broker is required.
*/}}
{{- define "taskmigo.emailEnv" -}}
{{- $rabbitmq := .Values.rabbitmq -}}
{{- $keys := .Values.email.secretKeys -}}
{{- with .Values.client.publicUrl }}
- name: TASKMIGO_PUBLIC_URL
  value: {{ . | quote }}
{{- end }}
{{- with $keys.existingSecret }}
- name: TASKMIGO_SECRET_KEY
  valueFrom:
    secretKeyRef:
      name: {{ . | quote }}
      key: {{ $keys.activeKey | quote }}
{{- with $keys.previousKeys }}
- name: TASKMIGO_SECRET_PREVIOUS_KEYS
  valueFrom:
    secretKeyRef:
      name: {{ $keys.existingSecret | quote }}
      key: {{ . | quote }}
{{- end }}
{{- end }}
- name: SPRING_RABBITMQ_HOST
  value: {{ required "rabbitmq.host is required: Taskmigo does not start without a RabbitMQ" $rabbitmq.host | quote }}
- name: SPRING_RABBITMQ_PORT
  value: {{ required "rabbitmq.port is required" $rabbitmq.port | quote }}
- name: SPRING_RABBITMQ_VIRTUAL_HOST
  value: {{ required "rabbitmq.virtualHost is required" $rabbitmq.virtualHost | quote }}
- name: SPRING_RABBITMQ_USERNAME
  value: {{ required "rabbitmq.username is required" $rabbitmq.username | quote }}
- name: SPRING_RABBITMQ_PASSWORD
  valueFrom:
    secretKeyRef:
      name: {{ required "rabbitmq.existingSecret is required" $rabbitmq.existingSecret | quote }}
      key: {{ required "rabbitmq.passwordKey is required" $rabbitmq.passwordKey | quote }}
{{- if and $rabbitmq.tls.caSecret (not $rabbitmq.tls.enabled) }}
{{- fail "rabbitmq.tls.caSecret is set, so rabbitmq.tls.enabled must be true" }}
{{- end }}
{{- if $rabbitmq.tls.enabled }}
- name: SPRING_RABBITMQ_SSL_ENABLED
  value: "true"
{{- if $rabbitmq.tls.caSecret }}
- name: SPRING_RABBITMQ_SSL_BUNDLE
  value: rabbitmq
- name: SPRING_SSL_BUNDLE_PEM_RABBITMQ_TRUSTSTORE_CERTIFICATE
  value: file:/etc/taskmigo/rabbitmq/ca.crt
{{- end }}
{{- end }}
{{- end }}

{{- define "taskmigo.rabbitmqCaMount" -}}
{{- if and .Values.rabbitmq.tls.enabled .Values.rabbitmq.tls.caSecret }}
- name: rabbitmq-ca
  mountPath: /etc/taskmigo/rabbitmq
  readOnly: true
{{- end }}
{{- end }}

{{- define "taskmigo.rabbitmqCaVolume" -}}
{{- if and .Values.rabbitmq.tls.enabled .Values.rabbitmq.tls.caSecret }}
- name: rabbitmq-ca
  secret:
    secretName: {{ .Values.rabbitmq.tls.caSecret | quote }}
    items:
      - key: {{ .Values.rabbitmq.tls.caKey | quote }}
        path: ca.crt
{{- end }}
{{- end }}
