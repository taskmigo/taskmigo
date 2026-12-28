package io.taskmigo.authorization.request.application.service;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationEmbeddedLanguageSchemas;
import io.taskmigo.authorization.request.ConditionFunctions;
import io.taskmigo.authorization.request.application.resolution.EffectiveRoleResolver;
import io.taskmigo.foundation.DomainException;
import io.taskmigo.language.FunctionCalls;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/// Answers the functions about Roles for one request.
///
/// It keeps every answer, so all conditions of the request, and whoever explains the decision afterwards, see the same.
public final class RoleFunctions implements ConditionFunctions {

    private static final Logger LOGGER = LoggerFactory.getLogger(RoleFunctions.class);

    private final EffectiveRoleResolver roles;
    private final AccessScope requested;
    private final Map<Call, List<String>> answers = new HashMap<>();

    /// @param requested the access scope in which the request is decided
    public RoleFunctions(EffectiveRoleResolver roles, AccessScope requested) {
        this.roles = roles;
        this.requested = requested;
    }

    @Override
    public FunctionCalls of(AccessScope owner) {
        return (String name, List<@Nullable Object> arguments) -> this.call(owner, name, arguments);
    }

    private Object call(AccessScope owner, String name, List<@Nullable Object> arguments) {
        // A list that the request leaves out gives nothing.
        List<UUID> ids =
            arguments.getFirst() instanceof List<?> texts
                ? texts
                      .stream()
                      .map(text -> UUID.fromString(String.valueOf(text)))
                      .toList()
                : List.of();
        return ids.isEmpty() ? List.of() : this.answers.computeIfAbsent(new Call(owner, name, ids), this::answer);
    }

    private List<String> answer(Call call) {
        try {
            return this.find(call);
        } catch (DomainException exception) {
            // Anybody can send an unknown id, so it gets no stack trace.
            LOGGER.warn("Cannot find the Roles that {} asks for: {}", call.name(), exception.getMessage());
            throw exception;
        } catch (RuntimeException exception) {
            // The condition fails, which refuses the request, and that alone would not show why.
            LOGGER.warn("Cannot find the Roles that {} asks for", call.name(), exception);
            throw exception;
        }
    }

    private List<String> find(Call call) {
        return switch (call.name()) {
            case AuthorizationEmbeddedLanguageSchemas.ROLES_OF_USERS -> this.roles.ofUsers(call.owner(), call.ids());
            case AuthorizationEmbeddedLanguageSchemas.ROLES_OF_GROUPS -> this.roles.ofGroups(
                call.owner(),
                this.requested,
                call.ids()
            );
            case AuthorizationEmbeddedLanguageSchemas.ROLES_OF_ROLES -> this.roles.ofRoles(
                call.owner(),
                this.requested,
                call.ids()
            );
            default -> throw new IllegalArgumentException("unknown function: " + call.name());
        };
    }

    private record Call(AccessScope owner, String name, List<UUID> ids) {}
}
