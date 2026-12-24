package io.taskmigo.web.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

/// Renders the authorization server's credential screen without taking ownership of authentication.
@Controller
class LoginPageController {

    @GetMapping(value = "/login", produces = MediaType.TEXT_HTML_VALUE)
    String login(HttpServletRequest request, HttpServletResponse response, Model model, CsrfToken csrfToken) {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        // Returning to sign-in cancels a password change that was not completed.
        TemporaryPasswordChallenge.end(request);
        model.addAttribute("loginFailed", request.getParameterMap().containsKey("error"));
        model.addAttribute("loginCsrf", csrfToken);
        model.addAttribute("passwordChange", false);
        model.addAttribute("passwordChanged", request.getParameterMap().containsKey("passwordChanged"));
        return "login";
    }
}
