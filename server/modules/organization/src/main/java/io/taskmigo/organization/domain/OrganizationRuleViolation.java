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
        /// The requested parent does not exist.
        UNKNOWN_PARENT,
        /// The place or state that others have now does not allow the change.
        CONFLICTING_STATE,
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

    static OrganizationRuleViolation disallowedName(String field) {
        return new OrganizationRuleViolation(Reason.INVALID_NAME, field + " holds characters that a name cannot use");
    }

    static OrganizationRuleViolation invalidLifecycle() {
        return new OrganizationRuleViolation(Reason.INVALID_LIFECYCLE, "Project archive time precedes its creation");
    }

    static OrganizationRuleViolation tooLongName(String field, int maximum) {
        return new OrganizationRuleViolation(
            Reason.INVALID_NAME,
            field + " must have at most " + maximum + " characters"
        );
    }

    static OrganizationRuleViolation unknownParent() {
        return new OrganizationRuleViolation(Reason.UNKNOWN_PARENT, "Unknown parent Organization");
    }

    static OrganizationRuleViolation archivedParent() {
        return conflict("The parent Organization is archived");
    }

    static OrganizationRuleViolation cycle() {
        return conflict("An Organization cannot be below itself");
    }

    static OrganizationRuleViolation tooDeep(int levels) {
        return conflict("Organizations can have at most " + levels + " levels");
    }

    static OrganizationRuleViolation activeChild() {
        return conflict("The Organization has an active child Organization");
    }

    static OrganizationRuleViolation defaultOrganization() {
        return conflict("The default Organization cannot be archived");
    }

    static OrganizationRuleViolation archived() {
        return conflict("The Organization is archived");
    }

    static OrganizationRuleViolation archivedProject() {
        return conflict("The Project is archived");
    }

    private static OrganizationRuleViolation conflict(String detail) {
        return new OrganizationRuleViolation(Reason.CONFLICTING_STATE, detail);
    }
}
