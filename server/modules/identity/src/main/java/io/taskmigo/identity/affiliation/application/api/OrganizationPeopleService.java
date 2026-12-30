package io.taskmigo.identity.affiliation.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationInfo;
import io.taskmigo.identity.affiliation.AffiliationKind;
import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.identity.affiliation.OrganizationPerson;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.query.ListQuerySpec;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Reads and records the people of an Organization. Every operation takes an Organization as its access scope.
public interface OrganizationPeopleService {
    /// @param access which Users the caller may see access of, or null when the caller may not list access
    OffsetPage<OrganizationPerson> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable ObjectAuthorizationPredicate<UserInfo> access
    );

    /// Reads a person with their records. Their access is read through the access operations.
    ///
    /// Somebody with nothing in the Organization is opened only for a caller who could add them there.
    ///
    /// @param listing which People of the Instance the caller may list, or null when they may not list People
    /// @param finding whom the caller may find by username, or null when they may not find anybody
    OrganizationPerson read(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable ObjectAuthorizationPredicate<UserInfo> access,
        @Nullable ObjectAuthorizationPredicate<UserInfo> listing,
        @Nullable ObjectAuthorizationPredicate<UserInfo> finding
    );

    /// Finds the active User with exactly this username.
    UserInfo lookup(AccessScope accessScope, String username, ObjectAuthorizationPredicate<UserInfo> authorization);

    AffiliationInfo add(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        AffiliationType type,
        LocalDate startDate,
        @Nullable LocalDate endDate
    );

    /// Changes the days of a record that still has the given version.
    AffiliationInfo change(
        AccessScope accessScope,
        UUID userId,
        UUID affiliationId,
        AffiliationKind kind,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        LocalDate startDate,
        @Nullable LocalDate endDate,
        long version
    );

    /// Removes a record that has not started.
    void remove(
        AccessScope accessScope,
        UUID userId,
        UUID affiliationId,
        AffiliationKind kind,
        ObjectAuthorizationPredicate<UserInfo> authorization
    );
}
