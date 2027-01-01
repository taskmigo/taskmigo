package io.taskmigo.email.server.domain;

import com.google.re2j.Pattern;
import io.taskmigo.email.EmailException;
import io.taskmigo.email.EmailException.Code;
import io.taskmigo.email.EmailTransport;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/// The checked settings of a mail server, without its password.
public record MailServer(
    String host,
    int port,
    EmailTransport transport,
    String senderName,
    String senderAddress,
    @Nullable String replyTo,
    @Nullable String username
) {
    public static final int MAX_HOST = 253;
    public static final int MAX_SENDER_NAME = 100;
    public static final int MAX_USERNAME = 255;
    public static final int MAX_PASSWORD = 1024;

    private static final Pattern IPV6 = Pattern.compile("[0-9A-Fa-f:]{2,39}(\\.[0-9]{1,3}){0,3}");

    /// Checks and normalizes what a person entered.
    ///
    /// @throws EmailException naming the first value that email cannot use
    public static MailServer of(
        String host,
        int port,
        EmailTransport transport,
        String senderName,
        String senderAddress,
        @Nullable String replyTo,
        @Nullable String username
    ) {
        String checkedHost = host(host).orElseThrow(() ->
            new EmailException(Code.INVALID_HOST, "Enter a host name or an IP address")
        );
        if (port < 1 || port > 65_535) {
            throw new EmailException(Code.INVALID_PORT, "Enter a port from 1 to 65535");
        }
        String name = senderName.strip();
        if (name.isEmpty() || codePoints(name) > MAX_SENDER_NAME || hasControl(senderName)) {
            throw new EmailException(Code.INVALID_SENDER_NAME, "Enter a sender name of at most 100 characters");
        }
        String sender = EmailAddresses.normalize(senderAddress).orElseThrow(() ->
            new EmailException(Code.INVALID_SENDER_ADDRESS, "Enter an email address for the sender")
        );
        String reply =
            replyTo == null || replyTo.isBlank()
                ? null
                : EmailAddresses.normalize(replyTo).orElseThrow(() ->
                      new EmailException(Code.INVALID_REPLY_TO, "Enter an email address for replies, or none")
                  );
        String user = username == null || username.isEmpty() ? null : username;
        if (user != null && (codePoints(user) > MAX_USERNAME || hasControl(user))) {
            throw new EmailException(Code.INVALID_USERNAME, "Enter a user name of at most 255 characters");
        }
        return new MailServer(checkedHost, port, transport, name, sender, reply, user);
    }

    private static Optional<String> host(String entered) {
        String value = entered.strip();
        if (value.startsWith("[") && value.endsWith("]")) {
            value = value.substring(1, value.length() - 1);
        }
        if (value.isEmpty() || value.length() > MAX_HOST) {
            return Optional.empty();
        }
        if (value.indexOf(':') >= 0) {
            return IPV6.matcher(value).matches() ? Optional.of(value) : Optional.empty();
        }
        return EmailAddresses.domain(value);
    }

    private static int codePoints(String value) {
        return value.codePointCount(0, value.length());
    }

    private static boolean hasControl(String value) {
        return value.chars().anyMatch(Character::isISOControl);
    }

    /// What a stored password belongs to. A password is only ever sent to the server and user it was entered for.
    public String passwordContext() {
        return String.join("\n", "instance", this.host, Integer.toString(this.port), String.valueOf(this.username));
    }

    /// Whether a password entered for the other settings still belongs to these.
    public boolean keepsPasswordOf(MailServer other) {
        return (
            this.username != null &&
            this.passwordContext().equals(other.passwordContext()) &&
            this.transport == other.transport
        );
    }
}
