package io.taskmigo.email.delivery.configuration;

import com.google.re2j.Matcher;
import com.google.re2j.Pattern;
import java.util.List;
import java.util.Map;
import org.springframework.boot.context.properties.bind.BindException;
import org.springframework.boot.context.properties.bind.BindResult;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.core.env.Environment;

/// The RabbitMQ settings that a deployment has to give. Spring would otherwise connect to `localhost` as `guest`.
///
/// A message names the setting and never its value: an address can hold the password. Every value is read as Spring
/// reads it into its own properties: `Environment.getProperty` fails on a password that holds `${...}`, and quotes it.
final class BrokerSettings {

    private static final String ADDRESSES = "SPRING_RABBITMQ_ADDRESSES";

    private static final String CREDENTIAL = "[A-Za-z0-9._~!$&'()*+;=-]+";

    /// `[scheme://][user[:password]@]host[:port][/virtual-host]`. Spring decodes what is written here and quotes the
    /// address when that fails, so a user name and password hold only characters that need no encoding, and the virtual
    /// host only complete `%XX` escapes.
    private static final Pattern ADDRESS = Pattern.compile(
        "(?:(amqps?)://)?(?:(" +
            CREDENTIAL +
            ")(?::(" +
            CREDENTIAL +
            "))?@)?(?:\\[[0-9A-Fa-f:.%]+\\]|[A-Za-z0-9._-]+)(?::(\\d{1,5}))?(?:/(?:[A-Za-z0-9._~-]|%[0-9A-Fa-f]{2})*)?"
    );

    /// A host name, an IPv4 address or an IPv6 address in brackets: the client cannot use one without them.
    private static final Pattern HOST = Pattern.compile("[A-Za-z0-9._-]+|\\[[0-9A-Fa-f:.]+(?:%[A-Za-z0-9._-]+)?\\]");

    /// Read before Spring reads them, because its report of a value that it cannot resolve quotes it.
    private static final Map<String, String> SECRETS = Map.of(
        "spring.rabbitmq.username",
        "SPRING_RABBITMQ_USERNAME",
        "spring.rabbitmq.password",
        "SPRING_RABBITMQ_PASSWORD",
        "spring.rabbitmq.virtual-host",
        "SPRING_RABBITMQ_VIRTUAL_HOST",
        "spring.rabbitmq.ssl.key-store-password",
        "SPRING_RABBITMQ_SSL_KEY_STORE_PASSWORD",
        "spring.rabbitmq.ssl.trust-store-password",
        "SPRING_RABBITMQ_SSL_TRUST_STORE_PASSWORD"
    );

    private BrokerSettings() {}

    /// Refuses a setting that cannot be read, before Spring reads it: its report would quote the value.
    static void requireReadable(Environment environment) {
        SECRETS.forEach((property, variable) -> read(environment, property, variable));
        // Spring binds this setting also when addresses are given, and its report would quote the value.
        String port = read(environment, "spring.rabbitmq.port", "SPRING_RABBITMQ_PORT").strip();
        if (!port.isEmpty() && !isPort(port)) {
            throw new BrokerUnusableException("SPRING_RABBITMQ_PORT is not a number from 1 to 65535");
        }
        List<String> addresses = addresses(environment);
        if (addresses.isEmpty()) {
            // The client logs a host that it cannot read, also when a password was pasted into it.
            String host = read(environment, "spring.rabbitmq.host", "SPRING_RABBITMQ_HOST").strip();
            if (!host.isEmpty() && !HOST.matcher(host).matches()) {
                throw new BrokerUnusableException(
                    "SPRING_RABBITMQ_HOST must be one host name or IP address, an IPv6 address in brackets, without a port, a user name or a URL"
                );
            }
            refuseTlsThatWouldBeOff(environment, addresses);
            return;
        }
        for (int index = 0; index < addresses.size(); index++) {
            Matcher address = ADDRESS.matcher(addresses.get(index));
            String written = address.matches() ? address.group(4) : null;
            String user = address.matches() ? address.group(2) : null;
            // Spring takes the user name and password from the first address only.
            if (!address.matches() || (written != null && !isPort(written)) || (index > 0 && user != null)) {
                throw new BrokerUnusableException(
                    ADDRESSES +
                        " cannot be read. Write host:port or amqp://user:password@host:port, the user name and password in the first address only, and set a user name or password with other characters than letters, digits and ._~!$&'()*+;=- in SPRING_RABBITMQ_USERNAME and SPRING_RABBITMQ_PASSWORD"
                );
            }
        }
        refuseTlsThatWouldBeOff(environment, addresses);
    }

