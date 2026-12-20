package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.identity.user.SystemUser;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.identity.user.application.api.UserTimeZoneService;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class DefaultTimeZoneServiceTest {

    private final UserTimeZoneService preferences = mock(UserTimeZoneService.class);
    private final UserService users = mock(UserService.class);
    private final Instant reference = Instant.parse("2026-12-20T00:00:00Z");
    private final DefaultTimeZoneService service = new DefaultTimeZoneService(
        this.preferences,
        this.users,
        Clock.fixed(this.reference, ZoneOffset.UTC)
    );

    @Test
    @DisplayName("catalog and preference share backend reference time and fallback safely")
    void shouldResolvePreferenceWithBackendClock() {
        UUID id = UUID.randomUUID();
        when(this.users.require(id)).thenReturn(new UserInfo(id, "person", "First", "Last", Set.of(), "Person"));
        when(this.preferences.find(id)).thenReturn("Asia/Ho_Chi_Minh", "Unavailable/Zone");

        assertThat(this.service.catalog().referenceInstant()).isEqualTo(this.reference);
        var preference = this.service.preference(id);
        assertThat(preference.localTime()).isEqualTo(LocalDateTime.parse("2026-12-20T07:00:00"));
        assertThat(preference.offset()).isEqualTo("+07:00");
        var unavailable = this.service.preference(id);
        assertThat(unavailable.timeZone()).isEqualTo("Unavailable/Zone");
        assertThat(unavailable.effectiveTimeZone()).isEqualTo("UTC");
        assertThat(unavailable.unavailable()).isTrue();
    }

    @Test
    @DisplayName("system user preference is read-only UTC")
    void shouldRejectSystemPreferenceMutation() {
        UUID id = UUID.randomUUID();
        when(this.users.require(id)).thenReturn(
            new UserInfo(id, SystemUser.USERNAME, "System", "User", Set.of(), "System")
        );

        var preference = this.service.preference(id);
        assertThat(preference.effectiveTimeZone()).isEqualTo("UTC");
        assertThat(preference.editable()).isFalse();
        assertThatThrownBy(() -> this.service.setPreference(id, "Asia/Ho_Chi_Minh")).isInstanceOf(
            IllegalArgumentException.class
        );
        verifyNoInteractions(this.preferences);
    }

    @Test
    @DisplayName("bounded conversion resolves gaps, overlaps and 23-hour days")
    void shouldResolveBatchUsingAuthoritativeRules() {
        var conversion = this.service.convert(
            "America/New_York",
            List.of(),
            List.of(LocalDateTime.parse("2026-03-08T02:30:00"), LocalDateTime.parse("2026-11-01T01:30:00")),
            List.of(LocalDate.parse("2026-03-08"))
        );
        assertThat(conversion.localTimes().get(0).occurrences()).isEmpty();
        assertThat(conversion.localTimes().get(1).occurrences()).hasSize(2);
        var day = conversion.dates().getFirst();
        assertThat(Duration.between(day.start(), day.endExclusive())).isEqualTo(Duration.ofHours(23));
        assertThat(day.startOffset()).isEqualTo("-05:00");
        assertThat(day.endOffset()).isEqualTo("-04:00");
        assertThatThrownBy(() ->
            this.service.convert("UTC", Collections.nCopies(501, this.reference), List.of(), List.of())
        ).isInstanceOf(IllegalArgumentException.class);
    }
}
