package io.taskmigo.web.security;

import io.taskmigo.web.security.objectauthorization.ApiAddress;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.firewall.FirewalledRequest;
import org.springframework.security.web.firewall.RequestRejectedException;
import org.springframework.security.web.firewall.StrictHttpFirewall;
import org.springframework.stereotype.Component;

/// Refuses an API request whose address is not written in its plain form, before any Statement is evaluated.
///
/// Everything behind it (Access Control, the ACL log, the controllers) can then rely on the address as text.
@Component
final class ApiAddressFirewall extends StrictHttpFirewall {

    @Override
    public FirewalledRequest getFirewalledRequest(HttpServletRequest request) {
        FirewalledRequest accepted = super.getFirewalledRequest(request);
        // The servlet path is decoded, so it also recognizes an API address that hides its prefix.
        if (request.getServletPath().startsWith("/api/v") && !ApiAddress.isPlain(request.getRequestURI())) {
            throw new RequestRejectedException("The API address is not written in its plain form.");
        }
        return accepted;
    }
}
