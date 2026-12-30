package io.taskmigo.authorization.embeddedlanguage;

import io.taskmigo.language.EnvironmentSchema;
import io.taskmigo.language.LanguageContract;
import io.taskmigo.language.LanguageType;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryFieldDescriptor;
import io.taskmigo.query.QuerySchemaView;
import io.taskmigo.query.TypeDescriptor;
import java.time.temporal.TemporalAccessor;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

/// Builds the consumer-owned Language schemas used by authorization.
public final class AuthorizationEmbeddedLanguageSchemas {

    /// The functions of Request conditions. Each takes a list of ids and returns the codes of the effective Roles.
    public static final String ROLES_OF_USERS = "rolesOfUsers";
    public static final String ROLES_OF_GROUPS = "rolesOfGroups";
    public static final String ROLES_OF_ROLES = "rolesOfRoles";

    /// Asks whether the change gives permission to call an operation, which a method and a path template name.
    public static final String CONFERS_ACCESS_TO = "confersAccessTo";

    private static final EnvironmentSchema UI = new EnvironmentSchema(
        "taskmigo.authorization.ui.0.1.0",
        Map.of("principal", root(Map.of("id", string(), "username", string()))),
        Map.of(ROLES_OF_USERS, effectiveRoles(), ROLES_OF_GROUPS, effectiveRoles(), ROLES_OF_ROLES, effectiveRoles())
    );

    private static final EnvironmentSchema DELEGATION = new EnvironmentSchema(
        "taskmigo.authorization.delegation.0.1.0",
        Map.of(
            "principal",
            root(Map.of("id", string(), "username", string())),
            "request",
            root(Map.of("method", string(), "path", string(), "pathVariables", dynamicString())),
            "change",
            root(
                Map.of(
                    "roles",
                    strings(false),
                    "statements",
                    strings(false),
                    "reachesOtherScopes",
                    bool(),
                    "expandsDelegation",
                    bool()
                )
            )
        ),
        Map.of(
            ROLES_OF_USERS,
            effectiveRoles(),
            ROLES_OF_GROUPS,
            effectiveRoles(),
            ROLES_OF_ROLES,
            effectiveRoles(),
            CONFERS_ACCESS_TO,
            new EnvironmentSchema.Function(List.of(string(), string()), LanguageType.Scalar.BOOL)
        )
    );

    private AuthorizationEmbeddedLanguageSchemas() {}

    /// Returns what a Request condition can read when its target is not known. It can name any list of the request body, so
    /// it serves to look into a stored condition and never to accept one.
    public static EnvironmentSchema request() {
        return request("*", anyBody());
    }

    /// Returns what a Request condition can read.
    ///
    /// @param bodyLists the lists of the request body that it can name
    public static EnvironmentSchema request(Set<String> bodyLists) {
        return request(new TreeSet<>(bodyLists).toString(), body(bodyLists));
    }

    private static EnvironmentSchema request(String variant, EnvironmentSchema.Field body) {
        return new EnvironmentSchema(
            "taskmigo.authorization.request.0.5.0:" + variant,
            Map.of(
                "principal",
                root(Map.of("id", string(), "username", string())),
                "request",
                root(Map.of("method", string(), "path", string(), "pathVariables", dynamicString(), "body", body))
            ),
            Map.of(
                ROLES_OF_USERS,
                effectiveRoles(),
                ROLES_OF_GROUPS,
                effectiveRoles(),
                ROLES_OF_ROLES,
                effectiveRoles()
            )
        );
    }

    /// Returns what a condition about what a screen shows can read. No request or record exists then.
    public static EnvironmentSchema ui() {
        return UI;
    }

    /// Returns what a condition about a change of access can read.
    public static EnvironmentSchema delegation() {
        return DELEGATION;
    }

    public static EnvironmentSchema object(List<? extends QuerySchemaView> schemas) {
        return object(schemas, QueryFieldContext.empty());
    }

    /// Joins the fields that several operations offer in the given context.
    public static EnvironmentSchema object(List<? extends QuerySchemaView> schemas, QueryFieldContext context) {
        Map<String, EnvironmentSchema.Field> fields = new HashMap<>();
        for (QuerySchemaView schema : schemas) {
            for (QueryFieldDescriptor field : schema.fields(context)) {
                String first = field.path().segments().getFirst();
                fields.putIfAbsent(
                    first,
                    field.path().segments().size() == 1 ? field(field) : nested(schema, context, first)
                );
            }
        }
        return new EnvironmentSchema(
            "taskmigo.authorization.object." +
                LanguageContract.VERSION +
                ":" +
                schemas
                    .stream()
                    .map(schema -> schema.identity(context))
                    .sorted()
                    .toList(),
            Map.of(
                "principal",
                root(Map.of("id", string(), "username", string())),
                "request",
                root(Map.of("method", string(), "path", string(), "pathVariables", dynamicString())),
                "object",
                root(fields)
            )
        );
    }

