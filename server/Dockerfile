# syntax=docker/dockerfile:1

# BuildKit replaces this empty stage with the required ui_source named context.
# Without the context, copying the required manifests fails rather than using stale assets.
FROM scratch AS ui_source

FROM node:26.15.0-alpine3.24@sha256:5ad993aa6dbdfde1ee44f2e9d3cfba127e9985815965d4269b7ade77b54a8392 AS ui-build

WORKDIR /client

RUN npm install --global pnpm@12.29.0

COPY --from=ui_source package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --from=ui_source patches ./patches
COPY --from=ui_source packages/auth/package.json ./packages/auth/package.json
COPY --from=ui_source packages/config/package.json ./packages/config/package.json
COPY --from=ui_source packages/foundation/package.json ./packages/foundation/package.json
COPY --from=ui_source packages/shadcn/package.json ./packages/shadcn/package.json
COPY --from=ui_source packages/ui/package.json ./packages/ui/package.json
COPY --from=ui_source hosts/web/package.json ./hosts/web/package.json
COPY --from=ui_source hosts/authorization/package.json ./hosts/authorization/package.json
RUN pnpm install --frozen-lockfile

COPY --from=ui_source .browserslistrc tsconfig.base.json tsconfig.react.json ./
COPY --from=ui_source packages/shadcn/src ./packages/shadcn/src
COPY --from=ui_source packages/shadcn/upstream.json packages/shadcn/tsconfig.json ./packages/shadcn/
COPY --from=ui_source packages/foundation/src ./packages/foundation/src
COPY --from=ui_source packages/ui/tsconfig.json ./packages/ui/
COPY --from=ui_source packages/ui/src ./packages/ui/src
COPY --from=ui_source hosts/authorization/src ./hosts/authorization/src
COPY --from=ui_source hosts/authorization/index.html hosts/authorization/vite.config.ts hosts/authorization/tsconfig.json ./hosts/authorization/
RUN pnpm --filter @taskmigo/authorization build

FROM eclipse-temurin:26.0.2_10-jdk-noble@sha256:00123cb1834b68c2957bd93506cf7011c38bcdca2d122dd2b1ecbf4ea056cae8 AS compile

WORKDIR /workspace

COPY --chmod=755 gradlew ./
COPY gradle ./gradle
COPY build-logic ./build-logic
COPY settings.gradle.kts build.gradle.kts ./
COPY modules/foundation/core/build.gradle.kts modules/foundation/core/build.gradle.kts
COPY modules/foundation/redaction/build.gradle.kts modules/foundation/redaction/build.gradle.kts
COPY modules/foundation/spring/build.gradle.kts modules/foundation/spring/build.gradle.kts
COPY modules/internal/language/build.gradle.kts modules/internal/language/build.gradle.kts
COPY modules/query/build.gradle.kts modules/query/build.gradle.kts
COPY modules/internal/jpa-query/build.gradle.kts modules/internal/jpa-query/build.gradle.kts
COPY modules/authorization/build.gradle.kts modules/authorization/build.gradle.kts
COPY modules/database/build.gradle.kts modules/database/build.gradle.kts
COPY modules/audit/build.gradle.kts modules/audit/build.gradle.kts
COPY modules/internal/eav/build.gradle.kts modules/internal/eav/build.gradle.kts
COPY modules/identity/build.gradle.kts modules/identity/build.gradle.kts
COPY modules/organization/build.gradle.kts modules/organization/build.gradle.kts
COPY modules/ticket/build.gradle.kts modules/ticket/build.gradle.kts
COPY modules/email/build.gradle.kts modules/email/build.gradle.kts
COPY benchmarks/authorization/build.gradle.kts benchmarks/authorization/build.gradle.kts
COPY testing/architecture/build.gradle.kts testing/architecture/build.gradle.kts
COPY testing/postgres/build.gradle.kts testing/postgres/build.gradle.kts
COPY testing/traceability-fixture/build.gradle.kts testing/traceability-fixture/build.gradle.kts
COPY apps/migration/build.gradle.kts apps/migration/build.gradle.kts
COPY apps/openapi-generator/build.gradle.kts apps/openapi-generator/build.gradle.kts
COPY apps/web/build.gradle.kts apps/web/build.gradle.kts
COPY apps/worker/build.gradle.kts apps/worker/build.gradle.kts

# Persist resolved Gradle state in a remotely cacheable build layer.
RUN ./gradlew --no-daemon --parallel \
        :apps:migration:dependencies \
        :apps:web:dependencies \
        :apps:worker:dependencies

COPY modules/foundation/core/src modules/foundation/core/src
COPY modules/foundation/redaction/src modules/foundation/redaction/src
COPY modules/foundation/spring/src modules/foundation/spring/src
COPY modules/internal/language/src modules/internal/language/src
COPY modules/query/src modules/query/src
COPY modules/internal/jpa-query/src modules/internal/jpa-query/src
COPY modules/authorization/src modules/authorization/src
COPY modules/database/src modules/database/src
COPY modules/audit/src modules/audit/src
COPY modules/internal/eav/src modules/internal/eav/src
COPY modules/identity/src modules/identity/src
COPY modules/organization/src modules/organization/src
COPY modules/ticket/src modules/ticket/src
COPY modules/email/src modules/email/src
COPY benchmarks/authorization/src benchmarks/authorization/src
COPY apps/migration/src apps/migration/src
COPY apps/web/src apps/web/src
COPY apps/worker/src apps/worker/src
COPY --from=ui-build /client/hosts/authorization/dist /workspace/authorization-ui
COPY --from=ui_source packages/foundation/src/node/redaction-rules.json /workspace/redaction-rules.json

