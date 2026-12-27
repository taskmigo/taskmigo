package io.taskmigo.authorization.log;

import io.taskmigo.authorization.request.AuthorizationEvidence;
import io.taskmigo.authorization.request.DelegationRuling;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One finished request with everything needed to explain its decision later. The log masks it before writing.
///
/// @param actorName the display name of the actor at the time of the request
/// @param object what Object Statements decided about, or null when they were not consulted
/// @param delegation what was decided about the access that the request gives, or null when it gives none
public record RecordedRequest(
    UUID requestId,
    Instant occurredAt,
    String actorName,
    AuthorizationEvidence evidence,
    @Nullable RecordedObject object,
    @Nullable DelegationRuling delegation,
    Exchange exchange
) {
    /// The HTTP side of the request, unmasked.
    ///
    /// @param url the address that the actor used, with its query
    /// @param cookies the Cookie header, or null when there is none
    /// @param body the beginning of the request body, or null when there is none
    /// @param bodyTruncated whether the body is longer than what was kept
    public record Exchange(
        String url,
        int status,
        List<Header> requestHeaders,
        @Nullable String cookies,
        byte @Nullable [] body,
        boolean bodyTruncated,
        List<Header> responseHeaders
    ) {
        public Exchange {
            requestHeaders = List.copyOf(requestHeaders);
            responseHeaders = List.copyOf(responseHeaders);
        }
    }

    /// One value of a header. A header with several values appears several times.
    public record Header(String name, String value) {}
}
