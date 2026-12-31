package io.taskmigo.identity.user.application.internal;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Finds the Users who can be people of an Organization: the active ones other than the System User.
public interface OrganizationPeopleDirectory {
    /// Lists everybody with a record of the owner, and those of the access holders whose access the caller may
    /// see.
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

    /// Returns a page of these Users by name, narrowed to those whose name or username contains the search text.
    OffsetPage<UserInfo> search(Collection<UUID> ids, @Nullable String search, int page, int perPage);

    /// Returns which of these Users the caller may see the access of.
    Set<UUID> visible(Collection<UUID> ids, ObjectAuthorizationPredicate<UserInfo> access);

    /// Returns whether the caller may see this User in the list of the People of the Instance.
    boolean listable(UUID id, ObjectAuthorizationPredicate<UserInfo> listing);

    /// Returns whether the caller may find this User by their username.
    boolean findable(UUID id, ObjectAuthorizationPredicate<UserInfo> finding);

    /// Resolves and locks a person who is read.
    Optional<UserInfo> findForRead(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);

    /// Resolves and locks a person whose records change.
    Optional<UserInfo> findForChange(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);

    /// Locks these Users, whoever they are, until the transaction ends. They are locked in the order of their ids, which
    /// every change of several Users keeps.
    void lockAll(Collection<UUID> ids);

    /// Resolves the person with exactly this username.
    Optional<UserInfo> findByUsername(String username, ObjectAuthorizationPredicate<UserInfo> authorization);
}
