package io.taskmigo.authorization.subject.application.resolution;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.SubjectRef;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/// Explains why each effective subject contributes grants to a principal.
///
/// It returns the same subjects as {@link EffectiveSubjectResolver}. It is meant for people who inspect access; request
/// authorization does not need the paths and must not pay for them.
public interface EffectiveSubjectPathResolver {
    /// Returns every path from the principal to an effective subject, starting with the principal itself.
    List<Path> paths(UUID principalId);

    /// Returns the same for a principal who does not have to exist and belongs directly to the given Groups.
    List<Path> assumedPaths(UUID principalId, Collection<UUID> groupIds);

    /// One way in which a subject becomes effective.
    ///
    /// @param through the named subjects between the principal and the grants, empty for the principal itself. A
    ///     subject inherited over several levels names only the subject the principal belongs to and the last one.
    record Path(SubjectRef subject, List<Step> through) {
        public Path {
            Objects.requireNonNull(subject);
            through = List.copyOf(through);
        }
    }

    /// A subject with its display name and the access scope that owns it.
    record Step(UUID id, String name, AccessScope accessScope) {}
}
