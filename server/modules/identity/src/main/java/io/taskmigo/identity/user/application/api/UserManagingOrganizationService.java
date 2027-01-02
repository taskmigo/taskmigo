package io.taskmigo.identity.user.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.identity.user.UserInfo;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Sets which Organization is responsible for an account. It gives no access and records nothing about membership.
public interface UserManagingOrganizationService {
    /// Sets, changes or clears the managing Organization of a User that the caller's Object Authorization allows.
    ///
    /// Choosing the stored value again changes nothing. Fails with NOT_FOUND without disclosure when the target is not
    /// authorized, with UNPROCESSABLE when the account has Instance access beyond the Global baseline or the
    /// Organization is unknown or archived, and with CONFLICT when the expected value is no longer the stored one.
    ///
    /// @param organizationId the new managing Organization, or null to return the account to the Instance
    /// @param expectedOrganizationId the value that the caller read, or null when the Instance managed the account
    void set(
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable UUID organizationId,
        @Nullable UUID expectedOrganizationId
    );
}
