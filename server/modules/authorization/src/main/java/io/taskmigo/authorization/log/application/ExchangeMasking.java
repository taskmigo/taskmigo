package io.taskmigo.authorization.log.application;

import io.taskmigo.authorization.log.RecordedRequest;
import io.taskmigo.authorization.log.RecordedRequest.Header;
import io.taskmigo.foundation.redaction.Redaction;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.TemporalAccessor;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Masks the HTTP side of a request before the ACL log stores it.
///
/// Statements do not read these parts, so free text keeps only its length. Identifiers, numbers, dates and Yes/No values
/// stay readable, because they are what an investigation needs.
final class ExchangeMasking {

    private static final String UNREADABLE = "[masked:undeclared]";
    private static final String TOO_LARGE = "[too large]";

    private final RequestBodyReader bodies;

    ExchangeMasking(RequestBodyReader bodies) {
        this.bodies = bodies;
    }

    AclLogEntry.Exchange mask(RecordedRequest.Exchange exchange) {
        String cookies = exchange.cookies();
        return new AclLogEntry.Exchange(
            Redaction.url(exchange.url()),
            headers(exchange.requestHeaders()),
            cookies == null ? null : Redaction.header("cookie", cookies),
            this.body(exchange),
            headers(exchange.responseHeaders())
        );
    }

    private static List<Header> headers(List<Header> headers) {
        return headers
            .stream()
            .map(header -> new Header(header.name(), Redaction.header(header.name(), header.value())))
            .toList();
    }

    private @Nullable Object body(RecordedRequest.Exchange exchange) {
        byte[] body = exchange.body();
        if (body == null || body.length == 0) {
            return null;
        }
        if (exchange.bodyTruncated()) {
            return TOO_LARGE;
        }
        try {
            return masked(null, this.bodies.read(body));
        } catch (IllegalArgumentException _) {
            return UNREADABLE;
        }
    }

    private static @Nullable Object masked(@Nullable String name, @Nullable Object value) {
        if (value != null && name != null && Redaction.isSensitiveName(name)) {
            return Redaction.field(name, value);
        }
        return switch (value) {
            case Map<?, ?> members -> {
                Map<String, @Nullable Object> result = new LinkedHashMap<>();
                members.forEach((key, item) ->
                    result.put(Redaction.text(String.valueOf(key)), masked(String.valueOf(key), item))
                );
                yield result;
            }
            case List<?> items -> {
                List<@Nullable Object> result = new ArrayList<>();
                items.forEach(item -> result.add(masked(null, item)));
                yield result;
            }
            case String text when !isIdentifier(text) && !isDate(text) -> Redaction.value("text", text);
            case null, default -> value;
        };
    }

    private static boolean isIdentifier(String text) {
        try {
            return UUID.fromString(text).toString().equalsIgnoreCase(text);
        } catch (IllegalArgumentException _) {
            return false;
        }
    }

    private static boolean isDate(String text) {
        try {
            TemporalAccessor _ = text.length() == 10 ? LocalDate.parse(text) : Instant.parse(text);
            return true;
        } catch (DateTimeParseException _) {
            return false;
        }
    }
}
