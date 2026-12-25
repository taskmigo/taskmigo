package io.taskmigo.identity.user.application.api;

import io.taskmigo.identity.user.UserException;
import java.util.List;
import java.util.UUID;

/// Defines the published API for the time zone in which a User reads times.
public interface UserTimeZoneService {
    /// Returns the User's time zone and the rules that apply to it.
    UserTimeZone find(UUID userId);

    /// Stores the User's time zone under its current name.
    ///
    /// @param name a current or a former name of a supported time zone
    /// @throws UserException when no supported time zone has the name
    void set(UUID userId, String name);

    /// Returns every supported time zone, ordered by name.
    List<TimeZoneRules> supported();
}
