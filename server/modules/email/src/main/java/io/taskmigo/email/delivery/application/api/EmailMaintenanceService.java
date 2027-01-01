package io.taskmigo.email.delivery.application.api;

/// Finishes deliveries that no message will move, and removes old ones.
public interface EmailMaintenanceService {
    void sweep();

    /// Removes deliveries that ended more than 90 days ago.
    void removeFinished();
}
