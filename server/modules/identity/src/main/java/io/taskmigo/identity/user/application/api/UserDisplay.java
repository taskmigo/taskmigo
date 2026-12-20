package io.taskmigo.identity.user.application.api;

/// A User's own display preferences, which follow the account to every device.
///
/// @param themeColor the accent color: `indigo` or `blue`
public record UserDisplay(String themeColor) {}
