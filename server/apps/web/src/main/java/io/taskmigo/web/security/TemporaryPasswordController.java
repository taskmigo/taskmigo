package io.taskmigo.web.security;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.application.api.UserCredentialService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;

/// Replaces a proven temporary password. Neither the proof nor the change signs the User in.
@Controller
class TemporaryPasswordController {

    private static final String SIGN_IN = "redirect:/login?error";
    private static final String TRY_AGAIN = "redirect:/change-password?error";

    private final TemporaryPasswordChallenge challenge;
    private final UserCredentialService credentials;
    private final PasswordEncoder encoder;
    private final PasswordPolicy policy;

    TemporaryPasswordController(
        TemporaryPasswordChallenge challenge,
        UserCredentialService credentials,
        PasswordEncoder encoder,
        PasswordPolicy policy
    ) {
        this.challenge = challenge;
        this.credentials = credentials;
        this.encoder = encoder;
        this.policy = policy;
    }

    @GetMapping(value = "/change-password", produces = MediaType.TEXT_HTML_VALUE)
    String page(HttpServletRequest request, HttpServletResponse response, Model model, CsrfToken csrfToken) {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        if (this.challenge.user(request).isEmpty()) {
            return "redirect:/login";
        }
        model.addAttribute("loginFailed", request.getParameterMap().containsKey("error"));
        model.addAttribute("passwordChange", true);
        model.addAttribute("passwordChanged", false);
        model.addAttribute("loginCsrf", csrfToken);
        return "login";
    }

    @PostMapping(value = "/change-password", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    String change(
        @RequestParam String password,
        @RequestParam String confirmation,
        HttpServletRequest request,
        HttpServletResponse response
    ) {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        AuthenticationInfo user = this.challenge.user(request).orElse(null);
        if (user == null) {
            return SIGN_IN;
        }
        if (!password.equals(confirmation) || this.encoder.matches(password, user.passwordHash())) {
            return TRY_AGAIN;
        }
        try {
            this.policy.validate(password);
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
        } catch (UserException _) {
            return TRY_AGAIN;
        }
        TemporaryPasswordChallenge.end(request);
        return "redirect:/login?passwordChanged";
    }
}