    public static EnvironmentSchema object(QuerySchemaView schema) {
        Map<String, EnvironmentSchema.Field> fields = new HashMap<>();
        for (QueryFieldDescriptor field : schema.fields()) {
            String first = field.path().segments().getFirst();
            fields.put(
                first,
                field.path().segments().size() == 1 ? field(field) : nested(schema, QueryFieldContext.empty(), first)
            );
        }
        return new EnvironmentSchema(
            "taskmigo.authorization.object." + LanguageContract.VERSION + ":" + schema.identity(),
            Map.of(
                "principal",
                root(Map.of("id", string(), "username", string())),
                "request",
                root(Map.of("method", string(), "path", string(), "pathVariables", dynamicString())),
                "object",
                new EnvironmentSchema.Root(
                    new EnvironmentSchema.Field(
                        new LanguageType.StructuredType(schema.operation(), fields),
                        false,
                        true
                    ),
                    fields
                )
            )
        );
    }

    private static EnvironmentSchema.Field field(QueryFieldDescriptor field) {
        return new EnvironmentSchema.Field(languageType(field.type()), field.nullable(), true);
    }

    private static EnvironmentSchema.Field nested(QuerySchemaView schema, QueryFieldContext context, String prefix) {
        List<String> prefixSegments = List.of(prefix.split("\\."));
        Map<String, EnvironmentSchema.Field> children = new HashMap<>();
        for (QueryFieldDescriptor field : schema.fields(context)) {
            List<String> segments = field.path().segments();
            if (
                segments.size() > prefixSegments.size() &&
                segments.subList(0, prefixSegments.size()).equals(prefixSegments)
            ) {
                String child = segments.get(prefixSegments.size());
                children.put(
                    child,
                    segments.size() == prefixSegments.size() + 1
                        ? field(field)
                        : nested(schema, context, prefix + "." + child)
                );
            }
        }
        return new EnvironmentSchema.Field(new LanguageType.StructuredType(prefix, children), false, true);
    }

    private static LanguageType languageType(TypeDescriptor type) {
        Class<?> raw = type.rawType();
        if (
            raw == String.class ||
            raw == UUID.class ||
            raw == Character.class ||
            raw == char.class ||
            raw.isEnum() ||
            TemporalAccessor.class.isAssignableFrom(raw)
        ) {
            return LanguageType.Scalar.STRING;
        }
        if (raw == Boolean.class || raw == boolean.class) {
            return LanguageType.Scalar.BOOL;
        }
        if (Number.class.isAssignableFrom(raw) || raw.isPrimitive()) {
            return LanguageType.Scalar.NUMBER;
        }
        if (Collection.class.isAssignableFrom(raw)) {
            TypeDescriptor elementType = type.typeArguments().isEmpty()
                ? TypeDescriptor.of(Object.class)
                : type.typeArguments().getFirst();
            return new LanguageType.ListType(languageType(elementType));
        }
        return new LanguageType.StructuredType(raw.getName(), Map.of());
    }

    private static EnvironmentSchema.Root root(Map<String, EnvironmentSchema.Field> fields) {
        return new EnvironmentSchema.Root(string(), fields);
    }

    private static EnvironmentSchema.Field string() {
        return new EnvironmentSchema.Field(LanguageType.Scalar.STRING, false, false);
    }

    private static EnvironmentSchema.Field bool() {
        return new EnvironmentSchema.Field(LanguageType.Scalar.BOOL, false, false);
    }

    private static EnvironmentSchema.Field strings(boolean nullable) {
        return new EnvironmentSchema.Field(new LanguageType.ListType(LanguageType.Scalar.STRING), nullable, false);
    }

    private static EnvironmentSchema.Field anyBody() {
        return new EnvironmentSchema.Field(
            new LanguageType.StructuredType("request.body", Map.of()),
            true,
            false,
            new LanguageType.ListType(LanguageType.Scalar.STRING)
        );
    }

    /// A list that the request leaves out is null. The body itself never is, but a condition may compare it with null.
    private static EnvironmentSchema.Field body(Set<String> lists) {
        Map<String, EnvironmentSchema.Field> fields = new HashMap<>();
        lists.forEach(name -> fields.put(name, strings(true)));
        return new EnvironmentSchema.Field(new LanguageType.StructuredType("request.body", fields), true, false);
    }

    private static EnvironmentSchema.Function effectiveRoles() {
        return new EnvironmentSchema.Function(List.of(strings(true)), strings(false).type());
    }

    private static EnvironmentSchema.Field dynamicString() {
        return new EnvironmentSchema.Field(LanguageType.Scalar.STRING, false, false, LanguageType.Scalar.STRING);
    }
}
