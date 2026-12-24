package io.taskmigo.web.security;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.application.api.UserCredentialService;
import io.taskmigo.identity.user.application.api.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;

/// A temporary password never creates a normal Spring Security session. The dedicated form proves the still-current
/// temporary credential again, so there is no reusable change token or cross-pod challenge state.
@Controller
class TemporaryPasswordController {

    private final UserService users;
    private final UserCredentialService credentials;
    private final PasswordEncoder encoder;
    private final PasswordPolicy policy;
    private final String unknownHash;

    TemporaryPasswordController(
        UserService users,
        UserCredentialService credentials,
        PasswordEncoder encoder,
        PasswordPolicy policy
    ) {
        this.users = users;
        this.credentials = credentials;
        this.encoder = encoder;
        this.policy = policy;
        this.unknownHash = Objects.requireNonNull(encoder.encode(UUID.randomUUID().toString()));
    }

    @GetMapping(value = "/change-password", produces = MediaType.TEXT_HTML_VALUE)
    String page(HttpServletRequest request, HttpServletResponse response, Model model, CsrfToken csrfToken) {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        model.addAttribute("loginFailed", request.getParameterMap().containsKey("error"));
        model.addAttribute("passwordChange", true);
        model.addAttribute("passwordChanged", false);
        model.addAttribute("loginCsrf", csrfToken);
        return "login";
    }

    @PostMapping(value = "/change-password", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    String change(
        @RequestParam String username,
        @RequestParam String temporaryPassword,
        @RequestParam String password,
        @RequestParam String confirmation,
        HttpServletRequest request,
        HttpServletResponse response
    ) {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        try {
            this.policy.validate(password);
            if (temporaryPassword.getBytes(StandardCharsets.UTF_8).length > 72 || !password.equals(confirmation)) {
                return "redirect:/change-password?error";
            }
            var user = this.users
                .findForAuthentication(username)
                .filter(candidate -> candidate.active() && candidate.passwordChangeRequired())
                .orElse(null);
            String hash = user == null ? null : user.passwordHash();
            // Ineligible accounts cost the same hashing, so the response time does not reveal who must change.
            boolean proven = this.encoder.matches(temporaryPassword, hash == null ? this.unknownHash : hash);
            if (user == null || hash == null || !proven || this.encoder.matches(password, hash)) {
                return "redirect:/change-password?error";
            }
            String encoded = this.encoder.encode(password);
            AuditContexts.run(
                AuditContext.user(
                    user.id(),
                    user.username(),
                    AuditExecutor.web("web"),
                    AuditCause.request(request.getRequestId())
                ),
                () -> this.credentials.completeTemporaryPassword(user.id(), user.credentialRevision(), encoded)
            );
            return "redirect:/login?passwordChanged";
        } catch (UserException | IllegalArgumentException exception) {
            return "redirect:/change-password?error";
        }
    }
}
