package io.taskmigo.web.security.objectauthorization;

import java.util.UUID;

/// Knows the only spelling of an API address that is accepted.
///
/// #688: Statements compare the address as text, so an operation must not have a second one.
public final class ApiAddress {

    private ApiAddress() {}

    /// Returns whether a versioned API path is written without encoded characters, with a plain version, and with every
    /// identifier exactly as the API returns it.
    ///
    /// @param path the path as the caller sent it, without a query
    public static boolean isPlain(String path) {
        String[] names = path.split("/", -1);
        if (names.length < 3 || !names[1].equals("api") || !isVersion(names[2])) {
            return false;
        }
        for (String name : names) {
            if (!name.chars().allMatch(ApiAddress::isUnreserved) || isRewrittenIdentifier(name)) {
                return false;
            }
        }
        return true;
    }

    private static boolean isVersion(String name) {
        String number = name.startsWith("v") ? name.substring(1) : "";
        return (
            !number.isEmpty() &&
            number.chars().allMatch(digit -> digit >= '0' && digit <= '9') &&
            (number.equals("0") || !number.startsWith("0"))
        );
    }

    /// The characters that an address never has to encode.
    private static boolean isUnreserved(int character) {
        return (
            (character >= 'a' && character <= 'z') ||
            (character >= 'A' && character <= 'Z') ||
            (character >= '0' && character <= '9') ||
            "-._~".indexOf(character) >= 0
        );
    }

    private static boolean isRewrittenIdentifier(String name) {
        try {
            return !UUID.fromString(name).toString().equals(name);
        } catch (IllegalArgumentException _) {
            return false;
        }
    }
}
