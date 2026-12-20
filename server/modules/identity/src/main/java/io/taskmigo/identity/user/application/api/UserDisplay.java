package io.taskmigo.identity.user.application.api;

/// A User's own display preferences, which follow the account to every device.
///
/// @param themeColor the accent color: `indigo` or `blue`
/// @param pageWidth the content width on wide screens: `container` or `fluid`
public record UserDisplay(String themeColor, String pageWidth) {}
