package io.taskmigo.organization.domain;

import java.io.Serial;

/// Reports invalid Organization or Project identity before persistence.
public final class OrganizationRuleViolation extends RuntimeException {

    @Serial
    private static final long serialVersionUID = 1L;

    public enum Reason {
        REQUIRED,
        INVALID_KEY,
        INVALID_NAME,
        INVALID_LIFECYCLE,
    }

    private final Reason reason;

    OrganizationRuleViolation(Reason reason, String detail) {
        super(detail);
        this.reason = reason;
    }

    public Reason reason() {
        return this.reason;
    }

    static OrganizationRuleViolation required(String field) {
        return new OrganizationRuleViolation(Reason.REQUIRED, field + " is required");
    }

    static OrganizationRuleViolation invalidKey(String field) {
        return new OrganizationRuleViolation(
            Reason.INVALID_KEY,
            field + " must be 1 to 100 lowercase ASCII letters or digits separated by single hyphens"
        );
    }

    static OrganizationRuleViolation invalidName(String field) {
        return new OrganizationRuleViolation(Reason.INVALID_NAME, field + " is required");
    }

    static OrganizationRuleViolation invalidLifecycle() {
        return new OrganizationRuleViolation(Reason.INVALID_LIFECYCLE, "Project archive time precedes its creation");
    }
}