    /// Spring takes the decision about TLS from the first address alone: its scheme, and only without one the settings.
    private static void refuseTlsThatWouldBeOff(Environment environment, List<String> addresses) {
        // Read as Spring reads it, which also takes `on`, `yes` and `1` for true.
        Boolean enabled = bind(
            environment,
            "spring.rabbitmq.ssl.enabled",
            Bindable.of(Boolean.class),
            "SPRING_RABBITMQ_SSL_ENABLED"
        ).orElse(null);
        // Spring turns TLS on for a bundle, also when the switch says false.
        boolean configured =
            Boolean.TRUE.equals(enabled) ||
            isSet(environment, "spring.rabbitmq.ssl.bundle", "SPRING_RABBITMQ_SSL_BUNDLE");
        // Spring uses a store only when TLS is on, and neither of these turns it on.
        boolean store =
            enabled == null &&
            (isSet(environment, "spring.rabbitmq.ssl.trust-store", "SPRING_RABBITMQ_SSL_TRUST_STORE") ||
                isSet(environment, "spring.rabbitmq.ssl.key-store", "SPRING_RABBITMQ_SSL_KEY_STORE"));
        String first = addresses.isEmpty() ? "" : addresses.getFirst();
        boolean on = first.startsWith("amqps://") || (!first.startsWith("amqp://") && configured);
        boolean secured = addresses.stream().anyMatch(address -> address.startsWith("amqps://"));
        if (on || !(configured || store || secured)) {
            return;
        }
        if (!configured && !secured && !first.startsWith("amqp://")) {
            throw new BrokerUnusableException(
                "A trust store or key store is set but TLS is off. Set SPRING_RABBITMQ_SSL_ENABLED to true"
            );
        }
        throw new BrokerUnusableException(
            ADDRESSES +
                " would connect without TLS although TLS is asked for: the first address decides. Write amqps:// in it"
        );
    }

    /// Refuses a deployment that leaves out where the broker is or who to sign in as.
    static void requireComplete(Environment environment) {
        List<String> addresses = addresses(environment);
        Matcher first = addresses.isEmpty() ? null : ADDRESS.matcher(addresses.getFirst());
        String username = first != null && first.matches() ? first.group(2) : null;
        String password = first != null && first.matches() ? first.group(3) : null;
        if (addresses.isEmpty()) {
            requireSet(environment, "spring.rabbitmq.host", "SPRING_RABBITMQ_HOST (or " + ADDRESSES + ")");
        }
        if (username == null) {
            requireSet(environment, "spring.rabbitmq.username", "SPRING_RABBITMQ_USERNAME");
        }
        if (password == null) {
            requireSet(environment, "spring.rabbitmq.password", "SPRING_RABBITMQ_PASSWORD");
        }
    }

    /// Spring keeps an empty entry and the client reads it as `localhost`, so none may stand among the addresses.
    private static List<String> addresses(Environment environment) {
        List<String> addresses = bind(
            environment,
            "spring.rabbitmq.addresses",
            Bindable.listOf(String.class),
            ADDRESSES
        )
            .orElse(List.of())
            .stream()
            .map(String::strip)
            .toList();
        // The value as one text, because splitting it drops a trailing comma.
        String written = read(environment, "spring.rabbitmq.addresses", ADDRESSES);
        boolean blank = addresses.isEmpty() && !written.isEmpty();
        if (blank || addresses.stream().anyMatch(String::isEmpty) || written.strip().endsWith(",")) {
            throw new BrokerUnusableException(ADDRESSES + " has an empty entry. Remove it");
        }
        return addresses;
    }

    private static void requireSet(Environment environment, String property, String variable) {
        if (!isSet(environment, property, variable)) {
            throw new BrokerUnusableException(variable + " is not set. Taskmigo needs a RabbitMQ to start");
        }
    }

    private static boolean isSet(Environment environment, String property, String variable) {
        return !read(environment, property, variable).isBlank();
    }

    private static String read(Environment environment, String property, String variable) {
        return bind(environment, property, Bindable.of(String.class), variable).orElse("");
    }

    private static <T> BindResult<T> bind(Environment environment, String property, Bindable<T> type, String variable) {
        try {
            return Binder.get(environment).bind(property, type);
        } catch (BindException _) {
            // Without the cause, which quotes the value.
            throw new BrokerUnusableException(variable + " cannot be read. " + advice(variable));
        }
    }

    private static String advice(String variable) {
        return switch (variable) {
            case ADDRESSES -> "Number the entries of a list from 0 without a gap, and let it not refer to itself with ${...}";
            case "SPRING_RABBITMQ_SSL_ENABLED" -> "Write true or false";
            default -> "Check that it does not refer to itself with ${...}";
        };
    }

    private static boolean isPort(String value) {
        if (value.isEmpty() || value.length() > 5 || !value.chars().allMatch(c -> c >= '0' && c <= '9')) {
            return false;
        }
        int port = Integer.parseInt(value);
        return port >= 1 && port <= 65_535;
    }
}
