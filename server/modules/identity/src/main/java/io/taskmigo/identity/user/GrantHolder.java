package io.taskmigo.identity.user;

/// A User together with what they have directly in one Organization or Project.
public record GrantHolder(UserInfo user, ScopedGrants grants) {}
