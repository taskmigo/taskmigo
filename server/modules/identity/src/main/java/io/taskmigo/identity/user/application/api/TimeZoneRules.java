package io.taskmigo.identity.user.application.api;

import java.time.Instant;
import java.util.List;

/// The UTC offsets of one time zone, so that every client converts with the same rules.
///
/// @param name the current IANA name, such as `Asia/Ho_Chi_Minh`
/// @param formerNames older names of the same place, such as `Asia/Saigon`
/// @param initialOffset the offset in seconds before the first change
/// @param changes every change of the offset, oldest first; the last one stays in force
public record TimeZoneRules(String name, List<String> formerNames, int initialOffset, List<OffsetChange> changes) {
    public TimeZoneRules {
        formerNames = List.copyOf(formerNames);
        changes = List.copyOf(changes);
    }

    /// Returns the offset in seconds that applies at the instant.
    public int offsetAt(Instant instant) {
        int offset = this.initialOffset;
        for (OffsetChange change : this.changes) {
            if (change.at() > instant.getEpochSecond()) {
                break;
            }
            offset = change.offset();
        }
        return offset;
    }

    /// One change of the UTC offset.
    ///
    /// @param at the epoch second from which the offset applies
    /// @param offset the offset in seconds
    public record OffsetChange(long at, int offset) {}
}
