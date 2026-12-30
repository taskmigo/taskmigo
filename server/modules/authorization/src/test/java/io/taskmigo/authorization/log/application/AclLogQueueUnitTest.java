package io.taskmigo.authorization.log.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.log.RecordedObject;
import io.taskmigo.authorization.log.RecordedRequest;
import io.taskmigo.authorization.log.RecordedRequest.Exchange;
import io.taskmigo.authorization.log.RecordedRequest.Header;
import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.Resolution;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.request.application.service.StatementAssessor;
import io.taskmigo.language.FunctionCalls;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import org.assertj.core.api.InstanceOfAssertFactories;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

@Tag("requirement:AUTHORIZATION-FR-0012")
@Tag("feature/access")
class AclLogQueueUnitTest {

    private final EffectiveStatementSourceResolver effective = mock(EffectiveStatementSourceResolver.class);
    private final ObjectAttributeSource attributes = mock(ObjectAttributeSource.class);
    private final AclLogStore store = mock(AclLogStore.class);
    private final List<AclLogEntry> stored = new CopyOnWriteArrayList<>();

    /**
     * Verifies that one entry that cannot be written does not cost the others.
     *
     * Given: three requests that wait together, and a store that refuses every batch with the second one.
     * Expect: stopping writes the first and the third.
     */
    @Tag("testcase:ACCESS-TC-0071:W8tZapNt")
    @Test
    @DisplayName("keeps the other entries when one cannot be written")
    void shouldKeepOthersWhenOneEntryCannotBeWritten() {
        // Arrange
        when(this.effective.resolve(any(), any(), any(), any())).thenReturn(
            new Resolution(List.of(), List.of(), List.of(), List.of())
        );
        doAnswer(invocation -> {
            List<AclLogEntry> entries = invocation.getArgument(0);
            if (entries.stream().anyMatch(entry -> entry.path().equals("/broken"))) {
                throw new IllegalStateException("refused");
            }
            return this.stored.addAll(entries);
        })
            .when(this.store)
            .save(any());
        AclLogQueue queue = this.queue();
        List.of("/first", "/broken", "/third").forEach(path -> queue.record(request(path, null, false)));

        // Act
        queue.start();
        queue.stop();

        // Assert
        assertThat(this.stored).extracting(AclLogEntry::path).containsExactly("/first", "/third");
    }

    /**
     * Verifies that recording does not stop a change whose object cannot be read.
     *
     * Given: an attribute source that fails.
     * Expect: the object is still recorded, without its values.
     */
    @Test
    @DisplayName("records an object that cannot be read")
    void shouldRecordObjectWhenValuesCannotBeRead() {
        // Arrange
        QuerySchemaView schema = mock(QuerySchemaView.class);
        UUID id = UUID.randomUUID();
        when(this.attributes.owns(schema)).thenReturn(true);
        when(this.attributes.read(any(), any())).thenThrow(new IllegalStateException("database is gone"));

        // Act
        RecordedObject object = this.queue().object(schema, QueryFieldContext.empty(), id, true);

        // Assert
        assertThat(object.id()).isEqualTo(id);
        assertThat(object.before()).isNull();
    }

    /**
     * Verifies how a request body is masked.
     *
     * Given: a body with a password, free text, an identifier, numbers and a nested list; one that is not JSON; and
     * one that is too long.
     * Expect: only the password, the text and unreadable bodies are hidden.
     */
    @Test
    @DisplayName("hides secrets and free text of a request body")
    void shouldHideSecretsWhenBodyIsMasked() {
        // Arrange
        ExchangeMasking masking = new ExchangeMasking(AclLogQueueUnitTest::read);
        String id = "7d0c4a52-0d29-4f8b-9c58-6a4c1f0b1a11";
        String body = """
        {"password": "hunter2", "title": "Hello", "ticketTypeId": "%s", "due": "2026-12-24", "values": [5, true, null]}
        """.formatted(id);

        // Act
        Object readable = masking.mask(exchange(body, false)).body();
        Object invalid = masking.mask(exchange("password=hunter2", false)).body();
        Object tooLong = masking.mask(exchange(body, true)).body();

        // Assert
        assertThat(readable)
            .asInstanceOf(InstanceOfAssertFactories.map(String.class, Object.class))
            .containsEntry("title", "[masked:text:5]")
            .containsEntry("ticketTypeId", id)
            .containsEntry("due", "2026-12-24")
            .hasEntrySatisfying("password", value -> assertThat(value).asString().startsWith("[masked:"))
            .hasEntrySatisfying("values", value -> assertThat(value).asString().isEqualTo("[5, true, null]"));
        assertThat(invalid).isEqualTo("[masked:undeclared]");
        assertThat(tooLong).isEqualTo("[too large]");
    }

    private AclLogQueue queue() {
        ObjectAuthorizationSimulation objects = mock(ObjectAuthorizationSimulation.class);
        return new AclLogQueue(
            this.effective,
            new StatementAssessor(mock(StatementArtifactFactory.class), objects),
            objects,
            List.of(this.attributes),
            AclLogQueueUnitTest::read,
            this.store
        );
    }

    private static Object read(byte[] body) {
        try {
            return JsonMapper.builder().build().readValue(body, Object.class);
        } catch (JacksonException exception) {
            throw new IllegalArgumentException(exception);
        }
    }

    private static RecordedRequest request(String path, @Nullable RecordedObject object, boolean granted) {
        return new RecordedRequest(
            UUID.randomUUID(),
            Instant.EPOCH,
            "Alice User",
            new AuthorizationEvidence(
                new AuthorizationPrincipal(UUID.randomUUID(), "alice"),
                new AuthorizationRequest("GET", path, Map.of()),
                List.of(),
                granted,
                QueryFieldContext.empty(),
                _ -> FunctionCalls.NONE
            ),
            object,
            null,
            exchange("", false)
        );
    }

    private static Exchange exchange(String body, boolean truncated) {
        return new Exchange(
            "https://app.example/",
            403,
            List.of(new Header("accept", "application/json")),
            null,
            body.getBytes(StandardCharsets.UTF_8),
            truncated,
            List.of()
        );
    }
}
