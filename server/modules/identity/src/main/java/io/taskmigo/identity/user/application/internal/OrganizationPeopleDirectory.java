package io.taskmigo.identity.user.application.internal;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.ListQuerySpec;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Finds the Users who can be people of an Organization: the active ones other than the System User, and the accounts
/// that an Organization manages, which it keeps showing while they are suspended or disabled.
public interface OrganizationPeopleDirectory {
    /// Lists everybody with a record of the owner, those of the access holders whose access the caller may
    /// see and, for an Organization, the accounts that it manages.
    OffsetPage<UserInfo> list(
        OwnershipContext owner,
        Set<UUID> holders,
        @Nullable ObjectAuthorizationPredicate<UserInfo> access,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    );

    /// Returns which of these Users the list of people of one source shows the caller.
    Set<UUID> listed(Collection<UUID> ids, ObjectAuthorizationPredicate<UserInfo> authorization);

    /// Returns a page, by name, of the Users who today have a record of at least one of the sources that shows them,
    /// narrowed to those whose name or username contains the search text.
    ///
    /// @param type the type of the records of the Organizations that count, or null for any
    OffsetPage<UserInfo> recorded(
        List<Recorded> sources,
        @Nullable AffiliationType type,
        LocalDate today,
        @Nullable String search,
        int page,
        int perPage
    );

    /// One Organization or Project whose records are read, with the Users that it shows to the caller.
    ///
    /// @param organizationId the Organization whose own records are read, or null for a Project
    record Recorded(
        @Nullable UUID organizationId,
        @Nullable UUID projectId,
        ObjectAuthorizationPredicate<UserInfo> visible
    ) {}

    /// Returns which of these Users the caller may see the access of.
    ///
    /// @param managedBy the Organization whose managed accounts count while they are inactive, or null
    Set<UUID> visible(Collection<UUID> ids, @Nullable UUID managedBy, ObjectAuthorizationPredicate<UserInfo> access);

    /// Returns whether the caller may see this User in the list of the People of the Instance.
    boolean listable(UUID id, ObjectAuthorizationPredicate<UserInfo> listing);

    /// Returns whether the caller may find this User by their username.
    boolean findable(UUID id, ObjectAuthorizationPredicate<UserInfo> finding);

    /// Resolves and locks a person who is read.
    ///
    /// @param managedBy the Organization whose managed accounts may be read while they are inactive, or null
    Optional<UserInfo> findForRead(
        UUID id,
        @Nullable UUID managedBy,
        ObjectAuthorizationPredicate<UserInfo> authorization
    );

    /// Resolves and locks a person whose records change.
    Optional<UserInfo> findForChange(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);

    /// Locks these Users, whoever they are, until the transaction ends. They are locked in the order of their ids, which
    /// every change of several Users keeps.
    void lockAll(Collection<UUID> ids);

    /// Resolves the person with exactly this username.
    Optional<UserInfo> findByUsername(String username, ObjectAuthorizationPredicate<UserInfo> authorization);
}
