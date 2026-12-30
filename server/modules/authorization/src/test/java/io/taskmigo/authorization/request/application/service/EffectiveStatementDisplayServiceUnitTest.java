package io.taskmigo.authorization.request.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.application.api.EffectiveStatementDisplay.Item;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.TargetInfo;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("requirement:USER-UI-0004")
@Tag("feature/access")
@Tag("feature/people")
class EffectiveStatementDisplayServiceUnitTest {

    private final UUID user = UUID.randomUUID();
    private final EffectiveStatementResolver resolver = mock(EffectiveStatementResolver.class);
    private final EffectiveStatementDisplayService service = new EffectiveStatementDisplayService(this.resolver);

    @Test
    @DisplayName("lists each Statement once, sorted by code, with display fields only")
    void shouldListEachStatementOnceSortedByCode() {
        StatementInfo shared = statement("b_read_all", "Reads");
        StatementInfo duplicate = new StatementInfo(
            shared.id(),
            shared.code(),
            shared.description(),
            Effect.DENY,
            Scope.OBJECT,
            shared.target(),
            "false"
        );
        when(this.resolver.resolve(this.user, AccessScope.INSTANCE)).thenReturn(
            List.of(
                new EffectiveStatement(shared),
                new EffectiveStatement(duplicate),
                new EffectiveStatement(statement("a_unmatched", null))
            )
        );

        assertThat(this.service.list(this.user)).containsExactly(
            new Item("a_unmatched", null),
            new Item("b_read_all", "Reads")
        );
    }

    @Test
    @DisplayName("returns an empty list for a User without effective Statements")
    void shouldReturnEmptyListWhenUserHasNoStatements() {
        when(this.resolver.resolve(this.user, AccessScope.INSTANCE)).thenReturn(List.of());

        assertThat(this.service.list(this.user)).isEmpty();
    }

    private static StatementInfo statement(String code, @Nullable String description) {
        return new StatementInfo(
            UUID.randomUUID(),
            code,
            description,
            Effect.ALLOW,
            Scope.REQUEST,
            new TargetInfo(new ApiInfo("GET", "/api/v0/users")),
            "return true;"
        );
    }
}
