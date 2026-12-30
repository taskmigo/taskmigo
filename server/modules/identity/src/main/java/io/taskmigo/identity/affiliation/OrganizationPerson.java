package io.taskmigo.identity.affiliation;

import io.taskmigo.identity.user.ScopedGrants;
import io.taskmigo.identity.user.UserInfo;
import java.util.List;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/// A person as one Organization knows them.
///
/// @param affiliations memberships and engagements, the newest start first
/// @param grants their Groups and Roles there, or null when the caller may not see access
public record OrganizationPerson(UserInfo user, List<AffiliationInfo> affiliations, @Nullable ScopedGrants grants) {
    public OrganizationPerson {
        affiliations = List.copyOf(affiliations);
    }

    /// Returns what their memberships amount to today: current before upcoming before ended, or null without one.
    public @Nullable AffiliationState membership() {
        List<AffiliationState> states = this.affiliations
            .stream()
            .filter(affiliation -> !affiliation.type().engagement())
            .map(AffiliationInfo::state)
            .toList();
        return Stream.of(AffiliationState.CURRENT, AffiliationState.UPCOMING, AffiliationState.ENDED)
            .filter(states::contains)
            .findFirst()
            .orElse(null);
    }

    /// Returns the types of the engagements that are current.
    public List<AffiliationType> currentEngagements() {
        return this.affiliations
            .stream()
            .filter(affiliation -> affiliation.type().engagement() && affiliation.state() == AffiliationState.CURRENT)
            .map(AffiliationInfo::type)
            .distinct()
            .sorted()
            .toList();
    }
}
