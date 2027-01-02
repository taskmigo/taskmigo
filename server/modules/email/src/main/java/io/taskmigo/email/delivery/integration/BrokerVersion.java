package io.taskmigo.email.delivery.integration;

import com.google.re2j.Matcher;
import com.google.re2j.Pattern;
import java.util.Objects;
import java.util.Optional;

/// The oldest RabbitMQ that the queues of email work on.
final class BrokerVersion {

    static final String MINIMUM = "4.3";
    private static final Pattern VERSION = Pattern.compile("^(\\d{1,4})\\.(\\d{1,4})(?:\\D.*)?$");
    private static final Pattern NUMBER = Pattern.compile("\\d{1,4}(?:\\.\\d{1,4}){1,3}");

    private BrokerVersion() {}

    /// The version as a log line may hold it: the broker, or whoever answers in its place, chooses the text.
    static Optional<String> shown(String version) {
        Matcher matcher = NUMBER.matcher(version);
        return matcher.lookingAt() ? Optional.of(Objects.requireNonNull(matcher.group())) : Optional.empty();
    }

    static boolean isSupported(String version) {
        Matcher matcher = VERSION.matcher(version);
        if (!matcher.matches()) {
            return false;
        }
        int major = Integer.parseInt(Objects.requireNonNull(matcher.group(1)));
        return major > 4 || (major == 4 && Integer.parseInt(Objects.requireNonNull(matcher.group(2))) >= 3);
    }
}
