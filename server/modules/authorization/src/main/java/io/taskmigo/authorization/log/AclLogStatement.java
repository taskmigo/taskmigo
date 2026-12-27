package io.taskmigo.authorization.log;

import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.statement.StatementInfo;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// The part that one Statement of the actor had in a request.
///
/// @param version identifies the content that the Statement had at the time of the request
/// @param decides whether the Statement decided its stage: calling the API, or access to the object
/// @param comparesAbsent whether the result follows from comparing an attribute without a value
/// @param error why the Statement cannot be evaluated, or null when it can
/// @param sources every path that gave the Statement to the actor
public record AclLogStatement(
    UUID version,
    StatementInfo statement,
    Result result,
    boolean decides,
    boolean comparesAbsent,
    @Nullable String error,
    List<StatementSource> sources
) {
    public AclLogStatement {
        sources = List.copyOf(sources);
    }

    /// What a Statement said about the request, or why it did not take part. Lists follow this order.
    public enum Result {
        DENIES(true),
        ALLOWS(true),
        /// The Statement cannot be evaluated, which refuses the request.
        FAILS(true),
        /// The Statement selected the visible objects of a collection.
        FILTERS(true),
        DOES_NOT_MATCH(true),
        /// The Statement covers the request, but it was already refused before objects were considered.
        ALREADY_REFUSED(false),
        /// The Statement covers the request, but there was no object to compare.
        NO_OBJECT(false),
        /// The Statement says who may give access, but the request gave none.
        NO_ACCESS_GIVEN(false),
        OTHER_PATH(false),
        OTHER_METHOD(false);

        private final boolean participation;

        Result(boolean participation) {
            this.participation = participation;
        }

        /// Returns whether the Statement took part in the decision.
        public boolean tookPart() {
            return this.participation;
        }
    }
}
