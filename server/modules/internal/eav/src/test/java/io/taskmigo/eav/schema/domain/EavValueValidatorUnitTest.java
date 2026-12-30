package io.taskmigo.eav.schema.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/general")
@Tag("feature/ticket-fields")
@Tag("feature/tickets")
class EavValueValidatorUnitTest {

    private final EavValueValidator validator = new EavValueValidator();

    @Tag("testcase:TICKETS-TC-0016:2mMGgRq9")
    @Test
    @DisplayName("treats missing optional values as absent and rejects missing required values")
    void shouldTreatMissingOptionalValueAsAbsentAndRejectMissingRequiredValue() {
        assertThat(this.validator.validate(field(EavDataType.STRING, false, Map.of()), null)).isEmpty();
        assertThatThrownBy(() -> this.validator.validate(field(EavDataType.STRING, true, Map.of()), null))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("required");
    }

    @Tag("testcase:TICKETS-TC-0012:SAdcF-SZ")
    @Test
    @Tag("requirement:TICKET-FIELD-BR-0002")
    @DisplayName("validates STRING minimum and maximum length constraints")
    void shouldValidateStringLengthConstraints() {
        EavFieldDefinition field = field(EavDataType.STRING, false, Map.of("minLength", 2, "maxLength", 4));

        assertThat(this.validator.validate(field, "abc")).contains(new EavValue.StringValue("abc"));
        assertThatThrownBy(() -> this.validator.validate(field, "a")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> this.validator.validate(field, "abcde")).isInstanceOf(IllegalArgumentException.class);
    }

    /// Regression test for taskmigo/taskmigo#560: ten emoji must fit a ten-character limit.
    @Tag("testcase:TICKETS-TC-0013:Olwrq8o9")
    @Tag("testcase:GENERAL-TC-0002:x7VBUmku")
    @Test
    @Tag("requirement:GENERAL-AC-0001")
    @DisplayName(
        "[#560] counts emoji and other multi-code-unit characters as one character against STRING length limits"
    )
    void shouldCountUserPerceivedCharactersAgainstStringLengthLimits() {
        EavFieldDefinition field = field(EavDataType.STRING, false, Map.of("maxLength", 10));
        String tenEmoji = "\uD83E\uDD23".repeat(10);

        assertThat(this.validator.validate(field, tenEmoji)).contains(new EavValue.StringValue(tenEmoji));
        assertThatThrownBy(() -> this.validator.validate(field, tenEmoji + "\uD83E\uDD23")).isInstanceOf(
            IllegalArgumentException.class
        );
    }

    @Tag("testcase:TICKETS-TC-0012:SAdcF-SZ")
    @Test
    @DisplayName("validates NUMBER ranges using numeric rather than lexical semantics")
    void shouldValidateNumberRangeUsingNumericSemantics() {
        EavFieldDefinition field = field(EavDataType.NUMBER, false, Map.of("minimum", 2, "maximum", 10));

        assertThat(this.validator.validate(field, 3)).contains(new EavValue.NumberValue(new BigDecimal("3")));
        assertThatThrownBy(() -> this.validator.validate(field, 1)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> this.validator.validate(field, 11)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> this.validator.validate(field, "3"))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("NUMBER");
    }

    @Tag("testcase:TICKETS-TC-0012:SAdcF-SZ")
    @Test
    @DisplayName("validates DATE and DATETIME ranges chronologically")
    void shouldValidateDateAndDateTimeRanges() {
        EavFieldDefinition date = field(
            EavDataType.DATE,
            false,
            Map.of("minimum", "2026-10-10", "maximum", "2026-10-20")
        );
        EavFieldDefinition dateTime = field(
            EavDataType.DATETIME,
            false,
            Map.of("minimum", "2026-10-10T00:00:00Z", "maximum", "2026-10-20T00:00:00Z")
        );

        assertThat(this.validator.validate(date, "2026-10-15")).contains(
            new EavValue.DateValue(LocalDate.parse("2026-10-15"))
        );
        assertThat(this.validator.validate(dateTime, "2026-10-15T12:30:00Z")).contains(
            new EavValue.DateTimeValue(Instant.parse("2026-10-15T12:30:00Z"))
        );
        assertThatThrownBy(() -> this.validator.validate(date, "2026-10-01")).isInstanceOf(
            IllegalArgumentException.class
        );
        assertThatThrownBy(() -> this.validator.validate(dateTime, "2026-10-21T00:00:00Z")).isInstanceOf(
            IllegalArgumentException.class
        );
    }

