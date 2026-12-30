package io.taskmigo.web.security;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.identity.user.UserException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/authentication")
class PasswordPolicyUnitTest {

    private final PasswordPolicy policy = new PasswordPolicy();

    @Test
    @DisplayName("accepts long passphrases without composition rules")
    void acceptsLongPassphrasesWithoutCompositionRules() {
        assertThatCode(() -> this.policy.validate("a long passphrase")).doesNotThrowAnyException();
        assertThatCode(() -> this.policy.validate("界".repeat(24))).doesNotThrowAnyException();
    }

    @Tag("testcase:WORKSPACE-TC-0018:jPvaXruW")
    @Test
    @DisplayName("rejects blank, short and oversized passwords")
    void rejectsBlankShortAndOversizedPasswords() {
        assertThatThrownBy(() -> this.policy.validate("short")).isInstanceOf(UserException.class);
        assertThatThrownBy(() -> this.policy.validate(" ".repeat(15))).isInstanceOf(UserException.class);
        assertThatThrownBy(() -> this.policy.validate("界".repeat(25))).isInstanceOf(UserException.class);
    }
}
