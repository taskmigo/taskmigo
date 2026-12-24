package io.taskmigo.authorization.object.application.api;

import io.taskmigo.language.CompiledSource;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryFieldDescriptor;
import io.taskmigo.query.QuerySchemaView;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/// Evaluates Object Statement policies against one hypothetical resource, with the result the database would give.
///
/// Object Statements normally become a query predicate, so a comparison with an absent value is neither true nor false.
/// Evaluating the policy as an ordinary expression would hide that and could contradict the live decision.
public interface ObjectAuthorizationSimulation {
    /// Converts untyped attribute values to the types of one operation schema.
    ///
    /// @param attributes the attributes by logical path; an absent attribute has no value
    ResourceReading read(QuerySchemaView schema, QueryFieldContext context, Map<String, ?> attributes);

    /// Evaluates one compiled Object policy against a resource.
    ///
    /// @param roots the principal and request values known to the policy
    Verdict evaluate(CompiledSource policy, Map<String, ?> roots, Resource resource);

    /// The typed resource together with every attribute that could not be read.
    record ResourceReading(Resource resource, List<InvalidAttribute> invalid) {
        public ResourceReading {
            Objects.requireNonNull(resource);
            invalid = List.copyOf(invalid);
        }
    }

    /// Names an attribute the operation does not have or whose value does not fit.
    ///
    /// @param expected the type the value must have, or null when the operation has no such attribute
    record InvalidAttribute(String path, @Nullable String expected) {}

    /// Holds the typed attribute values of one hypothetical resource.
    record Resource(
        QuerySchemaView schema,
        QueryFieldContext context,
        Map<String, QueryFieldDescriptor> fields,
        Map<String, Object> values
    ) {
        public Resource {
            Objects.requireNonNull(schema);
            Objects.requireNonNull(context);
            fields = Map.copyOf(fields);
            values = Map.copyOf(values);
        }
    }

    /// Reports the outcome of one policy.
    ///
    /// @param compared every attribute the policy compares
    /// @param missing mandatory attributes the policy reads that the resource does not supply
    /// @param error why the policy cannot be evaluated, or null when it can
    record Verdict(Truth truth, Set<String> compared, Set<String> missing, @Nullable String error) {
        public Verdict {
            Objects.requireNonNull(truth);
            compared = Set.copyOf(compared);
            missing = Set.copyOf(missing);
        }
    }

    /// Follows the three-valued logic of the database.
    enum Truth {
        TRUE,
        FALSE,
        /// A comparison read an attribute without a value.
        UNKNOWN,
    }
}
