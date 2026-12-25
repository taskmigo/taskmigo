package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.application.api.TimeZoneRules;
import io.taskmigo.identity.user.application.api.TimeZoneRules.OffsetChange;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/// The supported time zones and their rules, from the IANA release that `scripts/time-zones.mjs` wrote.
///
/// The rules of the Java runtime are not used: they can be older, and they do not tell former names from current ones.
public final class TimeZoneCatalog {

    static final String UTC = "UTC";

    private static final String RESOURCE = "/io/taskmigo/identity/user/time-zones.txt";

    private final String version;
    private final List<TimeZoneRules> zones;
    private final Map<String, TimeZoneRules> byName = new HashMap<>();

    /// Reads the packaged rules.
    public TimeZoneCatalog() {
        List<String> lines = lines();
        this.version = lines.getFirst();
        this.zones = lines.stream().skip(1).map(TimeZoneCatalog::parse).toList();
        for (TimeZoneRules zone : this.zones) {
            this.byName.put(zone.name(), zone);
            zone.formerNames().forEach(name -> this.byName.put(name, zone));
        }
    }

    /// Returns the IANA release of the rules, such as `2026f`.
    String version() {
        return this.version;
    }

    /// Returns the supported time zones, ordered by name.
    List<TimeZoneRules> zones() {
        return this.zones;
    }

    /// Finds a time zone by its current or a former name.
    Optional<TimeZoneRules> find(String name) {
        return Optional.ofNullable(this.byName.get(name));
    }

    /// Returns the rules of UTC.
    TimeZoneRules utc() {
        return Objects.requireNonNull(this.byName.get(UTC));
    }

    private static List<String> lines() {
        try (InputStream stream = Objects.requireNonNull(TimeZoneCatalog.class.getResourceAsStream(RESOURCE))) {
            return new String(stream.readAllBytes(), StandardCharsets.UTF_8).lines().toList();
        } catch (IOException exception) {
            throw new UncheckedIOException("Time zone rules cannot be read", exception);
        }
    }

    /// Reads one line: the name, the former names and the offsets, separated by tabs.
    private static TimeZoneRules parse(String line) {
        List<String> columns = Arrays.asList(line.split("\t", -1));
        List<String> formerNames = columns.get(1).isEmpty() ? List.of() : Arrays.asList(columns.get(1).split(",", -1));
        List<String> offsets = Arrays.asList(columns.get(2).split(" ", -1));
        List<OffsetChange> changes = new ArrayList<>();
        for (String change : offsets.subList(1, offsets.size())) {
            int separator = change.indexOf(':');
            changes.add(
                new OffsetChange(
                    Long.parseLong(change.substring(0, separator)),
                    Integer.parseInt(change.substring(separator + 1))
                )
            );
        }
        return new TimeZoneRules(columns.getFirst(), formerNames, Integer.parseInt(offsets.getFirst()), changes);
    }
}
