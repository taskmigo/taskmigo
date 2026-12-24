package io.taskmigo.authorization.log;

import io.taskmigo.authorization.log.RecordedRequest.Header;
import io.taskmigo.authorization.request.StatementSource.Grant;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Everything the ACL log keeps about one request, except its Statements.
///
/// @param roles the Roles that the actor held at the time of the request, like {@code groups}
/// @param object what Object Statements were applied to
/// @param input the masked request as the actor sent it
/// @param statements how many Statements took part and did not
public record AclLogDetail(
    AclLogEntryInfo entry,
    List<Grant> roles,
    List<Grant> groups,
    ObjectReading object,
    Input input,
    StatementCounts statements
) {
    public AclLogDetail {
        roles = List.copyOf(roles);
        groups = List.copyOf(groups);
    }

    /// The object of the request.
    ///
    /// @param values the attributes that a Statement compared, by logical path
    public record ObjectReading(ObjectState state, @Nullable UUID id, Map<String, @Nullable Object> values) {
        public ObjectReading {
            values = Collections.unmodifiableMap(new TreeMap<>(values));
        }
    }

    /// The masked HTTP side of the request.
    public record Input(
        String url,
        List<Header> requestHeaders,
        @Nullable String cookies,
        @Nullable Object body,
        List<Header> responseHeaders
    ) {
        public Input {
            requestHeaders = List.copyOf(requestHeaders);
            responseHeaders = List.copyOf(responseHeaders);
        }
    }

    /// @param deciding how many Statements decided the final stage; none when it was refused because no Allow matched
    public record StatementCounts(int tookPart, int didNotTakePart, int deciding) {}
}
