package io.taskmigo.identity.affiliation;

/// How a person of a directory is related to one of its sources.
public enum RelationshipType {
    MEMBERSHIP,
    EMPLOYEE,
    CONTRACTOR,
    PARTNER,
    GUEST,
    PROJECT_MEMBER;

    public static RelationshipType of(AffiliationType type) {
        return valueOf(type.name());
    }
}
