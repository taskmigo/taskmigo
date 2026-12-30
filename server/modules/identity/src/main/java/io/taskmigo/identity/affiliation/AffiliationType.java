package io.taskmigo.identity.affiliation;

/// What a record says about a person: that they belong to the Organization, or how they work with it.
public enum AffiliationType {
    MEMBERSHIP,
    EMPLOYEE,
    CONTRACTOR,
    PARTNER,
    GUEST;

    /// Returns whether the record is an engagement rather than a membership.
    public boolean engagement() {
        return this != MEMBERSHIP;
    }
}
