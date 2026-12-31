package io.taskmigo.organization.persistence;

import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.util.Collection;
import java.util.Locale;
import java.util.UUID;
import org.springframework.data.jpa.domain.Specification;

/// Selects Projects by the Organizations that take part in them and by their name or key.
final class ProjectSpecifications {

    private ProjectSpecifications() {}

    static Specification<ProjectEntity> takenBy(Collection<UUID> organizations) {
        return (root, query, builder) -> {
            Subquery<UUID> taking = query.subquery(UUID.class);
            Root<ProjectOrganizationEntity> participation = taking.from(ProjectOrganizationEntity.class);
            taking
                .select(participation.get("projectId"))
                .where(
                    participation.get("organizationId").in(organizations),
                    builder.equal(participation.get("projectId"), root.get("id"))
                );
            return builder.exists(taking);
        };
    }

    /// Selects the Projects whose name or key contains the text, taken literally and in either case.
    static Specification<ProjectEntity> matching(String text) {
        String pattern = "%" + text.toLowerCase(Locale.ROOT).replaceAll("([\\\\%_])", "\\\\$1") + "%";
        return (root, query, builder) ->
            builder.or(
                builder.like(builder.lower(root.get("name")), pattern, '\\'),
                builder.like(builder.lower(root.get("key")), pattern, '\\')
            );
    }
}
