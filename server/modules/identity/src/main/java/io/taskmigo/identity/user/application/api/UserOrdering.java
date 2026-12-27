package io.taskmigo.identity.user.application.api;

/// The orders a User wants lists to start with, each `asc` (oldest first) or `desc` (newest first).
public record UserOrdering(String comments, String discussions) {}
