package io.taskmigo.email.testsend.application;

import io.taskmigo.email.EmailReasons;
import io.taskmigo.email.delivery.application.api.EmailAttempt;
import io.taskmigo.email.delivery.application.api.EmailHandler;
import io.taskmigo.email.delivery.application.api.EmailPreparation;
import io.taskmigo.email.testsend.application.api.EmailTestService;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.api.UserLockService;
import io.taskmigo.identity.user.application.api.UserService;
import java.util.Objects;
import java.util.UUID;

/// Prepares the test email, unless the mail server changed or its requester may no longer send it.
public final class TestEmailHandler implements EmailHandler {

    private final LastTestRepository lastTests;
    private final UserLockService locks;
    private final UserService users;
    private final TestPermission permission;

    public TestEmailHandler(
        LastTestRepository lastTests,
        UserLockService locks,
        UserService users,
        TestPermission permission
    ) {
        this.lastTests = lastTests;
        this.locks = locks;
        this.users = users;
        this.permission = permission;
    }

    @Override
    public String template() {
        return EmailTestService.TEMPLATE;
    }

    @Override
    public void lock(EmailAttempt attempt) {
        UUID requester = attempt.requesterId();
        if (requester != null) {
            this.locks.lock(requester);
        }
        this.lastTests.lock();
    }

    @Override
    public EmailPreparation prepare(EmailAttempt attempt) {
        if (!Objects.equals(attempt.requestedVersion(), attempt.currentVersion())) {
            return new EmailPreparation.Refused(EmailReasons.CONFIGURATION_CHANGED);
        }
        UUID requester = attempt.requesterId();
        String address = attempt.recipientAddress();
        if (requester == null || address == null) {
            return new EmailPreparation.Refused(EmailReasons.ACCOUNT_ERASED);
        }
        boolean allowed = this.users
            .find(requester)
            .filter(user -> user.status() == UserStatus.ACTIVE)
            .map(UserInfo::username)
            .filter(username -> this.permission.maySend(requester, username))
            .isPresent();
        if (!allowed) {
            return new EmailPreparation.Refused(EmailReasons.REQUESTER_NOT_ALLOWED);
        }
        return TestEmailTemplate.render(address, attempt.language(), attempt.requestedAt());
    }
}
