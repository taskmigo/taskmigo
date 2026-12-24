package io.taskmigo.web.security;

import org.springframework.security.oauth2.jwt.Jwt;

/// A decimal string preserves exact revision values across JWT and OAuth JDBC JSON persistence.
public final class CredentialRevisionClaim {

    public static final String NAME = "credential_revision";

    private CredentialRevisionClaim() {}

    /// Tokens created before the fence belong only to the initial revision. Invalid values never match a User.
    public static long read(Jwt token) {
        Object claim = token.getClaim(NAME);
        if (claim == null) {
            return 0;
        }
        if (!(claim instanceof String || claim instanceof Integer || claim instanceof Long)) {
            return -1;
        }
        try {
            long revision = Long.parseLong(claim.toString());
            return revision < 0 ? -1 : revision;
        } catch (NumberFormatException exception) {
            return -1;
        }
    }
}