# Cache revision-independent compilation and resolved runtime dependencies.
# Only the exact-revision package below reaches runtime images.
RUN ./gradlew --no-daemon --parallel \
        -PauthorizationUiDirectory=/workspace/authorization-ui \
        -PredactionRulesFile=/workspace/redaction-rules.json \
        :apps:migration:bootJar \
        :apps:web:bootJar \
        :apps:worker:bootJar

FROM compile AS build

ARG TASKMIGO_BUILD_REVISION=unknown
ENV TASKMIGO_BUILD_REVISION=${TASKMIGO_BUILD_REVISION}

RUN set -e; \
    ./gradlew --offline --no-daemon --parallel \
        -PauthorizationUiDirectory=/workspace/authorization-ui \
        -PredactionRulesFile=/workspace/redaction-rules.json \
        :apps:migration:bootJar \
        :apps:web:bootJar \
        :apps:worker:bootJar \
    && for taskmigo_app in migration web worker; do \
        app_jar="/workspace/apps/${taskmigo_app}/build/libs/${taskmigo_app}.jar"; \
        metadata_listing="$(mktemp)"; \
        jar tf "$app_jar" > "$metadata_listing"; \
        metadata_entry="$(grep -E '^((BOOT-INF/classes/)?META-INF/build-info\.properties)$' "$metadata_listing")" || exit 1; \
        rm -f "$metadata_listing"; \
        case "$metadata_entry" in \
            META-INF/build-info.properties|BOOT-INF/classes/META-INF/build-info.properties) ;; \
            *) echo "Expected exactly one build-info.properties in $app_jar" >&2; exit 1 ;; \
        esac; \
        jar xf "$app_jar" "$metadata_entry"; \
        grep -Fx "build.revision=${TASKMIGO_BUILD_REVISION}" "$metadata_entry"; \
        rm -f "$metadata_entry"; \
        java -Djarmode=tools -jar "$app_jar" \
            extract --layers --launcher --destination "extracted/${taskmigo_app}"; \
    done

FROM eclipse-temurin:26.0.2_10-jdk-alpine-3.24@sha256:e5b0a876436e5d1c8ff84dfd091cb530b83a9ed4273317d24acb673695bb7e0c AS runtime-builder

RUN jlink \
        --add-modules java.base,java.compiler,java.desktop,java.instrument,java.management,java.naming,java.net.http,java.prefs,java.rmi,java.scripting,java.security.jgss,java.security.sasl,java.sql,java.sql.rowset,java.transaction.xa,java.xml,java.xml.crypto,jdk.crypto.ec,jdk.crypto.cryptoki,jdk.httpserver,jdk.jfr,jdk.management,jdk.unsupported,jdk.zipfs \
        --strip-debug \
        --no-man-pages \
        --no-header-files \
        --compress=zip-6 \
        --output /opt/taskmigo-jre

FROM alpine:3.24@sha256:28bd5fe8b56d1bd048e5babf5b10710ebe0bae67db86916198a6eec434943f8b AS runtime

RUN apk add --no-cache \
        ca-certificates=20261020-r0 \
        p11-kit-trust=0.26.2-r0 \
        tzdata=2026f-r0

COPY --from=runtime-builder /opt/taskmigo-jre /opt/java

RUN addgroup -S -g 10001 taskmigo \
    && adduser -S -D -H -u 10001 -G taskmigo taskmigo \
    && mkdir -p /app /var/lib/taskmigo \
    && chown -R taskmigo:taskmigo /app /var/lib/taskmigo

WORKDIR /app

ENV TZ=UTC \
    JAVA_HOME=/opt/java \
    PATH=/opt/java/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
    JAVA_TOOL_OPTIONS="-Duser.timezone=UTC -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0"

FROM runtime AS migration

COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/migration/dependencies/ ./
COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/migration/spring-boot-loader/ ./
COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/migration/snapshot-dependencies/ ./
COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/migration/application/ ./

USER 10001:10001

ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]

FROM runtime AS web

COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/web/dependencies/ ./
COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/web/spring-boot-loader/ ./
COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/web/snapshot-dependencies/ ./
COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/web/application/ ./

ENV TASKMIGO_OAUTH_SIGNING_KEY_FILE=/var/lib/taskmigo/oauth-signing-key.pem

USER 10001:10001
EXPOSE 8080

ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]

FROM runtime AS worker

COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/worker/dependencies/ ./
COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/worker/spring-boot-loader/ ./
COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/worker/snapshot-dependencies/ ./
COPY --from=build --chown=taskmigo:taskmigo /workspace/extracted/worker/application/ ./

USER 10001:10001

ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
