package io.taskmigo.foundation.redaction;

import com.google.re2j.Pattern;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/// The compiled form of the shared rule file. The telemetry section is used by the client and the Collector only.
record RedactionRules(
    List<NameRule> names,
    Set<String> safeHeaders,
    Set<String> urlHeaders,
    Set<String> safeCookieAttributes,
    Set<String> safeParameters,
    Set<String> keptKinds,
    Set<String> measuredKinds,
    List<TextRule> text
) {
    private static final String RESOURCE = "redaction-rules.json";
    private static final Pattern WORD_START = Pattern.compile("([a-z0-9])([A-Z])");
    private static final Pattern SEPARATOR = Pattern.compile("[^A-Za-z0-9]+");

    record NameRule(String type, List<String> suffixes, List<String> exact) {
        boolean matches(String name) {
            return (
                this.exact.contains(name) ||
                this.suffixes.stream().anyMatch(suffix -> name.equals(suffix) || name.endsWith("_" + suffix))
            );
        }
    }

    record TextRule(Pattern pattern, String replacement) {}

    private record Source(
        List<NameRule> names,
        Headers headers,
        Cookies cookies,
        Parameters parameters,
        Values values,
        List<SourceText> text
    ) {}

    private record Headers(List<String> safe, List<String> urls) {}

    private record Cookies(List<String> safeAttributes) {}

    private record Parameters(List<String> safe) {}

    private record Values(List<String> keep, List<String> length) {}

    private record SourceText(String pattern, String replacement) {}

    static RedactionRules load() {
        try (InputStream resource = RedactionRules.class.getResourceAsStream(RESOURCE)) {
            Source source = JsonMapper.builder()
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .build()
                .readValue(Objects.requireNonNull(resource, "Missing " + RESOURCE), Source.class);
            return new RedactionRules(
                List.copyOf(source.names()),
                lowerCase(source.headers().safe()),
                lowerCase(source.headers().urls()),
                lowerCase(source.cookies().safeAttributes()),
                lowerCase(source.parameters().safe()),
                Set.copyOf(source.values().keep()),
                Set.copyOf(source.values().length()),
                source
                    .text()
                    .stream()
                    .map(rule -> new TextRule(Pattern.compile(rule.pattern()), rule.replacement()))
                    .toList()
            );
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

    /// `passwordHash`, `password-hash` and `user.password_hash` all name the same kind of data.
    @Nullable
    String sensitiveType(String name) {
        String words = WORD_START.matcher(name).replaceAll("$1_$2");
        String normalized = SEPARATOR.matcher(words).replaceAll("_").toLowerCase(Locale.ROOT);
        return this.names
            .stream()
            .filter(rule -> rule.matches(normalized))
            .findFirst()
            .map(NameRule::type)
            .orElse(null);
    }

    private static Set<String> lowerCase(Collection<String> names) {
        return names
            .stream()
            .map(name -> name.toLowerCase(Locale.ROOT))
            .collect(Collectors.toUnmodifiableSet());
    }
}
