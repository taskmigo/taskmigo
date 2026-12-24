package io.taskmigo.web.security;

import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.io.Serializable;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/// Remembers in the HTTP session that a temporary password was proven, which permits only replacing it.
///
/// The session stays unauthenticated. The proof names the credential revision, so it ends when a manager sets another
/// password, and it never holds the password itself.
@Component
class TemporaryPasswordChallenge {

    private static final String ATTRIBUTE = TemporaryPasswordChallenge.class.getName() + ".proof";

    private final UserService users;
    private final PasswordEncoder encoder;

    TemporaryPasswordChallenge(UserService users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    /// Starts the challenge for a submitted sign-in form. The password is checked against the very revision that the
    /// proof names, because the credential may have been replaced since Spring Security verified it.
    ///
    /// @return whether the submitted temporary password is still current
    boolean begin(HttpServletRequest signIn) {
        String username = signIn.getParameter("username");
        String password = signIn.getParameter("password");
        if (username == null || password == null) {
            return false;
        }
        Optional<AuthenticationInfo> proven = this.users
            .findForAuthentication(username)
            .filter(TemporaryPasswordChallenge::mustChange)
            .filter(user -> this.encoder.matches(password, user.passwordHash()));
        proven.ifPresent(user -> {
            signIn.getSession();
            signIn.changeSessionId();
            signIn.getSession().setAttribute(ATTRIBUTE, new Proof(user.id(), user.credentialRevision()));
        });
        return proven.isPresent();
    }

    /// Returns the User whose current temporary password this session proved.
    Optional<AuthenticationInfo> user(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        return session != null && session.getAttribute(ATTRIBUTE) instanceof Proof proof
            ? this.users
                  .findForAuthentication(proof.userId())
                  .filter(TemporaryPasswordChallenge::mustChange)
                  .filter(user -> user.credentialRevision() == proof.credentialRevision())
            : Optional.empty();
    }

    static void end(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.removeAttribute(ATTRIBUTE);
        }
    }

    private static boolean mustChange(AuthenticationInfo user) {
        return user.active() && user.passwordChangeRequired() && user.passwordHash() != null;
    }

    private record Proof(UUID userId, long credentialRevision) implements Serializable {}
}
