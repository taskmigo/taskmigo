package io.taskmigo.organization.model;

import java.util.UUID;

/// Identifies the Organization that every installation has and that owns all work without another owner.
public final class DefaultOrganization {

    public static final UUID ID = UUID.fromString("00000000-0000-5000-8000-000000000001");

    public static final String KEY = "default";

    public static final String NAME = "Default Organization";

    private DefaultOrganization() {}
}
