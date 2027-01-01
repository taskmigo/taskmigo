package io.taskmigo.email.secret;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/email")
@Tag("requirement:EMAIL-BR-0005")
@NullMarked
class SecretKeyRingUnitTest {

    private static final String OLD = "old:" + Base64.getEncoder().encodeToString(key((byte) 1));
    private static final String NEW = "new:" + Base64.getEncoder().encodeToString(key((byte) 2));

    /**
     * Verifies that a secret survives a key change.
     *
     * Given: a password encrypted with a key that later only decrypts.
     * Expect: it can still be read, and is unreadable once that key is gone or for another destination.
     */
    @Test
    @DisplayName("reads a secret with a previous key and only for its context")
    void shouldDecryptWithPreviousKeyWhenContextMatches() {
        // Arrange
        EncryptedSecret secret = SecretKeyRing.of(OLD, List.of()).encrypt("s3cret", "instance\nsmtp\n587\nmailer");

        // Act + Assert
        SecretKeyRing rotated = SecretKeyRing.of(NEW, List.of(OLD));
        assertThat(rotated.decrypt(secret, "instance\nsmtp\n587\nmailer")).contains("s3cret");
        assertThat(rotated.decrypt(secret, "instance\nother\n587\nmailer")).isEmpty();
        assertThat(SecretKeyRing.of(NEW, List.of()).decrypt(secret, "instance\nsmtp\n587\nmailer")).isEmpty();
    }

    @Test
    @DisplayName("stores the same password differently each time")
    void shouldUseAFreshNonceWhenEncryptingTwice() {
        // Arrange
        SecretKeyRing ring = SecretKeyRing.of(NEW, List.of());

        // Act
        EncryptedSecret first = ring.encrypt("s3cret", "context");
        EncryptedSecret second = ring.encrypt("s3cret", "context");

        // Assert
        assertThat(first.ciphertext()).isNotEqualTo(second.ciphertext());
    }

    @Test
    @DisplayName("refuses a malformed key without showing it")
    void shouldNotRevealKeyWhenItIsMalformed() {
        // Act + Assert
        assertThatThrownBy(() -> SecretKeyRing.of("short:c2hvcnQ=", List.of()))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageNotContaining("c2hvcnQ");
        assertThat(SecretKeyRing.of("", List.of()).canEncrypt()).isFalse();
    }

    private static byte[] key(byte fill) {
        byte[] key = new byte[32];
        Arrays.fill(key, fill);
        return key;
    }
}
