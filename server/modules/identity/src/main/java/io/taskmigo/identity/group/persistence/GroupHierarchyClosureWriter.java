package io.taskmigo.identity.group.persistence;

import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaDelete;
import jakarta.persistence.criteria.Root;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.stereotype.Service;

/// Rebuilds the Identity-owned Group hierarchy closure inside the caller's mutation transaction.
@Service
public final class GroupHierarchyClosureWriter {

    private final EntityManager entityManager;

    public GroupHierarchyClosureWriter(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    /// Replaces the closure of the given Groups, which are all of one access scope, so that of another one stays.
    public void replace(Collection<UUID> groupIds, Function<UUID, ? extends Collection<UUID>> reachable) {
        LinkedHashSet<UUID> ancestorIds = new LinkedHashSet<>(groupIds);
        this.entityManager.flush();
        CriteriaBuilder builder = this.entityManager.getCriteriaBuilder();
        CriteriaDelete<GroupHierarchyClosureEntity> delete = builder.createCriteriaDelete(
            GroupHierarchyClosureEntity.class
        );
        Root<GroupHierarchyClosureEntity> closure = delete.from(GroupHierarchyClosureEntity.class);
        this.entityManager
            .createQuery(
                delete.where(
                    closure
                        .get(GroupHierarchyClosureEntity_.id)
                        .get(GroupHierarchyClosureEntity_.GroupHierarchyClosureId_.ancestorGroupId)
                        .in(ancestorIds)
                )
            )
            .executeUpdate();
        this.entityManager.clear();
        for (UUID ancestorId : ancestorIds) {
            for (UUID descendantId : new LinkedHashSet<>(reachable.apply(ancestorId))) {
                this.entityManager.persist(new GroupHierarchyClosureEntity(ancestorId, descendantId));
            }
        }
        this.entityManager.flush();
    }
}
