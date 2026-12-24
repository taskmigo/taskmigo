package io.taskmigo.foundation.redaction;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.temporal.TemporalAccessor;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/// Masks sensitive data before it is stored or sent.
///
/// A mask names what it replaced, for example `[masked:token]`. Data that no rule declares safe is masked, and a value
/// that cannot be inspected is masked completely. Masking an already masked value changes nothing. The client applies
/// the same rule file, and both run the cases in `testing/redaction/cases.json`.
public final class Redaction {

    private static final RedactionRules RULES = RedactionRules.load();
    private static final int MAXIMUM_DEPTH = 32;
    private static final String UNDECLARED = "undeclared";

    private Redaction() {}

    /// Whether data stored under this name is always sensitive, whatever its value.
    public static boolean isSensitiveName(String name) {
        return RULES.sensitiveType(name) != null;
    }

    /// Masks whatever looks like a credential or an email address inside free text.
    public static String text(String text) {
        return guarded(() -> scan(text));
    }

    /// Masks a named value whose name or content is sensitive, at any depth of maps and lists.
    public static @Nullable Object field(String name, @Nullable Object value) {
        try {
            return member(name, value, 0);
        } catch (RuntimeException exception) {
            return mask("error");
        }
    }

    /// Masks a value by its declared kind, such as `id`, `enum`, `number`, `boolean`, `date` or `text`. Free text keeps
    /// only its length, and a kind that nobody declared is masked completely.
    public static @Nullable Object value(String kind, @Nullable Object value) {
        if (value == null || RULES.keptKinds().contains(kind)) {
            return value;
        }
        return guarded(() -> {
            if (!RULES.measuredKinds().contains(kind)) {
                return mask(UNDECLARED);
            }
            String text = value.toString();
            return mask(kind + ":" + text.codePointCount(0, text.length()));
        });
    }

    /// Keeps the address and the parameter names, and masks every parameter value that is not declared safe.
    public static String url(String url) {
        return guarded(() -> address(url));
    }

    /// Keeps declared headers and masks every other value. Cookies keep their names but never their values.
    public static String header(String name, String value) {
        return guarded(() -> {
            String header = name.toLowerCase(Locale.ROOT);
            if (header.equals("cookie")) {
                return Arrays.stream(value.split(";", -1)).map(Redaction::cookie).collect(Collectors.joining(";"));
            }
            if (header.equals("set-cookie")) {
                String[] parts = value.split(";", -1);
                return IntStream.range(0, parts.length)
                    .mapToObj(index -> index == 0 ? cookie(parts[index]) : cookieAttribute(parts[index]))
                    .collect(Collectors.joining(";"));
            }
            if (RULES.urlHeaders().contains(header)) {
                return address(value);
            }
            if (RULES.safeHeaders().contains(header)) {
                return scan(value);
            }
            return maskNamed(header);
        });
    }

    private static @Nullable Object member(@Nullable String name, @Nullable Object value, int depth) {
        if (value == null) {
            return null;
        }
        String type = name == null ? null : RULES.sensitiveType(name);
        if (type != null) {
            return mask(type);
        }
        return switch (value) {
            case CharSequence text -> scan(text.toString());
            case Number _, Boolean _, Enum<?> _, UUID _, TemporalAccessor _ -> value;
            case Map<?, ?> members when depth < MAXIMUM_DEPTH -> {
                Map<String, @Nullable Object> result = new LinkedHashMap<>();
                members.forEach((key, item) ->
                    result.put(String.valueOf(key), member(String.valueOf(key), item, depth + 1))
                );
                yield result;
            }
            case Iterable<?> items when depth < MAXIMUM_DEPTH -> {
                List<@Nullable Object> result = new ArrayList<>();
                items.forEach(item -> result.add(member(null, item, depth + 1)));
                yield result;
            }
            default -> mask(UNDECLARED);
        };
    }

    private static String address(String url) {
        String address = url.split("#", 2)[0];
        int query = address.indexOf('?');
        if (query < 0) {
            return scan(address);
        }
        return (
            scan(address.substring(0, query)) +
            "?" +
            Arrays.stream(address.substring(query + 1).split("&", -1))
                .map(Redaction::parameter)
                .collect(Collectors.joining("&"))
        );
    }

    private static String parameter(String parameter) {
        if (parameter.isEmpty()) {
            return parameter;
        }
        int separator = parameter.indexOf('=');
        if (separator < 0) {
            return mask(UNDECLARED);
        }
        String name = parameter.substring(0, separator);
        return scan(name) + "=" + parameterValue(name, parameter.substring(separator + 1));
    }

    private static String parameterValue(String name, String value) {
        if (isSensitiveName(name) || !RULES.safeParameters().contains(name.toLowerCase(Locale.ROOT))) {
            return maskNamed(name);
        }
        String decoded = URLDecoder.decode(value, StandardCharsets.UTF_8);
        return scan(decoded).equals(decoded) ? value : mask("text");
    }

    private static String cookie(String cookie) {
        int separator = cookie.indexOf('=');
        return separator < 0 ? mask("cookie") : cookie.substring(0, separator) + "=" + mask("cookie");
    }

    private static String cookieAttribute(String attribute) {
        String name = attribute.split("=", 2)[0].strip().toLowerCase(Locale.ROOT);
        return RULES.safeCookieAttributes().contains(name) ? attribute : " " + mask(UNDECLARED);
    }

    private static String scan(String text) {
        String result = text;
        for (RedactionRules.TextRule rule : RULES.text()) {
            result = rule.pattern().matcher(result).replaceAll(rule.replacement());
        }
        return result;
    }

    private static String maskNamed(String name) {
        String type = RULES.sensitiveType(name);
        return mask(type == null ? UNDECLARED : type);
    }

    private static String mask(String type) {
        return "[masked:" + type + "]";
    }

    /// An error must never let the original through.
    private static String guarded(Supplier<String> redact) {
        try {
            return redact.get();
        } catch (RuntimeException exception) {
            return mask("error");
        }
    }
}
