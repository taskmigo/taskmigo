package io.taskmigo.identity.group;

import io.taskmigo.authorization.core.AccessScope;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Exposes a group and its direct group-hierarchy children to application consumers.
///
/// @param accessScope the access scope that owns the Group
public record GroupInfo(
    UUID id,
    String code,
    String displayName,
    @Nullable String description,
    boolean managed,
    List<GroupInfo> children,
    AccessScope accessScope
) {
    /// The code of the installed Group that every User belongs to.
    public static final String GLOBAL_CODE = "global";

    /// Describes a Group of the Instance.
    public GroupInfo(
        UUID id,
        String code,
        String displayName,
        @Nullable String description,
        boolean managed,
        List<GroupInfo> children
    ) {
        this(id, code, displayName, description, managed, children, AccessScope.INSTANCE);
    }

    /// Returns whether every User belongs to this Group, so that nobody can be taken out of it.
    public boolean mandatory() {
        return this.managed && GLOBAL_CODE.equals(this.code) && AccessScope.INSTANCE.equals(this.accessScope);
    }
}