    @Test
    @DisplayName("uses stable ENUM option keys instead of display labels")
    void shouldUseStableEnumKeysRatherThanDisplayLabels() {
        EavFieldDefinition field = field(
            EavDataType.ENUM,
            false,
            Map.of("options", List.of(option("HIGH"), option("LOW")))
        );

        assertThat(this.validator.validate(field, "HIGH")).contains(new EavValue.EnumValue("HIGH"));
        assertThatThrownBy(() -> this.validator.validate(field, "High"))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("ENUM");
    }

    @Test
    @Tag("requirement:TICKET-FIELD-FR-0009")
    @DisplayName("stores a Multiple ENUM selection in option order and treats an empty selection as absent")
    void shouldNormalizeMultipleEnumSelection() {
        EavFieldDefinition optional = multiple(false);

        assertThat(this.validator.validate(optional, List.of("WEB", "API"))).contains(
            new EavValue.EnumSetValue(List.of("API", "WEB"))
        );
        assertThat(this.validator.validate(optional, List.of())).isEmpty();
        assertThatThrownBy(() -> this.validator.validate(multiple(true), List.of()))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("required");
    }

    @Test
    @Tag("requirement:TICKET-FIELD-FR-0009")
    @DisplayName("rejects values whose shape does not match the ENUM mode, unknown keys and repeated keys")
    void shouldRejectInvalidEnumSelections() {
        EavFieldDefinition multiple = multiple(false);
        EavFieldDefinition single = field(EavDataType.ENUM, false, Map.of("options", List.of(option("API"))));

        for (Object invalid : List.of("API", List.of("API", "API"), List.of("api"), List.of(1))) {
            assertThatThrownBy(() -> this.validator.validate(multiple, invalid)).isInstanceOf(
                IllegalArgumentException.class
            );
        }
        assertThatThrownBy(() -> this.validator.validate(single, List.of("API"))).isInstanceOf(
            IllegalArgumentException.class
        );
    }

    private static EavFieldDefinition multiple(boolean required) {
        return field(
            EavDataType.ENUM,
            required,
            Map.of("options", List.of(option("API"), option("WEB")), "multiple", true)
        );
    }

    @Test
    @DisplayName("normalizes BOOLEAN UUID DATE and DATETIME inputs to typed EAV values")
    void shouldNormalizeBooleanUuidAndAlreadyTypedTemporalValues() {
        UUID id = UUID.randomUUID();
        LocalDate date = LocalDate.parse("2026-10-15");
        Instant timestamp = Instant.parse("2026-10-15T12:30:00Z");

        assertThat(this.validator.validate(field(EavDataType.BOOLEAN, false, Map.of()), true)).contains(
            new EavValue.BooleanValue(true)
        );
        assertThat(this.validator.validate(field(EavDataType.UUID, false, Map.of()), id.toString())).contains(
            new EavValue.UuidValue(id)
        );
        assertThat(this.validator.validate(field(EavDataType.DATE, false, Map.of()), date)).contains(
            new EavValue.DateValue(date)
        );
        assertThat(this.validator.validate(field(EavDataType.DATETIME, false, Map.of()), timestamp)).contains(
            new EavValue.DateTimeValue(timestamp)
        );
    }

    private static EavFieldDefinition field(EavDataType type, boolean required, Map<String, Object> constraints) {
        return new EavFieldDefinition(
            UUID.randomUUID(),
            "field",
            LocalizedLabel.of("Field"),
            type,
            required,
            constraints
        );
    }

    private static Map<String, Object> option(String key) {
        return Map.of("key", key, "labels", Map.of("en", key));
    }
}
