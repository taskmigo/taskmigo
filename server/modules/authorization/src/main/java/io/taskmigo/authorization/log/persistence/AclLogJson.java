package io.taskmigo.authorization.log.persistence;

import io.taskmigo.authorization.log.RecordedRequest.Header;
import io.taskmigo.authorization.log.application.AclLogEntry.Access;
import io.taskmigo.authorization.log.application.AclLogEntry.Evaluation;
import io.taskmigo.authorization.log.application.AclLogQueryRepository.StoredEvaluation;
import io.taskmigo.authorization.log.application.AclLogQueryRepository.StoredStatement;
import io.taskmigo.authorization.request.StatementSource.Grant;
import io.taskmigo.authorization.statement.StatementInfo;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/// Defines the stored form of an entry. Equal content always gets the same identifier, so it is stored once.
@Component
class AclLogJson {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    String write(Object value) {
        return JSON.writeValueAsString(value);
    }

    String access(Access access) {
        return this.write(
            new StoredAccess(
                access.roles(),
                access.groups(),
                access
                    .statements()
                    .stream()
                    .map(held -> new StoredStatement(this.version(held.statement()), held.sources()))
                    .toList()
            )
        );
    }

    String evaluations(List<Evaluation> evaluations) {
        return this.write(
            evaluations
                .stream()
                .map(evaluation ->
                    new StoredEvaluation(
                        this.version(evaluation.statement()),
                        evaluation.outcome(),
                        evaluation.comparesAbsent(),
                        evaluation.error(),
                        evaluation.decides()
                    )
                )
                .toList()
        );
    }

    StoredAccess readAccess(String json) {
        return JSON.readValue(json, StoredAccess.class);
    }

    List<StoredEvaluation> readEvaluations(String json) {
        return JSON.readValue(json, new TypeReference<>() {});
    }

    List<Header> readHeaders(String json) {
        return JSON.readValue(json, new TypeReference<>() {});
    }

    Map<String, @Nullable Object> readObject(@Nullable String json) {
        return json == null ? Map.of() : JSON.readValue(json, new TypeReference<Map<String, @Nullable Object>>() {});
    }

    @Nullable
    Object readBody(@Nullable String json) {
        return json == null ? null : JSON.readValue(json, Object.class);
    }

    /// Identifies one version of a Statement by its whole content.
    UUID version(StatementInfo statement) {
        return this.identify(this.write(statement));
    }

    UUID identify(String content) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(content.getBytes(StandardCharsets.UTF_8));
            ByteBuffer bytes = ByteBuffer.wrap(hash);
            return new UUID(bytes.getLong(), bytes.getLong());
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }

    record StoredAccess(List<Grant> roles, List<Grant> groups, List<StoredStatement> statements) {}
}
