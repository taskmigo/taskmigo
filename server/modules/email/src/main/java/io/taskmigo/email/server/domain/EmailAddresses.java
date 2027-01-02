package io.taskmigo.email.server.domain;

import com.google.re2j.Pattern;
import java.net.IDN;
import java.util.Locale;
import java.util.Optional;

/// Decides which address a message can be sent to: ASCII local part, and a domain that has an ASCII form.
public final class EmailAddresses {

    private static final int MAX_LENGTH = 254;
    private static final int MAX_LOCAL_LENGTH = 64;
    private static final String ATEXT = "[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+";
    private static final Pattern LOCAL = Pattern.compile(ATEXT + "(\\." + ATEXT + ")*");
    private static final Pattern LABEL = Pattern.compile("[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?");

    private EmailAddresses() {}

    /// Returns the address with an ASCII domain, or empty when no message could be sent to it.
    public static Optional<String> normalize(String address) {
        String value = address.strip();
        int at = value.lastIndexOf('@');
        if (at <= 0 || address.chars().anyMatch(Character::isISOControl)) {
            return Optional.empty();
        }
        String local = value.substring(0, at);
        if (local.length() > MAX_LOCAL_LENGTH || !LOCAL.matcher(local).matches()) {
            return Optional.empty();
        }
        Optional<String> domain = domain(value.substring(at + 1));
        return domain.map(ascii -> local + "@" + ascii).filter(result -> result.length() <= MAX_LENGTH);
    }

    static Optional<String> domain(String domain) {
        String ascii;
        try {
            ascii = IDN.toASCII(domain, IDN.USE_STD3_ASCII_RULES).toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException exception) {
            return Optional.empty();
        }
        String[] labels = ascii.split("\\.", -1);
        for (String label : labels) {
            if (!LABEL.matcher(label).matches()) {
                return Optional.empty();
            }
        }
        return Optional.of(ascii);
    }
}
