package io.taskmigo.identity.affiliation;

/// Tells the two kinds of record apart, which are permitted separately.
public enum AffiliationKind {
    MEMBERSHIP,
    ENGAGEMENT;

    /// Returns whether a record of this type is of this kind.
    public boolean includes(AffiliationType type) {
        return (this == ENGAGEMENT) == type.engagement();
    }
}
