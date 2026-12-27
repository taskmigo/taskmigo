package io.taskmigo.authorization.core;

import java.util.Objects;
import java.util.UUID;

/// Identifies who owns access rules and grants: the Instance, one Organization or one Project.
///
/// The identity is that of the Organization or Project. This value alone proves nothing: whoever reads an identity from
/// a request must check that the scope exists before an operation uses it.
public record AccessScope(Type type, UUID id) {
    /// The only access scope of the installation as a whole.
    public static final AccessScope INSTANCE = new AccessScope(
        Type.INSTANCE,
        UUID.fromString("00000000-0000-5000-8000-000000000000")
    );

    public AccessScope {
        Objects.requireNonNull(type, "type");
        Objects.requireNonNull(id, "id");
    }

    /// Returns the access scope of one Organization.
    public static AccessScope organization(UUID organizationId) {
        return new AccessScope(Type.ORGANIZATION, organizationId);
    }

    /// Returns the access scope of one Project.
    public static AccessScope project(UUID projectId) {
        return new AccessScope(Type.PROJECT, projectId);
    }

    /// Returns whether this is the access scope of the installation as a whole.
    public boolean isInstance() {
        return this.type == Type.INSTANCE;
    }

    /// Tells the kinds of access scope apart.
    public enum Type {
        INSTANCE,
        ORGANIZATION,
        PROJECT;

        /// Parses the lowercase name used by external adapters.
        public static Type from(String value) {
            return switch (value) {
                case "instance" -> INSTANCE;
                case "organization" -> ORGANIZATION;
                case "project" -> PROJECT;
                default -> throw new IllegalArgumentException(
                    "access scope type must be exactly instance, organization or project"
                );
            };
        }
    }
}
