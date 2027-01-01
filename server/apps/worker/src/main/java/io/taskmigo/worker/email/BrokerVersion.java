package io.taskmigo.worker.email;

import com.google.re2j.Matcher;
import com.google.re2j.Pattern;
import java.util.Objects;

/// The oldest RabbitMQ that the queues of email work on.
final class BrokerVersion {

    static final String MINIMUM = "4.3";
    private static final Pattern VERSION = Pattern.compile("^(\\d{1,4})\\.(\\d{1,4})(?:\\D.*)?$");

    private BrokerVersion() {}

    static boolean isSupported(String version) {
        Matcher matcher = VERSION.matcher(version);
        if (!matcher.matches()) {
            return false;
        }
        int major = Integer.parseInt(Objects.requireNonNull(matcher.group(1)));
        return major > 4 || (major == 4 && Integer.parseInt(Objects.requireNonNull(matcher.group(2))) >= 3);
    }
}
