package io.taskmigo.email.delivery.configuration;

import java.time.Clock;

/// The clock of email. A bean of its own, so that it neither replaces nor is replaced by another clock.
public record EmailClock(Clock clock) {}
