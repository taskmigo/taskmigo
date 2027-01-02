package io.taskmigo.foundation.spring.health;

/// Tells whether something that a running application needs is usable now. An application is ready only while every
/// check is. The answer has to come without waiting.
public interface ReadinessCheck {
    boolean ready();
}
