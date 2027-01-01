package io.taskmigo.email.delivery.application.api;

/// Which deployment values email has.
///
/// @param broker whether RabbitMQ is set
/// @param activeKey whether a password can be stored
/// @param publicAddress whether mail with links would be possible
public record EmailSetup(boolean broker, boolean activeKey, boolean publicAddress) {}
