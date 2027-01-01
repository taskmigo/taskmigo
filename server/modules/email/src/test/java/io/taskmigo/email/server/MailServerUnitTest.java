package io.taskmigo.email.server;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.email.EmailException;
import io.taskmigo.email.EmailException.Code;
import io.taskmigo.email.EmailTransport;
import io.taskmigo.email.server.domain.EmailAddresses;
import io.taskmigo.email.server.domain.MailServer;
import org.jspecify.annotations.NullMarked;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("feature/email")
@Tag("requirement:EMAIL-FR-0001")
@NullMarked
class MailServerUnitTest {

    /**
     * Verifies which addresses a message can be sent to.
     *
     * Given: addresses with an internationalized domain and surrounding spaces.
     * Expect: the domain is used in its ASCII form.
     */
    @ParameterizedTest
    @CsvSource({
        "operator@example.com, operator@example.com",
        "' operator@Example.COM ', operator@example.com",
        "first.last+tag@bücher.example, first.last+tag@xn--bcher-kva.example",
    })
    @DisplayName("normalizes a usable address")
    void shouldNormalizeAddressWhenItIsUsable(String entered, String stored) {
        // Act + Assert
        assertThat(EmailAddresses.normalize(entered)).contains(stored);
    }

    @ParameterizedTest
    @ValueSource(
        strings = {
            "",
            "operator",
            "@example.com",
            "operator@",
            "öperator@example.com",
            "a..b@example.com",
            "operator@example.com\r\nBcc: other@example.com",
            "one@example.com, two@example.com",
            "operator@exa mple.com",
        }
    )
    @DisplayName("refuses an address that no message can be sent to")
    void shouldRefuseAddressWhenItIsUnusable(String entered) {
        // Act + Assert
        assertThat(EmailAddresses.normalize(entered)).isEmpty();
    }

    /**
     * Verifies that a password stays with the destination it was entered for.
     *
     * Given: a saved server with a user name.
     * Expect: a change of the sender keeps the password, and a change of host, port, user name or transport does not.
     */
    @Test
    @Tag("requirement:EMAIL-BR-0005")
    @DisplayName("keeps the password only for the same destination")
    void shouldKeepPasswordOnlyWhenDestinationIsUnchanged() {
        // Arrange
        MailServer saved = server("smtp.example.com", 587, EmailTransport.STARTTLS, "mailer", "Taskmigo");

        // Act + Assert
        assertThat(
            server("smtp.example.com", 587, EmailTransport.STARTTLS, "mailer", "Other").keepsPasswordOf(saved)
        ).isTrue();
        assertThat(
            server("other.example.com", 587, EmailTransport.STARTTLS, "mailer", "Taskmigo").keepsPasswordOf(saved)
        ).isFalse();
        assertThat(
            server("smtp.example.com", 2525, EmailTransport.STARTTLS, "mailer", "Taskmigo").keepsPasswordOf(saved)
        ).isFalse();
        assertThat(
            server("smtp.example.com", 587, EmailTransport.STARTTLS, "someone", "Taskmigo").keepsPasswordOf(saved)
        ).isFalse();
        assertThat(
            server("smtp.example.com", 587, EmailTransport.TLS, "mailer", "Taskmigo").keepsPasswordOf(saved)
        ).isFalse();
    }

    @Test
    @DisplayName("accepts an IP address as host")
    void shouldAcceptHostWhenItIsAnAddress() {
        // Act + Assert
        assertThat(server("192.0.2.10", 25, EmailTransport.STARTTLS, null, "Taskmigo").host()).isEqualTo("192.0.2.10");
        assertThat(server("[2001:db8::1]", 465, EmailTransport.TLS, null, "Taskmigo").host()).isEqualTo("2001:db8::1");
    }

    @Test
    @DisplayName("names the value it cannot use")
    void shouldNameTheValueWhenItIsRefused() {
        // Act + Assert
        assertThatThrownBy(() ->
            server("smtp.example.com", 0, EmailTransport.TLS, null, "Taskmigo")
        ).isInstanceOfSatisfying(EmailException.class, refused ->
            assertThat(refused.code()).isEqualTo(Code.INVALID_PORT)
        );
        assertThatThrownBy(() ->
            server("smtp.example.com", 465, EmailTransport.TLS, null, "a\r\nBcc: x")
        ).isInstanceOfSatisfying(EmailException.class, refused ->
            assertThat(refused.code()).isEqualTo(Code.INVALID_SENDER_NAME)
        );
    }

    private static MailServer server(
        String host,
        int port,
        EmailTransport transport,
        @Nullable String username,
        String senderName
    ) {
        return MailServer.of(host, port, transport, senderName, "no-reply@example.com", null, username);
    }
}
