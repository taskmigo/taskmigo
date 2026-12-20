package io.taskmigo.identity.user.application.api;

import java.util.UUID;

/// Reads and updates the user's own named time zone preference.
public interface UserTimeZoneService {
    /// Returns the stored ID, or UTC if no preference exists.
    String find(UUID userId);

    /// Stores a supported named time zone without silently replacing an invalid ID.
    void set(UUID userId, String timeZone);
}
