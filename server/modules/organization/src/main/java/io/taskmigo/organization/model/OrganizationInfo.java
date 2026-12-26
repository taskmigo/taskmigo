package io.taskmigo.organization.model;

import java.time.Instant;
import java.util.UUID;

/// Exposes the stable identity and display name of an Organization.
public record OrganizationInfo(UUID id, String key, String name, Instant createdAt) {}
