package io.taskmigo.identity.user.application.api;

import org.jspecify.annotations.Nullable;

/// A User's time zone.
///
/// @param chosen the current name of the zone the User chose, or null until they choose one
/// @param rules the rules that apply: those of the chosen zone, or UTC when none is chosen or it is no longer supported
public record UserTimeZone(@Nullable String chosen, TimeZoneRules rules) {}
