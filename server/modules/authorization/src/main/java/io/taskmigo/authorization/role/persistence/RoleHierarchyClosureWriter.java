package io.taskmigo.authorization.role.persistence;

import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaDelete;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.metamodel.SingularAttribute;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Function;
import org.springframework.stereotype.Service;

/// Rebuilds the Role hierarchy closure without making the closure table an authorization cache.
@Service
public final class RoleHierarchyClosureWriter {

    private final EntityManager entityManager;

    /// Creates a writer backed by the current persistence context.
    public RoleHierarchyClosureWriter(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    /// Replaces the rows of the given nodes in one closure table with the supplied reflexive-transitive relations.
    ///
    /// The nodes are all of one access scope, so the closure of another one stays.
    public <N, C, I> void replace(
        Collection<N> nodes,
        Function<N, UUID> nodeId,
        Function<UUID, ? extends Collection<UUID>> reachable,
        BiFunction<UUID, UUID, C> closureFactory,
        SingularAttribute<? super C, I> closureId,
        SingularAttribute<? super I, UUID> ancestorId,
        Class<C> closureEntityType
    ) {
        LinkedHashSet<UUID> ancestorIds = new LinkedHashSet<>();
        for (N node : nodes) {
            ancestorIds.add(nodeId.apply(node));
        }
        this.entityManager.flush();
        CriteriaBuilder builder = this.entityManager.getCriteriaBuilder();
        CriteriaDelete<C> delete = builder.createCriteriaDelete(closureEntityType);
        Root<C> closure = delete.from(closureEntityType);
        this.entityManager
            .createQuery(delete.where(closure.get(closureId).get(ancestorId).in(ancestorIds)))
            .executeUpdate();
        this.entityManager.clear();
        for (UUID ancestor : ancestorIds) {
            for (UUID descendantId : new LinkedHashSet<>(reachable.apply(ancestor))) {
                this.entityManager.persist(closureFactory.apply(ancestor, descendantId));
            }
        }
        this.entityManager.flush();
    }
}
